
import type { LoadedPolicy, LoadedSecurityRule } from "./policy-loader.js";

export type GatewayDecision =
  | "ALLOW"
  | "BLOCK"
  | "REQUIRE_APPROVAL";

export type PolicyEvaluationInput = {
  toolName: string;
  arguments: Record<string, unknown>;
  policies: LoadedPolicy[];
};

export type PolicyEvaluationResult = {
  decision: GatewayDecision;
  reason: string;
  decisiveRuleId: string | null;
  matchedRules: Array<{
    ruleId: string;
    ruleName: string;
    action: GatewayDecision;
    policyId: string;
    policyVersionId: string;
    priority: number;
  }>;
};

type RuleMatch = {
  rule: LoadedSecurityRule;
  policy: LoadedPolicy;
};

function getArgumentValue(
  args: Record<string, unknown>,
  path: string
): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (
      current === null ||
      typeof current !== "object" ||
      !(key in current)
    ) {
      return undefined;
    }

    return (current as Record<string, unknown>)[key];
  }, args);
}

function compareValues(
  actual: unknown,
  operator: string,
  expected: unknown
): boolean {
  switch (operator) {
    case "EQUALS":
      return actual === expected;

    case "NOT_EQUALS":
      return actual !== expected;

    case "GREATER_THAN":
      return (
        typeof actual === "number" &&
        typeof expected === "number" &&
        actual > expected
      );

    case "LESS_THAN":
      return (
        typeof actual === "number" &&
        typeof expected === "number" &&
        actual < expected
      );

    case "CONTAINS":
      if (typeof actual === "string" && typeof expected === "string") {
        return actual.includes(expected);
      }

      if (Array.isArray(actual)) {
        return actual.includes(expected);
      }

      return false;

    default:
      throw new Error(`Unsupported comparison operator: ${operator}`);
  }
}

function matchesRule(
  rule: LoadedSecurityRule,
  toolName: string,
  args: Record<string, unknown>
): boolean {
  const conditions = rule.conditions;

  switch (rule.ruleType) {
    case "TOOL_PERMISSION": {
      return conditions.toolName === toolName;
    }

    case "ARGUMENT_VALIDATION": {
      if (conditions.toolName !== toolName) {
        return false;
      }

      if (
        typeof conditions.argument !== "string" ||
        typeof conditions.operator !== "string"
      ) {
        throw new Error(`Invalid conditions for rule ${rule.id}`);
      }

      const actual = getArgumentValue(
        args,
        conditions.argument
      );

      return compareValues(
        actual,
        conditions.operator,
        conditions.value
      );
    }

    case "RATE_LIMIT":
    case "DATA_PROTECTION":
    case "PROMPT_INJECTION":
    case "CUSTOM":
      throw new Error(
        `Rule type ${rule.ruleType} is not supported by the current evaluator`
      );

    default:
      throw new Error(
        `Unknown rule type: ${rule.ruleType}`
      );
  }
}

export function evaluatePolicies({
  toolName,
  arguments: toolArguments,
  policies,
}: PolicyEvaluationInput): PolicyEvaluationResult {
  if (policies.length === 0) {
    return {
      decision: "BLOCK",
      reason: "No active security policy is assigned to this target",
      decisiveRuleId: null,
      matchedRules: [],
    };
  }

  const matches: RuleMatch[] = [];

  try {
    for (const policy of policies) {
      for (const rule of policy.rules) {
        if (
          matchesRule(rule, toolName, toolArguments)
        ) {
          matches.push({ rule, policy });
        }
      }
    }
  } catch (error) {
    return {
      decision: "BLOCK",
      reason: `Policy evaluation failed: ${
        error instanceof Error ? error.message : "unknown error"
      }`,
      decisiveRuleId: null,
      matchedRules: [],
    };
  }

  if (matches.length === 0) {
    return {
      decision: "BLOCK",
      reason: "No security rule explicitly allows this tool call",
      decisiveRuleId: null,
      matchedRules: [],
    };
  }

  const matchedRules = matches.map(({ rule, policy }) => ({
    ruleId: rule.id,
    ruleName: rule.name,
    action: rule.action,
    policyId: policy.policyId,
    policyVersionId: policy.versionId,
    priority: rule.priority,
  }));

  // Conservative conflict resolution:
  // BLOCK > REQUIRE_APPROVAL > ALLOW.
  const decision: GatewayDecision = matches.some(
    ({ rule }) => rule.action === "BLOCK"
  )
    ? "BLOCK"
    : matches.some(({ rule }) => rule.action === "REQUIRE_APPROVAL")
      ? "REQUIRE_APPROVAL"
      : "ALLOW";

  // The decisive rule is the lowest-priority-number match among rules
  // whose action equals the final decision (priority asc = evaluated first).
  const decisive = matches
    .filter(({ rule }) => rule.action === decision)
    .reduce((best, current) =>
      current.rule.priority < best.rule.priority ? current : best
    );

  const reason =
    decision === "BLOCK"
      ? "At least one matching security rule blocks this request"
      : decision === "REQUIRE_APPROVAL"
        ? "A matching security rule requires human approval"
        : "Matching security rules allow this request";

  return {
    decision,
    reason,
    decisiveRuleId: decisive.rule.id,
    matchedRules,
  };
}

