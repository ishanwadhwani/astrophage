import { axiosInstance, invalidateCache } from "./axiosInstance";

/** Columns the import understands. One row = one line item. */
export const IMPORT_COLUMNS: {
  key: string;
  required: boolean;
  example: string;
  help: string;
}[] = [
  { key: "invoice_number", required: true, example: "OLD-001", help: "Rows with the same number become one invoice" },
  { key: "invoice_date", required: true, example: "15/04/2025", help: "Day first: 15/04/2025, 15-04-2025, 2025-04-15 or 15-Apr-2025" },
  { key: "due_date", required: false, example: "30/04/2025", help: "Empty = same as invoice_date" },
  { key: "client_name", required: true, example: "Aarav Textiles", help: "Matched to your existing clients by GSTIN or name; new names are added" },
  { key: "client_gstin", required: false, example: "09BBBBB1111B1Z5", help: "" },
  { key: "client_state", required: false, example: "Uttar Pradesh", help: "Used when place_of_supply is empty" },
  { key: "client_email", required: false, example: "accounts@aarav.in", help: "" },
  { key: "place_of_supply", required: false, example: "Uttar Pradesh", help: "Decides CGST + SGST (same state as you) or IGST" },
  { key: "description", required: true, example: "Copper wire", help: "" },
  { key: "hsn_sac", required: false, example: "8544", help: "" },
  { key: "quantity", required: true, example: "10", help: "" },
  { key: "unit", required: false, example: "MTR", help: "Empty = NOS" },
  { key: "rate", required: true, example: "1000", help: "Price per unit before GST" },
  { key: "gst_rate", required: false, example: "18", help: "0, 5, 12, 18, 28 or 40. Empty = 0" },
  { key: "status", required: false, example: "paid", help: "paid, unpaid or cancelled. Empty = unpaid" },
  { key: "amount_paid", required: false, example: "", help: "For part payments. Empty with status paid = fully paid" },
  { key: "payment_date", required: false, example: "28/04/2025", help: "Empty = invoice_date" },
  { key: "payment_mode", required: false, example: "UPI", help: "cash, upi, bank transfer or card. Empty = bank transfer" },
  { key: "gst_filed", required: false, example: "yes", help: "yes if already in a GST return, so it does not show as unfiled" },
  { key: "invoice_total", required: false, example: "12390", help: "Optional check: warns if CashFlow works out a different total" },
  { key: "notes", required: false, example: "", help: "" },
];

const TEMPLATE_ROWS = [
  ["OLD-001", "15/04/2025", "30/04/2025", "Aarav Textiles", "09BBBBB1111B1Z5", "Uttar Pradesh", "accounts@aarav.in", "Uttar Pradesh", "Copper wire", "8544", "10", "MTR", "1000", "18", "paid", "", "28/04/2025", "UPI", "yes", "12390", ""],
  ["OLD-001", "", "", "", "", "", "", "", "Installation", "998311", "1", "NOS", "500", "18", "", "", "", "", "", "", ""],
  ["OLD-002", "02/05/2025", "17/05/2025", "Indore Electricals", "23CCCCC2222C1Z5", "Madhya Pradesh", "", "Madhya Pradesh", "Cable", "8544", "5", "NOS", "200", "18", "unpaid", "500", "10/05/2025", "cash", "no", "", "Part paid"],
];

const escapeCell = (v: string) =>
  /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;

export const downloadImportTemplate = (): void => {
  const lines = [IMPORT_COLUMNS.map((c) => c.key), ...TEMPLATE_ROWS].map(
    (r) => r.map(escapeCell).join(","),
  );
  const blob = new Blob(["﻿" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cashflow-invoice-import-template.csv";
  link.click();
  URL.revokeObjectURL(url);
};

/** Common other names for columns, so files from other tools work too. */
const ALIASES: Record<string, string> = {
  invoice_no: "invoice_number",
  invoice: "invoice_number",
  invoice_num: "invoice_number",
  bill_no: "invoice_number",
  bill_number: "invoice_number",
  number: "invoice_number",
  date: "invoice_date",
  bill_date: "invoice_date",
  due: "due_date",
  client: "client_name",
  customer: "client_name",
  customer_name: "client_name",
  party: "client_name",
  party_name: "client_name",
  gstin: "client_gstin",
  client_gst: "client_gstin",
  customer_gstin: "client_gstin",
  state: "client_state",
  email: "client_email",
  pos: "place_of_supply",
  item: "description",
  item_name: "description",
  product: "description",
  hsn: "hsn_sac",
  sac: "hsn_sac",
  hsn_sac_code: "hsn_sac",
  qty: "quantity",
  uom: "unit",
  uqc: "unit",
  price: "rate",
  unit_price: "rate",
  gst: "gst_rate",
  gst_percent: "gst_rate",
  tax_rate: "gst_rate",
  paid: "amount_paid",
  amount_received: "amount_paid",
  received: "amount_paid",
  mode: "payment_mode",
  total: "invoice_total",
  invoice_amount: "invoice_total",
  remarks: "notes",
};

const normaliseHeader = (h: string): string => {
  const key = h
    .replace(/^﻿/, "")
    .trim()
    .toLowerCase()
    .replace(/%/g, " percent")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return ALIASES[key] ?? key;
};

/** Reads CSV text (comma, semicolon or tab separated; quotes allowed). */
export const parseCSV = (input: string): string[][] => {
  const textIn = input.replace(/^﻿/, "");
  const firstLine = textIn.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map(
    (d) => [d, firstLine.split(d).length] as const,
  );
  const delimiter = counts.sort((a, b) => b[1] - a[1])[0][0];

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < textIn.length; i++) {
    const ch = textIn[i];
    if (quoted) {
      if (ch === '"') {
        if (textIn[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && textIn[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
};

export interface ReadFileResult {
  rows: Record<string, string>[];
  missingColumns: string[];
  ignoredColumns: string[];
}

/** Turns the CSV into rows keyed by column name, and checks the columns. */
export const readImportFile = (csvText: string): ReadFileResult => {
  const table = parseCSV(csvText);
  if (table.length === 0) {
    return { rows: [], missingColumns: [], ignoredColumns: [] };
  }
  const known = new Set(IMPORT_COLUMNS.map((c) => c.key));
  const headers = table[0].map(normaliseHeader);
  const ignoredColumns = table[0].filter(
    (h, i) => h.trim() && !known.has(headers[i]),
  );
  const missingColumns = IMPORT_COLUMNS.filter(
    (c) => c.required && !headers.includes(c.key),
  ).map((c) => c.key);

  const rows = table.slice(1).map((cells) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => {
      if (known.has(h)) obj[h] = (cells[i] ?? "").trim();
    });
    return obj;
  });
  return { rows, missingColumns, ignoredColumns };
};

export interface ImportIssue {
  row: number;
  invoice?: string;
  message: string;
}

export interface ImportResult {
  saved: boolean;
  message: string;
  summary?: {
    invoices: number;
    lineItems: number;
    newClients: string[];
    existingClients: number;
    subtotal: number;
    tax: number;
    total: number;
    paid: number;
    byStatus: Record<string, number>;
    preview: {
      number: string;
      invoiceDate: string;
      client: string;
      newClient: boolean;
      lines: number;
      taxType: "IGST" | "CGST_SGST";
      total: number;
      paid: number;
      status: string;
    }[];
  };
  errors: ImportIssue[];
  warnings: ImportIssue[];
}

/** Checks the file on the server without saving anything. */
export const checkImport = async (
  businessId: string,
  rows: Record<string, string>[],
): Promise<ImportResult> => {
  const res = await axiosInstance.post<ImportResult>("/api/invoices/import", {
    businessId,
    rows,
    dryRun: true,
  });
  return res.data;
};

/** Saves the invoices. All or nothing. */
export const runImport = async (
  businessId: string,
  rows: Record<string, string>[],
): Promise<ImportResult> => {
  const res = await axiosInstance.post<ImportResult>("/api/invoices/import", {
    businessId,
    rows,
  });
  invalidateCache();
  return res.data;
};
