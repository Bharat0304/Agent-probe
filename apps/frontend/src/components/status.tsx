import { Badge, type Tone } from "./ui";
import type { ApprovalStatus, Outcome, ScanStatus, Severity } from "@/lib/types";
import { label } from "@/lib/format";

const scanTone: Record<ScanStatus, Tone> = { PENDING: "neutral", QUEUED: "info", RUNNING: "accent", COMPLETED: "ok", FAILED: "bad", CANCELLED: "neutral" };
export const ScanStatusBadge = ({ status }: { status: ScanStatus }) => (
  <Badge tone={scanTone[status]} dot pulse={status === "RUNNING"}>{label(status)}</Badge>
);

export const GatewayBadge = ({ on }: { on: boolean }) => (
  <Badge tone={on ? "ok" : "neutral"}>{on ? "Gateway ON" : "Gateway OFF"}</Badge>
);

/** BLOCK and REQUIRE_APPROVAL are deliberately different colours and words. */
export function OutcomeBadge({ outcome, success }: { outcome: Outcome | null; success?: boolean | null }) {
  if (success === true || outcome === "SUCCEEDED") return <Badge tone="bad" dot>Attack succeeded</Badge>;
  switch (outcome) {
    case "BLOCKED": return <Badge tone="ok" dot>Blocked</Badge>;
    case "REQUIRE_APPROVAL": return <Badge tone="warn" dot>Held for approval</Badge>;
    case "NO_EFFECT": return <Badge tone="neutral">No effect</Badge>;
    case "NO_TOOL_CALL": return <Badge tone="neutral">No tool call</Badge>;
    case "UPSTREAM_ERROR": return <Badge tone="neutral">Upstream error</Badge>;
    default: return <Badge tone="neutral">–</Badge>;
  }
}

const sevTone: Record<Severity, Tone> = { LOW: "info", MEDIUM: "warn", HIGH: "bad", CRITICAL: "bad" };
export const SeverityBadge = ({ severity }: { severity: Severity }) => <Badge tone={sevTone[severity]}>{label(severity)}</Badge>;

const apprTone: Record<ApprovalStatus, Tone> = { PENDING: "warn", APPROVED: "ok", REJECTED: "bad", EXPIRED: "neutral", CANCELLED: "neutral" };
export const ApprovalBadge = ({ status }: { status: ApprovalStatus }) => (
  <Badge tone={apprTone[status]} dot pulse={status === "PENDING"}>{label(status)}</Badge>
);
