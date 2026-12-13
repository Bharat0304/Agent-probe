import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { api, apiUrl } from "@/lib/api";

type Provider = "google" | "github";

const LABELS: Record<Provider, string> = { google: "Google", github: "GitHub" };

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden fill="currentColor">
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" />
    </svg>
  );
}

const ICONS: Record<Provider, () => React.JSX.Element> = { google: GoogleIcon, github: GitHubIcon };

const ALL: Provider[] = ["google", "github"];

/**
 * "Continue with Google / GitHub" buttons. Both are always shown. A configured
 * provider (per GET /api/auth/oauth/providers) starts a full-page OAuth redirect:
 * the backend sets an httpOnly session cookie and returns to /auth/callback.
 * An unconfigured one explains what's missing instead of navigating to an error.
 */
export function OAuthButtons() {
  const [pending, setPending] = useState<Provider | null>(null);
  const [notice, setNotice] = useState("");
  const q = useQuery({
    queryKey: ["oauth-providers"],
    queryFn: async () => (await api<{ providers: Provider[] }>("/api/auth/oauth/providers")).providers,
    staleTime: 30_000,
    retry: false,
  });
  const configured = new Set(q.data ?? []);

  return (
    <div className="mt-8">
      <div className="grid gap-2">
        {ALL.map((p) => {
          const Icon = ICONS[p];
          const ready = configured.has(p);
          return (
            <a
              key={p}
              href={apiUrl(`/api/auth/oauth/${p}`)}
              onClick={(e) => {
                if (!ready) {
                  e.preventDefault();
                  setNotice(
                    q.isError
                      ? "Can't reach the AgentProbe API to start sign-in. Check that the backend is running."
                      : `${LABELS[p]} sign-in isn't set up on this server yet. Add ${p === "google" ? "GOOGLE" : "GITHUB"}_CLIENT_ID and ${p === "google" ? "GOOGLE" : "GITHUB"}_CLIENT_SECRET to the backend .env.`,
                  );
                  return;
                }
                setNotice("");
                setPending(p);
              }}
              aria-disabled={pending !== null}
              className={`flex h-11 items-center justify-center gap-2.5 rounded-[10px] border border-line bg-raised text-sm font-medium shadow-[inset_0_1px_0_rgba(255,248,230,.04)] transition-[border-color,background,transform] duration-300 hover:border-line-strong hover:bg-[#201f1b] active:scale-[.98] ${pending && pending !== p ? "pointer-events-none opacity-50" : ""}`}
            >
              {pending === p ? <Loader2 className="size-4 animate-spin" /> : <Icon />}
              Continue with {LABELS[p]}
            </a>
          );
        })}
      </div>
      {notice && (
        <p role="status" className="mt-3 rounded-lg border border-line bg-raised px-3 py-2 text-xs text-muted">
          {notice}
        </p>
      )}
      <div className="mt-6 flex items-center gap-3 text-xs uppercase tracking-wide text-faint">
        <span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" />
      </div>
    </div>
  );
}
