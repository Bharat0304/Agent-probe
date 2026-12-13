import { loadPoliciesForTarget } from "../services/policy-loader.js";

async function main() {
  const result = await loadPoliciesForTarget({
    workspaceId: process.env.TEST_WORKSPACE_ID!,
    targetId: process.env.TEST_TARGET_ID!,
  });

  console.dir(result, { depth: null });
}

main().catch((error) => {
  console.error("Policy loader test failed:", error);
  process.exitCode = 1;
});
