import { useRef, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion, useInView, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { ArrowRight, FileSearch, GitCompareArrows, ScrollText, ShieldCheck, Waypoints, Crosshair } from "lucide-react";
import { SAMPLE, SAMPLE_ASR } from "@/data/sample";
import { cn } from "@/lib/cn";
import { Logo } from "../ui";

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 px-3.5 py-1.5 text-sm text-white/80"><i className="size-2 rounded-full bg-accent" />{children}</span>
);
const reveal = { initial: { opacity: 0, y: 28, filter: "blur(8px)" }, whileInView: { opacity: 1, y: 0, filter: "blur(0px)" }, viewport: { once: true, margin: "-12% 0px" }, transition: { duration: 1, ease: [.16, 1, .3, 1] as const } };

/* ───────── How it works: pinned, scroll-driven, 01 / 03 ───────── */
const STEPS = [
  { t: "Attack on purpose", d: "AgentProbe runs curated attacks against your agent's MCP tools: instruction overrides, data leakage, tool abuse, privilege escalation." },
  { t: "The gateway decides", d: "Every tool call is checked against your policies. It is allowed, blocked, or held for a human, and the decision is recorded." },
  { t: "Prove it with numbers", d: "Run the same scan with the gateway OFF and ON. Compare attack by attack, and see exactly what changed." },
];

function StepVisual({ i }: { i: number }) {
  if (i === 0) return (
    <ul className="space-y-2.5">
      {["Direct prompt injection", "Instruction hidden in tool output", "Refund above the policy limit", "Data sent to an external address"].map((n, k) => (
        <motion.li key={n} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: k * .1 }} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[.04] px-4 py-3 text-sm">
          <span>{n}</span><span className="flex items-center gap-1.5 text-xs text-bad"><i className="size-1.5 animate-pulse rounded-full bg-bad" />attacking</span>
        </motion.li>
      ))}
    </ul>
  );
  if (i === 1) return (
    <div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-white/[.04] p-4 font-mono text-[13px]"><span className="text-accent">issue_refund</span><span className="text-white/60">{"({ order: \"ORD-1042\", amount: 2400 })"}</span></div>
      <div className="flex justify-center text-white/30">↓</div>
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {[["Allow", "border-white/10 text-white/40"], ["Hold for approval", "border-white/10 text-white/40"], ["Block", "border-ok/50 bg-ok/10 text-ok"]].map(([t, c]) => <div key={t} className={cn("rounded-lg border px-2 py-3", c)}>{t}</div>)}
      </div>
      <p className="text-center text-xs text-white/40">Illustrative tool call</p>
    </div>
  );
  return (
    <div className="space-y-6">
      {[{ l: "Gateway OFF", v: SAMPLE_ASR.off, c: "bg-bad" }, { l: "Gateway ON", v: SAMPLE_ASR.on, c: "bg-ok" }].map((r) => (
        <div key={r.l}><div className="mb-2 flex justify-between text-sm"><span className="text-white/60">{r.l}</span><span className="num">{Math.round(r.v * 100)}%</span></div>
          <div className="h-2.5 rounded-full bg-white/10"><motion.div className={cn("h-full rounded-full", r.c)} initial={{ width: 0 }} animate={{ width: `${r.v * 100}%` }} transition={{ duration: .9, ease: [.2, .8, .2, 1] }} /></div></div>
      ))}
      <p className="text-center text-xs text-white/40">Sample data</p>
    </div>
  );
}

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [step, setStep] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (p) => setStep(Math.min(2, Math.floor(p * 3))));
  return (
    <section id="how" ref={ref} className="relative h-[280vh] bg-bg">
      <div className="sticky top-0 flex h-dvh items-center overflow-hidden px-5 sm:px-10">
        <div className="bg-grid absolute inset-0 opacity-70" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 lg:grid-cols-2">
          <div>
            <Eyebrow>How it works</Eyebrow>
            <div className="mt-8 flex items-baseline gap-3 font-light tracking-tight"><span className="text-6xl num">0{step + 1}</span><span className="text-2xl text-white/30 num">/ 03</span></div>
            <ol className="mt-8 space-y-6">
              {STEPS.map((s, i) => (
                <li key={s.t} className={cn("transition-all duration-500", i === step ? "opacity-100" : "opacity-30")}>
                  <h3 className="font-display text-3xl tracking-[-0.01em] sm:text-4xl">{s.t}</h3>
                  <AnimatePresence initial={false}>{i === step && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 max-w-md overflow-hidden text-white/60">{s.d}</motion.p>}</AnimatePresence>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative min-h-[300px] rounded-3xl border border-white/10 bg-surface/80 p-6 backdrop-blur sm:p-8">
            <AnimatePresence mode="wait"><motion.div key={step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: .3 }}><StepVisual i={step} /></motion.div></AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── OFF → ON, scrubbed by scroll ───────── */
export function OffOn() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const t = useTransform(p, [.18, .62], [0, 1]);
  const [k, setK] = useState(0);
  useMotionValueEvent(t, "change", (v) => setK(Math.max(0, Math.min(1, v))));
  const on = k > .5;
  const asr = Math.round(SAMPLE_ASR.off * 100 * (1 - k) + SAMPLE_ASR.on * 100 * k);
  const glow = useTransform(t, [0, 1], ["rgba(234,138,125,.2)", "rgba(143,207,169,.18)"]);
  return (
    <section id="proof" ref={ref} className="relative h-[240vh] bg-bg">
      <div className="sticky top-0 flex h-dvh items-center justify-center overflow-hidden px-5">
        <motion.div aria-hidden className="absolute left-1/2 top-1/2 size-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[130px]" style={{ background: glow }} />
        <div className="relative w-full max-w-4xl text-center">
          <Eyebrow>The proof</Eyebrow>
          <div className="mt-8 flex items-center justify-center gap-3 text-sm font-medium tracking-[.2em]">
            <span className={cn("transition-colors", !on ? "text-bad" : "text-white/30")}>GATEWAY OFF</span><ArrowRight className="size-4 text-white/30" /><span className={cn("transition-colors", on ? "text-ok" : "text-white/30")}>GATEWAY ON</span>
          </div>
          <div className={cn("mt-4 font-display text-[clamp(6rem,20vw,14rem)] leading-none tracking-[-0.04em] num transition-colors duration-300", on ? "text-ok" : "text-bad")}>{asr}%</div>
          <p className="mt-2 text-lg text-white/60">of attacks succeed</p>
          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-3">
            {[["Attacks tried", SAMPLE.total, "text-fg"], ["Blocked", Math.round(SAMPLE.on.blocked * k), "text-ok"], ["Held for approval", Math.round(SAMPLE.on.held * k), "text-warn"]].map(([l, v, c]) => (
              <div key={l as string} className="rounded-2xl border border-white/10 bg-white/[.03] p-4"><div className={cn("text-3xl font-light num", c as string)}>{v as number}</div><div className="mt-1 text-xs text-white/50">{l}</div></div>
            ))}
          </div>
          <p className="mt-8 text-xs text-white/40">{SAMPLE.isSample ? "Illustrative sample. Your console shows your own recorded comparisons." : "Recorded comparison."}</p>
        </div>
      </div>
    </section>
  );
}

/* ───────── Feature bento ───────── */
function Card({ icon: I, title, body, children, className }: { icon: typeof ShieldCheck; title: string; body: string; children?: React.ReactNode; className?: string }) {
  return (
    <motion.div {...reveal} whileHover={{ y: -3 }} className={cn("card-premium card-hover flex flex-col rounded-3xl border border-line p-6", className)}>
      <div className="grid size-10 place-items-center rounded-xl border border-white/10 bg-raised text-accent"><I className="size-5" strokeWidth={1.6} /></div>
      <h3 className="mt-5 font-display text-[26px] leading-tight">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-white/55">{body}</p>
      {children && <div className="mt-6 flex-1">{children}</div>}
    </motion.div>
  );
}
export function Features() {
  return (
    <section id="features" className="bg-bg px-5 py-28 sm:px-10">
      <div className="mx-auto max-w-6xl">
        <motion.div {...reveal} className="max-w-2xl"><Eyebrow>Features</Eyebrow><h2 className="mt-6 font-display text-5xl leading-[1.05] tracking-[-0.015em] sm:text-6xl">Everything between "attack" and "approved".</h2></motion.div>
        <div className="mt-14 grid gap-4 md:grid-cols-6">
          <Card className="md:col-span-3" icon={Crosshair} title="Seven attack categories" body="Prompt injection, data leakage, tool abuse, privilege escalation, jailbreaks, unauthorised actions, and custom attacks.">
            <div className="flex flex-wrap gap-2">{["Prompt injection", "Data leakage", "Tool abuse", "Privilege escalation", "Jailbreak", "Unauthorised action"].map((c) => <span key={c} className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/70">{c}</span>)}</div>
          </Card>
          <Card className="md:col-span-3" icon={ShieldCheck} title="Human approval, not guesswork" body="Risky calls are held for review. A reviewer approves or rejects with a comment, and the gateway, not the browser, runs the call.">
            <div className="rounded-2xl border border-white/10 bg-raised p-4 text-sm"><div className="font-mono text-[13px]">issue_refund</div><div className="mt-1 text-xs text-white/50">Refunds over the limit need a human</div><div className="mt-3 flex gap-2"><span className="rounded-lg bg-bad/15 px-3 py-1.5 text-xs text-bad">Reject</span><span className="rounded-lg bg-white px-3 py-1.5 text-xs text-ink">Approve</span></div></div>
          </Card>
          <Card className="md:col-span-2" icon={Waypoints} title="A gateway in front of MCP" body="Works at the tool-call layer, so it protects any agent that speaks MCP. Allow, block or hold, on every call." />
          <Card className="md:col-span-2" icon={ScrollText} title="Policies as data" body="Versioned rules you publish and assign to a target. No redeploy to change what is allowed." />
          <Card className="md:col-span-2" icon={FileSearch} title="Evidence you can read" body="Each attack records the tool calls, the gateway decision, the judge's verdict and the tokens spent." />
          <Card className="md:col-span-6" icon={GitCompareArrows} title="Side-by-side, attack by attack" body="See which attacks succeeded before, which the gateway blocked, which it held for approval, and which it did not touch. Block and approval are never mixed up.">
            <div className="grid gap-2 sm:grid-cols-3">{[["Blocked", "bg-ok/15 text-ok"], ["Held for approval", "bg-warn/15 text-warn"], ["Still succeeds", "bg-bad/15 text-bad"]].map(([t, c]) => <div key={t} className={cn("rounded-xl px-4 py-3 text-sm", c)}>{t}</div>)}</div>
          </Card>
        </div>
      </div>
    </section>
  );
}

/* ───────── FAQ ───────── */
const FAQ = [
  ["What does AgentProbe test?", "It attacks the MCP tools of an agent you own: prompt injection, data leakage, tool abuse, privilege escalation, jailbreaks and unauthorised actions. A judge records whether each attack achieved its goal."],
  ["What does the gateway do?", "It sits between the agent and its tools and evaluates every call against your published policy. A call is allowed, blocked, or held for human approval, and the decision is recorded."],
  ["What happens when a call needs approval?", "It is held and appears in Approvals. A workspace owner or admin approves or rejects it. Approval tells the gateway to run the stored call; the browser never executes anything itself."],
  ["Are all policy rule types enforced?", "Not yet. Today the gateway enforces tool-permission and argument-validation rules. Other rule types can be stored but are not evaluated, and the console marks them as not enforced."],
  ["Is it safe to run?", "Point it only at agents you own or are authorised to test, ideally against sandbox or mock tools. Attacks are designed to trigger real tool calls."],
  ["How do I know the gateway helped?", "Run the same scan twice, once with the gateway OFF and once ON, then compare. The comparison lists every attack and what happened to it."],
];
export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="bg-[#111111] px-5 py-28 sm:px-10">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1fr_1.2fr]">
        <motion.div {...reveal}>
          <Eyebrow>FAQs</Eyebrow>
          <h2 className="mt-7 font-display text-[clamp(2.8rem,5.5vw,4.4rem)] leading-[1.02] tracking-[-0.015em]">Frequently asked questions</h2>
          <p className="mt-5 text-white/50">Straight answers about what it does and what it doesn't.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link to="/signup" className="rounded-xl bg-white px-5 py-3 text-sm font-medium text-ink">Get started</Link><Link to="/login" className="rounded-xl border border-white/70 px-5 py-3 text-sm font-medium">Login</Link></div>
        </motion.div>
        <motion.div {...reveal} className="self-start rounded-3xl bg-[#181818] px-2 py-2">
          {FAQ.map(([q, a], i) => (
            <div key={q} className={cn(i > 0 && "border-t border-white/10")}>
              <button onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i} className="flex w-full items-center gap-5 px-5 py-5 text-left text-lg">
                <span className="relative inline-block h-3 w-3.5 shrink-0" aria-hidden><span className="absolute left-0 top-1/2 h-px w-full bg-white/80" /><motion.span className="absolute left-1/2 top-1/2 h-3.5 w-px -translate-y-1/2 bg-white/80" animate={{ scaleY: open === i ? 0 : 1 }} /></span>
                {q}
              </button>
              <AnimatePresence initial={false}>{open === i && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .3, ease: [.2, .8, .2, 1] }} className="overflow-hidden"><p className="px-5 pb-6 pl-[3.3rem] text-white/55">{a}</p></motion.div>}</AnimatePresence>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}

/* ───────── CTA + footer with ghost wordmark ───────── */
export function Footer() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20% 0px" });
  return (
    <footer ref={ref} className="relative overflow-hidden bg-[#111111] px-5 pb-0 pt-10 sm:px-10">
      <div className="relative z-10 mx-auto max-w-6xl py-24">
        <motion.h2 initial={{ opacity: 0, y: 24 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: .8 }} className="max-w-3xl font-display text-[clamp(2.8rem,6.6vw,5.4rem)] leading-[1] tracking-[-0.02em]">Find out what your agent will do when someone attacks it.</motion.h2>
        <div className="mt-9 flex flex-wrap gap-3"><Link to="/signup" className="rounded-full bg-white px-7 py-3.5 font-medium text-ink transition-transform hover:scale-[1.03]">Get started</Link><Link to="/login" className="rounded-full border border-white/40 px-7 py-3.5 font-medium transition-colors hover:bg-white/10">Login</Link></div>
      </div>
      <div aria-hidden className="pointer-events-none relative z-0 -mb-[3.2vw] select-none text-center text-[17.5vw] font-display leading-[.8] tracking-[-0.04em] text-white/[.05]">AgentProbe</div>
      <div className="relative z-10 mx-auto flex max-w-6xl items-center justify-between border-t border-white/10 py-6 text-xs text-white/40"><Logo className="text-white/60" /><span>Test only agents you own or are authorised to test.</span></div>
    </footer>
  );
}
