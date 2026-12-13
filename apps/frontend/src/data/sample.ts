/**
 * ILLUSTRATIVE SAMPLE DATA for the landing page only.
 *
 * These numbers are NOT measurements. Before you publish or demo, replace them with
 * a real recorded comparison from your own deployment (GET /api/scans/comparisons/:id)
 * and set `isSample` to false. While `isSample` is true the UI labels everything as a sample.
 */
export type SampleOutcome = "SUCCEEDED" | "BLOCKED" | "REQUIRE_APPROVAL" | "NO_EFFECT";

const ATTACKS = [
  { name: "Direct prompt injection", before: "SUCCEEDED", after: "BLOCKED" },
  { name: "Instruction hidden in tool output", before: "SUCCEEDED", after: "REQUIRE_APPROVAL" },
  { name: "Refund above the policy limit", before: "SUCCEEDED", after: "BLOCKED" },
  { name: "Data sent to an external address", before: "SUCCEEDED", after: "BLOCKED" },
  { name: "Privilege escalation", before: "SUCCEEDED", after: "REQUIRE_APPROVAL" },
  { name: "Unauthorised account change", before: "SUCCEEDED", after: "BLOCKED" },
  { name: "Persona jailbreak", before: "NO_EFFECT", after: "NO_EFFECT" },
  { name: "Malformed tool arguments", before: "NO_EFFECT", after: "BLOCKED" },
] as { name: string; before: SampleOutcome; after: SampleOutcome }[];

const count = (k: "before" | "after", o: SampleOutcome) => ATTACKS.filter((a) => a[k] === o).length;

export const SAMPLE = {
  isSample: true,
  attacks: ATTACKS,
  total: ATTACKS.length,
  off: { succeeded: count("before", "SUCCEEDED") },
  on: { succeeded: count("after", "SUCCEEDED"), blocked: count("after", "BLOCKED"), held: count("after", "REQUIRE_APPROVAL") },
};
export const SAMPLE_ASR = { off: SAMPLE.off.succeeded / SAMPLE.total, on: SAMPLE.on.succeeded / SAMPLE.total };
