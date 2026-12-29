import type { RunnerPhase } from "../types";

const PHASE_STYLES: Record<
  RunnerPhase,
  { label: string; dot: string; badge: string }
> = {
  idle: {
    label: "Idle",
    dot: "bg-slate-400",
    badge:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-500/10 dark:text-slate-300 dark:border-slate-500/25",
  },
  fetching: {
    label: "Fetching Sheet",
    dot: "bg-sky-500 animate-pulse dark:bg-sky-400",
    badge:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  },
  running: {
    label: "Running",
    dot: "bg-emerald-500 animate-ping dark:bg-emerald-400",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  stopping: {
    label: "Stopping...",
    dot: "bg-amber-500 animate-pulse dark:bg-amber-400",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  completed: {
    label: "Completed",
    dot: "bg-indigo-500 dark:bg-indigo-400",
    badge:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  },
  stopped: {
    label: "Stopped",
    dot: "bg-amber-500 dark:bg-amber-400",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  error: {
    label: "Error",
    dot: "bg-rose-500 dark:bg-rose-400",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  },
};

export function PhaseBadge({ phase }: { phase: RunnerPhase }) {
  const style = PHASE_STYLES[phase] ?? PHASE_STYLES.idle;
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium tracking-wide ${style.badge}`}
    >
      <span className="relative flex h-2 w-2">
        <span className={`inline-flex h-2 w-2 rounded-full ${style.dot}`} />
      </span>
      {style.label}
    </span>
  );
}

export function ContactStatusBadge({ status }: { status: string }) {
  const normalized = status.trim().toLowerCase();
  if (normalized === "sent") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
        Sent
      </span>
    );
  }
  if (normalized === "failed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500 dark:bg-rose-400" />
        Failed
      </span>
    );
  }
  if (normalized === "invalid") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/15 dark:text-slate-300">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-500 dark:bg-slate-400" />
        Invalid
      </span>
    );
  }
  if (normalized === "bounced") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300">
        <span className="h-1.5 w-1.5 rounded-full bg-orange-500 dark:bg-orange-400" />
        Bounced
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
      Pending
    </span>
  );
}
