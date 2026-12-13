import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, Counter } from "./ui";
import { cn } from "@/lib/cn";

export function MetricCard({ icon, label, value, format, hint, tone }: { icon: ReactNode; label: string; value: number | null; format?: (n: number) => string; hint?: string; tone?: "ok" | "bad" | "warn" }) {
  return (
    <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 300, damping: 24 }} className="h-full">
      <Card className="card-hover group relative h-full overflow-hidden p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-[.16em] text-faint">{label}</span>
          <span className="grid size-8 place-items-center rounded-full border border-line bg-raised/70 text-muted transition-colors duration-500 group-hover:text-fg">{icon}</span>
        </div>
        <div className={cn("mt-5 font-display text-[46px] leading-none tracking-[-0.02em] num", tone === "ok" && "text-ok", tone === "bad" && "text-bad", tone === "warn" && "text-warn", !tone && "text-fg")}>
          {value == null ? "–" : <Counter to={value} format={format} />}
        </div>
        {hint && <div className="mt-3 truncate text-[12px] text-faint">{hint}</div>}
      </Card>
    </motion.div>
  );
}

export function Section({ title, description, actions, children, className }: { title: string; description?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("p-6", className)}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div><h2 className="font-display text-[24px] leading-tight">{title}</h2>{description && <p className="mt-1 text-[13px] text-muted">{description}</p>}</div>
        {actions}
      </div>
      {children}
    </Card>
  );
}

/** Horizontal bar that grows from 0 when it enters the viewport. */
export function StatBar({ ratio, tone, className }: { ratio: number; tone: "ok" | "bad" | "warn" | "accent"; className?: string }) {
  const c = { ok: "bg-ok", bad: "bg-bad", warn: "bg-warn", accent: "bg-accent" }[tone];
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-raised", className)}>
      <motion.div className={cn("h-full rounded-full", c)} initial={{ width: 0 }} whileInView={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1.4, ease: [.16, 1, .3, 1] }} />
    </div>
  );
}

export interface OutcomeRow { name: string; full?: string; succeeded: number; blocked: number; approval: number; other: number }
const SERIES = [
  { key: "succeeded", name: "Attack succeeded", color: "var(--color-bad)" },
  { key: "approval", name: "Held for approval", color: "var(--color-warn)" },
  { key: "blocked", name: "Blocked", color: "var(--color-ok)" },
  { key: "other", name: "No effect / error", color: "var(--color-line-strong)" },
] as const;

function ChartTip({ active, payload, label }: { active?: boolean; payload?: { dataKey: string; value: number; payload?: OutcomeRow }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-48 rounded-[12px] border border-line bg-surface/95 px-3.5 py-2.5 text-xs shadow-lg backdrop-blur">
      <div className="mb-1.5 font-medium">{payload[0]?.payload?.full ?? label}</div>
      {SERIES.map((s) => { const p = payload.find((x) => x.dataKey === s.key); return p ? (
        <div key={s.key} className="flex items-center justify-between gap-6 text-muted"><span className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: s.color }} />{s.name}</span><span className="num text-fg">{p.value}</span></div>
      ) : null; })}
    </div>
  );
}

export function OutcomeChart({ rows, height = 260 }: { rows: OutcomeRow[]; height?: number }) {
  return (
    <div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, left: -18, bottom: 0 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="2 6" />
            <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: "var(--color-muted)", fontSize: 11.5 }} dy={6} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--color-faint)", fontSize: 11.5 }} />
            <Tooltip cursor={{ fill: "var(--color-raised)", radius: 8 }} content={<ChartTip />} />
            {SERIES.map((s, i) => <Bar key={s.key} dataKey={s.key} stackId="a" fill={s.color} fillOpacity={.88} maxBarSize={44} radius={i === SERIES.length - 1 ? [8, 8, 0, 0] : 0} animationDuration={1100} animationEasing="ease-out" />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        {SERIES.map((s) => <span key={s.key} className="flex items-center gap-1.5"><i className="size-2 rounded-sm" style={{ background: s.color }} />{s.name}</span>)}
      </div>
    </div>
  );
}
