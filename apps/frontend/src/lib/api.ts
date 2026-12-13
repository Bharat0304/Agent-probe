const BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

/** Absolute URL for browser navigations (e.g. OAuth redirects) that can't go through fetch. */
export const apiUrl = (path: string) => `${BASE}${path}`;
const TOKEN_KEY = "ap_token";
const WORKSPACE_KEY = "ap_workspace";

export const session = {
  token: () => localStorage.getItem(TOKEN_KEY),
  setToken: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => { localStorage.removeItem(TOKEN_KEY); },
  workspace: () => localStorage.getItem(WORKSPACE_KEY),
  setWorkspace: (id: string | null) =>
    id ? localStorage.setItem(WORKSPACE_KEY, id) : localStorage.removeItem(WORKSPACE_KEY),
};

export class ApiError extends Error {
  constructor(message: string, public status: number, public issues?: unknown) {
    super(message);
  }
  /** Backend asks the client to pick one of several workspaces. */
  get needsWorkspace() {
    return this.status === 400 && /workspaceId is required/i.test(this.message);
  }
}

export const UNAUTHORIZED_EVENT = "ap:unauthorized";
export const NEEDS_WORKSPACE_EVENT = "ap:needs-workspace";

type Opts = { method?: string; body?: unknown; query?: Record<string, string | undefined> };

export async function api<T>(path: string, { method = "GET", body, query }: Opts = {}): Promise<T> {
  const qs = query
    ? "?" + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined) as [string, string][])
    : "";
  const headers: Record<string, string> = {};
  const token = session.token();
  if (token) headers.Authorization = `Bearer ${token}`;
  const ws = session.workspace();
  if (ws) headers["X-Workspace-Id"] = ws;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${qs === "?" ? "" : qs}`, {
      method, headers, credentials: "include",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Can't reach the AgentProbe API. Check that the backend is running.", 0);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401) {
      session.clear();
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    const msg = (data && typeof data === "object" && "error" in data && String((data as { error: unknown }).error)) ||
      `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data && (data as { issues?: unknown }).issues);
  }
  return data as T;
}
