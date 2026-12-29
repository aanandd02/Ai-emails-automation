import { EventEmitter } from "events";

const LOG_LIMIT = 250;

class AutomationRunner extends EventEmitter {
  constructor() {
    super();
    this.isRunning = false;
    this.stopRequested = false;
    this.phase = "idle";
    this.trackMode = "auto";
    this.startedAt = null;
    this.finishedAt = null;
    this.currentEmail = null;
    this.lastError = null;
    this.stats = {
      totalRows: 0,
      validUsers: 0,
      sent: 0,
      failed: 0,
      invalid: 0,
      bounced: 0,
      skipped: 0,
      processed: 0,
    };
    this.logs = [];
    this.waitSeconds = null;
    this.waitTargetTimestamp = null;
  }

  getState() {
    return {
      isRunning: this.isRunning,
      stopRequested: this.stopRequested,
      phase: this.phase,
      trackMode: this.trackMode,
      startedAt: this.startedAt,
      finishedAt: this.finishedAt,
      currentEmail: this.currentEmail,
      lastError: this.lastError,
      stats: this.stats,
      recentLogs: this.logs,
      waitSeconds: this.waitSeconds,
      waitTargetTimestamp: this.waitTargetTimestamp,
    };
  }

  addLog(entry) {
    this.logs.push(entry);
    if (this.logs.length > LOG_LIMIT) {
      this.logs.shift();
    }
  }

  emitUpdate(type, payload) {
    const event = {
      type,
      timestamp: new Date().toISOString(),
      ...payload,
    };

    if (event.message) {
      this.addLog(event);
    }

    this.emit("update", event);
  }

  syncStateFromEvent(event) {
    if (event.stats) {
      this.stats = { ...event.stats };
    }

    if (event.currentEmail) {
      this.currentEmail = event.currentEmail;
    }

    if (event.remainingSeconds !== undefined) {
      this.waitSeconds = event.remainingSeconds;
      this.waitTargetTimestamp = event.targetTimestamp ?? null;
    } else if (event.stage && event.stage !== "waiting") {
      this.waitSeconds = null;
      this.waitTargetTimestamp = null;
    }

    if (event.type === "status") {
      if (event.phase) {
        this.phase = event.phase;
      }
      if (event.phase === "error") {
        this.lastError = event.message;
      }
      if (
        event.phase === "stopped" ||
        event.phase === "completed" ||
        event.phase === "error"
      ) {
        this.finishedAt = new Date().toISOString();
        this.waitSeconds = null;
        this.waitTargetTimestamp = null;
      }
    }
  }

  async start(options = {}) {
    if (this.isRunning) {
      return { started: false, reason: "Automation is already running" };
    }

    this.isRunning = true;
    this.stopRequested = false;
    this.phase = "running";
    this.trackMode = options.track || "auto";
    this.startedAt = new Date().toISOString();
    this.finishedAt = null;
    this.currentEmail = null;
    this.lastError = null;
    this.stats = {
      totalRows: 0,
      validUsers: 0,
      sent: 0,
      failed: 0,
      invalid: 0,
      bounced: 0,
      skipped: 0,
      processed: 0,
    };
    this.logs = [];
    this.waitSeconds = null;
    this.waitTargetTimestamp = null;

    this.emitUpdate("status", {
      phase: "running",
      trackMode: this.trackMode,
      level: "info",
      message: `Automation started (Track: ${this.trackMode === "auto" ? "Auto — Data Engineer Priority" : this.trackMode})`,
      stats: this.stats,
    });

    const shouldStop = () => this.stopRequested;

    import("../controllers/emailController.js")
      .then(({ sendEmailsFromGoogleSheet }) =>
        sendEmailsFromGoogleSheet({
          shouldStop,
          limit: options.limit,
          track: this.trackMode,
          onEvent: (event) => {
            this.syncStateFromEvent(event);
            this.emitUpdate(event.type ?? "progress", event);
          },
        }),
      )
      .then((result) => {
        if (!result?.stopped) {
          this.phase = "completed";
          this.emitUpdate("status", {
            phase: "completed",
            level: "success",
            message: "Automation completed",
            stats: this.stats,
          });
        } else {
          this.phase = "stopped";
        }
      })
      .catch((error) => {
        this.lastError = error.message;
        this.phase = "error";
        this.emitUpdate("status", {
          phase: "error",
          level: "error",
          message: `Automation crashed: ${error.message}`,
          stats: this.stats,
        });
      })
      .finally(() => {
        this.isRunning = false;
        this.stopRequested = false;
        this.waitSeconds = null;
        this.waitTargetTimestamp = null;
        this.finishedAt = new Date().toISOString();
        this.emitUpdate("heartbeat", {
          message: "Runner state updated",
          phase: this.phase,
          stats: this.stats,
        });
      });

    return { started: true };
  }

  stop() {
    if (!this.isRunning) {
      return { stopped: false, reason: "Automation is not running" };
    }

    this.stopRequested = true;
    this.phase = "stopping";
    this.emitUpdate("status", {
      phase: "stopping",
      level: "warn",
      message: "Stop requested. Finishing current safe step...",
      stats: this.stats,
    });

    return { stopped: true };
  }
}

export const automationRunner = new AutomationRunner();
