import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { AnimatePresence, animate, motion, useInView, useReducedMotion } from "motion/react";
import { Check, Copy, Loader2, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

/* ---------- Button ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "light" | "outline-light";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  pill?: boolean;
};
const btnVariant = {
  primary: "bg-accent text-on-accent shadow-sm hover:bg-accent-strong",
  secondary: "bg-surface text-fg border border-line shadow-sm hover:border-line-strong hover:bg-raised",
  ghost: "text-muted hover:text-fg hover:bg-raised",
  danger: "bg-bad/15 text-bad border border-bad/30 hover:bg-bad/25",
  light: "bg-white text-ink hover:bg-white/90",
  "outline-light": "border border-white/70 text-white hover:bg-white/10",
};
const btnSize = { sm: "h-8 px-3 text-[13px]", md: "h-10 px-[18px] text-sm", lg: "h-12 px-6 text-base" };
export function Button({ variant = "primary", size = "md", loading, pill, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium whitespace-nowrap transition-[background,box-shadow,filter,transform,border-color,color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none",
        pill ? "rounded-full" : "rounded-[10px]",
        btnVariant[variant], btnSize[size], className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* ---------- Badge ---------- */
export type Tone = "ok" | "warn" | "bad" | "info" | "neutral" | "accent";
const tones: Record<Tone, string> = {
  ok: "bg-ok/12 text-ok border-ok/25",
  warn: "bg-warn/12 text-warn border-warn/25",
  bad: "bg-bad/12 text-bad border-bad/25",
  info: "bg-info/12 text-info border-info/25",
  accent: "bg-accent/12 text-accent border-accent/25",
  neutral: "bg-raised text-muted border-line",
};
export function Badge({ tone = "neutral", dot, pulse, children, className }: { tone?: Tone; dot?: boolean; pulse?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium tracking-wide whitespace-nowrap", tones[tone], className)}>
      {dot && (
        <span className="relative flex size-1.5">
          {pulse && <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" />}
          <span className="relative inline-flex size-1.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  );
}

/* ---------- Card ---------- */
export function Card({ className, children, ...p }: { className?: string; children: ReactNode } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cn("card-premium rounded-[18px] border border-line", className)}>{children}</div>;
}

/* ---------- Inputs ---------- */
const field = "w-full rounded-[10px] border border-line bg-surface px-3 text-sm text-fg placeholder:text-faint outline-none transition-[border-color,box-shadow] duration-300 hover:border-line-strong focus:border-fg/40 focus:ring-4 focus:ring-fg/[.07]";
export function Input({ className, label, error, ...p }: InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>}
      <input {...p} className={cn(field, "h-10", error && "border-bad", className)} />
      {error && <span className="mt-1 block text-xs text-bad">{error}</span>}
    </label>
  );
}
export function Select({ className, label, children, ...p }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>}
      <select {...p} className={cn(field, "h-10 appearance-none pr-8", className)}>{children}</select>
    </label>
  );
}
export function Textarea({ label, className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>}
      <textarea {...p} className={cn(field, "min-h-20 py-2", className)} />
    </label>
  );
}

/* ---------- Skeleton / Empty / Error ---------- */
export const Skeleton = ({ className }: { className?: string }) => (
  <div className={cn("relative overflow-hidden rounded-[14px] bg-raised before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.6s_infinite] before:bg-linear-to-r before:from-transparent before:via-fg/[.05] before:to-transparent", className)} />
);
export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[18px] border border-dashed border-line-strong/70 bg-surface/40 px-6 py-16 text-center">
      {icon && <div className="grid size-12 place-items-center rounded-full border border-line bg-raised text-muted">{icon}</div>}
      <div className="font-display text-2xl text-fg">{title}</div>
      {body && <p className="max-w-sm text-sm text-muted">{body}</p>}
      {action}
    </div>
  );
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-2xl border border-bad/30 bg-bad/8 px-5 py-4 text-sm">
      <span className="text-bad">{message}</span>
      {onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

/* ---------- Page header ---------- */
export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: .7, ease: [.16, 1, .3, 1] }}
      className="mb-9 flex flex-wrap items-end justify-between gap-4 border-b border-line/70 pb-7"
    >
      <div>
        {eyebrow && <div className="mb-3 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.22em] text-faint"><i className="h-px w-6 bg-line-strong" />{eyebrow}</div>}
        <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.015em] text-fg">{title}</h1>
        {description && <p className="mt-2.5 max-w-2xl text-[14.5px] leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </motion.div>
  );
}

/* ---------- Tabs (animated underline) ---------- */
export function Tabs<T extends string>({ value, onChange, items, id }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; id: string }) {
  return (
    <div role="tablist" className="inline-flex gap-1 rounded-full border border-line bg-surface p-1">
      {items.map((it) => (
        <button
          key={it.value} role="tab" aria-selected={value === it.value} onClick={() => onChange(it.value)}
          className={cn("relative rounded-full px-4 py-1.5 text-[13px] transition-colors duration-300", value === it.value ? "text-on-accent" : "text-muted hover:text-fg")}
        >
          {value === it.value && <motion.span layoutId={`tab-${id}`} className="absolute inset-0 rounded-full bg-accent" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
          <span className="relative font-medium">{it.label}{it.count != null && <span className={cn("ml-1.5 text-xs num", value === it.value ? "text-on-accent/60" : "text-faint")}>{it.count}</span>}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Drawer ---------- */
export function Drawer({ open, onClose, title, subtitle, children, width = "max-w-xl" }: { open: boolean; onClose: () => void; title: string; subtitle?: ReactNode; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-black/55 backdrop-blur-[6px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .4 }} onClick={onClose} />
          <motion.aside
            role="dialog" aria-modal="true" aria-label={title}
            className={cn("card-premium absolute right-0 top-0 flex h-full w-full flex-col border-l border-line shadow-[-40px_0_80px_-20px_rgba(0,0,0,.6)]", width)}
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 260, damping: 32, mass: .9 }}
          >
            <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
              <div className="min-w-0"><h2 className="truncate font-display text-[26px] leading-tight">{title}</h2>{subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}</div>
              <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:bg-raised hover:text-fg"><X className="size-5" /></button>
            </header>
            <div className="scroll-quiet flex-1 overflow-y-auto px-6 py-5" data-lenis-prevent>{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, description, children, width = "max-w-lg" }: { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-[6px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .35 }} onClick={onClose} />
          <motion.div
            role="dialog" aria-modal="true" aria-label={title}
            className={cn("card-premium relative max-h-[90vh] w-full overflow-hidden rounded-[22px] border border-line shadow-[0_40px_100px_-30px_rgba(0,0,0,.8)]", width)}
            initial={{ opacity: 0, y: 24, scale: .96, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, y: 12, scale: .98, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
          >
            <header className="px-7 pt-7">
              <h2 className="font-display text-[28px] leading-tight">{title}</h2>
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </header>
            <div className="scroll-quiet max-h-[70vh] overflow-y-auto px-6 pb-6 pt-5" data-lenis-prevent>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Animated counter ---------- */
export function Counter({ to, format = (n: number) => String(Math.round(n)), duration = 1.1, className }: { to: number; format?: (n: number) => string; duration?: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduce = useReducedMotion();
  const [val, setVal] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) { setVal(to); return; }
    if (!inView) return;
    const c = animate(0, to, { duration, ease: [.2, .8, .2, 1], onUpdate: setVal });
    return () => c.stop();
  }, [inView, to, duration, reduce]);
  return <span ref={ref} className={cn("num", className)}>{format(val)}</span>;
}

/* ---------- JSON viewer ---------- */
export function JsonView({ value, className }: { value: unknown; className?: string }) {
  const [copied, setCopied] = useState(false);
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return (
    <div className={cn("group relative rounded-xl border border-line bg-bg", className)}>
      <button
        aria-label="Copy"
        onClick={() => { void navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); }}
        className="absolute right-2 top-2 rounded-md border border-line bg-raised p-1.5 text-muted opacity-0 transition-opacity hover:text-fg group-hover:opacity-100 focus:opacity-100"
      >{copied ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}</button>
      <pre className="scroll-quiet max-h-72 overflow-auto p-3.5 font-mono text-xs leading-relaxed text-fg/80">{text}</pre>
    </div>
  );
}

/* ---------- Logo ---------- */
export function Logo({ className, dark }: { className?: string; dark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-medium tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-6" aria-hidden>
        <circle cx="16" cy="16" r="7" fill="none" stroke={dark ? "#0a0a0a" : "currentColor"} strokeWidth="2.2" />
        <circle cx="16" cy="16" r="2.4" fill={dark ? "#0a0a0a" : "currentColor"} />
        <path d="M16 3v5M16 24v5M3 16h5M24 16h5" stroke={dark ? "#0a0a0a" : "currentColor"} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="font-display text-[22px] leading-none tracking-[-0.01em]">AgentProbe</span>
    </span>
  );
}
