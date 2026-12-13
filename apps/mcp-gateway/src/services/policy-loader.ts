import { db } from "@repo/db";

export type LoadedSecurityRule = {
  id: string;
  name: string;
  ruleType: string;
  action: "ALLOW" | "BLOCK" | "REQUIRE_APPROVAL";
  conditions: Record<string, unknown>;
  priority: number;
};

export type LoadedPolicy = {
  policyId: string;
  policyName: string;
  versionId: string;
  version: number;
  rules: LoadedSecurityRule[];
};

export type PolicyLoadResult = {
  workspaceId: string;
  targetId: string;
  policies: LoadedPolicy[];
};

type LoadPoliciesInput = {
  workspaceId: string;
  targetId: string;
};

export async function loadPoliciesForTarget({
  workspaceId,
  targetId,
}: LoadPoliciesInput): Promise<PolicyLoadResult> {
  // 1. Verify that the target belongs to this workspace.
  const target = await db.orm.public.Target
    .where({ id: targetId })
    .where({ workspaceId })
    .first();

  if (!target) {
    throw new Error("Target not found in this workspace");
  }

  // 2. Find enabled policy assignments for this target.
  const assignments = await db.orm.public.TargetPolicy
    .where({ targetId: target.id })
    .where({ enabled: true })
    .include("policy")
    .all();

  const loadedPolicies: LoadedPolicy[] = [];

  for (const assignment of assignments) {
    const policy = assignment.policy;

    // 3. Only use active policies.
    if (!policy || policy.status !== "ACTIVE") {
      continue;
    }

    // 4. Find the published version.
    const publishedVersion = await db.orm.public.PolicyVersion
      .where({ policyId: policy.id })
      .where((version) => version.status.eq("PUBLISHED"))
      .orderBy((version) => version.version.desc())
      .first();

    if (!publishedVersion) {
      continue;
    }

    // 5. Load enabled rules from that published version.
    const rules = await db.orm.public.SecurityRule
      .where({ policyVersionId: publishedVersion.id })
      .where({ enabled: true })
      .orderBy((rule) => rule.priority.asc())
      .all();

    // 6. Normalize the database records.
    loadedPolicies.push({
      policyId: policy.id,
      policyName: policy.name,
      versionId: publishedVersion.id,
      version: publishedVersion.version,
      rules: rules.map((rule) => ({
        id: rule.id,
        name: rule.name,
        ruleType: rule.ruleType,
        action: rule.action,
        conditions: rule.conditions as Record<string, unknown>,
        priority: rule.priority,
      })),
    });
  }

  return {
    workspaceId,
    targetId,
    policies: loadedPolicies,
  };
}
