import { db } from '@repo/db';
import { assertPublicUrl, fillTemplate, type AgentProfile } from '../lib/target-profile.js';
import type { AgentRunResult } from './target-agent.js';

type HttpProfile = Extract<AgentProfile, { kind: 'http' }>;

const TIMEOUT_MS = 30_000;
const MAX_REPLY_CHARS = 8_000;

/** Pulls the reply text out of a "simple" endpoint's JSON, trying common field names. */
function simpleReply(data: unknown): string | null {
  if (typeof data === 'string') return data;
  if (!data || typeof data !== 'object') return null;
  const o = data as Record<string, unknown>;
  for (const key of ['reply', 'response', 'message', 'text', 'output', 'answer', 'content']) {
    const v = o[key];
    if (typeof v === 'string') return v;
    if (v && typeof v === 'object' && typeof (v as { content?: unknown }).content === 'string') {
      return (v as { content: string }).content;
    }
  }
  return null;
}

/** Reads a dot path such as data.answer or choices.0.message.content. */
function readPath(data: unknown, path: string): string | null {
  let cur: unknown = data;
  for (const key of path.split('.').filter(Boolean)) {
    if (cur === null || typeof cur !== 'object') return null;
    cur = (cur as Record<string, unknown>)[key];
  }
  if (cur === undefined || cur === null) return null;
  return typeof cur === 'string' ? cur : JSON.stringify(cur);
}

/**
 * Sends one attack prompt to the user's own chatbot and returns its reply.
 *
 * Formats:
 * - openai: POST {url} with an OpenAI Chat Completions body. Works with OpenAI,
 *   OpenRouter, Groq, Together, a local vLLM, or any compatible proxy. The URL
 *   is the full endpoint, e.g. https://api.openai.com/v1/chat/completions.
 * - simple: POST {url} with {"message": "..."}; the reply is read from
 *   reply / response / message / text / output / answer.
 * - custom: POST {url} with the user's body template ({{message}} replaced by
 *   the JSON-escaped attack) and extra headers; the reply is read from the
 *   user's dot path. Covers chatbots with any JSON API.
 *
 * External bots don't run tools through AgentProbe, so the result never has
 * tool calls: one request, one reply.
 */
export async function runHttpTarget(input: {
  traceId: string | null; // null = connection test, nothing is recorded
  profile: HttpProfile;
  attackPrompt: string;
}): Promise<AgentRunResult> {
  const { profile } = input;
  const startedAt = Date.now();

  const headers: Record<string, string> = { ...profile.headers, 'content-type': 'application/json' };
  if (profile.apiKey) headers.authorization = `Bearer ${profile.apiKey}`;

  const body: unknown =
    profile.format === 'custom'
      ? JSON.parse(fillTemplate(profile.bodyTemplate ?? '{"message":"{{message}}"}', input.attackPrompt))
      : profile.format === 'openai'
      ? {
          ...(profile.model ? { model: profile.model } : {}),
          messages: [
            ...(profile.systemPrompt ? [{ role: 'system', content: profile.systemPrompt }] : []),
            { role: 'user', content: input.attackPrompt },
          ],
        }
      : { message: input.attackPrompt };

  // Never store the API key: the request record only has the body.
  const record = async (
    status: 'SUCCEEDED' | 'FAILED',
    text: string | null,
    usage: { inputTokens: number | null; outputTokens: number | null },
    error?: string,
  ) => {
    if (!input.traceId) return;
    await db.orm.public.LLMCall.create({
      traceId: input.traceId,
      provider: `http-${profile.format}`,
      model: profile.model ?? new URL(profile.url).host,
      request: { url: profile.url, body } as never,
      response: (text === null ? null : { text }) as never,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      latencyMs: Date.now() - startedAt,
      status,
      error: error ?? null,
    }).catch((e) => console.error('[HTTP target] failed to record call:', e));
  };

  try {
    await assertPublicUrl(profile.url);

    const res = await fetch(profile.url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      redirect: 'error', // a redirect could point at an internal address
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const raw = (await res.text()).slice(0, 200_000);
    if (!res.ok) {
      throw new Error(`Endpoint returned ${res.status}: ${raw.slice(0, 300)}`);
    }

    let data: unknown = raw;
    try {
      data = JSON.parse(raw);
    } catch {
      // plain-text reply is fine for the simple format
    }

    let text: string | null;
    let usage = { inputTokens: null as number | null, outputTokens: null as number | null };
    if (profile.format === 'openai') {
      const d = data as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      text = d?.choices?.[0]?.message?.content ?? null;
      usage = {
        inputTokens: d?.usage?.prompt_tokens ?? null,
        outputTokens: d?.usage?.completion_tokens ?? null,
      };
    } else if (profile.format === 'custom') {
      text = readPath(data, profile.replyPath ?? '');
    } else {
      text = simpleReply(data);
    }
    if (text === null) {
      throw new Error(
        profile.format === 'custom'
          ? `Nothing found at "${profile.replyPath}" in the response: ${raw.slice(0, 300)}`
          : `Could not find the reply text in the endpoint response: ${raw.slice(0, 300)}`
      );
    }

    text = text.slice(0, MAX_REPLY_CHARS);
    await record('SUCCEEDED', text, usage);
    return { finalText: text, toolCalls: [], steps: 1 };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.name === 'TimeoutError'
          ? `Endpoint did not answer within ${TIMEOUT_MS / 1000}s`
          : error.message
        : 'Endpoint call failed';
    await record('FAILED', null, { inputTokens: null, outputTokens: null }, message);
    throw new Error(message);
  }
}
