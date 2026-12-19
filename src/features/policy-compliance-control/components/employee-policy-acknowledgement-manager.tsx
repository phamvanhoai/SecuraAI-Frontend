"use client";
import { PolicyApplicabilitySummary } from "./policy-applicability-summary";
import { BookOpenCheck, Eye, History, Search } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api/api-error";
import { useSessionUser } from "@/features/authentication-account";
import {
  useAcknowledgePolicy,
  useEmployeePolicies,
  useEmployeePolicy,
} from "../hooks/use-policy-acknowledgements";
import type {
  EmployeePolicy,
  EmployeePolicyQuery,
} from "../schemas/policy-acknowledgement-schema";
import { PolicyViewTabs } from "./policy-view-tabs";
const initial: EmployeePolicyQuery = { page: 1, limit: 20, status: "all" };
function formatAcknowledgementDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
}
export function EmployeePolicyAcknowledgementManager({
  onViewHistory,
  hideHeader = false,
}: {
  onViewHistory?: () => void;
  hideHeader?: boolean;
}) {
  const session = useSessionUser();
  const allowed =
    session.data?.permissions.includes("policies.acknowledge") ?? false;
  const [query, setQuery] = useState(initial);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<{
    policyId: string;
    versionId: string;
  } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const list = useEmployeePolicies(query, allowed);
  const detail = useEmployeePolicy(
    selected?.policyId ?? null,
    selected?.versionId ?? null,
  );
  const mutation = useAcknowledgePolicy();
  const toast = useToast();
  const hasActiveFilters = Boolean(query.q || query.status !== "all");
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (selected && !d.open) d.showModal();
    if (!selected && d.open) d.close();
  }, [selected]);
  const columns: readonly DataTableColumn<EmployeePolicy>[] = [
    {
      key: "policy",
      header: "Policy",
      cell: (p) => (
        <span>
          <strong className="block">{p.title}</strong>
          <span className="text-muted text-xs">{p.policyCode}</span>
        </span>
      ),
    },
    { key: "version", header: "Version", cell: (p) => `v${p.versionNumber}` },
    {
      key: "status",
      header: "Reading status",
      cell: (p) =>
        p.acknowledgedAt ? (
          <div><StatusBadge tone="success">Acknowledged</StatusBadge>
            <p className="text-muted mt-1 text-xs">{formatAcknowledgementDate(p.acknowledgedAt)}</p>
          </div>
        ) : (
          <div><StatusBadge tone="warning">{p.previousAcknowledgement ? "New version — reading required" : "Reading required"}</StatusBadge>
            {p.previousAcknowledgement ? <p className="text-muted mt-1 text-xs">
              Previously acknowledged v{p.previousAcknowledgement.versionNumber} on {formatAcknowledgementDate(p.previousAcknowledgement.acknowledgedAt)}
            </p> : null}
          </div>
        ),
    },
    {
      key: "action",
      header: "Action",
      cell: (p) => (
        <Button
          variant="secondary"
          onClick={() => {
            setConfirmed(false);
            setSelected({ policyId: p.policyId, versionId: p.versionId });
          }}
        >
          <Eye aria-hidden="true" className="size-4" />
          Read policy
        </Button>
      ),
    },
  ];
  function submit(e: FormEvent) {
    e.preventDefault();
    setQuery((current) => {
      const next = { ...current, page: 1 };
      const q = search.trim();
      if (q) next.q = q;
      else delete next.q;
      return next;
    });
  }
  async function confirm() {
    if (!selected || !confirmed) return;
    try {
      await mutation.mutateAsync(selected);
      toast.success(
        "Policy acknowledged",
        "Your confirmation has been recorded.",
      );
      setSelected(null);
    } catch (error) {
      if (error instanceof ApiError && [401, 403, 404, 409].includes(error.status)) {
        setConfirmed(false);
        setSelected(null);
      }
      toast.error(
        "Unable to confirm reading",
        error instanceof ApiError && [404, 409].includes(error.status)
          ? "The published policy changed or is no longer available. Open the current version from the refreshed list and read it before confirming."
          : error instanceof Error ? error.message : "Please try again.",
      );
    }
  }
  if (session.isPending)
    return (
      <div
        aria-label="Checking policy access"
        className="bg-neutral-soft h-56 animate-pulse rounded-xl"
      />
    );
  if (!allowed) return <Alert>Insufficient permissions</Alert>;
  return (
    <>
      {!hideHeader && (
        <ProductPageHeader
          title="Policies requiring acknowledgement"
          description="Read the current published policy versions and confirm reading. Each new published version requires a separate confirmation."
          showSampleNotice={false}
        />
      )}
      {onViewHistory ? (
        <div className="mb-5">
          <PolicyViewTabs
            activeId="published"
            tabs={[
              {
                id: "published",
                label: "Published policies",
                icon: (
                  <BookOpenCheck
                    aria-hidden="true"
                    className="size-4"
                    strokeWidth={2}
                  />
                ),
                onSelect: () => undefined,
              },
              {
                id: "history",
                label: "Version history",
                icon: (
                  <History
                    aria-hidden="true"
                    className="size-4"
                    strokeWidth={2}
                  />
                ),
                onSelect: onViewHistory,
              },
            ]}
          />
        </div>
      ) : null}
      <ProductPanel
        title="Published policies"
        description={
          list.data
            ? `${list.data.pagination.total} policies found`
            : "Published policies available to all Employees"
        }
      >
        <form
          className="border-border flex flex-col gap-2 border-b p-4 sm:flex-row"
          onSubmit={submit}
        >
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search policies</span>
            <Search
              aria-hidden="true"
              className="text-muted absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <Input
              className="w-full pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search policies"
            />
          </label>
          <Select
            className="w-full sm:w-52"
            aria-label="Reading status"
            value={query.status}
            onChange={(e) =>
              setQuery((c) => ({
                ...c,
                page: 1,
                status: e.target.value as EmployeePolicyQuery["status"],
              }))
            }
          >
            <option value="all">All statuses</option>
            <option value="pending">Reading required</option>
            <option value="acknowledged">Acknowledged</option>
          </Select>
          <Button type="submit">Search</Button>
        </form>
        <div className="p-4">
          {list.isPending ? (
            <div
              aria-label="Loading policies"
              className="bg-neutral-soft h-56 animate-pulse rounded-xl"
            />
          ) : list.isError ? (
            <Alert>Unable to load published policies. <Button variant="secondary" onClick={() => void list.refetch()}>Try again</Button></Alert>
          ) : list.data?.items.length ? (
            <DataTable
              columns={columns}
              rows={list.data.items}
              getRowKey={(p) => p.versionId}
            />
          ) : (
            <div className="py-12 text-center">
              <BookOpenCheck
                aria-hidden="true"
                className="text-muted mx-auto size-10 stroke-1"
              />
              <h3 className="mt-2 text-base font-semibold">
                {hasActiveFilters
                  ? "No matching policies found"
                  : "No published policies"}
              </h3>
              <p className="text-muted mx-auto mt-1 max-w-sm text-sm">
                {hasActiveFilters
                  ? "No policies match the current search and reading status. Try adjusting or clearing the filters."
                  : "No policies have been published yet."}
              </p>
              {hasActiveFilters ? (
                <Button
                  className="mt-4 min-h-9 text-xs"
                  onClick={() => {
                    setSearch("");
                    setQuery(initial);
                  }}
                  type="button"
                  variant="secondary"
                >
                  Clear filters
                </Button>
              ) : null}
            </div>
          )}
        </div>
        {list.data ? (
          <div className="border-border border-t p-4">
            <Pagination
              page={query.page}
              pageCount={list.data.pagination.totalPages}
              onPageChange={(page) => setQuery((c) => ({ ...c, page }))}
            />
          </div>
        ) : null}
      </ProductPanel>
      <Dialog
        dialogRef={ref}
        title="Read and acknowledge policy"
        className="max-h-[calc(100dvh-2rem)] w-[min(48rem,calc(100%-2rem))] overflow-y-auto"
        onClose={() => setSelected(null)}
      >
        {detail.isPending ? (
          <div className="bg-neutral-soft h-64 animate-pulse rounded-xl" />
        ) : detail.isError ? (
          <Alert>
            <p>{detail.error instanceof ApiError && [404, 409].includes(detail.error.status)
              ? "This published version is no longer available. Refresh the list and open the current version."
              : "Unable to load policy content. Return to the list and try again."}</p>
            <Button variant="secondary" onClick={() => { setConfirmed(false); setSelected(null); void list.refetch(); }}>Back to policies</Button>
          </Alert>
        ) : detail.data ? (
          <div className="space-y-5">
            <div>
              <p className="text-muted text-xs font-semibold uppercase">
                {detail.data.policyCode} · v{detail.data.version.versionNumber}
              </p>
              <h3 className="mt-1 text-lg font-semibold">
                {detail.data.title}
              </h3>
            </div>
            {detail.data.previousAcknowledgement ? (
              <Alert>
                <strong className="block">{detail.data.acknowledgedAt ? "Previous confirmation" : "New published version requires confirmation"}</strong>
                You acknowledged v{detail.data.previousAcknowledgement.versionNumber} on {formatAcknowledgementDate(detail.data.previousAcknowledgement.acknowledgedAt)}.
                {detail.data.acknowledgedAt ? " That confirmation remains in your history." : ` The current published version is v${detail.data.version.versionNumber}. Read and confirm this version separately.`}
              </Alert>
            ) : null}
            <p className="text-muted text-sm">Published: {detail.data.version.publishedAt ? formatAcknowledgementDate(detail.data.version.publishedAt) : "Not recorded"}</p>
            <PolicyApplicabilitySummary value={detail.data.applicability} />
            <section aria-label="Change summary" className="space-y-1 text-sm">
              <h4 className="font-semibold">Change summary</h4>
              <p className="whitespace-pre-wrap">{detail.data.version.changeSummary || "No change summary recorded."}</p>
            </section>
            <section
              aria-label="Policy content"
              className="border-border bg-background max-h-80 overflow-y-auto rounded-lg border p-4 text-sm leading-6 whitespace-pre-wrap"
            >
              {detail.data.version.content}
            </section>
            {detail.data.acknowledgedAt ? (
              <Alert>You acknowledged v{detail.data.version.versionNumber} on {formatAcknowledgementDate(detail.data.acknowledgedAt)}.</Alert>
            ) : (
              <label className="border-border flex cursor-pointer items-start gap-3 rounded-lg border p-4">
                <Checkbox
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>
                  <strong className="block text-sm">
                    I have read and understood this policy
                  </strong>
                  <span className="text-muted text-xs">
                    Your confirmation time will be recorded.
                  </span>
                </span>
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Close
              </Button>
              {!detail.data.acknowledgedAt ? (
                <Button
                  disabled={!confirmed || mutation.isPending}
                  onClick={confirm}
                >
                  {mutation.isPending ? "Confirming…" : "Confirm reading"}
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
