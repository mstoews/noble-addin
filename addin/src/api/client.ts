import type { GlAccount, HelloResponse, TenantResponse } from "./types";

// All URLs are relative — the add-in is served by the same Go server that
// exposes these APIs, so the origin is always the current page's origin.

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
  get isUnauthorized(): boolean {
    return this.status === 401 || this.status === 403;
  }
}

async function getJSON<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { headers: { Accept: "application/json" } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new ApiError(0, `Network error: ${msg}`);
  }
  if (!res.ok) {
    const body = await safeText(res);
    throw new ApiError(res.status, `${res.status} ${res.statusText}${body ? ` — ${body}` : ""}`);
  }
  return (await res.json()) as T;
}

async function safeText(res: Response): Promise<string> {
  try {
    const t = await res.text();
    return t.length > 200 ? t.slice(0, 200) + "…" : t;
  } catch {
    return "";
  }
}

/** GET /api/hello — probe that the add-in reaches the Go server. */
export function ping(): Promise<HelloResponse> {
  return getJSON<HelloResponse>("/api/hello");
}

/** GET /api/noble/admin/v1/list_tenants — proxied to noble-go-server. */
export function listTenants(): Promise<TenantResponse[]> {
  return getJSON<TenantResponse[]>("/api/noble/admin/v1/list_tenants");
}

/** GET /api/noble/:company/v1/account_list — proxied to noble-go-server. */
export function listAccounts(company: string): Promise<GlAccount[]> {
  if (!company) throw new Error("company is required");
  return getJSON<GlAccount[]>(`/api/noble/${encodeURIComponent(company)}/v1/account_list`);
}
