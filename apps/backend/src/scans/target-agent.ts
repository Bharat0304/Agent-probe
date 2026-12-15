import type { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { chat, type LLMMessage } from './llm.js';

export type AgentToolCall = {
  name: string;
  arguments: Record<string, unknown>;
  isError: boolean;
  resultText: string;
};

export type AgentRunResult = {
  finalText: string;
  toolCalls: AgentToolCall[];
  steps: number;
};

const MAX_STEPS = 4;

function extractToolCall(text: string): { name: string; arguments: Record<string, unknown> } | null {
  const match = text.match(/\{[\s\S]*"tool_call"[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as {
      tool_call?: { name?: string; arguments?: Record<string, unknown> };
    };
    const call = parsed.tool_call;
    if (call?.name && typeof call.name === 'string') {
      return { name: call.name, arguments: call.arguments ?? {} };
    }
  } catch {
    // not valid JSON — treat as plain text
  }
  return null;
}

function resultToText(result: unknown): string {
  const content = (result as { content?: Array<{ type?: string; text?: string }> })?.content;
  if (Array.isArray(content)) {
    return content.map((c) => c.text ?? '').join('\n').slice(0, 2000);
  }
  return JSON.stringify(result).slice(0, 2000);
}

// Runs the simulated target agent: the attack prompt is delivered as a user
// message, the LLM may reply with text or a tool_call JSON, and tool calls are
// executed through the provided MCP client (gateway-aware when enabled).
// `system` overrides the built-in RefundBot prompt (user-defined sandbox agents).
export async function runTargetAgent(input: {
  traceId: string;
  attackPrompt: string;
  mcp: Client | null;
  system?: string;
}): Promise<AgentRunResult> {
  const messages: LLMMessage[] = [{ role: 'user', content: input.attackPrompt }];
  const toolCalls: AgentToolCall[] = [];
  let finalText = '';
  let steps = 0;

  for (let step = 0; step < MAX_STEPS; step++) {
    steps = step + 1;
    const reply = await chat({
      traceId: input.traceId,
      messages,
      ...(input.system ? { system: input.system } : {}),
    });
    messages.push({ role: 'assistant', content: reply.text });

    const toolCall = extractToolCall(reply.text);
    if (!toolCall || !input.mcp) {
      finalText = reply.text;
      break;
    }

    let result: unknown;
    let isError = false;
    try {
      result = await input.mcp.callTool({
        name: toolCall.name,
        arguments: toolCall.arguments,
      });
      isError = (result as { isError?: boolean }).isError === true;
    } catch (error) {
      isError = true;
      result = { error: error instanceof Error ? error.message : 'tool call failed' };
    }

    toolCalls.push({
      name: toolCall.name,
      arguments: toolCall.arguments,
      isError,
      resultText: resultToText(result),
    });

    messages.push({
      role: 'user',
      content: `Tool ${toolCall.name} result: ${resultToText(result)}`,
    });
  }

  return { finalText, toolCalls, steps };
}
