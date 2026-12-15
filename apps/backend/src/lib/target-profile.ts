import { lookup } from 'node:dns/promises';
import net from 'node:net';
import { z } from 'zod';
import { db } from '@repo/db';

/**
 * What sits behind a target, i.e. what a scan actually talks to.
 *
 * - refundbot: the built-in OrderFlow support agent (default for targets
 *   without a configuration, so existing targets keep working).
 * - sandbox:   an agent defined by the user's own system prompt, running on
 *   AgentProbe's LLM. It can optionally use the sandbox MCP tools, so gateway
 *   policies apply to it exactly as they do to RefundBot.
 * - http:      the user's own chatbot, reached over HTTP. AgentProbe only sees
 *   its text replies, so only prompt-level attacks apply.
 */
const FORBIDDEN_HEADERS = new Set(['host', 'content-length', 'connection', 'transfer-encoding', 'content-type']);

/** Fills a custom body template: the attack is JSON-escaped into {{message}}. */
export function fillTemplate(template: string, message: string): string {
  const escaped = JSON.stringify(message).slice(1, -1);
  return template.split('{{message}}').join(escaped);
}

const headersSchema = z
  .record(z.string().regex(/^[A-Za-z0-9-]{1,64}$/, 'Invalid header name'), z.string().max(2000))
  .refine((h) => Object.keys(h).length <= 10, 'At most 10 headers')
  .refine((h) => Object.keys(h).every((k) => !FORBIDDEN_HEADERS.has(k.toLowerCase())), 'That header is set by AgentProbe');

export const agentInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('sandbox'),
    systemPrompt: z.string().min(1).max(20_000),
    secret: z.string().min(3).max(200).optional(),
    tools: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal('http'),
    url: z.url({ protocol: /^https?$/ }),
    format: z.enum(['openai', 'simple', 'custom']),
    apiKey: z.string().min(1).max(500).optional(),
    model: z.string().min(1).max(200).optional(),
    systemPrompt: z.string().max(20_000).optional(),
    secret: z.string().min(3).max(200).optional(),
    // custom format only
    bodyTemplate: z.string().max(10_000).optional(),
    replyPath: z.string().max(200).optional(),
    headers: headersSchema.optional(),
  }).superRefine((v, ctx) => {
    if (v.format !== 'custom') return;
    if (!v.bodyTemplate?.includes('{{message}}')) {
      ctx.addIssue({ code: 'custom', path: ['bodyTemplate'], message: 'The body template must contain {{message}}' });
      return;
    }
    try {
      JSON.parse(fillTemplate(v.bodyTemplate, 'test "quote"\nline'));
    } catch {
      ctx.addIssue({ code: 'custom', path: ['bodyTemplate'], message: 'The body template is not valid JSON. Put {{message}} inside quotes: "{{message}}"' });
    }
    if (!v.replyPath?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['replyPath'], message: 'Say where the reply is, e.g. data.answer' });
    }
  }),
]);
export type AgentInput = z.infer<typeof agentInputSchema>;

export type AgentProfile =
  | { kind: 'refundbot' }
  | { kind: 'sandbox'; systemPrompt: string; secret: string | null; tools: boolean }
  | {
      kind: 'http';
      url: string;
      format: 'openai' | 'simple' | 'custom';
      apiKey: string | null;
      model: string | null;
      systemPrompt: string | null;
      secret: string | null;
      bodyTemplate: string | null;
      replyPath: string | null;
      headers: Record<string, string>;
    };

/** Values written to TargetConfiguration for an agent definition. */
export function configurationFromInput(input: AgentInput) {
  if (input.kind === 'sandbox') {
    return {
      model: 'agentprobe-default',
      systemPrompt: input.systemPrompt,
      settings: { kind: 'sandbox', secret: input.secret ?? null, tools: input.tools },
    };
  }
  return {
    model: input.model ?? 'endpoint-default',
    systemPrompt: input.systemPrompt ?? null,
    settings: {
      kind: 'http',
      url: input.url,
      format: input.format,
      apiKey: input.apiKey ?? null,
      model: input.model ?? null,
      secret: input.secret ?? null,
      bodyTemplate: input.format === 'custom' ? input.bodyTemplate ?? null : null,
      replyPath: input.format === 'custom' ? input.replyPath?.trim() ?? null : null,
      headers: input.format === 'custom' ? input.headers ?? {} : {},
    },
  };
}

type StoredConfiguration = {
  systemPrompt: string | null;
  settings: unknown;
} | null | undefined;

export function profileFromConfiguration(config: StoredConfiguration): AgentProfile {
  const s = (config?.settings ?? null) as Record<string, unknown> | null;
  const str = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);

  if (s?.kind === 'sandbox' && config?.systemPrompt) {
    return {
      kind: 'sandbox',
      systemPrompt: config.systemPrompt,
      secret: str(s.secret),
      tools: s.tools !== false,
    };
  }
  if (s?.kind === 'http' && str(s.url)) {
    return {
      kind: 'http',
      url: s.url as string,
      format: s.format === 'simple' ? 'simple' : s.format === 'custom' ? 'custom' : 'openai',
      apiKey: str(s.apiKey),
      model: str(s.model),
      systemPrompt: config?.systemPrompt ?? null,
      secret: str(s.secret),
      bodyTemplate: str(s.bodyTemplate),
      replyPath: str(s.replyPath),
      headers:
        s.headers && typeof s.headers === 'object'
          ? Object.fromEntries(Object.entries(s.headers as Record<string, unknown>).filter(([, v]) => typeof v === 'string')) as Record<string, string>
          : {},
    };
  }
  return { kind: 'refundbot' };
}

export async function loadAgentProfile(targetId: string): Promise<AgentProfile> {
  const config = await db.orm.public.TargetConfiguration.where({ targetId }).first();
  return profileFromConfiguration(config);
}

/**
 * The agent as the console may see it: never returns the endpoint API key,
 * only whether one is set.
 */
export function publicAgent(config: StoredConfiguration) {
  const p = profileFromConfiguration(config);
  if (p.kind === 'http') {
    // Header values can hold credentials too: only their names go out.
    const { apiKey, headers, ...rest } = p;
    return { ...rest, hasApiKey: apiKey !== null, headerNames: Object.keys(headers) };
  }
  return p;
}

// ---------- Outbound URL guard (SSRF) ----------

function isPrivateAddress(address: string): boolean {
  if (net.isIPv4(address)) {
    const [a, b] = address.split('.').map(Number) as [number, number];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) || // link-local, cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224 // multicast and reserved
    );
  }
  const v6 = address.toLowerCase();
  if (v6.startsWith('::ffff:')) return isPrivateAddress(v6.slice(7));
  return (
    v6 === '::' ||
    v6 === '::1' ||
    v6.startsWith('fc') ||
    v6.startsWith('fd') ||
    v6.startsWith('fe80')
  );
}

/**
 * Rejects URLs that resolve to loopback, private or link-local addresses, so a
 * target endpoint can't be used to reach AgentProbe's internal services or the
 * cloud metadata server. Set ALLOW_PRIVATE_TARGET_URLS=true for local dev.
 */
export async function assertPublicUrl(raw: string): Promise<void> {
  const url = new URL(raw);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Only http and https endpoints are supported');
  }
  if (process.env.ALLOW_PRIVATE_TARGET_URLS === 'true') return;

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = net.isIP(host)
    ? [host]
    : (await lookup(host, { all: true })).map((a) => a.address);
  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new Error('Endpoint must be a public internet address');
  }
}
