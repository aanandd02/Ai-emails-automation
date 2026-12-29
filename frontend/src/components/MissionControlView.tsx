import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FastForward,
  Mail,
  PauseCircle,
  Play,
  Search,
  Send,
  Square,
  Terminal,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import type { LogEntry, LogLevel, RunnerState, TrackMode } from "../types";
import { PhaseBadge } from "./StatusBadge";

interface MissionControlViewProps {
  state: RunnerState;
  actionBusy: boolean;
  actionError: string | null;
  countdownRemaining: number;
  onStart: (limit?: number, track?: TrackMode) => void;
  onStop: () => void;
  onClearLogs: () => void;
  onDismissError: () => void;
}

const LOG_LEVEL_STYLE: Record<
  string,
  { text: string; badge: string; label: string }
> = {
  success: {
    text: "text-emerald-700 dark:text-emerald-300",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/25",
    label: "OK",
  },
  warn: {
    text: "text-amber-700 dark:text-amber-300",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/25",
    label: "WARN",
  },
  error: {
    text: "text-rose-700 dark:text-rose-300",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/25",
    label: "ERR",
  },
  wait: {
    text: "text-violet-700 dark:text-violet-300",
    badge:
      "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/25",
    label: "WAIT",
  },
  info: {
    text: "text-slate-700 dark:text-sky-200",
    badge:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/25",
    label: "INFO",
  },
};

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "--:--:--";
  }
}

export function MissionControlView({
  state,
  actionBusy,
  actionError,
  countdownRemaining,
  onStart,
  onStop,
  onClearLogs,
  onDismissError,
}: MissionControlViewProps) {
  const [batchLimit, setBatchLimit] = useState<string>("");
  const [trackMode, setTrackMode] = useState<TrackMode>("auto");
  const [levelFilter, setLevelFilter] = useState<"all" | LogLevel>("all");
  const [logSearch, setLogSearch] = useState("");
  const [autoScroll, setAutoScroll] = useState(true);
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  const { stats, isRunning, stopRequested, phase, currentEmail, recentLogs } = state;

  const progressPercent = useMemo(() => {
    if (!stats.validUsers) return 0;
    return Math.min(100, Math.round((stats.processed / stats.validUsers) * 100));
  }, [stats.processed, stats.validUsers]);

  const remainingContacts = Math.max(0, stats.validUsers - stats.processed);

  const filteredLogs = useMemo(() => {
    const query = logSearch.trim().toLowerCase();
    return recentLogs.filter((entry) => {
      const level = entry.level ?? "info";
      if (levelFilter !== "all" && level !== levelFilter) return false;
      if (!query) return true;
      return (
        entry.message?.toLowerCase().includes(query) ||
        entry.currentEmail?.toLowerCase().includes(query)
      );
    });
  }, [recentLogs, levelFilter, logSearch]);

  useEffect(() => {
    if (!autoScroll || !logContainerRef.current) return;
    logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
  }, [filteredLogs.length, autoScroll]);

  const handleLaunchClick = () => {
    const parsed = batchLimit ? Number(batchLimit) : undefined;
    onStart(parsed, trackMode);
  };

  const trackDisplayLabel =
    state.trackMode === "sde-ai"
      ? "AI Software / SDE"
      : state.trackMode === "data-engineer"
        ? "Data Engineer"
        : "Auto (Data Eng Priority)";

  return (
    <div className="space-y-6">
      {/* Error Alert */}
      {(actionError || state.lastError) && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <p className="font-medium text-rose-900 dark:text-rose-100">Automation Notice</p>
              <p className="mt-0.5 text-rose-700 dark:text-rose-200/90">
                {actionError || state.lastError}
              </p>
            </div>
          </div>
          {actionError && (
            <button
              onClick={onDismissError}
              className="rounded-lg px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Command Hero Card */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-indigo-50/40 p-6 shadow-sm dark:border-white/10 dark:from-[#101522] dark:via-[#0d111c] dark:to-[#0a0d15] dark:shadow-xl">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <PhaseBadge phase={phase} />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200">
                Track: {trackDisplayLabel}
              </span>
              {currentEmail && isRunning && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 font-mono text-xs text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                  <Mail className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  {currentEmail}
                </span>
              )}
              {countdownRemaining > 0 && isRunning && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 font-mono text-xs font-medium text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-200">
                  <Clock className="h-3.5 w-3.5 animate-pulse text-violet-600 dark:text-violet-400" />
                  Next send in {countdownRemaining}s
                </span>
              )}
            </div>

            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                Outreach Pipeline Control
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                Reads contacts from Google Sheets, prioritizes failed retries first, generates
                tailored cold emails via Gemini 2.5 Flash (with Groq fallback), and dispatches with
                randomized cooldowns.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="track-mode"
                className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Target Track
              </label>
              <select
                id="track-mode"
                value={trackMode}
                onChange={(e) => setTrackMode(e.target.value as TrackMode)}
                disabled={isRunning || actionBusy}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500/60 disabled:opacity-50 dark:border-white/10 dark:bg-[#090c14] dark:text-slate-200"
              >
                <option value="auto">Auto (Data Eng 1st Priority)</option>
                <option value="data-engineer">Data Engineer Only</option>
                <option value="sde-ai">AI Software / SDE Only</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="batch-limit"
                className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
              >
                Batch Limit
              </label>
              <select
                id="batch-limit"
                value={batchLimit}
                onChange={(e) => setBatchLimit(e.target.value)}
                disabled={isRunning || actionBusy}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-indigo-500/60 disabled:opacity-50 dark:border-white/10 dark:bg-[#090c14] dark:text-slate-200"
              >
                <option value="">Unlimited</option>
                <option value="10">10 emails</option>
                <option value="25">25 emails</option>
                <option value="50">50 emails</option>
                <option value="100">100 emails</option>
              </select>
            </div>

            <div className="flex items-end gap-2.5 pt-4 sm:pt-5">
              <button
                onClick={handleLaunchClick}
                disabled={isRunning || actionBusy}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" />
                {isRunning ? "Running..." : "Start Automation"}
              </button>

              <button
                onClick={onStop}
                disabled={!isRunning || stopRequested || actionBusy}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
              >
                {stopRequested ? (
                  <PauseCircle className="h-4 w-4 animate-pulse" />
                ) : (
                  <Square className="h-4 w-4 fill-current" />
                )}
                {stopRequested ? "Stopping..." : "Stop"}
              </button>
            </div>
          </div>
        </div>

        {/* Progress Track */}
        <div className="relative mt-6 space-y-2 border-t border-slate-200 pt-4 dark:border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Sheet Progress ({stats.processed} / {stats.validUsers || 0} processed)
            </span>
            <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-300">
              {progressPercent}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </section>

      {/* KPI Metrics Grid */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <MetricCard
          label="Valid Contacts"
          value={stats.validUsers}
          sub={`${stats.totalRows} total sheet rows`}
          icon={<Users className="h-4 w-4 text-sky-600 dark:text-sky-400" />}
          accent="border-sky-200 dark:border-sky-500/20"
        />
        <MetricCard
          label="Dispatched"
          value={stats.sent}
          sub="Sent in this session"
          icon={<Send className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
          accent="border-emerald-200 dark:border-emerald-500/20"
        />
        <MetricCard
          label="Failed"
          value={stats.failed}
          sub="Auto-retried next run"
          icon={<XCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
          accent="border-rose-200 dark:border-rose-500/20"
        />
        <MetricCard
          label="Invalid / Bounced"
          value={(stats.invalid ?? 0) + (stats.bounced ?? 0)}
          sub={`${stats.invalid ?? 0} invalid · ${stats.bounced ?? 0} bounced`}
          icon={<AlertTriangle className="h-4 w-4 text-orange-600 dark:text-orange-400" />}
          accent="border-orange-200 dark:border-orange-500/20"
        />
        <MetricCard
          label="Already Sent"
          value={stats.skipped}
          sub="Skipped from sheet"
          icon={<CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />}
          accent="border-indigo-200 dark:border-indigo-500/20"
        />
        <MetricCard
          label="Remaining"
          value={remainingContacts}
          sub={
            countdownRemaining > 0 && isRunning
              ? `Cooling down (${countdownRemaining}s)`
              : "In queue"
          }
          icon={<FastForward className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
          accent="border-amber-200 dark:border-amber-500/20"
        />
      </section>

      {/* Live SSE Log Console */}
      <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0b0e17] dark:shadow-xl">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-white/10 dark:bg-[#0f131f] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Live Execution Stream
            </h3>
            <span className="rounded-md bg-slate-200/80 px-2 py-0.5 font-mono text-xs text-slate-600 dark:bg-white/5 dark:text-slate-400">
              {filteredLogs.length} events
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Level filter chips */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-white/10 dark:bg-[#090c14]">
              {(["all", "success", "info", "warn", "error"] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setLevelFilter(lvl)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 capitalize transition ${
                    levelFilter === lvl
                      ? "bg-indigo-600 text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Filter logs..."
                className="h-8 w-40 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#090c14] dark:text-slate-200 dark:placeholder:text-slate-500"
              />
            </div>

            <button
              onClick={() => setAutoScroll((v) => !v)}
              className={`h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-medium transition ${
                autoScroll
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Auto-scroll: {autoScroll ? "ON" : "OFF"}
            </button>

            <button
              onClick={onClearLogs}
              title="Clear console view"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <div
          ref={logContainerRef}
          className="h-[380px] overflow-y-auto p-4 font-mono text-xs leading-relaxed"
        >
          {filteredLogs.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-500">
              <Activity className="h-6 w-6 opacity-50" />
              <p>
                {recentLogs.length === 0
                  ? "No live events yet. Click Start Automation to begin streaming."
                  : "No log entries match the active filter."}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredLogs.map((entry: LogEntry, idx: number) => {
                const style = LOG_LEVEL_STYLE[entry.level ?? "info"] ?? LOG_LEVEL_STYLE.info;
                return (
                  <div
                    key={entry.id ?? idx}
                    className="flex items-start gap-2.5 rounded-lg px-2 py-1 transition hover:bg-slate-100/70 dark:hover:bg-white/[0.03]"
                  >
                    <span className="shrink-0 text-slate-400 dark:text-slate-500">
                      [{formatTime(entry.timestamp)}]
                    </span>
                    <span
                      className={`mt-0.5 shrink-0 rounded border px-1.5 py-0 text-[10px] font-semibold ${style.badge}`}
                    >
                      {style.label}
                    </span>
                    <span className={`break-words ${style.text}`}>{entry.message}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  icon,
  accent,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div
      className={`rounded-2xl border bg-white p-4 shadow-sm transition hover:border-slate-300 dark:bg-[#0d111c] dark:hover:border-white/20 ${accent}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
        <div className="rounded-lg bg-slate-100 p-1.5 dark:bg-white/5">{icon}</div>
      </div>
      <div className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        {value.toLocaleString()}
      </div>
      <div className="mt-1 text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
