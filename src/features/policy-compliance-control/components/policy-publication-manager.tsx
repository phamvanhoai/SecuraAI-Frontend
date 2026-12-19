"use client";
import { PolicyApplicabilitySummary } from "./policy-applicability-summary";

import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Ellipsis,
  Eye,
  FileText,
  History,
  Info,
  Loader2,
  RotateCcw,
  ScrollText,
  Search,
  Send,
  Tag,
  XCircle,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/data-display/data-table";
import { Pagination } from "@/components/data-display/pagination";
import {
  MetricStrip,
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
import { Skeleton, TableSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  usePolicyReview,
  usePublishablePolicies,
  useApprovePolicyForPublication,
  useRequestPolicyRevision,
  useRejectPolicy,
  useRejectedPolicies,
  useReviewPolicy,
  usePublishPolicyVersion,
} from "../hooks/use-policy-publication";
import type {
  PublishablePolicy,
  PublishablePolicyQuery,
  RejectedPolicyListItem,
  RejectedPolicyQuery,
} from "../schemas/policy-publication-schema";
import {
  rejectPolicyInputSchema,
  requestPolicyRevisionInputSchema,
} from "../schemas/policy-publication-schema";
import { Textarea } from "@/components/ui/textarea";

const initialQuery: PublishablePolicyQuery = {
  page: 1,
  limit: 20,
  sortBy: "updatedAt",
  sortOrder: "desc",
};

const initialRejectedQuery: RejectedPolicyQuery = {
  page: 1,
  limit: 10,
  sortOrder: "desc",
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }).format(
    new Date(value),
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Please try again.";
}

const rejectedColumns: readonly DataTableColumn<RejectedPolicyListItem>[] = [
  {
    key: "policy",
    header: "Policy",
    cell: (item) => (
      <span>
        <strong className="block">{item.title}</strong>
        <span className="text-muted text-xs">{item.policyCode}</span>
      </span>
    ),
  },
  {
    key: "version",
    header: "Version",
    cell: (item) => `v${item.version.versionNumber}`,
  },
  {
    key: "status",
    header: "Status",
    cell: () => <StatusBadge tone="danger">Rejected</StatusBadge>,
  },
  {
    key: "reason",
    header: "Reason",
    cell: (item) => (
      <span className="block max-w-md whitespace-normal">
        {item.rejection.reason}
      </span>
    ),
  },
  {
    key: "decision",
    header: "Decision",
    cell: (item) => (
      <span>
        <span className="block">{item.rejection.rejectedByName}</span>
        <span className="text-muted text-xs">
          {formatDate(item.rejection.rejectedAt)}
        </span>
      </span>
    ),
  },
];

export function PolicyPublicationManager({
  onViewHistory,
  hideHeader = false,
}: {
  onViewHistory?: () => void;
  hideHeader?: boolean;
}) {
  const toast = useToast();
  const [query, setQuery] = useState(initialQuery);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"pending" | "rejected">("pending");
  const [rejectedQuery, setRejectedQuery] = useState(initialRejectedQuery);
  const [rejectedSearch, setRejectedSearch] = useState("");
  const [selected, setSelected] = useState<{
    policyId: string;
    versionId: string;
  } | null>(null);
  const [requestingRevision, setRequestingRevision] = useState(false);
  const [revisionComment, setRevisionComment] = useState("");
  const [revisionError, setRevisionError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectionError, setRejectionError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const policies = usePublishablePolicies(query);
  const metricPolicies = usePublishablePolicies(initialQuery);
  const review = usePolicyReview(
    selected?.policyId ?? null,
    selected?.versionId ?? null,
  );
  const approve = useApprovePolicyForPublication();
  const completeReview = useReviewPolicy();
  const publishVersion = usePublishPolicyVersion();
  const requestRevision = useRequestPolicyRevision();
  const reject = useRejectPolicy();
  const rejectedPolicies = useRejectedPolicies(rejectedQuery);

  function closeReview(): void {
    setSelected(null);
    setRequestingRevision(false);
    setRevisionComment("");
    setRevisionError(null);
    setRejecting(false);
    setRejectionReason("");
    setRejectionError(null);
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected && !dialog.open) dialog.showModal();
    if (!selected && dialog.open) dialog.close();
  }, [selected]);

  const columns = useMemo<readonly DataTableColumn<PublishablePolicy>[]>(
    () => [
      {
        key: "code",
        header: "Policy",
        cell: (item) => (
          <span>
            <strong className="block">{item.title}</strong>
            <span className="text-muted text-xs">{item.policyCode}</span>
          </span>
        ),
      },
      {
        key: "version",
        header: "Version",
        cell: (item) => `v${item.draftVersion.versionNumber}`,
      },
      {
        key: "status",
        header: "Status",
        cell: (item) =>
          item.draftVersion.status === "approved" ? (
            <StatusBadge tone="success">Approved</StatusBadge>
          ) : item.draftVersion.status === "waiting_approval" ? (
            <StatusBadge tone="success">Reviewed</StatusBadge>
          ) : (
            <StatusBadge tone="warning">In review</StatusBadge>
          ),
      },
      {
        key: "updatedAt",
        header: "Updated",
        cell: (item) => formatDate(item.updatedAt),
      },
      {
        key: "actions",
        header: "Actions",
        cell: (item) => (
          <DropdownMenu
            className="w-fit"
            label={
              <span className="grid size-6 place-items-center">
                <span className="sr-only">Actions for {item.title}</span>
                <Ellipsis
                  aria-hidden="true"
                  className="size-5"
                  strokeWidth={1.8}
                />
              </span>
            }
          >
            <button
              className="hover:bg-neutral-soft focus-visible:outline-brand flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2"
              onClick={(event) => {
                closeActionMenu(event);
                setSelected({
                  policyId: item.id,
                  versionId: item.draftVersion.id,
                });
              }}
              type="button"
            >
              <Eye aria-hidden="true" className="size-4" strokeWidth={1.8} />
              Review details
            </button>
          </DropdownMenu>
        ),
      },
    ],
    [],
  );

  function closeActionMenu(event: MouseEvent<HTMLButtonElement>): void {
    event.currentTarget.closest("details")?.removeAttribute("open");
  }

  function submitSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const q = search.trim();
    setQuery((current) => {
      if (q) return { ...current, page: 1, q };
      const next = { ...current };
      delete next.q;
      return { ...next, page: 1 };
    });
  }

  async function confirmApproval(): Promise<void> {
    if (!selected) return;
    try {
      await approve.mutateAsync(selected);
      toast.success(
        "Policy approved",
        "The reviewed version is approved and ready for publication.",
      );
      closeReview();
    } catch (error: unknown) {
      toast.error("Unable to approve policy", errorMessage(error));
    }
  }

  async function confirmRevisionRequest(): Promise<void> {
    if (!selected) return;
    const parsed = requestPolicyRevisionInputSchema.safeParse({
      comment: revisionComment,
    });
    if (!parsed.success) {
      setRevisionError(
        parsed.error.issues[0]?.message ??
          "Revision instructions are required.",
      );
      return;
    }
    setRevisionError(null);
    try {
      await requestRevision.mutateAsync({ ...selected, body: parsed.data });
      toast.success(
        "Revision requested",
        "The draft was returned to the Security Officer with your instructions.",
      );
      closeReview();
    } catch (error: unknown) {
      toast.error("Unable to request revision", errorMessage(error));
    }
  }

  async function confirmReview(): Promise<void> {
    if (!selected) return;
    try {
      await completeReview.mutateAsync(selected);
      toast.success(
        "Policy review completed",
        "The review was recorded and the version is ready for an approval decision.",
      );
    } catch (error: unknown) {
      toast.error("Unable to complete review", errorMessage(error));
    }
  }

  async function confirmPublication(): Promise<void> {
    if (!selected) return;
    try {
      await publishVersion.mutateAsync(selected);
      toast.success(
        "Policy published",
        "The approved version is now the current official policy.",
      );
      closeReview();
    } catch (error: unknown) {
      toast.error("Unable to publish policy", errorMessage(error));
    }
  }

  function submitRejectedSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const q = rejectedSearch.trim();
    setRejectedQuery((current) => {
      if (q) return { ...current, page: 1, q };
      const next = { ...current };
      delete next.q;
      return { ...next, page: 1 };
    });
  }

  async function confirmRejection(): Promise<void> {
    if (!selected) return;
    const parsed = rejectPolicyInputSchema.safeParse({
      reason: rejectionReason,
    });
    if (!parsed.success) {
      setRejectionError(
        parsed.error.issues[0]?.message ?? "A rejection reason is required.",
      );
      return;
    }
    setRejectionError(null);
    try {
      await reject.mutateAsync({ ...selected, body: parsed.data });
      toast.success(
        "Policy rejected",
        "The decision and rejection reason were recorded for this version.",
      );
      closeReview();
    } catch (error: unknown) {
      toast.error("Unable to reject policy", errorMessage(error));
    }
  }

  const total = metricPolicies.data?.pagination.total ?? 0;
  const metricItems = metricPolicies.data?.items ?? [];
  const describedCount = metricItems.filter((item) => item.description).length;
  const ownerCount = new Set(
    metricItems.flatMap((item) => (item.ownerUserId ? [item.ownerUserId] : [])),
  ).size;
  return (
    <>
      {!hideHeader && (
        <>
          <ProductPageHeader
            additionalActions={
              onViewHistory ? (
                <Button variant="secondary" onClick={onViewHistory}>
                  <History aria-hidden="true" className="size-4" />
                  View version history
                </Button>
              ) : undefined
            }
            description="Review submitted policy content and approve eligible versions for publication."
            showSampleNotice={false}
            title="Approve policy versions"
          />
          <MetricStrip
            ariaLabel="Policy publication metrics"
            metrics={[
              {
                label: "Open workflow",
                value: String(total),
                detail: "Review, approval, or publication pending",
                tone: "warning",
                loading: metricPolicies.isPending,
              },
              {
                label: "On this page",
                value: String(metricItems.length),
                detail: `Up to ${initialQuery.limit} unfiltered policy drafts`,
                tone: "neutral",
                loading: metricPolicies.isPending,
              },
              {
                label: "With description",
                value: String(describedCount),
                detail: "On the unfiltered overview",
                tone: "neutral",
                loading: metricPolicies.isPending,
              },
              {
                label: "Draft owners",
                value: String(ownerCount),
                detail: "Unique owners in the unfiltered overview",
                tone: "neutral",
                loading: metricPolicies.isPending,
              },
            ]}
          />
        </>
      )}
      <ProductPanel
        description={
          activeTab === "pending"
            ? policies.data
              ? `${policies.data.pagination.total} policy drafts found`
              : "Backend-managed policy drafts ready for publication"
            : rejectedPolicies.data
              ? `${rejectedPolicies.data.pagination.total} rejected policy versions`
              : "Recorded rejection decisions and reasons"
        }
        title="Policy review queue"
      >
        <div
          aria-label="Policy review status"
          className="border-border flex overflow-x-auto border-b px-4"
          role="tablist"
        >
          {(
            [
              { id: "pending", label: "Review & publish", count: total },
              {
                id: "rejected",
                label: "Rejected",
                count: rejectedPolicies.data?.pagination.total ?? 0,
              },
            ] as const
          ).map((tab) => (
            <button
              aria-controls={`policy-${tab.id}-panel`}
              aria-selected={activeTab === tab.id}
              className={cn(
                "focus-visible:outline-brand flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
                activeTab === tab.id
                  ? "border-brand text-brand"
                  : "text-muted hover:text-foreground border-transparent",
              )}
              id={`policy-${tab.id}-tab`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              role="tab"
              type="button"
            >
              {tab.label}
              <span className="bg-neutral-soft text-foreground min-w-6 rounded-full px-2 py-0.5 text-center text-xs tabular-nums">
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        {activeTab === "pending" ? (
          <div
            aria-labelledby="policy-pending-tab"
            id="policy-pending-panel"
            role="tabpanel"
          >
            <form
              className="border-border flex gap-2 border-b p-4"
              onSubmit={submitSearch}
            >
              <label className="relative block w-full max-w-md">
                <span className="sr-only">Search policy drafts</span>
                <Search
                  aria-hidden="true"
                  className="text-muted absolute top-1/2 left-3 size-4 -translate-y-1/2"
                />
                <Input
                  className="pl-9"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by policy code or title"
                  value={search}
                />
              </label>
              <Button
                aria-label="Search policy drafts"
                className="min-h-10"
                type="submit"
              >
                Search
              </Button>
            </form>
            <div className="p-4">
              {policies.isPending ? (
                <TableSkeleton
                  columns={5}
                  label="Loading policy drafts awaiting publication"
                />
              ) : policies.isError ? (
                <Alert>
                  <strong className="block">
                    Unable to load policy drafts awaiting publication
                  </strong>
                  <span>{errorMessage(policies.error)}</span>
                </Alert>
              ) : policies.data?.items.length === 0 ? (
                <p className="text-muted py-10 text-center">
                  No policy versions require an Admin action.
                </p>
              ) : policies.data ? (
                <DataTable
                  columns={columns}
                  getRowKey={(item) => item.id}
                  rows={policies.data.items}
                />
              ) : null}
            </div>
            {policies.data ? (
              <div className="border-border border-t p-4">
                <Pagination
                  onPageChange={(page) =>
                    setQuery((current) => ({ ...current, page }))
                  }
                  page={query.page}
                  pageCount={policies.data.pagination.totalPages}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <div
            aria-labelledby="policy-rejected-tab"
            id="policy-rejected-panel"
            role="tabpanel"
          >
            <form
              className="border-border flex gap-2 border-b p-4"
              onSubmit={submitRejectedSearch}
            >
              <label className="relative block w-full max-w-md">
                <span className="sr-only">Search rejected policies</span>
                <Search
                  aria-hidden="true"
                  className="text-muted absolute top-1/2 left-3 size-4 -translate-y-1/2"
                />
                <Input
                  className="pl-9"
                  onChange={(event) => setRejectedSearch(event.target.value)}
                  placeholder="Search rejected policies by code or title"
                  value={rejectedSearch}
                />
              </label>
              <Button
                aria-label="Search rejected policies"
                className="min-h-10"
                type="submit"
                variant="secondary"
              >
                Search
              </Button>
            </form>
            <div className="p-4">
              {rejectedPolicies.isPending ? (
                <TableSkeleton columns={5} label="Loading rejected policies" />
              ) : rejectedPolicies.isError ? (
                <Alert>
                  <strong className="block">
                    Unable to load rejected policies
                  </strong>
                  <span>{errorMessage(rejectedPolicies.error)}</span>
                </Alert>
              ) : rejectedPolicies.data?.items.length === 0 ? (
                <p className="text-muted py-10 text-center">
                  No rejected policy versions were found.
                </p>
              ) : rejectedPolicies.data ? (
                <DataTable
                  columns={rejectedColumns}
                  getRowKey={(item) => item.rejection.id}
                  rows={rejectedPolicies.data.items}
                />
              ) : null}
            </div>
            {rejectedPolicies.data ? (
              <div className="border-border border-t p-4">
                <Pagination
                  onPageChange={(page) =>
                    setRejectedQuery((current) => ({ ...current, page }))
                  }
                  page={rejectedQuery.page}
                  pageCount={rejectedPolicies.data.pagination.totalPages}
                />
              </div>
            ) : null}
          </div>
        )}
      </ProductPanel>

      <Dialog
        className="max-h-[calc(100dvh-2rem)] w-[min(48rem,calc(100%-2rem))] overflow-y-auto"
        dialogRef={dialogRef}
        onClose={closeReview}
        title="Review policy version"
      >
        {/* ── Loading skeleton ── */}
        {review.isPending ? (
          <div className="space-y-5" role="status" aria-label="Loading policy content">
            <Skeleton className="h-11 w-full rounded-lg" />
            <div className="space-y-2">
              <Skeleton className="h-6 w-3/4 rounded" />
              <Skeleton className="h-4 w-1/2 rounded" />
            </div>
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-lg" />
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Skeleton className="h-9 w-20 rounded-lg" />
              <Skeleton className="h-9 w-32 rounded-lg" />
            </div>
          </div>
        ) : null}

        {/* ── Error ── */}
        {review.isError ? (
          <div className="space-y-5">
            <div className="border-border bg-neutral-soft/30 flex gap-2.5 rounded-xl border p-3.5">
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0 text-danger"
                strokeWidth={1.8}
              />
              <p className="text-sm">{errorMessage(review.error)}</p>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              <Button variant="secondary" onClick={closeReview}>
                Close
              </Button>
            </div>
          </div>
        ) : null}

        {/* ── Main review content ── */}
        {review.data ? (
          <div className="space-y-5">
            {/* Context bar */}
            <div className="border-border bg-neutral-soft/30 flex flex-wrap items-center gap-3 rounded-lg border p-3.5 text-xs">
              <span className="flex items-center gap-1.5 font-medium">
                <FileText className="size-3.5 text-brand" strokeWidth={1.8} />
                {review.data.policyCode}
              </span>
              <span className="text-border">·</span>
              <span className="text-muted">v{review.data.version.versionNumber}</span>
              <span className="text-border">·</span>
              {review.data.version.status === "approved" ? (
                <StatusBadge tone="success">Approved</StatusBadge>
              ) : review.data.version.status === "waiting_approval" ? (
                <StatusBadge tone="success">Reviewed</StatusBadge>
              ) : (
                <StatusBadge tone="warning">In review</StatusBadge>
              )}
            </div>

            {/* Title & description */}
            <div className="min-w-0">
              <h3 className="text-xl font-semibold">{review.data.title}</h3>
              {review.data.description ? (
                <p className="text-muted mt-1.5 text-sm leading-relaxed">
                  {review.data.description}
                </p>
              ) : null}
            </div>

            {/* Policy content section */}
            {/* Let Admin read the submitted scope before making a decision. */}
            {review.data.applicability ? <PolicyApplicabilitySummary value={review.data.applicability} /> : null}
            <div className="space-y-2">
              <div className="flex items-start gap-2 border-b border-border pb-2">
                <ScrollText
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  strokeWidth={1.8}
                />
                <h3 className="text-sm font-semibold">Policy content</h3>
              </div>
              <pre className="border-border bg-background max-h-72 overflow-y-auto rounded-lg border p-4 font-sans text-sm leading-6 whitespace-pre-wrap">
                {review.data.version.content}
              </pre>
            </div>

            {/* Change summary section */}
            {review.data.version.changeSummary ? (
              <div className="space-y-2">
                <div className="flex items-start gap-2 border-b border-border pb-2">
                  <Tag
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    strokeWidth={1.8}
                  />
                  <h3 className="text-sm font-semibold">Change summary</h3>
                </div>
                <p className="text-sm leading-relaxed">
                  {review.data.version.changeSummary}
                </p>
              </div>
            ) : null}

            {/* ── Revision request panel ── */}
            {requestingRevision ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 border-b border-border pb-2">
                  <RotateCcw
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    strokeWidth={1.8}
                  />
                  <h3 className="text-sm font-semibold">Revision instructions</h3>
                </div>
                <div className="border-border bg-neutral-soft/30 flex gap-2.5 rounded-xl border p-3.5">
                  <Info className="mt-0.5 size-4 shrink-0 text-brand" strokeWidth={1.8} />
                  <p className="text-sm text-muted leading-relaxed">
                    Describe the changes required before this policy can be
                    approved. Your instructions will be recorded with the review
                    decision.
                  </p>
                </div>
                <label className="block" htmlFor="policy-revision-comment">
                  <span className="sr-only">Revision instructions</span>
                  <Textarea
                    aria-describedby={
                      revisionError ? "policy-revision-error" : undefined
                    }
                    aria-invalid={revisionError ? true : undefined}
                    id="policy-revision-comment"
                    maxLength={5_000}
                    onChange={(event) => {
                      setRevisionComment(event.target.value);
                      if (revisionError) setRevisionError(null);
                    }}
                    placeholder="Explain what must be revised before approval."
                    value={revisionComment}
                  />
                </label>
                {revisionError ? (
                  <p
                    className="text-danger text-xs"
                    id="policy-revision-error"
                    role="alert"
                  >
                    {revisionError}
                  </p>
                ) : null}
              </div>
            ) : rejecting ? (
              /* ── Rejection panel ── */
              <div className="space-y-3">
                <div className="flex items-start gap-2 border-b border-border pb-2">
                  <XCircle
                    className="mt-0.5 size-4 shrink-0 text-danger"
                    strokeWidth={1.8}
                  />
                  <h3 className="text-sm font-semibold">Rejection reason</h3>
                </div>
                <div className="border-border bg-neutral-soft/30 flex gap-2.5 rounded-xl border p-3.5">
                  <AlertTriangle
                    className="mt-0.5 size-4 shrink-0 text-warning"
                    strokeWidth={1.8}
                  />
                  <p className="text-sm leading-relaxed">
                    Rejection is{" "}
                    <strong>final for this version</strong> and will be
                    permanently recorded in the audit trail.
                  </p>
                </div>
                <label className="block" htmlFor="policy-rejection-reason">
                  <span className="sr-only">Rejection reason</span>
                  <Textarea
                    aria-describedby={
                      rejectionError ? "policy-rejection-error" : undefined
                    }
                    aria-invalid={rejectionError ? true : undefined}
                    id="policy-rejection-reason"
                    maxLength={5_000}
                    onChange={(event) => {
                      setRejectionReason(event.target.value);
                      if (rejectionError) setRejectionError(null);
                    }}
                    placeholder="Explain why this policy cannot be approved."
                    value={rejectionReason}
                  />
                </label>
                {rejectionError ? (
                  <p
                    className="text-danger text-xs"
                    id="policy-rejection-error"
                    role="alert"
                  >
                    {rejectionError}
                  </p>
                ) : null}
              </div>
            ) : (
              /* ── Status info banner ── */
              <div className="border-border bg-neutral-soft/30 flex gap-2.5 rounded-xl border p-3.5">
                {review.data.version.status === "approved" ? (
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-success"
                    strokeWidth={1.8}
                  />
                ) : (
                  <Info
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    strokeWidth={1.8}
                  />
                )}
                <p className="text-sm text-muted leading-relaxed">
                  {review.data.version.status === "approved"
                    ? "This approved version is ready to become the current official policy. Publishing will supersede the previous official version, if one exists."
                    : review.data.version.status === "waiting_approval"
                      ? "Review completed. Approval records a separate auditable decision and does not publish the policy immediately."
                      : "Confirm that you have reviewed the complete policy content before making an approval decision."}
                </p>
              </div>
            )}

            {/* ── Footer actions ── */}
            <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
              {requestingRevision ? (
                <>
                  <Button
                    disabled={requestRevision.isPending}
                    onClick={() => {
                      setRequestingRevision(false);
                      setRevisionError(null);
                    }}
                    variant="secondary"
                  >
                    Back
                  </Button>
                  <Button
                    disabled={requestRevision.isPending}
                    onClick={confirmRevisionRequest}
                  >
                    {requestRevision.isPending ? (
                      <>
                        <Loader2
                          className="mr-1.5 size-3.5 animate-spin"
                          strokeWidth={2}
                        />
                        Sending…
                      </>
                    ) : (
                      <>
                        <Send className="size-3.5" strokeWidth={1.8} />
                        Send revision request
                      </>
                    )}
                  </Button>
                </>
              ) : rejecting ? (
                <>
                  <Button
                    disabled={reject.isPending}
                    onClick={() => {
                      setRejecting(false);
                      setRejectionError(null);
                    }}
                    variant="secondary"
                  >
                    Back
                  </Button>
                  <Button
                    disabled={reject.isPending}
                    onClick={confirmRejection}
                    variant="danger"
                  >
                    {reject.isPending ? (
                      <>
                        <Loader2
                          className="mr-1.5 size-3.5 animate-spin"
                          strokeWidth={2}
                        />
                        Rejecting…
                      </>
                    ) : (
                      <>
                        <XCircle className="size-3.5" strokeWidth={1.8} />
                        Confirm rejection
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={closeReview} variant="secondary">
                    Cancel
                  </Button>
                  {review.data.version.status !== "approved" ? (
                    <>
                      <Button
                        onClick={() => setRequestingRevision(true)}
                        variant="secondary"
                      >
                        <RotateCcw className="size-3.5" strokeWidth={1.8} />
                        Request revision
                      </Button>
                      <Button
                        onClick={() => setRejecting(true)}
                        variant="danger"
                      >
                        <XCircle className="size-3.5" strokeWidth={1.8} />
                        Reject policy
                      </Button>
                    </>
                  ) : null}
                  {review.data.version.status === "approved" ? (
                    <Button
                      disabled={publishVersion.isPending}
                      onClick={confirmPublication}
                    >
                      {publishVersion.isPending ? (
                        <>
                          <Loader2
                            className="mr-1.5 size-3.5 animate-spin"
                            strokeWidth={2}
                          />
                          Publishing…
                        </>
                      ) : (
                        <>
                          <BookOpen className="size-3.5" strokeWidth={1.8} />
                          Publish official version
                        </>
                      )}
                    </Button>
                  ) : review.data.version.status === "waiting_approval" ? (
                    <Button
                      disabled={approve.isPending}
                      onClick={confirmApproval}
                    >
                      {approve.isPending ? (
                        <>
                          <Loader2
                            className="mr-1.5 size-3.5 animate-spin"
                            strokeWidth={2}
                          />
                          Approving…
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="size-3.5" strokeWidth={1.8} />
                          Approve for publication
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button
                      disabled={completeReview.isPending}
                      onClick={confirmReview}
                    >
                      {completeReview.isPending ? (
                        <>
                          <Loader2
                            className="mr-1.5 size-3.5 animate-spin"
                            strokeWidth={2}
                          />
                          Recording…
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="size-3.5" strokeWidth={1.8} />
                          Complete review
                        </>
                      )}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
