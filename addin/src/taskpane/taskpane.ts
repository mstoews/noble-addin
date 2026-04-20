import "./taskpane.css";
import { ApiError, listAccounts, listTenants, ping } from "../api/client";
import {
  PERIOD_SLOTS,
  type PeriodSlot,
  type TenantResponse,
} from "../api/types";
import { writeAccountsToSheet } from "../excel/writer";

const DEFAULT_CY: PeriodSlot = "period_3";
const DEFAULT_PY: PeriodSlot = "previous_3";

interface AppState {
  tenants: TenantResponse[];
  selectedCompany: string;
  selectedCy: PeriodSlot;
  selectedPy: PeriodSlot;
}

const state: AppState = {
  tenants: [],
  selectedCompany: "",
  selectedCy: DEFAULT_CY,
  selectedPy: DEFAULT_PY,
};

Office.onReady(async (info) => {
  if (info.host !== Office.HostType.Excel) {
    showBootError("This add-in requires Excel.");
    return;
  }
  boot();
});

function boot() {
  document.getElementById("boot-status")!.hidden = true;
  document.getElementById("app")!.hidden = false;

  populatePeriodSelects();
  bindEvents();
}

function bindEvents() {
  byId<HTMLButtonElement>("btn-ping").addEventListener("click", () => { void onPing(); });
  byId<HTMLButtonElement>("btn-load-companies").addEventListener("click", () => { void onLoadCompanies(); });
  byId<HTMLButtonElement>("btn-refresh").addEventListener("click", () => { void onRefresh(); });

  byId<HTMLSelectElement>("select-company").addEventListener("change", (e) => {
    state.selectedCompany = (e.target as HTMLSelectElement).value;
    byId<HTMLButtonElement>("btn-refresh").disabled = !state.selectedCompany;
  });
  byId<HTMLSelectElement>("select-cy").addEventListener("change", (e) => {
    state.selectedCy = (e.target as HTMLSelectElement).value as PeriodSlot;
  });
  byId<HTMLSelectElement>("select-py").addEventListener("change", (e) => {
    state.selectedPy = (e.target as HTMLSelectElement).value as PeriodSlot;
  });
}

function populatePeriodSelects() {
  for (const id of ["select-cy", "select-py"] as const) {
    const sel = byId<HTMLSelectElement>(id);
    sel.innerHTML = "";
    for (const slot of PERIOD_SLOTS) {
      const opt = document.createElement("option");
      opt.value = slot;
      opt.textContent = humanisePeriod(slot);
      sel.appendChild(opt);
    }
  }
  byId<HTMLSelectElement>("select-cy").value = state.selectedCy;
  byId<HTMLSelectElement>("select-py").value = state.selectedPy;
}

function humanisePeriod(slot: PeriodSlot): string {
  if (slot === "opening_balance") return "Opening balance";
  const [kind, n] = slot.split("_");
  const prefix = kind === "previous" ? "Prior" : "Period";
  return `${prefix} ${n}`;
}

// --- Actions ---------------------------------------------------------------

async function onPing() {
  setStatus("ping-status", "Pinging…", "info");
  try {
    const res = await ping();
    setStatus("ping-status", `Server OK: ${res.server} @ ${res.time}`, "success");
  } catch (err) {
    reportError(err, "ping-status", "Ping failed");
  }
}

async function onLoadCompanies() {
  setStatus("main-status", "Loading companies…", "info");
  try {
    state.tenants = await listTenants();
  } catch (err) {
    reportError(err, "main-status", "Failed to load companies");
    return;
  }

  const sel = byId<HTMLSelectElement>("select-company");
  sel.innerHTML = "";
  if (state.tenants.length === 0) {
    setStatus("main-status", "No companies returned by server.", "error");
    byId<HTMLButtonElement>("btn-refresh").disabled = true;
    return;
  }
  for (const t of state.tenants) {
    const opt = document.createElement("option");
    opt.value = t.company;
    opt.textContent = `${t.display_name} (${t.company})`;
    sel.appendChild(opt);
  }
  state.selectedCompany = state.tenants[0].company;
  sel.value = state.selectedCompany;
  byId<HTMLButtonElement>("btn-refresh").disabled = false;
  setStatus("main-status", `Loaded ${state.tenants.length} company / companies.`, "info");
}

async function onRefresh() {
  if (!state.selectedCompany) return;
  const btn = byId<HTMLButtonElement>("btn-refresh");
  btn.disabled = true;
  setStatus("main-status", "Fetching accounts…", "info");
  try {
    const accounts = await listAccounts(state.selectedCompany);
    setStatus("main-status", `Fetched ${accounts.length} accounts. Writing to sheet…`, "info");
    const result = await writeAccountsToSheet(accounts, state.selectedCy, state.selectedPy);
    setStatus("main-status", `Loaded ${result.rowsWritten} accounts into the active worksheet.`, "success");
  } catch (err) {
    reportError(err, "main-status", "Refresh failed");
  } finally {
    btn.disabled = !state.selectedCompany;
  }
}

// --- Helpers ---------------------------------------------------------------

function reportError(err: unknown, statusId: string, prefix: string) {
  if (err instanceof ApiError && err.isUnauthorized) {
    setStatus(statusId, `${prefix}: ${err.message}. Server's NOBLE_TOKEN may be expired — set a fresh token and restart the server.`, "error");
    return;
  }
  const msg = err instanceof Error ? err.message : String(err);
  setStatus(statusId, `${prefix}: ${msg}`, "error");
}

function setStatus(id: string, text: string, kind: "info" | "error" | "success") {
  const el = document.getElementById(id)!;
  el.textContent = text;
  el.className = `status ${kind}`;
}

function showBootError(msg: string) {
  const el = document.getElementById("boot-status")!;
  el.textContent = msg;
  el.className = "boot status error";
}

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} not found`);
  return el as T;
}
