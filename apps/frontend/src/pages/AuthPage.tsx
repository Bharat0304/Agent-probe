import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { motion } from "motion/react";
import { Eye, EyeOff, Moon, ShieldCheck, ScanSearch, GitCompareArrows, Sun } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { ApiError } from "@/lib/api";
import { Button, Input, Logo } from "@/components/ui";
import { OAuthButtons } from "@/components/auth/OAuthButtons";


export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const { status, signIn, signUp } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [show, setShow] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [touched, setTouched] = useState(false);
  const signup = mode === "signup";

  if (status === "authed") return <Navigate to="/app" replace />;

  const fieldErr = {
    name: signup && touched && !name.trim() ? "Enter your name" : "",
    email: touched && !/^\S+@\S+\.\S+$/.test(email) ? "Enter a valid email address" : "",
    password: touched && password.length < (signup ? 8 : 1) ? (signup ? "Use at least 8 characters" : "Enter your password") : "",
  };
  async function submit(e: FormEvent) {
    e.preventDefault(); setTouched(true); setError("");
    if (Object.values(fieldErr).some(Boolean) || !email || !password || (signup && !name.trim())) return;
    setBusy(true);
    try { signup ? await signUp(name.trim(), email, password) : await signIn(email, password); nav("/app", { replace: true }); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Something went wrong. Try again."); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,500px)_1fr]">
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between"><Link to="/"><Logo /></Link><ThemeButton /></div>
        <motion.div initial={{ opacity: 0, y: 16, filter: "blur(8px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: .8, ease: [.16, 1, .3, 1] }} className="my-12">
          <div className="mb-4 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.22em] text-faint"><i className="h-px w-6 bg-line-strong" />{signup ? "Get started" : "Console"}</div>
          <h1 className="font-display text-[44px] leading-[1.02] tracking-[-0.015em]">{signup ? "Create your workspace" : "Welcome back"}</h1>
          <p className="mt-2 text-sm text-muted">{signup ? "Start attacking your agents and measuring what your gateway stops." : "Sign in to your AgentProbe console."}</p>
          <OAuthButtons />
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {signup && <Input label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={fieldErr.name} />}
            <Input label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErr.email} />
            <div className="relative">
              <Input label="Password" type={show ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} error={fieldErr.password} className="pr-10" />
              <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((s) => !s)} className="absolute right-2.5 top-[34px] text-muted hover:text-fg">
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {error && <div role="alert" className="rounded-lg border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</div>}
            <Button type="submit" size="lg" loading={busy} className="w-full">{signup ? "Create account" : "Sign in"}</Button>
          </form>
          <p className="mt-6 text-sm text-muted">
            {signup ? "Already have an account? " : "New to AgentProbe? "}
            <Link className="font-medium text-fg underline-offset-4 hover:underline" to={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link>
          </p>
        </motion.div>
        <p className="text-xs text-faint">Only test agents you own or are authorised to test.</p>
      </div>

      <div className="relative hidden overflow-hidden border-l border-line bg-surface lg:block">
        <div className="bg-grid absolute inset-0" />
                <div className="relative flex h-full flex-col justify-center gap-10 px-16">
          <h2 className="max-w-lg font-display text-[56px] leading-[1.02] tracking-[-0.02em]">Agents, attacked. <em className="text-muted">Then protected.</em></h2>
          {[
            { i: ScanSearch, t: "Attack on purpose", d: "Run curated attacks against your agent's tools: injection, data leakage, tool abuse." },
            { i: ShieldCheck, t: "Gateway decides", d: "Every tool call is allowed, blocked, or held for a human, and logged." },
            { i: GitCompareArrows, t: "Prove it with numbers", d: "Compare a gateway OFF scan against a gateway ON scan, attack by attack." },
          ].map(({ i: I, t, d }, k) => (
            <motion.div key={t} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .35 + k * .14, duration: .9, ease: [.16, 1, .3, 1] }} className="flex max-w-md gap-4">
              <div className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-raised text-fg"><I className="size-5" strokeWidth={1.6} /></div>
              <div><div className="font-medium">{t}</div><div className="mt-0.5 text-sm text-muted">{d}</div></div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ThemeButton() {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className="grid size-9 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:text-fg">
      {theme === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />}
    </button>
  );
}
