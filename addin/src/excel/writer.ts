import {
  GlAccount,
  PeriodSlot,
  numericValue,
  textValue,
} from "../api/types";

const HEADERS = ["Account", "Child", "Description", "Acct Type", "CY", "PY"];

export interface WriteResult {
  rowsWritten: number;
}

/**
 * Clears the active worksheet and writes the supplied accounts:
 * Account | Child | Description | Acct Type | CY | PY
 *
 * CY/PY are pulled from whichever PeriodSlot fields the caller chose.
 * Numerics are coerced to JS numbers so Excel treats them as numeric.
 */
export async function writeAccountsToSheet(
  accounts: GlAccount[],
  cySlot: PeriodSlot,
  pySlot: PeriodSlot,
): Promise<WriteResult> {
  const rows: (string | number)[][] = [HEADERS];
  for (const a of accounts) {
    rows.push([
      a.account,
      a.child,
      textValue(a.description),
      textValue(a.acct_type),
      numericValue(a[cySlot]),
      numericValue(a[pySlot]),
    ]);
  }

  await Excel.run(async (ctx) => {
    const sheet = ctx.workbook.worksheets.getActiveWorksheet();
    sheet.getUsedRangeOrNullObject().clear();

    const range = sheet.getRangeByIndexes(0, 0, rows.length, HEADERS.length);
    range.values = rows;

    const header = sheet.getRangeByIndexes(0, 0, 1, HEADERS.length);
    header.format.font.bold = true;
    header.format.fill.color = "#0c5499";
    header.format.font.color = "white";

    const moneyFmt = "#,##0.00;[Red](#,##0.00);-";
    const dataRowCount = rows.length - 1;
    if (dataRowCount > 0) {
      const fmt: string[][] = Array.from(
        { length: dataRowCount },
        () => [moneyFmt, moneyFmt],
      );
      sheet.getRangeByIndexes(1, 4, dataRowCount, 2).numberFormat = fmt;
    }

    sheet.getUsedRange().format.autofitColumns();
    sheet.freezePanes.freezeRows(1);
    sheet.activate();

    await ctx.sync();
  });

  return { rowsWritten: accounts.length };
}
