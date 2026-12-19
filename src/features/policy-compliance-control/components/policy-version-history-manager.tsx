"use client";
import { PolicyApplicabilitySummary } from "./policy-applicability-summary";
import {
  BookOpenCheck,
  Eye,
  FileText,
  History,
  Info,
  Search,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Pagination } from "@/components/data-display/pagination";
import {
  ProductPageHeader,
  ProductPanel,
  StatusBadge,
} from "@/components/data-display/static-product";
import { EmptyState } from "@/components/feedback/empty-state";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  usePolicyVersionHistory,
  usePolicyVersionHistoryDetail,
} from "../hooks/use-policy-version-history";
import type {
  PolicyVersionHistoryItem,
  PolicyVersionHistoryQuery,
} from "../schemas/policy-version-history-schema";
import { PolicyViewTabs } from "./policy-view-tabs";

const initialQuery: PolicyVersionHistoryQuery = {
  page: 1,
  limit: 20,
  status: "all",
};
const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit", hour12: false,
      }).format(new Date(value))
    : "—";
const tone = (status: string): "success" | "neutral" =>
  status === "published" ? "success" : "neutral";

export function PolicyVersionHistoryManager({
  onBack,
  backLabel = "Drafts",
  hideHeader = false,
}: {
  onBack?: () => void;
  backLabel?: string;
  hideHeader?: boolean;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<{
    policyId: string;
    versionId: string;
  } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const list = usePolicyVersionHistory(query);
  const detail = usePolicyVersionHistoryDetail(
    selected?.policyId ?? null,
    selected?.versionId ?? null,
  );
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected && !dialog.open) dialog.showModal();
    if (!selected && dialog.open) dialog.close();
  }, [selected]);
  const policyGroups = Array.from(
    (list.data?.items ?? [])
      .reduce(
        (groups, item) => {
          const existing = groups.get(item.policyId);
          if (existing) existing.versions.push(item);
          else
            groups.set(item.policyId, {
              policyId: item.policyId,
              policyCode: item.policyCode,
              title: item.title,
              description: item.description,
              versions: [item],
            });
          return groups;
        },
        new Map<
          string,
          {
            policyId: string;
            policyCode: string;
            title: string;
            description: string | null;
            versions: PolicyVersionHistoryItem[];
          }
        >(),
      )
      .values(),
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    setQuery((current) => {
      const next = { ...current, page: 1 };
      const q = search.trim();
      if (q) next.q = q;
      else delete next.q;
      return next;
    });
  }
  return (
    <>
      {!hideHeader && (
        <ProductPageHeader
          title="Policy version history"
          description="Review every recorded version of information security policies."
          showSampleNotice={false}
          additionalActions={
            onBack && backLabel !== "Published" ? (
              <Button variant="secondary" onClick={onBack}>
                Back to policy workspace
              </Button>
            ) : undefined
          }
        />
      )}
      {onBack && backLabel === "Published" ? (
        <div className="mb-5">
          <PolicyViewTabs
            activeId="history"
            tabs={[
              {
                id: "published",
                label: "Published policies",
                icon: <BookOpenCheck aria-hidden="true" className="size-4" strokeWidth={2} />,
                onSelect: onBack,
              },
              {
                id: "history",
                label: "Version history",
                icon: <History aria-hidden="true" className="size-4" strokeWidth={2} />,
                onSelect: () => undefined,
              },
            ]}
          />
        </div>
      ) : null}
      <ProductPanel
        title="Version history"
        description={
          list.data
            ? `${policyGroups.length} policies · ${list.data.pagination.total} versions found`
            : "Search and review policy versions"
        }
      >
        <form
          className="border-border flex flex-wrap items-center gap-2 border-b p-4"
          onSubmit={submit}
        >
          <label className="relative min-w-[220px] max-w-md flex-1 block">
            <span className="sr-only">Search version history</span>
            <Search
              aria-hidden="true"
              className="text-muted absolute top-1/2 left-3 size-4 -translate-y-1/2"
              strokeWidth={1.8}
            />
            <Input
              className="bg-background min-h-10 pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by policy code or title"
            />
          </label>
          <Select
            className="min-h-10 w-40"
            aria-label="Version status"
            value={query.status}
            onChange={(event) =>
              setQuery((current) => ({
                ...current,
                page: 1,
                status: event.target
                  .value as PolicyVersionHistoryQuery["status"],
              }))
            }
          >
            <option value="all">All statuses</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
          <Button className="min-h-10" type="submit">
            Search
          </Button>
        </form>
        <div className="p-4">
          {list.isPending ? (
            <div
              aria-label="Loading policy version history"
              className="bg-neutral-soft h-64 animate-pulse rounded-xl"
            />
          ) : list.isError ? (
            <Alert>
              Unable to load policy version history. Please try again.
            </Alert>
          ) : policyGroups.length ? (
            <div className="border-border overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[52rem] table-fixed border-collapse text-left text-sm">
                <colgroup>
                  <col className="w-[10%]" />
                  <col className="w-[17%]" />
                  <col className="w-[17%]" />
                  <col className="w-[18%]" />
                  <col className="w-[23%]" />
                  <col className="w-[15%]" />
                </colgroup>
                <thead className="bg-neutral-soft">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Version</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Created by</th>
                    <th className="px-4 py-3 font-semibold">Created</th>
                    <th className="px-4 py-3 font-semibold">Change summary</th>
                    <th className="px-4 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                {policyGroups.map((policy) => (
                  <tbody key={policy.policyId}>
                    <tr className="border-border bg-neutral-soft/50 border-t">
                      <th
                        className="px-4 py-3 text-left"
                        colSpan={6}
                        scope="rowgroup"
                      >
                        <span className="block font-semibold">
                          {policy.title}
                        </span>
                        <span className="text-muted mt-0.5 block text-xs font-normal">
                          {policy.policyCode} · {policy.versions.length}{" "}
                          {policy.versions.length === 1
                            ? "version"
                            : "versions"}
                        </span>
                      </th>
                    </tr>
                    {policy.versions.map((version) => (
                      <tr
                        className="border-border border-t"
                        key={version.versionId}
                      >
                        <td className="px-4 py-3 font-semibold">
                          v{version.versionNumber}
                        </td>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-2">
                            <StatusBadge tone={tone(version.status)}>
                              {version.status}
                            </StatusBadge>
                            {version.status === "published" ? (
                              <span className="text-success text-xs font-medium">
                                Current
                              </span>
                            ) : null}
                          </span>
                        </td>
                        <td
                          className="truncate px-4 py-3"
                          title={version.createdBy?.name ?? "System"}
                        >
                          {version.createdBy?.name ?? "System"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {formatDate(version.createdAt)}
                        </td>
                        <td
                          className="text-muted truncate px-4 py-3"
                          title={version.changeSummary ?? undefined}
                        >
                          {version.changeSummary ?? "—"}
                        </td>
                        <td className="px-4 py-3">
                          <Button
                            className="min-h-8 gap-1.5 px-2.5 text-xs font-medium"
                            variant="secondary"
                            onClick={() =>
                              setSelected({
                                policyId: version.policyId,
                                versionId: version.versionId,
                              })
                            }
                          >
                            <Eye aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
                            View details
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          ) : (
            <EmptyState
              title="No policy versions found"
              description="No versions match the current search and status filter."
            />
          )}
        </div>
        {list.data ? (
          <div className="border-border border-t p-4">
            <Pagination
              page={query.page}
              pageCount={list.data.pagination.totalPages}
              onPageChange={(page) =>
                setQuery((current) => ({ ...current, page }))
              }
            />
          </div>
        ) : null}
      </ProductPanel>

      {/* ── Policy version details dialog ── */}
      <Dialog
        dialogRef={dialogRef}
        title="Policy Version Details"
        className="max-h-[calc(100dvh-2rem)] w-[min(48rem,calc(100%-2rem))] overflow-y-auto"
        onClose={() => setSelected(null)}
      >
        {detail.isPending ? (
          /* Loading skeleton */
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading version details"
            className="space-y-5"
          >
            <span className="sr-only">Loading version details…</span>
            {/* Context bar skeleton */}
            <Skeleton className="h-11 w-full rounded-lg" />
            {/* Fact grid skeleton */}
            <Skeleton className="h-24 w-full rounded-xl" />
            {/* Change summary skeleton */}
            <Skeleton className="h-5 w-40 rounded" />
            <Skeleton className="h-16 w-full rounded-xl" />
            {/* Content skeleton */}
            <Skeleton className="h-5 w-32 rounded" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : detail.isError ? (
          <div className="border-border bg-neutral-soft/30 flex gap-2.5 rounded-xl border p-3.5">
            <FileText
              className="mt-0.5 size-4 shrink-0 text-danger"
              strokeWidth={1.8}
            />
            <p className="text-danger text-xs leading-5">
              Unable to load this policy version. Please close and try again.
            </p>
          </div>
        ) : detail.data ? (
          <div className="space-y-5">

            {/* Context bar */}
            <div className="border-border bg-neutral-soft/30 flex flex-wrap items-center gap-3 rounded-lg border p-3.5 text-xs">
              <FileText className="size-3.5 shrink-0 text-brand" strokeWidth={1.8} />
              <code className="font-mono font-semibold">
                {detail.data.policyCode}
              </code>
              <span className="text-muted">·</span>
              <span className="text-muted">
                Version:{" "}
                <strong className="text-foreground font-mono">
                  v{detail.data.version.versionNumber}
                </strong>
              </span>
              <span className="text-muted">·</span>
              <StatusBadge tone={tone(detail.data.version.status)}>
                {detail.data.version.status}
              </StatusBadge>
            </div>

            {/* Title */}
            <div>
              <h3 className="text-base font-semibold">{detail.data.title}</h3>
              {detail.data.description ? (
                <p className="text-muted mt-1 text-sm">
                  {detail.data.description}
                </p>
              ) : null}
            </div>

            {/* Fact grid */}
            <dl className="border-border bg-neutral-soft/30 grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border p-4 sm:grid-cols-4">
              <div>
                <dt className="text-muted text-xs font-medium uppercase tracking-wide">
                  Status
                </dt>
                <dd className="mt-1">
                  <StatusBadge tone={tone(detail.data.version.status)}>
                    {detail.data.version.status}
                  </StatusBadge>
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs font-medium uppercase tracking-wide">
                  Created
                </dt>
                <dd className="mt-1 text-sm font-medium">
                  {formatDate(detail.data.version.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs font-medium uppercase tracking-wide">
                  Created by
                </dt>
                <dd className="mt-1 text-sm font-medium">
                  {detail.data.version.createdBy?.name ?? "System"}
                </dd>
              </div>
              <div>
                <dt className="text-muted text-xs font-medium uppercase tracking-wide">
                  Published
                </dt>
                <dd className="mt-1 text-sm font-medium">
                  {formatDate(detail.data.version.publishedAt)}
                </dd>
              </div>
            </dl>

            {/* Change summary */}
            {detail.data.version.changeSummary ? (
              <div className="space-y-3">
                <div className="flex items-start gap-2 border-b border-border pb-2">
                  <History
                    className="mt-0.5 size-4 shrink-0 text-brand"
                    strokeWidth={1.8}
                  />
                  <h4 className="text-sm font-semibold">Change summary</h4>
                </div>
                <div className="border-border bg-neutral-soft/30 rounded-xl border p-3.5">
                  <p className="text-muted text-xs leading-5 whitespace-pre-wrap">
                    {detail.data.version.changeSummary}
                  </p>
                </div>
              </div>
            ) : (
              <div className="border-border bg-neutral-soft/30 flex gap-2.5 rounded-xl border p-3.5">
                <Info
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  strokeWidth={1.8}
                />
                <p className="text-muted text-xs leading-5">
                  No change summary was recorded for this version.
                </p>
              </div>
            )}

            <PolicyApplicabilitySummary value={detail.data.applicability} />
            {/* Policy content */}
            <div className="space-y-3">
              <div className="flex items-start gap-2 border-b border-border pb-2">
                <FileText
                  className="mt-0.5 size-4 shrink-0 text-brand"
                  strokeWidth={1.8}
                />
                <h4 className="text-sm font-semibold">Policy content</h4>
              </div>
              <div className="border-border bg-background max-h-80 overflow-y-auto rounded-xl border p-4 text-sm leading-6 whitespace-pre-wrap font-mono">
                {detail.data.version.content}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end border-t border-border pt-4">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
