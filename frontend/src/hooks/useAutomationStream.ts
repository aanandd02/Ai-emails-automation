import { useCallback, useEffect, useRef, useState } from "react";
import { apiUrl, fetchStatus, startAutomation, stopAutomation } from "../api/client";
import type { LogEntry, RunnerPhase, RunnerState, TrackMode } from "../types";

export type SseConnectionState = "connecting" | "connected" | "reconnecting";

const INITIAL_STATE: RunnerState = {
  isRunning: false,
  stopRequested: false,
  phase: "idle",
  trackMode: "auto",
  startedAt: null,
  finishedAt: null,
  currentEmail: null,
  lastError: null,
  stats: {
    totalRows: 0,
    validUsers: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
    processed: 0,
  },
  recentLogs: [],
  waitSeconds: null,
  waitTargetTimestamp: null,
};

function withIds(logs: LogEntry[]): LogEntry[] {
  return logs.map((entry, idx) => ({
    ...entry,
    id: entry.id ?? `${entry.timestamp}-${idx}`,
  }));
}

export function useAutomationStream() {
  const [state, setState] = useState<RunnerState>(INITIAL_STATE);
  const [connection, setConnection] = useState<SseConnectionState>("connecting");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [countdownRemaining, setCountdownRemaining] = useState<number>(0);
  const logSeqRef = useRef(0);

  // Live 1s countdown ticker synced to waitTargetTimestamp
  useEffect(() => {
    if (!state.waitTargetTimestamp || !state.isRunning) {
      setCountdownRemaining(0);
      return;
    }

    const updateRemaining = () => {
      const diff = Math.max(0, Math.ceil((state.waitTargetTimestamp! - Date.now()) / 1000));
      setCountdownRemaining(diff);
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 500);
    return () => window.clearInterval(timer);
  }, [state.waitTargetTimestamp, state.isRunning]);

  // Connect to SSE stream with automatic fallback initial status fetch
  useEffect(() => {
    let active = true;
    const eventSource = new EventSource(apiUrl("/api/events"));

    eventSource.onopen = () => {
      if (active) setConnection("connected");
    };

    eventSource.onerror = () => {
      if (active) setConnection("reconnecting");
    };

    eventSource.onmessage = (msg) => {
      if (!active) return;
      try {
        const event = JSON.parse(msg.data) as LogEntry & Partial<RunnerState>;

        if (event.type === "snapshot") {
          setState({
            isRunning: Boolean(event.isRunning),
            stopRequested: Boolean(event.stopRequested),
            phase: (event.phase as RunnerPhase) ?? (event.isRunning ? "running" : "idle"),
            trackMode: event.trackMode ?? "auto",
            startedAt: event.startedAt ?? null,
            finishedAt: event.finishedAt ?? null,
            currentEmail: event.currentEmail ?? null,
            lastError: event.lastError ?? null,
            stats: event.stats ?? INITIAL_STATE.stats,
            recentLogs: withIds(event.recentLogs ?? []),
            waitSeconds: event.waitSeconds ?? null,
            waitTargetTimestamp: event.waitTargetTimestamp ?? null,
          });
          setConnection("connected");
          return;
        }

        setState((prev) => {
          const nextLogs = [...prev.recentLogs];
          if (event.message) {
            logSeqRef.current += 1;
            nextLogs.push({
              ...event,
              id: `${event.timestamp}-${logSeqRef.current}`,
            });
            if (nextLogs.length > 300) {
              nextLogs.shift();
            }
          }

          let nextIsRunning = prev.isRunning;
          let nextStopRequested = prev.stopRequested;
          let nextPhase = prev.phase;
          let nextFinishedAt = prev.finishedAt;
          let nextStartedAt = prev.startedAt;
          let nextWaitTarget = prev.waitTargetTimestamp;
          let nextWaitSeconds = prev.waitSeconds;
          let nextLastError = prev.lastError;

          if (event.type === "status") {
            if (event.phase) nextPhase = event.phase;
            if (event.phase === "running") {
              nextIsRunning = true;
              nextStopRequested = false;
              nextFinishedAt = null;
              nextLastError = null;
              nextStartedAt = event.timestamp;
            } else if (event.phase === "stopping") {
              nextStopRequested = true;
            } else if (
              event.phase === "completed" ||
              event.phase === "stopped" ||
              event.phase === "error"
            ) {
              nextIsRunning = false;
              nextStopRequested = false;
              nextFinishedAt = event.timestamp;
              nextWaitTarget = null;
              nextWaitSeconds = null;
              if (event.phase === "error" && event.message) {
                nextLastError = event.message;
              }
            }
          }

          if (event.type === "heartbeat") {
            nextIsRunning = false;
            nextStopRequested = false;
            nextWaitTarget = null;
            nextWaitSeconds = null;
            if (event.phase) nextPhase = event.phase;
          }

          if (event.remainingSeconds !== undefined) {
            nextWaitSeconds = event.remainingSeconds;
            nextWaitTarget = event.targetTimestamp ?? Date.now() + event.remainingSeconds * 1000;
          } else if (event.stage && event.stage !== "waiting") {
            nextWaitSeconds = null;
            nextWaitTarget = null;
          }

          return {
            ...prev,
            isRunning: nextIsRunning,
            stopRequested: nextStopRequested,
            phase: nextPhase,
            trackMode: event.trackMode ?? prev.trackMode,
            startedAt: nextStartedAt,
            finishedAt: nextFinishedAt,
            lastError: nextLastError,
            currentEmail: event.currentEmail ?? prev.currentEmail,
            stats: event.stats ? { ...event.stats } : prev.stats,
            recentLogs: nextLogs,
            waitSeconds: nextWaitSeconds,
            waitTargetTimestamp: nextWaitTarget,
          };
        });
      } catch {
        // Ignore malformed frames
      }
    };

    // Also pull status once on mount in case proxy buffers initial SSE flush
    fetchStatus()
      .then((snapshot) => {
        if (!active) return;
        setState((prev) =>
          prev.recentLogs.length === 0
            ? { ...snapshot, recentLogs: withIds(snapshot.recentLogs) }
            : prev,
        );
      })
      .catch(() => {
        // Connection banner already handles offline backend
      });

    return () => {
      active = false;
      eventSource.close();
    };
  }, []);

  const handleStart = useCallback(async (limit?: number, track: TrackMode = "auto") => {
    setActionBusy(true);
    setActionError(null);
    try {
      await startAutomation(limit, track);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to start automation");
    } finally {
      setActionBusy(false);
    }
  }, []);

  const handleStop = useCallback(async () => {
    setActionBusy(true);
    setActionError(null);
    try {
      await stopAutomation();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to stop automation");
    } finally {
      setActionBusy(false);
    }
  }, []);

  const clearLogsView = useCallback(() => {
    setState((prev) => ({ ...prev, recentLogs: [] }));
  }, []);

  return {
    state,
    connection,
    actionBusy,
    actionError,
    clearActionError: () => setActionError(null),
    countdownRemaining,
    handleStart,
    handleStop,
    clearLogsView,
  };
}
