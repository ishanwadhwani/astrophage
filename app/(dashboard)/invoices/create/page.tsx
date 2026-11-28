"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useFieldArray, Controller, useWatch } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  AlertCircle,
  PlusCircle,
  Trash2,
  FileText,
  Package,
  MessageSquare,
  QrCode,
  Receipt,
  User,
  Calendar,
  Layers,
  Hash,
} from "lucide-react";

import { Client } from "@/types/client";
import { LineItemInput, CreateInvoicePayload } from "@/types/invoice";
import { fetchClients } from "@/lib/clients";
import { createInvoice } from "@/lib/invoices";
import { fetchBusiness, fetchNextInvoiceNumber } from "@/lib/business";
import { useBusiness } from "@/hooks/useBusiness";
import { UQC_OPTIONS } from "@/lib/gst";
import { GST_RATES, STATES } from "@/constants/invoice-options";
import { can } from "@/lib/permissions";

const DEFAULT_LINE_ITEM: LineItemInput = {
  description: "",
  hsnSac: "",
  quantity: 1,
  rate: 0,
  gstRate: 18,
  unit: "NOS",
};

const inputBase =
  "w-full px-3 py-2.5 bg-background border rounded-lg text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary transition-all duration-200 placeholder:text-muted-foreground/60";

const inputNormal = `${inputBase} border-input`;
const inputError = `${inputBase} border-destructive bg-destructive/5`;

const labelBase =
  "block text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5";

function SectionCard({
  step,
  title,
  icon,
  children,
}: {
  step: string;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-300">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-border bg-muted/30">
        <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 text-primary shrink-0">
          {icon}
        </div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <span className="ml-auto text-xs font-bold text-muted-foreground/30 tabular-nums select-none">
          {step}
        </span>
      </div>
      <div className="p-6">{children}</div>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-destructive mt-1.5">{message}</p>;
}

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 ${
        checked ? "bg-primary" : "bg-muted-foreground/30"
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function CreateInvoicePage() {
  const router = useRouter();
  const isDraftRef = useRef(false);
  const { businessId } = useBusiness();
  const [clients, setClients] = useState<Client[]>([]);
  const [businessStateWarning, setBusinessStateWarning] = useState(false);
  const [businessState, setBusinessState] = useState<string | null>(null);
  const [serverError, setServerError] = useState("");
  const [mounted, setMounted] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateInvoicePayload>({
    defaultValues: {
      number: "",
      clientId: "",
      dueDate: "",
      placeOfSupply: "",
      notes: "",
      isGstInvoice: false,
      lineItems: [DEFAULT_LINE_ITEM],
      showPaymentQR: true,
      reverseCharge: false,
      unit: "NOS",
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "lineItems",
  });

  const watchedLineItems = useWatch({ control, name: "lineItems" }) || [];
  const watchedClientId = useWatch({ control, name: "clientId" }) || [];
  const watchedNumber = useWatch({ control, name: "number" });
  const watchedDueDate = useWatch({ control, name: "dueDate" });
  const watchedPlaceOfSupply = useWatch({ control, name: "placeOfSupply" });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!can("invoice:create")) {
      router.replace("/invoices");
    }
  }, [router]);

  useEffect(() => {
    if (!businessId) return;
    const fetchData = async () => {
      try {
        const [clientList, business, number] = await Promise.all([
          fetchClients(businessId),
          fetchBusiness(businessId),
          fetchNextInvoiceNumber(businessId),
        ]);
        setClients(clientList);
        setValue("number", number);
        setBusinessState(business.state ?? null);
        if (!business.state) setBusinessStateWarning(true);
        if (business.state) {
          setValue("placeOfSupply", business.state);
        }
      } catch {}
    };
    void fetchData();
  }, [businessId, setValue]);

  useEffect(() => {
    if (!businessId) return;
    const fetchNumber = async () => {
      try {
        const number = await fetchNextInvoiceNumber(businessId);
        setValue("number", number);
      } catch {}
    };
    void fetchNumber();
  }, [businessId, setValue]);

  // Mirrors the backend rule: supplier state vs place of supply decides the tax type.
  const normalizeState = (s: string | null | undefined) =>
    (s ?? "")
      .replace(/\(\s*\d+\s*\)/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  const taxTypeLabel = !watchedPlaceOfSupply
    ? "Select place of supply first"
    : !businessState
      ? "IGST (business state not set)"
      : normalizeState(businessState) === normalizeState(watchedPlaceOfSupply)
        ? "CGST + SGST (intra-state)"
        : "IGST (inter-state)";

  const computedItems = watchedLineItems.map((item) => {
    const amount = (item.quantity || 0) * (item.rate || 0);
    const tax = (amount * (item.gstRate || 0)) / 100;
    return { amount, tax, total: amount + tax };
  });

  const subtotal = computedItems.reduce((s, i) => s + i.amount, 0);
  const totalTax = computedItems.reduce((s, i) => s + i.tax, 0);
  const grandTotal = subtotal + totalTax;

  const selectedClient = clients.find((c) => c.id === watchedClientId);
  const watchedIsGst = watch("isGstInvoice");

  const taxByRate = watchedLineItems.reduce<Record<number, number>>(
    (acc, item, i) => {
      const rate = item.gstRate || 0;
      acc[rate] = (acc[rate] || 0) + computedItems[i].tax;
      return acc;
    },
    {},
  );

  const onSubmit = async (values: CreateInvoicePayload) => {
    setServerError("");
    try {
      if (!businessId) throw new Error("Business ID is required");
      const payload: CreateInvoicePayload = {
        ...values,
        businessId,
        saveAsDraft: isDraftRef.current,
        lineItems: values.lineItems.map((item) => ({
          ...item,
          hsnSac: item.hsnSac || undefined,
        })),
      };
      const invoice = await createInvoice(payload);
      router.refresh();
      router.push(`/invoices/${invoice.id}`);
    } catch (err: unknown) {
      let message = "Failed to create invoice";
      if (typeof err === "object" && err !== null) {
        const e = err as {
          response?: { data?: { message?: string } };
          message?: string;
        };
        message = e.response?.data?.message || e.message || message;
      }
      setServerError(message);
    }
  };

  return (
    <div
      className={`min-h-full transition-opacity duration-500 ${
        mounted ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Page header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Link
            href="/invoices"
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-border text-muted-foreground hover:bg-muted hover:text-foreground hover:border-primary/30 transition-all duration-200"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">New Invoice</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Fill in the details to generate an invoice
              </p>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-4 py-2 border border-border text-sm font-medium rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground transition-all duration-200"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              isDraftRef.current = true;
              handleSubmit(onSubmit)();
            }}
            className="px-4 py-2 border border-border text-sm font-semibold rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50 transition-all duration-200"
          >
            Save as Draft
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              isDraftRef.current = false;
              handleSubmit(onSubmit)();
            }}
            className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 hover:shadow-md hover:shadow-primary/20 disabled:opacity-50 transition-all duration-200 shadow-sm shadow-primary/15"
          >
            {isSubmitting ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                Creating...
              </>
            ) : (
              <>
                Create Invoice
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Business state warning */}
      {businessStateWarning && (
        <div className="flex items-start gap-3 bg-status-pending/10 border border-status-pending-foreground/20 rounded-xl px-4 py-3 mb-6">
          <AlertTriangle className="w-4 h-4 text-status-pending-foreground mt-0.5 shrink-0" />
          <p className="text-sm text-status-pending-foreground">
            Your business state is not set. IGST will be applied to all
            invoices.{" "}
            <Link
              href="/settings"
              className="font-semibold underline underline-offset-2"
            >
              Fix in Settings
            </Link>
          </p>
        </div>
      )}

      <form
        onSubmit={(e) => e.preventDefault()}
        noValidate
        className="flex flex-col lg:flex-row gap-6 items-start"
      >
        <div className="flex-1 min-w-0 space-y-4">
          {/* Section 1: Invoice Details */}
          <SectionCard
            step="01"
            title="Invoice Details"
            icon={<FileText className="w-3.5 h-3.5" />}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelBase}>
                  Invoice No <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  placeholder="A00172"
                  {...register("number", {
                    required: "Invoice number is required",
                  })}
                  className={errors.number ? inputError : inputNormal}
                />
                <FieldError message={errors.number?.message} />
              </div>

              <div>
                <label className={labelBase}>
                  Client <span className="text-destructive">*</span>
                </label>
                <Controller
                  name="clientId"
                  control={control}
                  rules={{ required: "Select a client" }}
                  render={({ field }) => (
                    <select
                      {...field}
                      className={errors.clientId ? inputError : inputNormal}
                    >
                      <option value="">Select client</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                />
                <FieldError message={errors.clientId?.message} />
              </div>

              <div>
                <label className={labelBase}>
                  Due Date <span className="text-destructive">*</span>
                </label>
                <input
                  type="date"
                  {...register("dueDate", { required: "Due date is required" })}
                  className={errors.dueDate ? inputError : inputNormal}
                />
                <FieldError message={errors.dueDate?.message} />
              </div>

              <div>
                <label className={labelBase}>
                  Place of Supply <span className="text-destructive">*</span>
                </label>
                <Controller
                  name="placeOfSupply"
                  control={control}
                  rules={{ required: "Place of supply is required" }}
                  render={({ field }) => (
                    <select
                      {...field}
                      className={
                        errors.placeOfSupply ? inputError : inputNormal
                      }
                    >
                      <option value="">Select state</option>
                      {STATES.map((s) => (
                        <option key={s.key} value={s.value}>
                          {s.value}
                        </option>
                      ))}
                    </select>
                  )}
                />
                <FieldError message={errors.placeOfSupply?.message} />
              </div>
            </div>

            {/* Tax type hint */}
            <div className="mt-4 flex items-center gap-2 p-3 bg-muted/60 border border-border/50 rounded-xl text-xs">
              <span className="text-muted-foreground">Tax type:</span>
              <span className="font-semibold text-foreground">
                {taxTypeLabel}
              </span>
            </div>

            {/* GST invoice toggle */}
            <label className="mt-3 flex items-center gap-3 p-3 bg-muted/60 border border-border/50 rounded-xl cursor-pointer hover:bg-muted/80 transition-colors duration-200">
              <Controller
                name="isGstInvoice"
                control={control}
                render={({ field }) => (
                  <input
                    type="checkbox"
                    id="isGstInvoice"
                    checked={field.value}
                    onChange={field.onChange}
                    className="w-4 h-4 accent-primary rounded"
                  />
                )}
              />
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">
                  Mark as GST Invoice
                </p>
                {watchedIsGst && selectedClient && !selectedClient.gstin && (
                  <p className="flex items-center gap-1.5 text-xs text-status-pending-foreground mt-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    No client GSTIN — this will be treated as a B2C (consumer) sale.
                  </p>
                )}
              </div>
            </label>
          </SectionCard>

          {/* Section 2: Line Items */}
          <SectionCard
            step="02"
            title="Line Items"
            icon={<Package className="w-3.5 h-3.5" />}
          >
            {/* Desktop table header — columns now match the row layout */}
            <div className="hidden md:grid md:grid-cols-12 gap-2 mb-3 px-1">
              <p className="col-span-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Description
              </p>
              <p className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                HSN/SAC
              </p>
              <p className="col-span-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Qty
              </p>
              <p className="col-span-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Unit
              </p>
              <p className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Rate (₹)
              </p>
              <p className="col-span-1 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                GST
              </p>
              <p className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide text-right">
                Amount
              </p>
            </div>

            <div className="space-y-2.5">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="group md:grid md:grid-cols-12 gap-2 flex flex-col p-3 md:p-2 md:px-1 border border-border md:border-0 rounded-xl md:rounded-none bg-muted/20 md:bg-transparent hover:bg-muted/30 md:hover:bg-muted/10 transition-colors duration-150"
                >
                  {/* Description */}
                  <div className="md:col-span-3">
                    <label className="md:hidden text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                      Description *
                    </label>
                    <input
                      type="text"
                      placeholder="Service / product"
                      {...register(`lineItems.${index}.description`, {
                        required: "Required",
                      })}
                      className={
                        errors.lineItems?.[index]?.description
                          ? inputError
                          : inputNormal
                      }
                    />
                    <FieldError
                      message={errors.lineItems?.[index]?.description?.message}
                    />
                  </div>

                  {/* HSN/SAC */}
                  <div className="md:col-span-2">
                    <label className="md:hidden text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                      HSN/SAC
                    </label>
                    <input
                      type="text"
                      placeholder="997331"
                      {...register(`lineItems.${index}.hsnSac`)}
                      className={inputNormal}
                    />
                  </div>

                  {/* Qty */}
                  <div className="md:col-span-1">
                    <label className="md:hidden text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                      Qty
                    </label>
                    <input
                      type="number"
                      min="1"
                      {...register(`lineItems.${index}.quantity`, {
                        required: "Required",
                        min: { value: 1, message: "Min 1" },
                        valueAsNumber: true,
                      })}
                      className={
                        errors.lineItems?.[index]?.quantity
                          ? inputError
                          : inputNormal
                      }
                    />
                  </div>

                  {/* Unit */}
                  <div className="md:col-span-1">
                    <label className="md:hidden text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                      Unit
                    </label>
                    <Controller
                      name={`lineItems.${index}.unit`}
                      control={control}
                      render={({ field }) => (
                        <select {...field} className={inputNormal}>
                          {UQC_OPTIONS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </select>
                      )}
                    />
                  </div>

                  {/* Rate */}
                  <div className="md:col-span-2">
                    <label className="md:hidden text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                      Rate (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      {...register(`lineItems.${index}.rate`, {
                        required: "Required",
                        min: { value: 0, message: "Min 0" },
                        valueAsNumber: true,
                      })}
                      className={
                        errors.lineItems?.[index]?.rate
                          ? inputError
                          : inputNormal
                      }
                    />
                  </div>

                  {/* GST Rate */}
                  <div className="md:col-span-1">
                    <label className="md:hidden text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                      GST %
                    </label>
                    <Controller
                      name={`lineItems.${index}.gstRate`}
                      control={control}
                      render={({ field }) => (
                        <select
                          {...field}
                          onChange={(e) =>
                            field.onChange(parseFloat(e.target.value))
                          }
                          className={inputNormal}
                        >
                          {GST_RATES.map((r) => (
                            <option key={r.label} value={r.value}>
                              {r.value}%
                            </option>
                          ))}
                        </select>
                      )}
                    />
                  </div>

                  {/* Amount + Remove */}
                  <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-2">
                    <span className="text-sm font-semibold text-foreground tabular-nums">
                      ₹
                      {computedItems[index]?.total.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      title="Remove item"
                      className="p-1.5 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-20 transition-all duration-200 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add line item */}
            <button
              type="button"
              onClick={() => append(DEFAULT_LINE_ITEM)}
              className="mt-4 flex items-center gap-2 text-sm text-primary hover:text-primary/80 font-semibold transition-colors duration-200 group"
            >
              <PlusCircle className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              Add line item
            </button>

            {/* Totals */}
            <div className="mt-6 pt-4 border-t border-border space-y-2">
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  ₹
                  {subtotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              {Object.entries(taxByRate)
                .filter(([, amount]) => amount > 0)
                .map(([rate, amount]) => (
                  <div
                    key={rate}
                    className="flex justify-between text-sm text-muted-foreground"
                  >
                    <span>GST @ {rate}%</span>
                    <span className="tabular-nums">
                      ₹
                      {amount.toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                ))}
              <div className="flex justify-between font-bold text-foreground text-base pt-3 border-t border-border">
                <span>Grand Total</span>
                <span className="text-primary tabular-nums">
                  ₹
                  {grandTotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
            </div>
          </SectionCard>

          {/* Section 3: Notes */}
          <SectionCard
            step="03"
            title="Notes"
            icon={<MessageSquare className="w-3.5 h-3.5" />}
          >
            <textarea
              rows={3}
              placeholder="Payment terms, additional information, or any other notes for this invoice..."
              {...register("notes")}
              className={`${inputNormal} resize-none`}
            />
          </SectionCard>

          {serverError && (
            <div className="flex items-center gap-2.5 p-3.5 bg-destructive/10 border border-destructive/20 rounded-xl">
              <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
              <p className="text-sm text-destructive font-medium">
                {serverError}
              </p>
            </div>
          )}

          {/* Mobile action buttons */}
          <div className="flex gap-3 lg:hidden pb-8">
            <button
              type="button"
              onClick={() => router.back()}
              className="flex-1 px-4 py-2.5 border border-border text-sm font-medium rounded-lg text-muted-foreground hover:bg-muted transition-all duration-200"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                isDraftRef.current = false;
                handleSubmit(onSubmit)();
              }}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-all duration-200"
            >
              {isSubmitting ? (
                "Creating..."
              ) : (
                <>
                  Create Invoice
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col w-full lg:w-80 lg:sticky lg:top-6 shrink-0 gap-4">
          {/* Summary card */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-border bg-muted/30">
              <h3 className="text-sm font-semibold text-foreground">
                Invoice Summary
              </h3>
            </div>

            <div className="p-5 space-y-4">
              {/* Meta rows */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Hash className="w-3 h-3" />
                    Invoice
                  </span>
                  <span className="text-xs font-semibold text-foreground tabular-nums">
                    {watchedNumber || "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <User className="w-3 h-3" />
                    Client
                  </span>
                  <span className="text-xs font-semibold text-foreground text-right max-w-32 truncate">
                    {selectedClient?.name || "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="w-3 h-3" />
                    Due
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    {watchedDueDate
                      ? new Date(watchedDueDate).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "—"}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Layers className="w-3 h-3" />
                    Items
                  </span>
                  <span className="text-xs font-semibold text-foreground">
                    {fields.length}
                  </span>
                </div>
              </div>

              <div className="border-t border-border pt-4 space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    ₹
                    {subtotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Tax</span>
                  <span className="tabular-nums">
                    ₹
                    {totalTax.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>

              {/* Grand total highlight */}
              <div className="bg-primary/8 border border-primary/15 rounded-xl p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1 font-medium">
                  Grand Total
                </p>
                <p className="text-2xl font-bold text-primary tabular-nums">
                  ₹
                  {grandTotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </p>
              </div>

              {/* Line item breakdown */}
              {fields.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                    Breakdown
                  </p>
                  {watchedLineItems.map((item, i) => (
                    <div
                      key={i}
                      className="flex justify-between items-center gap-2 py-1.5 border-b border-border/40 last:border-0"
                    >
                      <span className="text-xs text-muted-foreground truncate flex-1">
                        {item.description || `Item ${i + 1}`}
                      </span>
                      <span className="text-xs font-medium text-foreground shrink-0 tabular-nums">
                        ₹
                        {computedItems[i]?.total.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Payment options card */}
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-foreground mb-0.5">
              Payment Options
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Control how clients can pay this invoice
            </p>

            <div className="space-y-2">
              {/* UPI QR */}
              <label className="flex items-center gap-3 p-3 bg-muted/40 border border-border/50 rounded-xl cursor-pointer hover:bg-muted/70 transition-colors duration-200">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Include UPI QR code
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Adds a scannable QR to the PDF
                  </p>
                </div>
                <Controller
                  name="showPaymentQR"
                  control={control}
                  render={({ field }) => (
                    <Toggle checked={field.value} onChange={field.onChange} />
                  )}
                />
              </label>

              {/* Reverse charge */}
              <label className="flex items-center gap-3 p-3 bg-muted/40 border border-border/50 rounded-xl cursor-pointer hover:bg-muted/70 transition-colors duration-200">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Reverse charge
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Tax liability shifts to the recipient
                  </p>
                </div>
                <Controller
                  name="reverseCharge"
                  control={control}
                  render={({ field }) => (
                    <Toggle checked={field.value} onChange={field.onChange} />
                  )}
                />
              </label>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
