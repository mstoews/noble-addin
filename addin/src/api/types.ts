// Types mirroring the noble-go-server wire shapes the add-in consumes.
// Lifted verbatim from the earlier noble-excel-addin work.

/** pgtype.Text: bare string, null, or {String, Valid}. Normalise via textValue. */
export type PgText = string | null | { String: string; Valid: boolean };

/** pgtype.Numeric: string (e.g. "1234.56"), null, or number. Normalise via numericValue. */
export type PgNumeric = string | null | number;

export type PgBool = boolean | null | { Bool: boolean; Valid: boolean };
export type PgDate = string | null | { Time: string; Valid: boolean };

export interface GlAccount {
  id: number;
  account: number;
  child: number;
  parent_account: PgBool;
  acct_type: PgText;
  sub_type: PgText;
  description: PgText;
  balance: PgNumeric;
  comments: PgText;
  status: PgText;
  create_date: PgDate;
  create_user: PgText;
  update_date: PgDate;
  update_user: PgText;

  period_1: PgNumeric; period_2: PgNumeric; period_3: PgNumeric; period_4: PgNumeric;
  period_5: PgNumeric; period_6: PgNumeric; period_7: PgNumeric; period_8: PgNumeric;
  period_9: PgNumeric; period_10: PgNumeric; period_11: PgNumeric; period_12: PgNumeric;

  previous_1: PgNumeric; previous_2: PgNumeric; previous_3: PgNumeric; previous_4: PgNumeric;
  previous_5: PgNumeric; previous_6: PgNumeric; previous_7: PgNumeric; previous_8: PgNumeric;
  previous_9: PgNumeric; previous_10: PgNumeric; previous_11: PgNumeric; previous_12: PgNumeric;

  budget_1: PgNumeric; budget_2: PgNumeric; budget_3: PgNumeric; budget_4: PgNumeric;
  budget_5: PgNumeric; budget_6: PgNumeric; budget_7: PgNumeric; budget_8: PgNumeric;
  budget_9: PgNumeric; budget_10: PgNumeric; budget_11: PgNumeric; budget_12: PgNumeric;

  opening_balance: PgNumeric;
}

export interface TenantResponse {
  id: number;
  company: string;
  display_name: string;
}

export interface HelloResponse {
  ok: boolean;
  server: string;
  time: string;
}

export type PeriodSlot =
  | "period_1" | "period_2" | "period_3" | "period_4"
  | "period_5" | "period_6" | "period_7" | "period_8"
  | "period_9" | "period_10" | "period_11" | "period_12"
  | "previous_1" | "previous_2" | "previous_3" | "previous_4"
  | "previous_5" | "previous_6" | "previous_7" | "previous_8"
  | "previous_9" | "previous_10" | "previous_11" | "previous_12"
  | "opening_balance";

export const PERIOD_SLOTS: PeriodSlot[] = [
  "period_1", "period_2", "period_3", "period_4",
  "period_5", "period_6", "period_7", "period_8",
  "period_9", "period_10", "period_11", "period_12",
  "previous_1", "previous_2", "previous_3", "previous_4",
  "previous_5", "previous_6", "previous_7", "previous_8",
  "previous_9", "previous_10", "previous_11", "previous_12",
  "opening_balance",
];

export function textValue(v: PgText): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  return v.Valid ? v.String : "";
}

export function numericValue(v: PgNumeric): number {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}
