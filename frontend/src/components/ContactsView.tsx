import { useMemo, useState } from "react";
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Inbox,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
} from "lucide-react";
import type { ContactsSummary, SheetContact } from "../types";
import { syncBounces, updateContactStatus, verifyPendingContacts } from "../api/client";
import { ContactStatusBadge } from "./StatusBadge";

interface ContactsViewProps {
  contacts: SheetContact[];
  summary: ContactsSummary;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onPreviewContact: (contact: SheetContact) => void;
  onStatusUpdated: (rowNumber: number, status: string) => void;
}

type StatusFilter = "all" | "pending" | "failed" | "invalid" | "bounced" | "sent";

export function ContactsView({
  contacts,
  summary,
  loading,
  error,
  onRefresh,
  onPreviewContact,
  onStatusUpdated,
}: ContactsViewProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [updatingRow, setUpdatingRow] = useState<number | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [syncingBounces, setSyncingBounces] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      const normalized = c.status.trim().toLowerCase();
      if (filter === "sent" && normalized !== "sent") return false;
      if (filter === "failed" && normalized !== "failed") return false;
      if (filter === "invalid" && normalized !== "invalid") return false;
      if (filter === "bounced" && normalized !== "bounced") return false;
      if (filter === "pending" && normalized !== "") return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.inferredCompany.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q) ||
        (c.note || "").toLowerCase().includes(q)
      );
    });
  }, [contacts, filter, search]);

  const handleStatusChange = async (
    rowNumber: number,
    nextStatus: "" | "Sent" | "Failed" | "Invalid" | "Bounced",
  ) => {
    setUpdatingRow(rowNumber);
    setRowError(null);
    try {
      await updateContactStatus(rowNumber, nextStatus);
      onStatusUpdated(rowNumber, nextStatus);
    } catch (err) {
      setRowError(
        err instanceof Error ? err.message : "Failed to update contact status",
      );
    } finally {
      setUpdatingRow(null);
    }
  };

  const handleVerifyPending = async () => {
    setVerifying(true);
    setRowError(null);
    setActionNotice(null);
    try {
      const res = await verifyPendingContacts();
      const smtpNote = res.smtpBlocked
        ? " (Port 25 is blocked on this network, so Syntax + DNS MX checks were used.)"
        : "";
      setActionNotice(
        `Verified ${res.checked} pending/failed email(s): ${res.invalid} marked Invalid & skipped, ${res.valid} valid, ${res.unknown} unconfirmed.${smtpNote}`,
      );
      onRefresh();
    } catch (err) {
      setRowError(
        err instanceof Error ? err.message : "Failed to verify contacts",
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleSyncBounces = async () => {
    setSyncingBounces(true);
    setRowError(null);
    setActionNotice(null);
    try {
      const res = await syncBounces(30);
      if (res.skipped) {
        setActionNotice(`Bounce scan skipped: ${res.reason}`);
      } else {
        setActionNotice(
          `Scanned ${res.scannedMessages} bounce message(s) from Gmail inbox: ${res.updated} contact(s) newly marked Bounced.`,
        );
        if (res.updated > 0) onRefresh();
      }
    } catch (err) {
      setRowError(
        err instanceof Error ? err.message : "Failed to scan Gmail bounces",
      );
    } finally {
      setSyncingBounces(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Summary */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0d111c] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Table2 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Google Sheet Contacts
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Free pre-send validation marks dead emails as Invalid (with reason in Column F) and skips them automatically. Bounced emails are permanently skipped too.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleVerifyPending}
            disabled={verifying || syncingBounces || loading}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
          >
            <ShieldCheck className={`h-3.5 w-3.5 ${verifying ? "animate-pulse" : ""}`} />
            {verifying ? "Verifying..." : "Verify Emails"}
          </button>

          <button
            onClick={handleSyncBounces}
            disabled={syncingBounces || verifying || loading}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3.5 text-xs font-medium text-orange-700 transition hover:bg-orange-100 disabled:opacity-50 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300 dark:hover:bg-orange-500/20"
          >
            <Inbox className={`h-3.5 w-3.5 ${syncingBounces ? "animate-pulse" : ""}`} />
            {syncingBounces ? "Scanning..." : "Sync Bounces"}
          </button>

          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Syncing..." : "Refresh Sheet"}
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{actionNotice}</span>
        </div>
      )}

      {(error || rowError) && (
        <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error || rowError}</span>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-white/10 dark:bg-[#0d111c]">
          {(
            [
              { id: "all", label: "All", count: summary.validContacts },
              { id: "pending", label: "Pending", count: summary.pending },
              { id: "failed", label: "Failed", count: summary.failed },
              { id: "invalid", label: "Invalid", count: summary.invalid },
              { id: "bounced", label: "Bounced", count: summary.bounced },
              { id: "sent", label: "Sent", count: summary.sent },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === tab.id
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  filter === tab.id
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-400"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, company..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#0d111c] dark:text-slate-200 dark:placeholder:text-slate-500 sm:w-72"
          />
        </div>
      </div>

      {/* Contacts Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0b0e17] dark:shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-[#0f131f] dark:text-slate-400">
                <th className="px-4 py-3">Row</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Role / Auto Track</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {loading && contacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
                    Reading Google Sheet rows...
                  </td>
                </tr>
              ) : filteredContacts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No contacts match this filter.
                  </td>
                </tr>
              ) : (
                filteredContacts.map((contact) => {
                  const isBusy = updatingRow === contact.rowNumber;
                  const normalized = contact.status.trim().toLowerCase();
                  return (
                    <tr
                      key={`${contact.rowNumber}-${contact.email}`}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-white/[0.025]"
                    >
                      <td className="px-4 py-3 font-mono text-slate-500">
                        #{contact.rowNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {contact.name}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {contact.email}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {contact.company || (
                          <span className="text-slate-600 dark:text-slate-400" title="Inferred from domain">
                            {contact.inferredCompany}
                            <span className="ml-1 text-[10px] text-slate-400 dark:text-slate-500">
                              (auto)
                            </span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-slate-700 dark:text-slate-300">
                            {contact.role || "—"}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${
                              contact.resolvedTrack === "sde-ai"
                                ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
                                : "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300"
                            }`}
                          >
                            {contact.resolvedTrack === "sde-ai" ? "SDE / AI" : "Data Eng"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <ContactStatusBadge status={contact.status} />
                        {contact.note && (
                          <div
                            className="mt-1 max-w-[220px] truncate text-[10px] text-slate-500 dark:text-slate-400"
                            title={contact.note}
                          >
                            {contact.note}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => onPreviewContact(contact)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
                          >
                            <Sparkles className="h-3 w-3" />
                            Preview AI Email
                          </button>

                          {normalized !== "" && (
                            <button
                              onClick={() => handleStatusChange(contact.rowNumber, "")}
                              disabled={isBusy}
                              title="Reset status to Pending"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset
                            </button>
                          )}

                          {normalized !== "invalid" && normalized !== "sent" && (
                            <button
                              onClick={() => handleStatusChange(contact.rowNumber, "Invalid")}
                              disabled={isBusy}
                              title="Mark as Invalid (skip permanently)"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-200 disabled:opacity-40 dark:border-slate-500/30 dark:bg-slate-500/15 dark:text-slate-300 dark:hover:bg-slate-500/25"
                            >
                              <Ban className="h-3 w-3" />
                              Invalid
                            </button>
                          )}

                          {normalized !== "sent" && (
                            <button
                              onClick={() => handleStatusChange(contact.rowNumber, "Sent")}
                              disabled={isBusy}
                              title="Mark as Sent in Sheet"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                            >
                              <Check className="h-3 w-3" />
                              Mark Sent
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
