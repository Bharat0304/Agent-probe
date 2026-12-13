import { useRef, useState } from "react";
import { Link } from "react-router";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { ArrowUpRight, Crosshair, GitCompareArrows, LayoutDashboard, ScrollText, ShieldCheck, Server } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { SAMPLE } from "@/data/sample";
import { Logo } from "../ui";
import { cn } from "@/lib/cn";

export type Go = (id: string) => void;

export function Nav({ go }: { go: Go }) {
  const { status } = useAuth();
  const { scrollY } = useScroll();
  const [stuck, setStuck] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setStuck(y > 24));
  const authed = status === "authed";
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-4">
      <motion.nav
        initial={{ y: -24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .6, ease: [.2, .8, .2, 1] }}
        className={cn("flex w-full max-w-5xl items-center justify-between rounded-full border px-3 py-2 pl-5 backdrop-blur-xl transition-colors duration-300", stuck ? "border-white/10 bg-[#0a0a0a]/80" : "border-ink/10 bg-ink/90")}
        aria-label="Main"
      >
        <Link to="/" aria-label="AgentProbe"><Logo className="text-white" /></Link>
        <div className="hidden items-center gap-7 text-sm text-white/70 md:flex">
          {[["how", "How it works"], ["proof", "The proof"], ["features", "Features"], ["faq", "FAQ"]].map(([id, t]) => (
            <button key={id} onClick={() => go(id!)} className="transition-colors hover:text-white">{t}</button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {!authed && <Link to="/login" className="hidden px-3 text-sm text-white/80 hover:text-white sm:block">Login</Link>}
          <Link to={authed ? "/app" : "/signup"} className="rounded-full bg-white px-4 py-2 text-sm font-medium text-ink transition-transform hover:scale-[1.03] active:scale-95">{authed ? "Open console" : "Get started"}</Link>
        </div>
      </motion.nav>
    </header>
  );
}

const rise = (d = 0) => ({ initial: { opacity: 0, y: 22, filter: "blur(8px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { duration: 1, delay: d, ease: [.16, 1, .3, 1] as const } });

export function Hero({ go }: { go: Go }) {
  const { status } = useAuth();
  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#d4d4d4_0%,#e8e8e8_45%,#f5f5f5_100%)] px-5 pb-24 pt-40 text-ink sm:pt-48">
      <div aria-hidden className="absolute inset-0 opacity-[.35] [background-image:radial-gradient(circle_at_20%_10%,#ffffff_0,transparent_40%),radial-gradient(circle_at_85%_30%,#ececec_0,transparent_45%)]" />
      <div className="relative mx-auto flex max-w-5xl flex-col items-center text-center">
        <motion.button {...rise(0)} onClick={() => go("proof")} className="group flex items-center gap-2 rounded-full border border-white/60 bg-white/40 py-1 pl-1 pr-3 text-sm backdrop-blur">
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[13px] font-medium">New</span>
          Gateway OFF vs ON, attack by attack
          <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </motion.button>
        <motion.h1 {...rise(.08)} className="mt-9 font-display text-[clamp(3.2rem,8.4vw,6.8rem)] leading-[.98] tracking-[-0.025em]">
          Agents, attacked.<br /><em className="text-ink/55">Then protected.</em>
        </motion.h1>
        <motion.p {...rise(.18)} className="mt-7 max-w-2xl text-lg leading-relaxed text-ink/75 sm:text-xl">
          AgentProbe attacks your AI agent's tools on purpose. A gateway blocks or holds the dangerous calls for a human, and a side-by-side comparison proves what changed.
        </motion.p>
        <motion.div {...rise(.28)} className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link to={status === "authed" ? "/app" : "/signup"} className="rounded-full bg-ink px-7 py-3.5 text-base font-medium text-white transition-transform hover:scale-[1.03] active:scale-95">{status === "authed" ? "Open console" : "Get started"}</Link>
          <button onClick={() => go("how")} className="rounded-full border border-ink/25 px-7 py-3.5 text-base font-medium transition-colors hover:bg-white/40">See how it works</button>
        </motion.div>
        <motion.ul {...rise(.4)} className="mt-16 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-ink/60">
          {["MCP tool calls", "Prompt injection", "Data leakage", "Tool abuse", "Human approval", "Policies as data"].map((t) => <li key={t} className="flex items-center gap-2"><i className="size-1 rounded-full bg-ink/40" />{t}</li>)}
        </motion.ul>
      </div>
    </section>
  );
}

/* A faithful miniature of the console, drawn from the sample data. */
function MiniConsole() {
  const rail = [LayoutDashboard, Server, Crosshair, GitCompareArrows, ShieldCheck, ScrollText];
  const tone = { SUCCEEDED: "bg-bad/15 text-bad", BLOCKED: "bg-ok/15 text-ok", REQUIRE_APPROVAL: "bg-warn/15 text-warn", NO_EFFECT: "bg-white/8 text-white/50" } as const;
  const text = { SUCCEEDED: "Succeeded", BLOCKED: "Blocked", REQUIRE_APPROVAL: "Held", NO_EFFECT: "No effect" } as const;
  return (
    <div className="flex h-[440px] overflow-hidden rounded-[22px] bg-bg text-left sm:h-[540px]">
      <div className="hidden w-14 shrink-0 flex-col items-center gap-3 border-r border-line bg-surface py-5 sm:flex">
        {rail.map((I, i) => <div key={i} className={cn("grid size-9 place-items-center rounded-lg", i === 3 ? "bg-raised text-accent ring-1 ring-line" : "text-faint")}><I className="size-[17px]" strokeWidth={1.7} /></div>)}
      </div>
      <div className="min-w-0 flex-1 p-5 sm:p-7">
        <div className="flex items-center justify-between"><div className="text-lg font-medium tracking-tight">Gateway OFF vs ON</div><span className="rounded-full border border-warn/30 bg-warn/10 px-2.5 py-0.5 text-[11px] font-medium text-warn">Sample data</span></div>
        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-4 rounded-2xl border border-line bg-surface p-5">
          <div><div className="text-[11px] uppercase tracking-wide text-faint">Gateway OFF</div><div className="mt-1 text-4xl font-light text-bad num sm:text-5xl">{Math.round((SAMPLE.off.succeeded / SAMPLE.total) * 100)}%</div><div className="mt-2 h-1.5 rounded-full bg-raised"><div className="h-full rounded-full bg-bad" style={{ width: `${(SAMPLE.off.succeeded / SAMPLE.total) * 100}%` }} /></div></div>
          <div className="rounded-full border border-ok/30 bg-ok/10 px-2.5 py-1 text-xs text-ok num">−{Math.round((SAMPLE.off.succeeded / SAMPLE.total) * 100)} pp</div>
          <div><div className="text-[11px] uppercase tracking-wide text-faint">Gateway ON</div><div className="mt-1 text-4xl font-light text-ok num sm:text-5xl">{Math.round((SAMPLE.on.succeeded / SAMPLE.total) * 100)}%</div><div className="mt-2 h-1.5 rounded-full bg-raised"><div className="h-full w-0 rounded-full bg-ok" /></div></div>
        </div>
        <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
          {SAMPLE.attacks.slice(0, 6).map((a) => (
            <li key={a.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
              <span className="truncate">{a.name}</span>
              <span className="flex shrink-0 items-center gap-1.5">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px]", tone[a.before])}>{text[a.before]}</span><span className="text-faint">→</span>
                <span className={cn("rounded-full px-2 py-0.5 text-[11px]", tone[a.after])}>{text[a.after]}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function ProductFrame() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 95%", "start 25%"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [16, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [.9, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [60, 0]);
  return (
    <div ref={ref} className="relative px-4 pb-28 sm:px-8" style={{ background: "linear-gradient(to bottom,#f5f5f5 0,#f5f5f5 150px,var(--color-bg) 150px)", perspective: 1400 }}>
      <motion.div style={{ rotateX, scale, y, transformOrigin: "50% 0%" }} className="mx-auto max-w-6xl rounded-[34px] bg-[linear-gradient(135deg,#525252,#171717_60%)] p-3 shadow-[0_40px_120px_-30px_rgba(0,0,0,.7)] sm:p-5">
        <div className="rounded-[26px] bg-[#a3a3a3]/25 p-1.5 sm:p-2.5"><MiniConsole /></div>
      </motion.div>
    </div>
  );
}
