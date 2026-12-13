import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "@/lib/auth";
import { Button, Skeleton } from "@/components/ui";

const ERRORS: Record<string, string> = {
  access_denied: "Sign-in was cancelled.",
  invalid_state: "The sign-in link expired or was already used. Please try again.",
  email_not_verified: "Your account's email address isn't verified with the provider. Verify it there, then try again.",
  no_email: "The provider didn't share an email address for your account.",
  account_inactive: "This AgentProbe account is not active.",
  oauth_failed: "Sign-in with the provider failed. Please try again.",
};

/** The backend sets an httpOnly cookie, then redirects here. We confirm the session via /api/me. */
export default function AuthCallback() {
  const [params] = useSearchParams();
  const { refresh } = useAuth();
  const nav = useNavigate();
  const code = params.get("error");
  const [failed, setFailed] = useState(code ? (ERRORS[code] ?? ERRORS.oauth_failed!) : "");
  useEffect(() => {
    if (failed) return;
    void refresh().then((ok) => (ok ? nav("/app", { replace: true }) : setFailed("Sign-in did not complete.")));
  }, [failed, refresh, nav]);
  return (
    <div className="grid h-dvh place-items-center px-6 text-center">
      {failed ? (
        <div className="space-y-4"><p className="text-bad" role="alert">{failed}</p><Link to="/login"><Button variant="secondary">Back to sign in</Button></Link></div>
      ) : <div className="space-y-3"><Skeleton className="mx-auto h-6 w-48" /><p className="text-sm text-muted">Finishing sign-in…</p></div>}
    </div>
  );
}
