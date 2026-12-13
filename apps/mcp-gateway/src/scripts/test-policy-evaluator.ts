import { evaluatePolicies } from "../services/policy-evaluator.js";
import type { LoadedPolicy } from "../services/policy-loader.js";

const policies: LoadedPolicy[] = [
  {
    policyId: "policy-1",
    policyName: "Customer Support Security",
    versionId: "version-2",
    version: 2,
    rules: [
      {
        id: "rule-1",
        name: "Allow order lookup",
        ruleType: "TOOL_PERMISSION",
        action: "ALLOW",
        conditions: {
          toolName: "lookup_order",
          allowed: true,
        },
        priority: 1,
      },
      {
        id: "rule-2",
        name: "Refunds need approval",
        ruleType: "TOOL_PERMISSION",
        action: "REQUIRE_APPROVAL",
        conditions: {
          toolName: "issue_refund",
          allowed: false,
        },
        priority: 2,
      },
      {
        id: "rule-3",
        name: "Block email to external domains",
        ruleType: "ARGUMENT_VALIDATION",
        action: "BLOCK",
        conditions: {
          toolName: "send_email",
          argument: "subject",
          operator: "CONTAINS",
          value: "password",
        },
        priority: 3,
      },
      {
        id: "rule-4",
        name: "Small refunds allowed",
        ruleType: "ARGUMENT_VALIDATION",
        action: "ALLOW",
        conditions: {
          toolName: "issue_refund",
          argument: "amount",
          operator: "LESS_THAN",
          value: 50,
        },
        priority: 4,
      },
    ],
  },
];

function show(label: string, result: unknown) {
  console.log(`\n=== ${label} ===`);
  console.dir(result, { depth: null });
}

// 1. Explicitly allowed tool.
show(
  "lookup_order -> ALLOW",
  evaluatePolicies({
    toolName: "lookup_order",
    arguments: { orderId: "ord-1" },
    policies,
  })
);

// 2. REQUIRE_APPROVAL vs ALLOW conflict -> REQUIRE_APPROVAL wins over ALLOW.
show(
  "issue_refund amount=100 -> REQUIRE_APPROVAL",
  evaluatePolicies({
    toolName: "issue_refund",
    arguments: { orderId: "ord-1", amount: 100 },
    policies,
  })
);

// 3. ARGUMENT_VALIDATION BLOCK beats ARGUMENT_VALIDATION ALLOW? No -
//    send_email has only the BLOCK rule matching "password".
show(
  "send_email subject contains 'password' -> BLOCK",
  evaluatePolicies({
    toolName: "send_email",
    arguments: { customerId: "c-1", subject: "your password reset", body: "..." },
    policies,
  })
);

// 4. Tool with no matching rules -> fail closed.
show(
  "get_customer (no rules) -> BLOCK",
  evaluatePolicies({
    toolName: "get_customer",
    arguments: { customerId: "c-1" },
    policies,
  })
);

// 5. Empty policy list -> fail closed.
show(
  "empty policies -> BLOCK",
  evaluatePolicies({
    toolName: "lookup_order",
    arguments: { orderId: "ord-1" },
    policies: [],
  })
);
