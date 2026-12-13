import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion } from "motion/react";
import { Crosshair, GitCompareArrows, LayoutDashboard, LogOut, Menu, Moon, Sun, PanelLeftClose, PanelLeftOpen, ScrollText, ShieldCheck, Target as TargetIcon, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { NEEDS_WORKSPACE_EVENT, session } from "@/lib/api";
import { useApprovals } from "@/lib/queries";
import { cn } from "@/lib/cn";
import { Button, Input, Logo, Modal } from "../ui";

const NAV = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, end: true, group: "Monitor" },
  { to: "/app/targets", label: "Targets", icon: TargetIcon, group: "Test" },
  { to: "/app/scans", label: "Security scans", icon: Crosshair, group: "Test" },
  { to: "/app/comparisons", label: "Comparisons", icon: GitCompareArrows, group: "Test" },
  { to: "/app/approvals", label: "Approvals", icon: ShieldCheck, badge: true, group: "Protect" },
  { to: "/app/policies", label: "Policies", icon: ScrollText, group: "Protect" },
];
const TITLES: Record<string, string> = {
  "/app": "Overview", "/app/targets": "Targets", "/app/scans": "Security scans",
  "/app/comparisons": "Comparisons", "/app/approvals": "Approvals", "/app/policies": "Policies",
};

function NavItems({ collapsed, onNavigate, pending }: { collapsed: boolean; onNavigate?: () => void; pending: number }) {
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map(({ to, label, icon: Icon, end, badge, group }, i) => (<div key={to}>
        {group !== NAV[i - 1]?.group && (collapsed
          ? i > 0 && <div className="mx-3 my-3 h-px bg-line" />
          : <div className={cn("px-3 pb-2 text-[10.5px] font-medium uppercase tracking-[.2em] text-faint", i > 0 ? "pt-6" : "pt-1")}>{group}</div>)}
        <NavLink
          to={to} end={end} onClick={onNavigate} title={collapsed ? label : undefined}
          className={({ isActive }) => cn(
            "group relative flex h-10 items-center gap-3 rounded-[10px] px-3 text-[13.5px] transition-colors duration-300",
            isActive ? "text-fg" : "text-muted hover:text-fg",
          )}
        >
          {({ isActive }) => (<>
            {!isActive && <span className="absolute inset-0 rounded-[10px] bg-raised/0 transition-colors duration-300 group-hover:bg-raised/60" />}
            {isActive && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-[10px] border border-line bg-raised shadow-sm" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
            {isActive && <motion.span layoutId="nav-bar" className="absolute -left-3 top-2.5 h-5 w-[2px] rounded-full bg-fg" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
            <Icon className={cn("relative size-[17px] shrink-0 transition-colors duration-300", isActive ? "text-fg" : "text-faint group-hover:text-muted")} strokeWidth={1.6} />
            {!collapsed && <span className="relative truncate">{label}</span>}
            {badge && pending > 0 && (
              <span className={cn("relative ml-auto grid min-w-5 place-items-center rounded-full bg-warn/20 px-1.5 text-[11px] font-medium text-warn num", collapsed && "absolute right-1 top-1 ml-0 size-2 min-w-0 bg-warn p-0")}>
                {collapsed ? "" : pending}
              </span>
            )}
          </>)}
        </NavLink>
      </div>))}
    </nav>
  );
}

export default function AppShell() {
  const { user, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const nav = useNavigate();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("ap_sidebar") === "1");
  const [drawer, setDrawer] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [wsValue, setWsValue] = useState("");
  const pendingQ = useApprovals("PENDING");
  const pending = pendingQ.data?.length ?? 0;

  useEffect(() => { localStorage.setItem("ap_sidebar", collapsed ? "1" : "0"); }, [collapsed]);
  useEffect(() => { setDrawer(false); }, [loc.pathname]);

  // Inertia scrolling for the console's scroll area (skipped for reduced motion).
  const mainRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  useEffect(() => {
    if (!mainRef.current || !contentRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const l = new Lenis({ wrapper: mainRef.current, content: contentRef.current, lerp: 0.1, wheelMultiplier: 0.95 });
    lenisRef.current = l;
    let raf = 0;
    const loop = (t: number) => { l.raf(t); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); l.destroy(); lenisRef.current = null; };
  }, []);
  useEffect(() => { lenisRef.current?.scrollTo(0, { immediate: true }); }, [loc.pathname]);
  useEffect(() => {
    const open = () => setWsOpen(true);
    window.addEventListener(NEEDS_WORKSPACE_EVENT, open);
    return () => window.removeEventListener(NEEDS_WORKSPACE_EVENT, open);
  }, []);

  const crumbs = loc.pathname.startsWith("/app/scans/") ? ["Security scans", "Scan detail"] : [TITLES[loc.pathname] ?? ""];

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      {/* Desktop sidebar */}
      <motion.aside
        initial={false} animate={{ width: collapsed ? 72 : 252 }} transition={{ type: "spring", stiffness: 300, damping: 34 }}
        className="relative hidden shrink-0 flex-col overflow-hidden border-r border-line bg-surface md:flex"
      >
        <div className="flex h-[72px] items-center px-5">
          <Link to="/app" aria-label="AgentProbe home">{collapsed ? <Logo className="[&>span]:hidden" /> : <Logo />}</Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-3"><NavItems collapsed={collapsed} pending={pending} /></div>
        {!collapsed && (
          <Link to="/app/approvals" className="card-hover mx-3 mb-3 block rounded-[14px] border border-line bg-raised/40 p-3.5">
            <div className="flex items-center gap-2 text-[12px] text-muted">
              <span className="relative flex size-1.5">{pending > 0 && <span className="absolute inline-flex size-full animate-ping rounded-full bg-warn opacity-60" />}<span className={cn("relative inline-flex size-1.5 rounded-full", pending > 0 ? "bg-warn" : "bg-ok")} /></span>
              {pending > 0 ? "Review queue" : "All clear"}
            </div>
            <p className="mt-1.5 text-[11.5px] leading-relaxed text-faint">{pending > 0 ? `${pending} tool call${pending === 1 ? "" : "s"} held for a human decision.` : "No tool calls are waiting for approval."}</p>
          </Link>
        )}
        <div className="border-t border-line p-3">
          <button
            onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-fg"
          >
            {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <><PanelLeftClose className="size-[18px]" /><span>Collapse</span></>}
          </button>
        </div>
      </motion.aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-40 md:hidden">
            <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside className="absolute left-0 top-0 flex h-full w-72 flex-col border-r border-line bg-surface p-3" initial={{ x: -288 }} animate={{ x: 0 }} exit={{ x: -288 }} transition={{ type: "spring", stiffness: 300, damping: 34 }}>
              <div className="flex h-12 items-center justify-between px-2"><Logo /><button aria-label="Close menu" onClick={() => setDrawer(false)} className="p-1.5 text-muted"><X className="size-5" /></button></div>
              <div className="mt-2"><NavItems collapsed={false} pending={pending} onNavigate={() => setDrawer(false)} /></div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-line/70 bg-bg/60 px-4 backdrop-blur-xl md:px-10">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-muted hover:bg-raised md:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu className="size-5" /></button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px]">
              <span className="text-faint">Console</span>
              <AnimatePresence mode="popLayout" initial={false}>
                {crumbs.map((c, i) => (
                  <motion.span key={c} className="flex items-center gap-2" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }} transition={{ duration: .35, ease: [.16, 1, .3, 1] }}>
                    <span className="text-line-strong">/</span><span className={i === crumbs.length - 1 ? "text-fg" : "text-muted"}>{c}</span>
                  </motion.span>
                ))}
              </AnimatePresence>
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={toggle} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} title={theme === "dark" ? "Light theme" : "Dark theme"}
              className="relative grid size-9 place-items-center overflow-hidden rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-fg">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={theme} initial={{ y: 14, opacity: 0, rotate: -45 }} animate={{ y: 0, opacity: 1, rotate: 0 }} exit={{ y: -14, opacity: 0, rotate: 45 }} transition={{ duration: .3, ease: [.16, 1, .3, 1] }}>
                  {theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
                </motion.span>
              </AnimatePresence>
            </button>
            <div className="hidden text-right sm:block"><div className="text-[13px] font-medium leading-tight">{user?.name}</div><div className="text-xs text-faint leading-tight">{user?.email}</div></div>
            <div className="grid size-9 place-items-center rounded-full border border-line bg-raised text-sm font-medium text-fg">{user?.name?.[0]?.toUpperCase() ?? "?"}</div>
            <Button variant="ghost" size="sm" onClick={() => { signOut(); nav("/"); }} aria-label="Sign out"><LogOut className="size-4" /></Button>
          </div>
        </header>
        <main ref={mainRef} className="scroll-quiet flex-1 overflow-y-auto">
          <div ref={contentRef}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={loc.pathname} className="mx-auto w-full max-w-[1320px] px-4 py-10 md:px-10" initial={{ opacity: 0, y: 12, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -6, filter: "blur(4px)", transition: { duration: .18 } }} transition={{ duration: .55, ease: [.16, 1, .3, 1] }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
          </div>
        </main>
      </div>

      <Modal open={wsOpen} onClose={() => setWsOpen(false)} title="Choose a workspace" description="Your account belongs to more than one workspace. Enter the workspace ID to use.">
        <div className="space-y-4">
          <Input label="Workspace ID" placeholder="00000000-0000-0000-0000-000000000000" value={wsValue} onChange={(e) => setWsValue(e.target.value.trim())} className="font-mono" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setWsOpen(false)}>Cancel</Button>
            <Button disabled={wsValue.length < 10} onClick={() => { session.setWorkspace(wsValue); location.reload(); }}>Use workspace</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
