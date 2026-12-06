"use client";

import {
  Ban,
  CheckCircle2,
  Edit2,
  Eye,
  Key,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  User,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pagination } from "@/components/data-display/pagination";
import { MetricStrip } from "@/components/data-display/static-product";
import { useToast } from "@/components/feedback/toast";
import { Alert } from "@/components/ui/alert";
import { ApiError } from "@/lib/api/api-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useApiKeys,
  useRevokeApiKey,
  useUpdateApiKey,
} from "../hooks/use-integrations";
import type {
  ApiKeyStatus,
  IntegrationApiKey,
} from "../schemas/integration-schema";
import { ApiKeyModal, type ApiKeyModalMode } from "./api-key-modal";
import { OneTimeSecretDialog } from "./one-time-secret-dialog";
import { ApiKeyDetailModal } from "./api-key-detail-modal";

export function ApiKeyStatusBadge({ status }: { status: ApiKeyStatus }) {
  if (status === "ACTIVE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
        <ShieldCheck className="size-3" />
        Active
      </span>
    );
  }
  if (status === "EXPIRED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-600 dark:text-amber-400 border border-amber-500/20">
        <ShieldAlert className="size-3" />
        Expired
      </span>
    );
  }
  if (status === "REVOKED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 border border-rose-500/20">
        <ShieldX className="size-3" />
        Revoked
      </span>
    );
  }
  if (status === "ROTATED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/10 px-2 py-0.5 text-[11px] font-medium text-purple-600 dark:text-purple-400 border border-purple-500/20">
        <RefreshCw className="size-3" />
        Rotated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-neutral-soft px-2 py-0.5 text-[11px] font-medium text-muted border border-border">
      <PauseCircle className="size-3" />
      Inactive
    </span>
  );
}

export function ApiKeysTab({ integrationId }: { integrationId?: string | undefined }) {
  const toast = useToast();
  const effectiveIntegrationId = integrationId?.trim() || "all";
  const [searchDraft, setSearchDraft] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSearchTerm(searchDraft.trim());
    setPage(1);
  }

  function handleClearSearch() {
    setSearchDraft("");
    setSearchTerm("");
    setPage(1);
  }

  function handleClearAllFilters() {
    setSearchDraft("");
    setSearchTerm("");
    setStatusFilter("all");
    setPage(1);
  }

  const apiKeysQuery = useApiKeys({
    integrationId: effectiveIntegrationId,
    limit: 100,
  });

  const revokeMutation = useRevokeApiKey();
  const updateMutation = useUpdateApiKey();

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ApiKeyModalMode>("create");
  const [selectedKey, setSelectedKey] = useState<IntegrationApiKey | null>(null);

  // Show-once secret dialog state
  const [secretDialogKeyName, setSecretDialogKeyName] = useState("");
  const [secretDialogPlaintext, setSecretDialogPlaintext] = useState<string | null>(null);
  const [secretDialogOpen, setSecretDialogOpen] = useState(false);

  // Revoke confirm dialog state
  const [keyToRevoke, setKeyToRevoke] = useState<IntegrationApiKey | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeReasonError, setRevokeReasonError] = useState<string | null>(null);
  const [revokeSubmitError, setRevokeSubmitError] = useState<string | null>(null);
  const revokeDialogRef = useRef<HTMLDialogElement>(null);

  function resetRevokeDialog() {
    setKeyToRevoke(null);
    setRevokeReason("");
    setRevokeReasonError(null);
    setRevokeSubmitError(null);
  }

  useEffect(() => {
    const dialog = revokeDialogRef.current;
    if (!dialog) return;
    if (keyToRevoke && !dialog.open) {
      dialog.showModal();
    }
    if (!keyToRevoke && dialog.open) {
      dialog.close();
    }
  }, [keyToRevoke]);

  // View detail modal state
  const [detailKey, setDetailKey] = useState<IntegrationApiKey | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  function handleOpenDetail(key: IntegrationApiKey) {
    setDetailKey(key);
    setDetailModalOpen(true);
  }

  function handleOpenCreate() {
    setSelectedKey(null);
    setModalMode("create");
    setModalOpen(true);
  }

  function handleOpenEdit(key: IntegrationApiKey) {
    setSelectedKey(key);
    setModalMode("edit");
    setModalOpen(true);
  }

  function handleOpenRotate(key: IntegrationApiKey) {
    setSelectedKey(key);
    setModalMode("rotate");
    setModalOpen(true);
  }

  function handleSecretGenerated(name: string, secret: string) {
    setSecretDialogKeyName(name);
    setSecretDialogPlaintext(secret);
    setSecretDialogOpen(true);
  }

  async function handleConfirmRevoke() {
    if (!keyToRevoke) return;
    setRevokeSubmitError(null);
    const trimmedReason = revokeReason.trim();
    if (!trimmedReason) {
      setRevokeReasonError("Revocation reason is required.");
      return;
    }
    if (trimmedReason.length > 500) {
      setRevokeReasonError("Reason must not exceed 500 characters");
      return;
    }
    try {
      await revokeMutation.mutateAsync({
        integrationId: keyToRevoke.integrationId || effectiveIntegrationId,
        keyId: keyToRevoke.id,
        reason: trimmedReason,
      });
      toast.success(`API key "${keyToRevoke.keyName}" has been revoked`);
      resetRevokeDialog();
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Failed to revoke API key";
      setRevokeSubmitError(message);
      toast.error("Failed to revoke API key", message);
    }
  }

  async function handleReactivate(key: IntegrationApiKey) {
    if (key.status === "REVOKED") {
      toast.error("Revoked API keys cannot be reactivated for security reasons");
      return;
    }
    if (key.status === "ROTATED") {
      toast.error("Rotated API keys cannot be reactivated. Please generate a new key.");
      return;
    }
    if (key.status === "EXPIRED") {
      toast.error(
        "Expired API keys cannot be reactivated directly. Edit expiration date or Rotate the key instead.",
      );
      return;
    }
    try {
      await updateMutation.mutateAsync({
        integrationId: key.integrationId || effectiveIntegrationId,
        keyId: key.id,
        input: {
          isActive: true,
        },
      });
      toast.success(`API key "${key.keyName}" reactivated`);
    } catch (err: unknown) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Failed to reactivate API key";
      toast.error(message);
    }
  }

  const rawKeys = useMemo(() => apiKeysQuery.data ?? [], [apiKeysQuery.data]);

  const keys = useMemo(() => {
    return rawKeys.filter((k) => {
      // 1. Keyword search (Name, Key prefix, Fingerprint, Scopes, Creator)
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toLowerCase();
        const matchName = k.keyName.toLowerCase().includes(term);
        const matchFp = k.keyFingerprint?.toLowerCase().includes(term) ?? false;
        const matchPrefix = k.keyPrefix?.toLowerCase().includes(term) ?? false;
        const matchScope = k.scopes?.some((s) => s.toLowerCase().includes(term)) ?? false;
        const matchCreator =
          k.creator?.fullName?.toLowerCase().includes(term) ||
          k.creator?.email?.toLowerCase().includes(term) ||
          k.creator?.username?.toLowerCase().includes(term) ||
          false;
        if (!matchName && !matchFp && !matchPrefix && !matchScope && !matchCreator) {
          return false;
        }
      }

      // 2. Status filter
      if (statusFilter !== "all") {
        if (statusFilter === "active" && k.status !== "ACTIVE") return false;
        if (statusFilter === "inactive" && k.status !== "INACTIVE") return false;
        if (statusFilter === "expired" && k.status !== "EXPIRED") return false;
        if (statusFilter === "revoked" && k.status !== "REVOKED") return false;
        if (statusFilter === "rotated" && k.status !== "ROTATED") return false;
      }

      return true;
    });
  }, [rawKeys, searchTerm, statusFilter]);

  const keyMetrics = useMemo(() => {
    const activeCount = rawKeys.filter((k) => k.status === "ACTIVE").length;
    const expiredCount = rawKeys.filter((k) => k.status === "EXPIRED").length;
    const retiredCount = rawKeys.filter(
      (k) => k.status === "REVOKED" || k.status === "ROTATED",
    ).length;

    return [
      {
        label: "Total Keys",
        value: String(rawKeys.length),
        detail:
          effectiveIntegrationId === "all"
            ? "Across all integrations"
            : "Bound to this source",
        tone: "neutral" as const,
        loading: apiKeysQuery.isLoading,
      },
      {
        label: "Active",
        value: String(activeCount),
        detail: "Ready for authentication",
        tone: "brand" as const,
        loading: apiKeysQuery.isLoading,
      },
      {
        label: "Expired",
        value: String(expiredCount),
        detail: "Require rotation or renewal",
        tone: "warning" as const,
        loading: apiKeysQuery.isLoading,
      },
      {
        label: "Revoked / Rotated",
        value: String(retiredCount),
        detail: "Permanently retired credentials",
        tone: "danger" as const,
        loading: apiKeysQuery.isLoading,
      },
    ];
  }, [rawKeys, effectiveIntegrationId, apiKeysQuery.isLoading]);

  const hasLegacyInactive = useMemo(
    () => rawKeys.some((k) => k.status === "INACTIVE"),
    [rawKeys],
  );

  const visibleStatusTabs = useMemo(() => {
    const tabs: Array<{ id: string; label: string }> = [
      { id: "all", label: "All" },
      { id: "active", label: "Active" },
    ];
    if (hasLegacyInactive || statusFilter === "inactive") {
      tabs.push({ id: "inactive", label: "Inactive" });
    }
    tabs.push(
      { id: "expired", label: "Expired" },
      { id: "revoked", label: "Revoked" },
      { id: "rotated", label: "Rotated" },
    );
    return tabs;
  }, [hasLegacyInactive, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(keys.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedKeys = useMemo(
    () => keys.slice((safePage - 1) * pageSize, safePage * pageSize),
    [keys, safePage],
  );

  const isFilteringActive = searchTerm.trim().length > 0 || statusFilter !== "all";

  return (
    <div className="space-y-4">
      <MetricStrip ariaLabel="API key inventory summary" metrics={keyMetrics} />

      {/* Action Header & Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {/* Search Input with Search Button */}
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2 min-w-[16rem] flex-1 sm:max-w-sm"
            >
              <div className="relative flex-1">
                <Search className="text-muted absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 pointer-events-none" />
                <Input
                  aria-label="Search API keys"
                  className="h-8 min-h-8 pl-8 pr-7 text-xs"
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Search by key name, prefix, scope, or creator..."
                  value={searchDraft}
                />
                {searchDraft ? (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-muted hover:text-foreground absolute top-1/2 right-2 -translate-y-1/2"
                    aria-label="Clear search"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
              </div>
              <Button
                type="submit"
                variant="secondary"
                className="h-8 min-h-8 px-3 text-xs shrink-0"
                aria-label="Search"
              >
                Search
              </Button>
            </form>

            {/* Status Pills */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border p-0.5 text-xs bg-neutral-soft/40">
              {visibleStatusTabs.map((tab) => (
                <button
                  key={tab.id}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    statusFilter === tab.id
                      ? "bg-surface text-foreground shadow-xs"
                      : "text-muted hover:text-foreground"
                  }`}
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setPage(1);
                  }}
                  type="button"
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {isFilteringActive ? (
              <Button
                className="h-8 min-h-8 px-2.5 text-xs gap-1"
                onClick={handleClearAllFilters}
                type="button"
                variant="secondary"
              >
                <X className="size-3.5" />
                Clear Filters
              </Button>
            ) : null}
          </div>

          <Button
            className="min-h-8 shrink-0 px-3 text-xs"
            onClick={handleOpenCreate}
            type="button"
          >
            <Plus className="mr-1.5 size-3.5" />
            Generate API Key
          </Button>
        </div>

        {/* Results Counter */}
        <div className="text-[11px] text-muted px-0.5">
          Showing <strong className="text-foreground font-medium">{keys.length}</strong> of{" "}
          {rawKeys.length} API keys
        </div>
      </div>

      {/* Content State */}
      {apiKeysQuery.isLoading ? (
        <div className="space-y-2 p-4">
          <div className="h-10 animate-pulse rounded bg-neutral-soft/60" />
          <div className="h-14 animate-pulse rounded bg-neutral-soft/40" />
          <div className="h-14 animate-pulse rounded bg-neutral-soft/40" />
        </div>
      ) : apiKeysQuery.isError ? (
        <div className="rounded-lg border border-danger/30 bg-danger/10 p-4 text-danger text-xs flex items-center justify-between">
          <span>
            {apiKeysQuery.error instanceof Error
              ? apiKeysQuery.error.message
              : "Failed to connect to the server. Please try again later."}
          </span>
          <Button
            className="min-h-7 px-2.5 text-xs"
            onClick={() => apiKeysQuery.refetch()}
            variant="secondary"
          >
            Retry
          </Button>
        </div>
      ) : keys.length === 0 ? (
        <div className="border-border flex flex-col items-center justify-center rounded-xl border border-dashed p-8 text-center">
          <div className="text-muted flex size-10 items-center justify-center rounded-lg bg-neutral-soft">
            <Key className="size-5" />
          </div>
          <h4 className="mt-3 text-xs font-semibold text-foreground">
            {isFilteringActive ? "No Matching API Keys Found" : "No API Keys Found"}
          </h4>
          <p className="text-muted mt-1 max-w-sm text-[11px]">
            {isFilteringActive
              ? "No integration API keys match your active filter criteria. Try adjusting keywords or status."
              : "Generate API keys to authenticate data ingest pipelines, SIEM collectors, and security event log forwarders."}
          </p>
          {isFilteringActive ? (
            <Button
              className="mt-4 min-h-8 px-3 text-xs gap-1.5"
              onClick={handleClearAllFilters}
              variant="secondary"
              type="button"
            >
              <X className="size-3.5" />
              Clear all filters
            </Button>
          ) : (
            <Button
              className="mt-4 min-h-8 px-3 text-xs"
              onClick={handleOpenCreate}
              type="button"
            >
              <Plus className="mr-1.5 size-3.5" />
              Generate First API Key
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="border-border overflow-hidden rounded-lg border">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">Integration API Keys</caption>
                <thead className="border-border bg-neutral-soft/50 text-muted border-b font-medium">
                  <tr>
                    <th className="px-4 py-2.5" scope="col">
                      Key Identifier
                    </th>
                    <th className="px-4 py-2.5" scope="col">
                      Status
                    </th>
                    <th className="px-4 py-2.5" scope="col">
                      Creator
                    </th>
                    <th className="px-4 py-2.5" scope="col">
                      Expires At
                    </th>
                    <th className="px-4 py-2.5" scope="col">
                      Created At
                    </th>
                    <th className="px-4 py-2.5 text-center w-40" scope="col">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {paginatedKeys.map((key) => {
                    const isTerminal =
                      key.status === "REVOKED" || key.status === "ROTATED";
                    const isExpired = key.status === "EXPIRED";

                    return (
                      <tr
                        className="hover:bg-neutral-soft/30 transition-colors"
                        key={key.id}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Key className="text-muted size-3.5 shrink-0" />
                            <div>
                              <button
                                className="font-semibold text-foreground hover:text-brand transition-colors block text-left"
                                onClick={() => handleOpenDetail(key)}
                                title={`View metadata for ${key.keyName}`}
                                type="button"
                              >
                                {key.keyName}
                              </button>
                              <code className="text-muted block font-mono text-[10px]">
                                {key.maskedKey || key.keyFingerprint}
                              </code>
                              {key.eventSource?.name ? (
                                <span className="text-[10px] text-muted block">
                                  {key.eventSource.name}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <ApiKeyStatusBadge status={key.status} />
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <User className="size-3 text-muted shrink-0" />
                            <div className="flex flex-col text-[11px]">
                              <span className="font-medium text-foreground">
                                {key.creator?.fullName || "System Administrator"}
                              </span>
                              {key.creator?.email ? (
                                <span className="text-muted text-[10px]">
                                  {key.creator.email}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        <td className="text-muted px-4 py-3 text-[11px]">
                          {key.expiresAt
                            ? new Date(key.expiresAt).toLocaleString("en-GB", {
                              timeZone: "Asia/Ho_Chi_Minh",
                                month: "2-digit",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Never (No Expiration)"}
                        </td>

                        <td className="text-muted px-4 py-3 text-[11px]">
                          {new Date(key.createdAt).toLocaleDateString("en-GB", {
                            timeZone: "Asia/Ho_Chi_Minh",
                            month: "2-digit",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>

                        <td className="px-4 py-3 text-center w-40">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              aria-label={`View API key details for ${key.keyName}`}
                              className="size-7 p-0 bg-surface text-foreground ring-border hover:bg-neutral-soft ring-1"
                              onClick={() => handleOpenDetail(key)}
                              title="View key metadata & usage details"
                              type="button"
                            >
                              <Eye className="size-3 text-muted" />
                            </Button>

                            <Button
                              aria-label={`Rotate API key ${key.keyName}`}
                              className="size-7 p-0 bg-surface text-foreground ring-border hover:bg-neutral-soft ring-1 disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={isTerminal}
                              onClick={() => handleOpenRotate(key)}
                              title={
                                isTerminal
                                  ? `${key.status === "REVOKED" ? "Revoked" : "Rotated"} API keys cannot be rotated`
                                  : "Rotate secret token"
                              }
                              type="button"
                            >
                              <RefreshCw className="size-3" />
                            </Button>

                            <Button
                              aria-label={`Edit API key ${key.keyName}`}
                              className="size-7 p-0 bg-surface text-foreground ring-border hover:bg-neutral-soft ring-1 disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={isTerminal}
                              onClick={() => handleOpenEdit(key)}
                              title={
                                isTerminal
                                  ? `${key.status === "REVOKED" ? "Revoked" : "Rotated"} API keys cannot be edited`
                                  : "Edit key name, scopes and expiration"
                              }
                              type="button"
                            >
                              <Edit2 className="size-3" />
                            </Button>

                            {key.isActive && !isExpired ? (
                              <Button
                                aria-label={`Revoke API key ${key.keyName}`}
                                className="size-7 p-0 text-danger ring-danger/30 hover:bg-danger/10 ring-1 bg-surface"
                                onClick={() => {
                                  setRevokeSubmitError(null);
                                  setKeyToRevoke(key);
                                }}
                                title="Revoke this API key"
                                type="button"
                              >
                                <Ban className="size-3" />
                              </Button>
                            ) : isTerminal ? (
                              <Button
                                aria-label={`Cannot reactivate ${key.status.toLowerCase()} API key ${key.keyName}`}
                                className="size-7 p-0 text-muted/40 cursor-not-allowed ring-border/30 bg-surface/50 ring-1 opacity-50"
                                disabled
                                title={`${key.status === "REVOKED" ? "Revoked" : "Rotated"} API keys cannot be reactivated for security reasons`}
                                type="button"
                              >
                                <Ban className="size-3" />
                              </Button>
                            ) : isExpired ? (
                              <Button
                                aria-label={`Cannot reactivate expired API key ${key.keyName}`}
                                className="size-7 p-0 text-muted/40 cursor-not-allowed ring-border/30 bg-surface/50 ring-1 opacity-50"
                                disabled
                                title="Expired API keys cannot be reactivated directly. Edit expiration date or Rotate the key instead."
                                type="button"
                              >
                                <CheckCircle2 className="size-3" />
                              </Button>
                            ) : (
                              <Button
                                aria-label={`Reactivate API key ${key.keyName}`}
                                className="size-7 p-0 text-emerald-400 ring-emerald-500/30 hover:bg-emerald-500/10 ring-1 bg-surface"
                                disabled={updateMutation.isPending}
                                onClick={() => handleReactivate(key)}
                                title="Reactivate this API key"
                                type="button"
                              >
                                <CheckCircle2 className="size-3" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 ? (
            <div className="pt-1">
              <Pagination
                onPageChange={setPage}
                page={safePage}
                pageCount={totalPages}
              />
            </div>
          ) : null}
        </>
      )}

      {/* ApiKey Modal (Create / Edit / Rotate) */}
      <ApiKeyModal
        apiKey={selectedKey}
        integrationId={selectedKey?.integrationId || effectiveIntegrationId}
        key={`${modalMode}-${selectedKey?.id ?? "new"}-${modalOpen}`}
        mode={modalMode}
        onOpenChange={setModalOpen}
        onSecretGenerated={handleSecretGenerated}
        open={modalOpen}
      />

      {/* Show-Once Secret Dialog */}
      <OneTimeSecretDialog
        keyName={secretDialogKeyName}
        onClose={() => {
          setSecretDialogOpen(false);
          setSecretDialogPlaintext(null);
        }}
        open={secretDialogOpen}
        secret={secretDialogPlaintext}
      />

      {/* View Detail Modal */}
      <ApiKeyDetailModal
        initialData={detailKey}
        integrationId={detailKey?.integrationId || effectiveIntegrationId}
        keyId={detailKey?.id ?? null}
        onClose={() => {
          setDetailModalOpen(false);
          setDetailKey(null);
        }}
        open={detailModalOpen}
      />

      {/* Revoke Confirmation Dialog */}
      <dialog
        aria-labelledby="revoke-confirm-title"
        className="border-border bg-surface text-foreground m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100%-2rem))] overflow-y-auto rounded-xl border p-0 shadow-2xl backdrop:bg-[#07110f]/55"
        onCancel={(e) => {
          e.preventDefault();
          resetRevokeDialog();
        }}
        ref={revokeDialogRef}
      >
        {keyToRevoke ? (
          <>
            <div className="border-border bg-surface border-b p-5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="text-danger flex size-8 items-center justify-center rounded-lg bg-danger/10 border border-danger/20">
                    <ShieldAlert className="size-4" />
                  </div>
                  <h3 id="revoke-confirm-title" className="text-sm font-semibold tracking-tight">
                    Confirm API Key Revocation
                  </h3>
                </div>
                <button
                  aria-label="Close"
                  className="text-muted hover:text-foreground rounded p-1 transition-colors"
                  disabled={revokeMutation.isPending}
                  onClick={resetRevokeDialog}
                  type="button"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="space-y-4 p-5 text-xs">
              {revokeSubmitError ? (
                <Alert className="border-danger/30 bg-danger/10 text-danger">
                  {revokeSubmitError}
                </Alert>
              ) : null}

              <p className="text-muted leading-relaxed">
                Are you sure you want to revoke the key{" "}
                <strong className="text-foreground">{keyToRevoke.keyName}</strong>?
                This key will be marked as <strong>Revoked</strong> and any incoming requests using this secret token will be rejected.
              </p>

              <div className="space-y-1.5">
                <label
                  htmlFor="revoke-reason"
                  className="text-[11px] font-medium text-foreground block"
                >
                  Revocation Reason <span className="text-danger font-semibold">*</span>
                </label>
                <textarea
                  id="revoke-reason"
                  rows={2}
                  value={revokeReason}
                  onChange={(e) => {
                    setRevokeReason(e.target.value);
                    if (revokeReasonError) setRevokeReasonError(null);
                    if (revokeSubmitError) setRevokeSubmitError(null);
                  }}
                  placeholder="Please enter a reason for revoking this API key..."
                  className={`border-border bg-neutral-soft text-foreground placeholder:text-muted focus:border-brand focus:ring-brand/20 w-full rounded-lg border p-2.5 text-xs outline-none transition focus:ring-2 resize-none ${
                    revokeReasonError ? "border-danger focus:border-danger focus:ring-danger/20" : ""
                  }`}
                  disabled={revokeMutation.isPending}
                />
                {revokeReasonError ? (
                  <p className="text-[11px] text-danger font-medium mt-1">
                    {revokeReasonError}
                  </p>
                ) : null}
                <div className={`flex justify-end text-[10px] ${revokeReason.length > 500 ? "text-danger font-medium" : "text-muted"}`}>
                  {revokeReason.length}/500
                </div>
              </div>

              <div className="border-border flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  className="min-h-8 px-3 text-xs bg-surface text-foreground ring-border hover:bg-neutral-soft ring-1"
                  disabled={revokeMutation.isPending}
                  onClick={resetRevokeDialog}
                  type="button"
                >
                  Cancel
                </Button>
                <Button
                  className="min-h-8 px-4 text-xs bg-danger hover:bg-danger/90 text-white"
                  disabled={revokeMutation.isPending}
                  onClick={handleConfirmRevoke}
                  type="button"
                >
                  {revokeMutation.isPending ? "Revoking..." : "Confirm Revocation"}
                </Button>
              </div>
            </div>
          </>
        ) : null}
      </dialog>
    </div>
  );
}
