"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileUp,
  XCircle,
} from "lucide-react";
import { isAxiosError } from "axios";

import { useBusiness } from "@/hooks/useBusiness";
import { useToast } from "@/components/ui/Toast";
import PermissionGate from "@/components/ui/PermissionGate";
import { getApiErrorMessage } from "@/lib/apiError";
import {
  IMPORT_COLUMNS,
  ImportResult,
  checkImport,
  downloadImportTemplate,
  readImportFile,
  runImport,
} from "@/lib/invoiceImport";

const fmt = (n: number) =>
  "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const STATUS_STYLE: Record<string, string> = {
  PAID: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  PENDING: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  OVERDUE: "bg-destructive/10 text-destructive",
  CANCELLED: "bg-muted text-muted-foreground",
};

type Stage = "idle" | "checking" | "checked" | "importing" | "done";

export default function ImportInvoicesPage() {
  const router = useRouter();
  const { businessId } = useBusiness();
  const { success, error } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<Stage>("idle");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [fileProblem, setFileProblem] = useState("");
  const [ignored, setIgnored] = useState<string[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [showColumns, setShowColumns] = useState(false);

  const reset = () => {
    setStage("idle");
    setFileName("");
    setRows([]);
    setFileProblem("");
    setIgnored([]);
    setResult(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleFile = async (file: File) => {
    reset();
    setFileName(file.name);
    if (!/\.(csv|txt)$/i.test(file.name)) {
      setFileProblem(
        "Please upload a .csv file. In Excel or Google Sheets: File > Save as / Download > CSV.",
      );
      return;
    }
    if (!businessId) return;

    const textContent = await file.text();
    const read = readImportFile(textContent);
    setIgnored(read.ignoredColumns);
    if (read.rows.length === 0) {
      setFileProblem("The file is empty, or only has the header row.");
      return;
    }
    if (read.missingColumns.length > 0) {
      setFileProblem(
        `These columns are missing: ${read.missingColumns.join(", ")}. Download the template to see the column names.`,
      );
      return;
    }

    setRows(read.rows);
    setStage("checking");
    try {
      setResult(await checkImport(businessId, read.rows));
      setStage("checked");
    } catch (err) {
      setFileProblem(getApiErrorMessage(err, "Could not check the file. Please try again."));
      setStage("idle");
    }
  };

  const handleImport = async () => {
    if (!businessId || !result || result.errors.length > 0) return;
    setStage("importing");
    try {
      const saved = await runImport(businessId, rows);
      setResult(saved);
      setStage("done");
      success("Import finished", saved.message);
    } catch (err) {
      // A 400 carries the full list of problems: show it like a check.
      if (isAxiosError<ImportResult>(err) && err.response?.data?.errors) {
        setResult(err.response.data);
        setStage("checked");
      } else {
        setStage("checked");
      }
      error("Nothing was imported", getApiErrorMessage(err, "Please try again."));
    }
  };

  const s = result?.summary;
  const hasErrors = (result?.errors.length ?? 0) > 0;

  return (
    <PermissionGate
      permission="invoice:create"
      fallback={
        <div className="bg-card border border-border rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Your role cannot create invoices, so it cannot import them either.
        </div>
      }
    >
      <div className="space-y-6 max-w-5xl">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Link
            href="/invoices"
            aria-label="Back to invoices"
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-150 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground">Import old invoices</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Bring in invoices you made before CashFlow, from a spreadsheet.
            </p>
          </div>
        </div>

        {/* Step 1 */}
        <section className="bg-card border border-border rounded-2xl p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Step 1</p>
              <h2 className="text-base font-semibold text-foreground">Fill in the template</h2>
              <p className="text-sm text-muted-foreground mt-1">
                One row per item. Rows with the same invoice number become one invoice.
                Open it in Excel or Google Sheets, then save as CSV.
              </p>
            </div>
            <button
              onClick={downloadImportTemplate}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold border border-border rounded-lg hover:bg-muted transition-colors shrink-0"
            >
              <Download className="w-4 h-4" />
              Download template
            </button>
          </div>
          <button
            onClick={() => setShowColumns((v) => !v)}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {showColumns ? "Hide" : "Show"} what each column means
          </button>
          {showColumns && (
            <div className="overflow-x-auto border border-border rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left font-semibold px-3 py-2">Column</th>
                    <th className="text-left font-semibold px-3 py-2">Needed</th>
                    <th className="text-left font-semibold px-3 py-2">Example</th>
                    <th className="text-left font-semibold px-3 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {IMPORT_COLUMNS.map((c) => (
                    <tr key={c.key} className="border-t border-border">
                      <td className="px-3 py-2 font-mono text-foreground">{c.key}</td>
                      <td className="px-3 py-2">{c.required ? "Yes" : ""}</td>
                      <td className="px-3 py-2 text-muted-foreground">{c.example}</td>
                      <td className="px-3 py-2 text-muted-foreground">{c.help}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Step 2 */}
        <section className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Step 2</p>
            <h2 className="text-base font-semibold text-foreground">Upload and check</h2>
            <p className="text-sm text-muted-foreground mt-1">
              CashFlow checks every row first. Nothing is saved until you click Import.
            </p>
          </div>

          <input
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
            }}
          />
          <button
            onClick={() => fileInput.current?.click()}
            disabled={stage === "checking" || stage === "importing"}
            className="w-full flex flex-col items-center justify-center gap-2 py-8 border-2 border-dashed border-border rounded-2xl hover:border-primary/50 hover:bg-primary/5 transition-colors disabled:opacity-60"
          >
            <FileUp className="w-7 h-7 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">
              {stage === "checking"
                ? "Checking the file..."
                : fileName
                  ? `${fileName} (choose another file)`
                  : "Choose a CSV file"}
            </span>
            {rows.length > 0 && (
              <span className="text-xs text-muted-foreground">{rows.length} rows read</span>
            )}
          </button>

          {fileProblem && (
            <div className="flex items-start gap-2.5 px-4 py-3 bg-destructive/5 border border-destructive/20 rounded-xl text-sm">
              <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              <span className="text-foreground">{fileProblem}</span>
            </div>
          )}

          {ignored.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Columns not used: {ignored.join(", ")}
            </p>
          )}
        </section>

        {/* Result */}
        {result && s && (
          <section className="bg-card border border-border rounded-2xl p-5 space-y-5">
            <div
              className={`flex items-start gap-2.5 px-4 py-3 rounded-xl text-sm border ${
                hasErrors
                  ? "bg-destructive/5 border-destructive/20"
                  : "bg-emerald-500/5 border-emerald-500/20"
              }`}
            >
              {hasErrors ? (
                <XCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <span className="text-foreground font-medium">{result.message}</span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Invoices", value: String(s.invoices), sub: `${s.lineItems} items` },
                { label: "Total", value: fmt(s.total), sub: `GST ${fmt(s.tax)}` },
                { label: "Paid", value: fmt(s.paid), sub: `Due ${fmt(Math.max(0, s.total - s.paid))}` },
                {
                  label: "Clients",
                  value: String(s.existingClients + s.newClients.length),
                  sub: `${s.newClients.length} new`,
                },
              ].map((t) => (
                <div key={t.label} className="border border-border rounded-xl px-4 py-3">
                  <p className="text-xs text-muted-foreground">{t.label}</p>
                  <p className="text-lg font-bold text-foreground tabular-nums">{t.value}</p>
                  <p className="text-xs text-muted-foreground">{t.sub}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {Object.entries(s.byStatus).map(([status, count]) => (
                <span
                  key={status}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLE[status] ?? "bg-muted"}`}
                >
                  {count} {status.toLowerCase()}
                </span>
              ))}
            </div>

            {s.newClients.length > 0 && (
              <p className="text-xs text-muted-foreground">
                New clients to be added: {s.newClients.join(", ")}
              </p>
            )}

            {result.errors.length > 0 && (
              <IssueTable
                title={`Problems to fix (${result.errors.length})`}
                tone="error"
                issues={result.errors}
              />
            )}
            {result.warnings.length > 0 && (
              <IssueTable
                title={`Worth checking (${result.warnings.length})`}
                tone="warning"
                issues={result.warnings}
              />
            )}

            {s.preview.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">
                  Preview{s.invoices > s.preview.length ? ` (first ${s.preview.length} of ${s.invoices})` : ""}
                </h3>
                <div className="overflow-x-auto border border-border rounded-xl">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="text-left font-semibold px-3 py-2">Invoice</th>
                        <th className="text-left font-semibold px-3 py-2">Date</th>
                        <th className="text-left font-semibold px-3 py-2">Client</th>
                        <th className="text-left font-semibold px-3 py-2">GST</th>
                        <th className="text-right font-semibold px-3 py-2">Total</th>
                        <th className="text-right font-semibold px-3 py-2">Paid</th>
                        <th className="text-left font-semibold px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.preview.map((p) => (
                        <tr key={p.number} className="border-t border-border">
                          <td className="px-3 py-2 font-semibold text-foreground whitespace-nowrap">
                            {p.number}
                            {p.lines > 1 && (
                              <span className="ml-1 font-normal text-muted-foreground">({p.lines} items)</span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{fmtDate(p.invoiceDate)}</td>
                          <td className="px-3 py-2">
                            {p.client}
                            {p.newClient && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold">
                                new
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {p.taxType === "IGST" ? "IGST" : "CGST + SGST"}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{fmt(p.total)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{fmt(p.paid)}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-0.5 rounded-full font-semibold ${STATUS_STYLE[p.status] ?? ""}`}>
                              {p.status.toLowerCase()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 sm:justify-end pt-1">
              {stage === "done" ? (
                <>
                  <button
                    onClick={reset}
                    className="px-4 py-2 text-sm font-semibold border border-border rounded-lg hover:bg-muted"
                  >
                    Import another file
                  </button>
                  <button
                    onClick={() => router.push("/invoices")}
                    className="px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                  >
                    View invoices
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={reset}
                    className="px-4 py-2 text-sm font-semibold border border-border rounded-lg hover:bg-muted"
                  >
                    Start again
                  </button>
                  <button
                    onClick={handleImport}
                    disabled={hasErrors || stage === "importing"}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    {stage === "importing"
                      ? "Importing..."
                      : hasErrors
                        ? "Fix the problems first"
                        : `Import ${s.invoices} invoice${s.invoices === 1 ? "" : "s"}`}
                  </button>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </PermissionGate>
  );
}

function IssueTable({
  title,
  tone,
  issues,
}: {
  title: string;
  tone: "error" | "warning";
  issues: ImportResult["errors"];
}) {
  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
        {tone === "error" ? (
          <XCircle className="w-4 h-4 text-destructive" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-amber-600" />
        )}
        {title}
      </h3>
      <div className="max-h-72 overflow-auto border border-border rounded-xl">
        <table className="w-full text-xs">
          <thead className="bg-muted/50 text-muted-foreground sticky top-0">
            <tr>
              <th className="text-left font-semibold px-3 py-2 w-16">Line</th>
              <th className="text-left font-semibold px-3 py-2 w-32">Invoice</th>
              <th className="text-left font-semibold px-3 py-2">What to do</th>
            </tr>
          </thead>
          <tbody>
            {issues.map((i, idx) => (
              <tr key={idx} className="border-t border-border">
                <td className="px-3 py-2 tabular-nums">{i.row > 0 ? i.row : "-"}</td>
                <td className="px-3 py-2">{i.invoice ?? ""}</td>
                <td className="px-3 py-2 text-foreground">{i.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
