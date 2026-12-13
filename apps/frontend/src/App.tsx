import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./lib/auth";
import AppShell from "./components/layout/AppShell";
import { Skeleton } from "./components/ui";

const Landing = lazy(() => import("./pages/Landing"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const Overview = lazy(() => import("./pages/Overview"));
const Scans = lazy(() => import("./pages/Scans"));
const ScanDetail = lazy(() => import("./pages/ScanDetail"));
const Comparisons = lazy(() => import("./pages/Comparisons"));
const Approvals = lazy(() => import("./pages/Approvals"));
const Targets = lazy(() => import("./pages/Targets"));
const Policies = lazy(() => import("./pages/Policies"));
const NotFound = lazy(() => import("./pages/NotFound"));

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  if (status === "loading") return <div className="grid h-dvh place-items-center"><Skeleton className="h-8 w-40" /></div>;
  if (status === "anon") return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Suspense fallback={<div className="grid h-dvh place-items-center"><Skeleton className="h-8 w-40" /></div>}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<Overview />} />
          <Route path="scans" element={<Scans />} />
          <Route path="scans/:id" element={<ScanDetail />} />
          <Route path="comparisons" element={<Comparisons />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="targets" element={<Targets />} />
          <Route path="policies" element={<Policies />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
