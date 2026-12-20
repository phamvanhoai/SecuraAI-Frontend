"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import type { InputHTMLAttributes } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { RiskTextarea as Textarea } from "./risk-text-fields";
import { acceptanceCostSchema, type AcceptanceCost } from "../schemas/acceptance-cost-schema";

function MoneyInput({ value, currency, onValueChange, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  currency: AcceptanceCost["currency"];
  onValueChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const composing = useRef(false);
  const [compositionText, setCompositionText] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const separator = currency === "VND" ? "." : ",";
  // Keep invalid values visible so validation can reject them without changing the amount.
  const canFormat = currency === "VND" ? /^\d*$/.test(value) : /^\d*(\.\d*)?$/.test(value);
  const [whole = "", fraction] = value.split(".");
  const display = canFormat
    ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, separator) + (fraction !== undefined ? `.${fraction}` : "")
    : value;
  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return;
    let remaining = caret.current;
    let position = 0;
    while (position < display.length && remaining > 0) {
      if (!canFormat || display[position] !== separator) remaining--;
      position++;
    }
    input.current.setSelectionRange(position, position);
    caret.current = null;
  }, [display, separator, canFormat, revision]);
  const changeAmount = (field: HTMLInputElement) => {
    const entered = field.value;
    const strip = (text: string) => canFormat ? text.split(separator).join("") : text;
    caret.current = strip(entered.slice(0, field.selectionStart ?? entered.length)).length;
    onValueChange(strip(entered));
    setRevision((previous) => previous + 1);
  };
  return <Input {...props} ref={input} value={compositionText ?? display} inputMode={currency === "VND" ? "numeric" : "decimal"}
    onCompositionStart={(event) => {
      composing.current = true;
      caret.current = null;
      setCompositionText(event.currentTarget.value);
    }}
    onCompositionEnd={(event) => {
      composing.current = false;
      setCompositionText(null);
      changeAmount(event.currentTarget);
    }}
    onKeyDown={(event) => {
      const field = event.currentTarget;
      const start = field.selectionStart;
      if (composing.current || !canFormat || start === null || start !== field.selectionEnd) return;
      // Skip formatting separators so Backspace/Delete removes a digit, not just a separator.
      if (event.key === "Backspace" && start > 0 && display[start - 1] === separator)
        field.setSelectionRange(start - 1, start - 1);
      if (event.key === "Delete" && display[start] === separator)
        field.setSelectionRange(start + 1, start + 1);
    }}
    onChange={(event) => {
      // Let Vietnamese input methods finish composing before changing text or the caret.
      if (composing.current) {
        setCompositionText(event.currentTarget.value);
        return;
      }
      changeAmount(event.currentTarget);
    }} />;
}

export function AcceptanceCostFields({ value, onChange }: { value: AcceptanceCost; onChange: (value: AcceptanceCost) => void }) {
  const prefix = useId();
  const [visited, setVisited] = useState<Partial<Record<keyof AcceptanceCost, boolean>>>({});
  const result = acceptanceCostSchema.safeParse(value);
  const error = (field: keyof AcceptanceCost) => visited[field] && !result.success ? result.error.issues.find((issue) => issue.path[0] === field)?.message : undefined;
  const validation = (field: keyof AcceptanceCost) => ({
    onBlur: () => setVisited((prior) => ({ ...prior, [field]: true })),
    "aria-invalid": Boolean(error(field)),
    "aria-describedby": error(field) ? `${prefix}-${field}-error` : undefined,
  });
  const feedback = (field: keyof AcceptanceCost) => error(field) ? <p id={`${prefix}-${field}-error`} className="text-danger text-sm" role="alert">{error(field)}</p> : null;
  return <fieldset className="border-border space-y-4 rounded-lg border p-4">
    <legend className="px-1 font-semibold">Acceptance cost justification</legend>
    <p className="text-muted text-sm">No additional treatment action (không làm gì thêm). Existing controls and monitoring continue. This is a proposal, not approval.</p>
    <p className="text-muted text-sm">Compare the total cost to fix and total expected loss over the same period, in the same currency. Include one-time and operating costs in the estimate. These figures do not automatically authorize acceptance.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <div><label className="space-y-1 text-sm font-medium">Cost to fix *<MoneyInput {...validation("costToFix")} currency={value.currency} value={value.costToFix} required onValueChange={(costToFix) => onChange({ ...value, costToFix })} /></label>{feedback("costToFix")}</div>
      <div><label className="space-y-1 text-sm font-medium">Expected loss *<MoneyInput {...validation("expectedLoss")} currency={value.currency} value={value.expectedLoss} required onValueChange={(expectedLoss) => onChange({ ...value, expectedLoss })} /></label>{feedback("expectedLoss")}</div>
      <label className="space-y-1 text-sm font-medium">Currency *<Select value={value.currency} onChange={(e) => onChange({ ...value, currency: e.target.value === "USD" ? "USD" : "VND" })}><option value="VND">VND</option><option value="USD">USD</option></Select></label>
      <div><label className="space-y-1 text-sm font-medium">Comparison period (months) *<Input {...validation("periodMonths")} type="number" min={1} max={120} step={1} required value={value.periodMonths || ""} onChange={(e) => onChange({ ...value, periodMonths: Number(e.target.value) })} /></label>{feedback("periodMonths")}</div>
    </div>
    <div><label className="block space-y-1 text-sm font-medium">Estimation basis and acceptance rationale *<Textarea {...validation("basis")} value={value.basis} minLength={10} maxLength={2000} required rows={3} onChange={(e) => onChange({ ...value, basis: e.target.value })} /></label>{feedback("basis")}</div>
    <p className="text-muted text-xs">Use whole VND amounts (12.345), or up to two decimal places for USD (12,345.50). Grouping separators are added automatically. Expected loss is an estimate, not a guaranteed outcome.</p>
  </fieldset>;
}

export function AcceptanceCostSummary({ value }: { value: AcceptanceCost | null | undefined }) {
  if (!value) return <p className="text-warning text-sm">Acceptance cost justification not recorded. Update the eligible plan before submitting a new acceptance.</p>;
  const display = (amount: string) => `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(Number(amount))} ${value.currency}`;
  return <section aria-label="Acceptance cost justification" className="border-border space-y-2 rounded-lg border p-3 text-sm">
    <p className="font-medium">No additional treatment action — acceptance requires approval.</p>
    <dl className="grid gap-2 sm:grid-cols-2"><div><dt className="text-muted">Cost to fix</dt><dd>{display(value.costToFix)}</dd></div><div><dt className="text-muted">Expected loss</dt><dd>{display(value.expectedLoss)}</dd></div></dl>
    <p>Comparison period: {value.periodMonths} months (same currency and period).</p>
    <p className="whitespace-pre-wrap wrap-anywhere">{value.basis}</p>
    <p className="text-muted">Financial estimates support the decision; they do not automatically approve it.</p>
  </section>;
}
