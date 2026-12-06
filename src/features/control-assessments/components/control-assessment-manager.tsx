"use client";
import {
  ClipboardCheck,
  Ellipsis,
  History,
  Library,
  Paperclip,
  Pencil,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/data-display/data-table";
import { Pagination } from "@/components/data-display/pagination";
import {
  ProductPageHeader,
  ProductPanel,
  StatusBadge,
} from "@/components/data-display/static-product";
import { useToast } from "@/components/feedback/toast";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { implementationSchema } from "../schemas/control-catalog-schema";
import { ValidatedTextarea as Textarea } from "@/components/ui/validated-text-fields";
import { useSessionUser } from "@/features/authentication-account";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api/api-error";
import {
  useControlAssessments,
  useCreateControlAssessment,
} from "../hooks/use-control-assessments";
import {
  resultForEffectiveness,
  type ControlAssessmentItem,
} from "../schemas/control-assessment-schema";
import { ControlEvidenceDialog } from "./control-evidence-dialog";
import { ControlEditor } from "./control-editor";

const labels = {
  effective: "Effective",
  partially_effective: "Partially effective",
  ineffective: "Ineffective",
} as const;
const tones = {
  effective: "success",
  partially_effective: "warning",
  ineffective: "danger",
} as const;
export function ControlAssessmentManager() {
  const session = useSessionUser();
  const [activeTab, setActiveTab] = useState<"assessments" | "catalog">(
    "assessments",
  );
  const [editor, setEditor] = useState<{ controlId?: string }>();
  const [evidenceControl, setEvidenceControl] = useState<string>();
  const canCreate =
    session.data?.permissions.includes("controls.create") ?? false;
  const canEdit =
    session.data?.permissions.includes("controls.update") ?? false;
  const enabled =
    session.data?.permissions.includes("compliance.assess-controls") ?? false;
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState<string>();
  const query = useControlAssessments(
    { page, limit: 10, ...(q ? { q } : {}) },
    enabled,
  );

  const mutation = useCreateControlAssessment();
  const toast = useToast();
  const ref = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState<ControlAssessmentItem>();
  const [evidenceIds, setEvidenceIds] = useState<string[]>([]);
  const [method, setMethod] = useState("");
  const [effectiveness, setEffectiveness] = useState("");
  const validScore =
    effectiveness.trim() !== "" &&
    Number.isFinite(Number(effectiveness)) &&
    Number(effectiveness) >= 0 &&
    Number(effectiveness) <= 100;
  const result = resultForEffectiveness(Number(effectiveness));
  const [notes, setNotes] = useState("");
  const [implementationStatus, setImplementationStatus] =
    useState<ControlAssessmentItem["implementationStatus"]>("not_implemented");
  const [implementationChangeReason, setImplementationChangeReason] =
    useState("");
  const [assessmentTab, setAssessmentTab] = useState<"assess" | "history">(
    "assess",
  );
  const [historyPage, setHistoryPage] = useState(1);
  const historyPageSize = 5;
  const [error, setError] = useState<string>();
  const [stale, setStale] = useState(false);
  const open = (item: ControlAssessmentItem) => {
    setStale(false);
    setSelected(item);
    setEvidenceIds([]);
    setImplementationStatus(item.implementationStatus);
    setImplementationChangeReason("");
    setMethod("");
    setEffectiveness(item.assessments[0]?.effectiveness?.toString() ?? "");
    setNotes("");
    setAssessmentTab("assess");
    setHistoryPage(1);
    setError(undefined);
    ref.current?.showModal();
  };
  const eligibilityReason = selected && selected.applicability !== "applicable"
    ? "Only Applicable controls can be assessed for operating effectiveness. Update applicability in Edit Control, then reopen this form."
    : selected && !["partially_implemented", "implemented"].includes(implementationStatus)
      ? "Select Partially implemented or Implemented to assess operating effectiveness. Record actual deployment progress and explain any status change."
      : undefined;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || stale || mutation.isPending) return;
    if (eligibilityReason) { setError(eligibilityReason); return; }
    if (!evidenceIds.length) { setError("Select at least one Evidence item used for this assessment."); return; }
    if (
      implementationStatus !== selected.implementationStatus &&
      (implementationChangeReason.trim().length < 10 || implementationChangeReason.trim().length > 2000)
    ) {
      setError("Explain the implementation change using 10-2,000 characters.");
      return;
    }
    const score = Number(effectiveness);
    if (
      !effectiveness.trim() ||
      !Number.isFinite(score) ||
      method.trim().length < 3 ||
      method.trim().length > 1000 ||
      notes.trim().length < 10 ||
      notes.trim().length > 5000 ||
      score < 0 ||
      score > 100
    ) {
      setError(
        "Complete the test method, effectiveness (0–100), and assessment notes.",
      );
      return;
    }
    try {
      await mutation.mutateAsync({
        controlId: selected.id,
        body: {
          evidenceIds,
          testMethod: method.trim(),
          result,
          effectiveness: score,
          notes: notes.trim(),
          implementationStatus,
          expectedImplementationStatus: selected.implementationStatus,
          ...(implementationStatus !== selected.implementationStatus
            ? { implementationChangeReason: implementationChangeReason.trim() }
            : {}),
        },
      });
      ref.current?.close();
      toast.success(
        "Control effectiveness assessed",
        `${selected.controlCode} was recorded as ${labels[result].toLowerCase()}.`,
      );
    } catch (cause: unknown) {
      if (cause instanceof ApiError && [401, 403, 409].includes(cause.status))
        setStale(true);
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to save the assessment.",
      );
    }
  };
  const columns: readonly DataTableColumn<ControlAssessmentItem>[] = [
    {
      key: "control",
      header: "Control",
      cell: (item) => (
        <span className="block min-w-56">
          <strong className="block">{item.name}</strong>
          <span className="text-muted text-xs">{item.controlCode}</span>
        </span>
      ),
    },
    {
      key: "implementation",
      header: "Implementation",
      cell: (item) => (
        <span className="text-sm">
          <strong className="block font-medium">
            {item.applicability.replaceAll("_", " ")}
          </strong>
          <span className="text-muted">
            {item.implementationStatus.replaceAll("_", " ")}
          </span>
        </span>
      ),
    },
    {
      key: "evidence",
      header: "Evidence",
      cell: (item) => `${item.evidence.length} eligible`,
    },
    {
      key: "latest",
      header: "Latest result",
      cell: (item) => {
        const latest = item.assessments[0];
        return latest?.result ? (
          <div className="space-y-1">
            <StatusBadge tone={tones[latest.result]}>{labels[latest.result]}</StatusBadge>
            {item.reviewRequired ? <div>
              <StatusBadge tone="warning">Review required</StatusBadge>
              <ul className="mt-1 max-w-sm space-y-1 text-xs text-muted">{item.reviewReasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
            </div> : null}
          </div>
        ) : (
          <StatusBadge tone="neutral">Not assessed</StatusBadge>
        );
      },
    },
    {
      key: "owner",
      header: "Control owner",
      cell: (item) =>
        item.owner?.fullName ?? <span className="text-muted">Unassigned</span>,
    },
    {
      key: "action",
      header: "Action",
      cell: (item) => (
        <DropdownMenu
          className="w-fit"
          label={
            <span className="grid size-8 place-items-center">
              <span className="sr-only">Actions for {item.controlCode}</span>
              <Ellipsis
                aria-hidden="true"
                className="size-5"
                strokeWidth={1.8}
              />
            </span>
          }
        >
          {item.canManageEvidence ? (
            <button
              type="button"
              className="hover:bg-neutral-soft focus-visible:outline-brand flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2"
              onClick={() => setEvidenceControl(item.id)}
            >
              <Paperclip className="size-4" aria-hidden="true" />
              Evidence
            </button>
          ) : null}
          <button
            type="button"
            className="hover:bg-neutral-soft focus-visible:outline-brand flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!item.evidence.length}
            onClick={() => open(item)}
          >
            <ClipboardCheck className="size-4" aria-hidden="true" />
            Assess
          </button>
          {canEdit ? (
            <button
              type="button"
              className="hover:bg-neutral-soft focus-visible:outline-brand flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2"
              onClick={() => setEditor({ controlId: item.id })}
            >
              <Pencil className="size-4" aria-hidden="true" />
              Edit
            </button>
          ) : null}
        </DropdownMenu>
      ),
    },
  ];

  const catalogColumns: readonly DataTableColumn<ControlAssessmentItem>[] = [
    {
      key: "control",
      header: "Control",
      cell: (item) => (
        <span className="block min-w-56">
          <strong className="block">{item.name}</strong>
          <span className="text-muted text-xs">{item.controlCode}</span>
        </span>
      ),
    },
    {
      key: "description",
      header: "Purpose",
      cell: (item) => (
        <span className="text-muted line-clamp-2 block max-w-sm text-sm">
          {item.description ?? "No description provided"}
        </span>
      ),
    },
    {
      key: "owner",
      header: "Control owner",
      cell: (item) =>
        item.owner?.fullName ?? <span className="text-muted">Unassigned</span>,
    },
    {
      key: "configuration",
      header: "Configuration",
      cell: (item) => (
        <span className="text-sm">
          <strong className="block font-medium">
            {item.applicability.replaceAll("_", " ")}
          </strong>
          <span className="text-muted">
            {item.implementationStatus.replaceAll("_", " ")}
          </span>
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      cell: (item) => (
        <Button
          type="button"
          variant="secondary"
          disabled={!canEdit}
          onClick={() => setEditor({ controlId: item.id })}
        >
          <Pencil className="size-4" aria-hidden="true" />
          Edit
        </Button>
      ),
    },
  ];

  if (session.isPending)
    return (
      <div
        className="bg-neutral-soft h-56 animate-pulse rounded-xl"
        aria-label="Checking access"
      />
    );
  if (!enabled)
    return (
      <Alert>
        You do not have access to Control Effectiveness. Assigned Control Owners
        can view their controls.
      </Alert>
    );

  return (
    <>
      {/* ── Page header — title & primary action switch per tab ── */}
      <ProductPageHeader
        title={
          activeTab === "assessments"
            ? "Control Effectiveness"
            : "Control Catalog"
        }
        description={
          activeTab === "assessments"
            ? "Assess whether implemented controls operate effectively using testing results and supporting evidence."
            : "Manage the library of security controls. Create controls and assign ownership before assessment."
        }
        showSampleNotice={false}
        {...(canCreate
          ? {
              primaryAction: "Create control",
              onPrimaryAction: () => setEditor({}),
            }
          : {})}
      />

      {/* ── Pill tab switcher — identical pattern to LogSourcesManager ── */}
      <div className="hidden" aria-hidden="true">
        <div className="border-border bg-surface inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab("assessments")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all",
              activeTab === "assessments"
                ? "bg-brand text-brand-contrast font-semibold shadow-xs"
                : "text-muted hover:bg-neutral-soft hover:text-foreground",
            )}
          >
            <ShieldCheck
              aria-hidden="true"
              className={cn(
                "size-4",
                activeTab === "assessments"
                  ? "text-brand-contrast"
                  : "text-muted",
              )}
              strokeWidth={2}
            />
            <span>Control assessments</span>
            {query.data ? (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-bold transition-colors",
                  activeTab === "assessments"
                    ? "text-brand-contrast bg-white/20"
                    : "border-border bg-neutral-soft text-muted border",
                )}
              >
                {query.data.pagination.total}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all",
              activeTab === "catalog"
                ? "bg-brand text-brand-contrast font-semibold shadow-xs"
                : "text-muted hover:bg-neutral-soft hover:text-foreground",
            )}
          >
            <Library
              aria-hidden="true"
              className={cn(
                "size-4",
                activeTab === "catalog" ? "text-brand-contrast" : "text-muted",
              )}
              strokeWidth={2}
            />
            <span>Control catalog</span>
          </button>
        </div>
      </div>

      {/* ── Tab content ── */}
      {activeTab === "assessments" ? (
        <ProductPanel
          title="Security controls"
          description={
            query.data
              ? `${query.data.pagination.total} controls found`
              : "Control assessment list"
          }
        >
          <div className="space-y-4 p-5">
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setQ(search.trim() || undefined);
              }}
            >
              <Input
                aria-label="Search controls"
                placeholder="Control code or name"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <Button type="submit">
                <Search className="size-4" aria-hidden="true" />
                Search
              </Button>
            </form>
            {query.isError ? (
              <Alert>
                Unable to load controls.{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => void query.refetch()}
                >
                  Try again
                </button>
              </Alert>
            ) : query.isPending ? (
              <div className="bg-neutral-soft h-64 animate-pulse rounded-xl" />
            ) : query.data.items.length ? (
              <DataTable
                columns={columns}
                rows={query.data.items}
                getRowKey={(item) => item.id}
              />
            ) : (
              <div className="py-12 text-center">
                <ShieldCheck
                  aria-hidden="true"
                  className="text-muted mx-auto size-10 stroke-1"
                />
                <h3 className="mt-2 text-base font-semibold">
                  {q
                    ? "No matching controls found"
                    : canCreate
                      ? "No controls available"
                      : "No controls assigned"}
                </h3>
                <p className="text-muted mx-auto mt-1 max-w-sm text-sm">
                  {q
                    ? "No controls match the current search. Try another term or clear the search."
                    : canCreate
                      ? "No security controls have been created yet."
                      : "No security controls are currently assigned to you."}
                </p>
                {q ? (
                  <Button
                    className="mt-4 min-h-9 text-xs"
                    onClick={() => {
                      setSearch("");
                      setQ(undefined);
                      setPage(1);
                    }}
                    type="button"
                    variant="secondary"
                  >
                    Clear search
                  </Button>
                ) : canCreate ? (
                  <Button
                    className="mt-4 min-h-9 text-xs"
                    onClick={() => setEditor({})}
                    type="button"
                  >
                    Create control
                  </Button>
                ) : null}
              </div>
            )}
            {query.data ? (
              <Pagination
                page={page}
                pageCount={query.data.pagination.totalPages}
                onPageChange={setPage}
              />
            ) : null}
          </div>
        </ProductPanel>
      ) : (
        <ProductPanel
          title="Control library"
          description="All controls available in the catalog. Use the controls above to create or edit entries."
        >
          <div className="space-y-4 p-5">
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault();
                setPage(1);
                setQ(search.trim() || undefined);
              }}
            >
              <Input
                aria-label="Search catalog"
                placeholder="Control code or name"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <Button type="submit">
                <Search className="size-4" aria-hidden="true" />
                Search
              </Button>
            </form>
            {query.isError ? (
              <Alert>
                Unable to load controls.{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => void query.refetch()}
                >
                  Try again
                </button>
              </Alert>
            ) : query.isPending ? (
              <div className="bg-neutral-soft h-64 animate-pulse rounded-xl" />
            ) : query.data.items.length ? (
              <DataTable
                columns={catalogColumns}
                rows={query.data.items}
                getRowKey={(item) => item.id}
              />
            ) : (
              <div className="py-12 text-center">
                <ShieldCheck
                  aria-hidden="true"
                  className="text-muted mx-auto size-10 stroke-1"
                />
                <h3 className="mt-2 text-base font-semibold">
                  {q
                    ? "No matching controls found"
                    : canCreate
                      ? "No controls available"
                      : "No controls assigned"}
                </h3>
                <p className="text-muted mx-auto mt-1 max-w-sm text-sm">
                  {q
                    ? "No controls match the current search. Try another term or clear the search."
                    : canCreate
                      ? "No security controls have been created yet."
                      : "No security controls are currently assigned to you."}
                </p>
                {q ? (
                  <Button
                    className="mt-4 min-h-9 text-xs"
                    onClick={() => {
                      setSearch("");
                      setQ(undefined);
                      setPage(1);
                    }}
                    type="button"
                    variant="secondary"
                  >
                    Clear search
                  </Button>
                ) : canCreate ? (
                  <Button
                    className="mt-4 min-h-9 text-xs"
                    onClick={() => setEditor({})}
                    type="button"
                  >
                    Create control
                  </Button>
                ) : null}
              </div>
            )}
            {query.data ? (
              <Pagination
                page={page}
                pageCount={query.data.pagination.totalPages}
                onPageChange={setPage}
              />
            ) : null}
          </div>
        </ProductPanel>
      )}

      {/* ── Shared overlays ── */}
      {evidenceControl ? (
        <ControlEvidenceDialog
          controlId={evidenceControl}
          onClose={() => setEvidenceControl(undefined)}
        />
      ) : null}
      {editor ? (
        <ControlEditor {...editor} onClose={() => setEditor(undefined)} />
      ) : null}

      {/* ── Assess dialog ── */}
      <Dialog
        title={selected ? `Assess ${selected.controlCode}` : "Assess control"}
        dialogRef={ref}
        className="max-h-[calc(100dvh-2rem)] w-[min(44rem,calc(100%-2rem))] overflow-y-auto"
      >
        <div
          className="border-border bg-surface mb-4 inline-flex w-full gap-1 rounded-xl border p-1 shadow-xs sm:w-auto"
          role="tablist"
          aria-label="Control assessment views"
        >
          <button
            id="control-assess-tab"
            type="button"
            role="tab"
            aria-selected={assessmentTab === "assess"}
            aria-controls="control-assessment-panel"
            tabIndex={assessmentTab === "assess" ? 0 : -1}
            className={`min-h-10 flex-1 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors sm:flex-none ${assessmentTab === "assess" ? "bg-brand text-brand-contrast font-semibold shadow-xs" : "text-muted hover:bg-neutral-soft hover:text-foreground"}`}
            onClick={() => setAssessmentTab("assess")}
            onKeyDown={(event) => {
              if (
                ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              ) {
                event.preventDefault();
                setAssessmentTab("assess");
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>("#control-history-tab")
                  ?.focus();
              }
            }}
          >
            Assess control
          </button>
          <button
            id="control-history-tab"
            type="button"
            role="tab"
            aria-selected={assessmentTab === "history"}
            aria-controls="control-history-panel"
            tabIndex={assessmentTab === "history" ? 0 : -1}
            className={`inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors sm:flex-none ${assessmentTab === "history" ? "bg-brand text-brand-contrast font-semibold shadow-xs" : "text-muted hover:bg-neutral-soft hover:text-foreground"}`}
            onClick={() => setAssessmentTab("history")}
            onKeyDown={(event) => {
              if (
                ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              ) {
                event.preventDefault();
                setAssessmentTab("history");
                event.currentTarget.parentElement
                  ?.querySelector<HTMLButtonElement>("#control-assess-tab")
                  ?.focus();
              }
            }}
          >
            <History className="size-4" aria-hidden="true" />
            History ({selected?.assessments.length ?? 0})
          </button>
        </div>
        {assessmentTab === "history" ? (
          <section
            id="control-history-panel"
            role="tabpanel"
            aria-labelledby="control-history-tab"
            className="space-y-3"
          >
            <p className="text-muted text-sm">
              Previous assessment results are read-only. Saving a new assessment
              creates a new record and does not overwrite this history.
            </p>
            {selected?.assessments.length ? (
              selected.assessments
                .slice(
                  (historyPage - 1) * historyPageSize,
                  historyPage * historyPageSize,
                )
                .map((assessment) => {
                  const assessmentLabel = assessment.result
                    ? labels[assessment.result]
                    : "Not assessed";
                  const assessmentTone = assessment.result
                    ? tones[assessment.result]
                    : "neutral";
                  return (
                    <article
                      key={assessment.id}
                      className="border-border rounded-lg border p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{assessmentLabel}</p>
                          <p className="text-muted text-sm">
                            {new Intl.DateTimeFormat("en-GB", {
                              timeZone: "Asia/Ho_Chi_Minh",
                              day: "2-digit", month: "2-digit", year: "numeric",
                              hour: "2-digit", minute: "2-digit", hour12: false,
                            }).format(new Date(assessment.assessedAt))}{" "}
                            (UTC+7)
                          </p>
                        </div>
                        <StatusBadge tone={assessmentTone}>
                          {assessment.effectiveness ?? "—"}% effective
                        </StatusBadge>
                      </div>
                      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-muted">Assessed by</dt>
                          <dd>{assessment.assessor.fullName}</dd>
                        </div>
                        <div>
                          <dt className="text-muted">Test method</dt>
                          <dd className="whitespace-pre-wrap">
                            {assessment.testMethod}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 text-sm whitespace-pre-wrap">
                        {assessment.notes}
                      </p>
                      <section className="mt-3 space-y-2" aria-label="Evidence used">
                        <h4 className="text-sm font-medium">Evidence used</h4>
                        {assessment.evidenceBasis?.length ? assessment.evidenceBasis.map(item => <div key={item.id} className="rounded border border-border p-2 text-sm">
                          <p className="font-medium">{item.name}</p><p>{item.source}</p>
                          <p className="text-muted text-xs">Collected: {new Date(item.collectedAt).toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
                          <p className="text-muted text-xs">Valid until: {item.validUntil ? new Date(item.validUntil).toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh" }) : "No expiry recorded"}</p>
                        </div>) : <p className="text-muted text-sm">Evidence snapshot was not recorded for this historical assessment.</p>}
                      </section>
                    </article>
                  );
                })
            ) : (
              <div className="border-border rounded-lg border border-dashed p-6 text-center">
                <p className="font-medium">No assessment history</p>
                <p className="text-muted mt-1 text-sm">
                  The first saved assessment will appear here.
                </p>
              </div>
            )}
            {selected?.assessments.length ? (
              <Pagination
                page={historyPage}
                pageCount={Math.ceil(
                  selected.assessments.length / historyPageSize,
                )}
                onPageChange={setHistoryPage}
              />
            ) : null}
            <div className="flex justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={() => ref.current?.close()}
              >
                Close
              </Button>
            </div>
          </section>
        ) : (
          <form
            id="control-assessment-panel"
            className="space-y-4"
            onSubmit={submit}
          >
            {selected?.reviewRequired ? <Alert>
              <p className="font-medium">Review required</p>
              <ul className="mt-1 space-y-1 text-sm">{selected.reviewReasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
              <p className="mt-2 text-sm">Review the Control and Evidence, then save a new assessment. Historical results are preserved.</p>
            </Alert> : null}
            {error ? (
              <Alert className="border-danger/25 bg-danger-soft text-danger">
                {error}
              </Alert>
            ) : null}
            {eligibilityReason ? <Alert>{eligibilityReason}</Alert> : null}
            <section className="border-border grid gap-3 rounded-lg border p-4 sm:grid-cols-3">
              <div>
                <p className="text-muted text-xs uppercase">Applicability</p>
                <p className="mt-1">
                  {selected?.applicability.replaceAll("_", " ")}
                </p>
              </div>
              <div>
                <p className="text-muted text-xs uppercase">Implementation</p>
                <p className="mt-1">
                  {selected?.implementationStatus.replaceAll("_", " ")}
                </p>
              </div>
              <div>
                <p className="text-muted text-xs uppercase">Evidence</p>
                <p className="mt-1">
                  {selected?.evidence.map((item) => item.name).join(", ")}
                </p>
              </div>
            </section>
            <div>
              <Label htmlFor="assessmentImplementation">
                Implementation status *
              </Label>
              <Select
                id="assessmentImplementation"
                className="mt-1.5"
                value={implementationStatus}
                required
                onChange={(event) => {
                  const parsed = implementationSchema.safeParse(
                    event.target.value,
                  );
                  if (parsed.success) setImplementationStatus(parsed.data);
                }}
                aria-describedby="implementation-help"
              >
                {implementationSchema.options.map((value) => (
                  <option key={value} value={value}>
                    {value.replaceAll("_", " ")}
                  </option>
                ))}
              </Select>
              <p id="implementation-help" className="text-muted mt-1.5 text-sm">
                Record actual implementation progress. Evidence and
                effectiveness results do not change this status automatically.
                Changes are saved with this assessment.
              </p>
            </div>
            {implementationStatus !== selected?.implementationStatus ? (
              <div>
                <Label htmlFor="implementationChangeReason">
                  Reason for implementation change *
                </Label>
                <Textarea
                  id="implementationChangeReason"
                  className="mt-1.5"
                  rows={3}
                  required
                  minLength={10}
                  maxLength={2000}
                  value={implementationChangeReason}
                  onChange={(event) =>
                    setImplementationChangeReason(event.target.value)
                  }
                  aria-describedby="implementation-reason-help"
                />
                <p
                  id="implementation-reason-help"
                  className="text-muted mt-1.5 text-sm"
                >
                  Explain what was deployed or changed (at least 10 characters).
                  The previous and new statuses, your identity and reason are
                  recorded in the audit log.
                </p>
              </div>
            ) : null}
            <fieldset className="space-y-2 rounded-lg border border-border p-3">
              <legend className="px-1 text-sm font-medium">Evidence used for this assessment *</legend>
              <p className="text-muted text-xs">Select the Evidence you actually reviewed. A snapshot is preserved with this assessment even if links change later.</p>
              {selected?.evidence.map(item => <label key={item.id} className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={evidenceIds.includes(item.id)} onChange={event => setEvidenceIds(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />
                <span>{item.name}<span className="text-muted block text-xs">{item.source}</span></span>
              </label>)}
            </fieldset>
            <div>
              <Label htmlFor="testMethod">Test method</Label>
              <Textarea
                id="testMethod"
                maxLength={1000}
                className="mt-1.5"
                rows={3}
                value={method}
                onChange={(event) => setMethod(event.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="testResult">Testing result</Label>
                <Select
                  id="testResult"
                  className="mt-1.5"
                  value={validScore ? result : ""}
                  required
                  aria-describedby="effectiveness-policy"
                  onChange={(event) => {
                    const next = event.target.value;
                    if (
                      (next === "ineffective" ||
                        next === "partially_effective" ||
                        next === "effective") &&
                      (!validScore || next !== result)
                    ) {
                      setEffectiveness(
                        next === "ineffective"
                          ? "0"
                          : next === "partially_effective"
                            ? "50"
                            : "80",
                      );
                    }
                  }}
                >
                  <option value="" disabled>
                    Select a testing result
                  </option>
                  {Object.entries(labels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="effectiveness">Effectiveness (%)</Label>
                <Input
                  id="effectiveness"
                  className="mt-1.5"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  required
                  aria-describedby="effectiveness-policy"
                  value={effectiveness}
                  onChange={(event) => setEffectiveness(event.target.value)}
                />
              </div>
            </div>
            <p id="effectiveness-policy" className="text-muted text-sm">
              Internal scoring policy: below 50% Ineffective; 50% to below 80%
              Partially effective; 80% to 100% Effective. Enter a percentage or
              choose a result. Choosing a different result sets the percentage
              to 0%, 50% or 80%; a score already within the selected range is
              retained. Explain the score using testing and Evidence in the
              notes.
            </p>
            <div>
              <Label htmlFor="controlNotes">Assessment notes</Label>
              <Textarea
                id="controlNotes"
                maxLength={5000}
                className="mt-1.5"
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => ref.current?.close()}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={mutation.isPending || stale || Boolean(eligibilityReason)}>
                {mutation.isPending ? "Saving…" : "Save assessment"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
