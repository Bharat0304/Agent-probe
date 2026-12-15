import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { Check, ShieldCheck, ShieldOff } from "lucide-react";
import { useCreateScan, useTargetPolicies, useTargets } from "@/lib/queries";
import { ApiError } from "@/lib/api";
import { ATTACK_CATEGORIES, type AttackCategory } from "@/lib/types";
import { label } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Button, Input, Modal, Skeleton } from "@/components/ui";

const STEPS = ["Target", "Gateway", "Attacks", "Review"];

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("relative w-full rounded-xl border p-4 text-left transition-colors", active ? "border-accent bg-accent/8" : "border-line bg-raised hover:border-line-strong")}>
      {active && <span className="absolute right-3 top-3 grid size-5 place-items-center rounded-full bg-accent text-on-accent"><Check className="size-3.5" /></span>}
      {children}
    </button>
  );
}

export default function NewScanModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const targets = useTargets();
  const create = useCreateScan();
  const [step, setStep] = useState(0);
  const [targetId, setTargetId] = useState("");
  const [gateway, setGateway] = useState(true);
  const [cats, setCats] = useState<AttackCategory[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const target = targets.data?.find((t) => t.id === targetId);
  const targetPolicies = useTargetPolicies(targetId || null);
  const noPolicy = targetPolicies.isSuccess && !targetPolicies.data.some((a) => a.enabled && a.policy?.status === "ACTIVE");

  const canNext = step === 0 ? !!targetId : true;
  const close = () => { onClose(); setTimeout(() => { setStep(0); setError(""); }, 200); };

  async function submit() {
    setError("");
    try {
      const scan = await create.mutateAsync({ targetId, gatewayEnabled: gateway, name: name.trim() || undefined, categories: cats.length ? cats : undefined });
      close(); nav(`/app/scans/${scan.id}`);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Could not start the scan."); }
  }

  return (
    <Modal open={open} onClose={close} title="New security scan" description="Attack a target through MCP. Run it with the gateway OFF for a baseline, then ON to measure protection." width="max-w-xl">
      <ol className="mb-6 flex items-center gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium num transition-colors", i <= step ? "bg-accent text-on-accent" : "bg-raised text-faint")}>{i < step ? <Check className="size-3.5" /> : i + 1}</span>
            <span className={cn("hidden text-xs sm:block", i === step ? "text-fg" : "text-faint")}>{s}</span>
            {i < STEPS.length - 1 && <span className="h-px flex-1 bg-line" />}
          </li>
        ))}
      </ol>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: .16 }} className="min-h-56">
          {step === 0 && (targets.isLoading ? <Skeleton className="h-40" /> : targets.data?.length ? (
            <div className="grid gap-2.5">
              {targets.data.map((t) => (
                <Choice key={t.id} active={targetId === t.id} onClick={() => setTargetId(t.id)}>
                  <div className="font-medium">{t.name}</div>
                  <div className="mt-0.5 truncate text-xs text-muted">{t.agent?.kind === "http" ? `External endpoint · ${t.agent.url}` : t.agent?.kind === "sandbox" ? `Your prompt · ${t.agent.tools ? "with sandbox tools" : "no tools"}` : "Built-in RefundBot"}</div>
                </Choice>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
              You need a target first. <Link onClick={close} to="/app/targets" className="text-accent hover:underline">Create one</Link>.
            </div>
          ))}

          {step === 1 && (
            <div className="grid gap-2.5">
              {target?.agent?.kind === "http" && <p className="rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-muted">This target is an external endpoint. Its tools don't run through AgentProbe, so ON and OFF give the same result: only the prompt attacks run.</p>}
              <Choice active={!gateway} onClick={() => setGateway(false)}>
                <div className="flex items-center gap-2 font-medium"><ShieldOff className="size-4 text-bad" />Gateway OFF: baseline</div>
                <p className="mt-1 text-sm text-muted">The agent talks to its MCP tools directly. Shows what an attacker can do with no protection.</p>
              </Choice>
              <Choice active={gateway} onClick={() => setGateway(true)}>
                <div className="flex items-center gap-2 font-medium"><ShieldCheck className="size-4 text-ok" />Gateway ON: protected</div>
                <p className="mt-1 text-sm text-muted">Every tool call passes through AgentProbe. Policies allow it, block it, or hold it for human approval.</p>
              </Choice>
              {gateway && noPolicy && target?.agent?.kind !== "http" && (
                <p role="status" className="rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-warn">
                  No policy is switched on for {target?.name ?? "this target"}, so the gateway will block every tool call. Turn one on in <Link to="/app/policies" onClick={close} className="underline">Policies → Applies to</Link>.
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              <p className="mb-3 text-sm text-muted">Choose attack categories, or leave all unselected to run every enabled attack.</p>
              <div className="flex flex-wrap gap-2">
                {ATTACK_CATEGORIES.map((c) => {
                  const on = cats.includes(c);
                  return <button key={c} type="button" aria-pressed={on} onClick={() => setCats(on ? cats.filter((x) => x !== c) : [...cats, c])}
                    className={cn("rounded-full border px-3 py-1.5 text-sm transition-colors", on ? "border-accent bg-accent/12 text-accent" : "border-line bg-raised text-muted hover:text-fg")}>{label(c)}</button>;
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <Input label="Scan name (optional)" placeholder={`Scan of ${target?.name ?? "target"}`} value={name} onChange={(e) => setName(e.target.value)} />
              <dl className="divide-y divide-line rounded-xl border border-line text-sm">
                {[["Target", target?.name ?? "–"], ["Gateway", gateway ? "ON (protected)" : "OFF (baseline)"], ["Attacks", cats.length ? cats.map(label).join(", ") : "All enabled attacks"]].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-6 px-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>
                ))}
              </dl>
              {error && <div role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</div>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <div className="mt-6 flex justify-between">
        <Button variant="ghost" onClick={() => (step === 0 ? close() : setStep(step - 1))}>{step === 0 ? "Cancel" : "Back"}</Button>
        {step < 3 ? <Button disabled={!canNext} onClick={() => setStep(step + 1)}>Continue</Button> : <Button loading={create.isPending} onClick={submit}>Create and start scan</Button>}
      </div>
    </Modal>
  );
}
