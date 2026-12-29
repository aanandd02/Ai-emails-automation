import { generateEmail } from "../services/aiService.js";
import { sendEmailSafely, waitWithCountdown } from "../services/mailService.js";
import {
  readGoogleSheetData,
  updateStatusInGoogleSheet,
} from "../services/googleSheetService.js";
import {
  isPermanentRecipientError,
  resetSmtpCircuitBreaker,
  verifyEmailBeforeSend,
} from "../services/emailVerifierService.js";
import { syncBouncesWithGoogleSheet } from "../services/bounceScannerService.js";
import { resolveCompanyName } from "../utils/companyResolver.js";

function compactErrorNote(msg) {
  return String(msg || "Unknown error").replace(/\s+/g, " ").trim().slice(0, 140);
}

export async function sendEmailsFromGoogleSheet(options = {}) {
  const { onEvent, shouldStop, limit, track = "auto" } = options;
  const stats = {
    totalRows: 0,
    validUsers: 0,
    sent: 0,
    failed: 0,
    invalid: 0,
    bounced: 0,
    skipped: 0,
    processed: 0,
  };

  const emit = (event) => onEvent?.(event);

  const ensureNotStopped = () => {
    if (shouldStop?.()) {
      throw new Error("Automation stopped by user");
    }
  };

  try {
    resetSmtpCircuitBreaker();

    emit({ type: "status", phase: "fetching", message: "Reading Google Sheet data..." });
    const users = await readGoogleSheetData();
    stats.totalRows = users.length;

    emit({
      type: "log",
      level: "success",
      message: `Fetched ${users.length} rows from Google Sheet`,
      stats,
    });

    // ── Auto-sync permanent bounces from Gmail inbox (free IMAP scan) ───────
    try {
      emit({
        type: "progress",
        level: "info",
        message: "🔎 Checking Gmail inbox for previously bounced emails...",
        stats,
      });
      const bounceSync = await syncBouncesWithGoogleSheet({
        daysBack: 30,
        existingRows: users,
      });
      if (bounceSync.skipped) {
        emit({
          type: "progress",
          level: "info",
          message: `ℹ️ Bounce scan skipped: ${bounceSync.reason}`,
          stats,
        });
      } else if (bounceSync.updated > 0) {
        const updatedMap = new Map(
          bounceSync.updatedEmails.map((u) => [u.rowNumber, u.reason]),
        );
        users.forEach((row, index) => {
          const rowNum = index + 2;
          if (updatedMap.has(rowNum)) {
            row.status = "Bounced";
            row.note = updatedMap.get(rowNum);
          }
        });
        emit({
          type: "progress",
          level: "warn",
          message: `🪃 Marked ${bounceSync.updated} bounced email(s) in sheet from Gmail inbox (${bounceSync.scannedMessages} bounce message(s) checked).`,
          stats,
        });
      } else {
        emit({
          type: "progress",
          level: "success",
          message: `✅ Bounce scan clean (${bounceSync.scannedMessages} bounce message(s) checked, 0 new matches).`,
          stats,
        });
      }
    } catch (bounceErr) {
      emit({
        type: "progress",
        level: "warn",
        message: `⚠️ Bounce scan skipped due to error: ${compactErrorNote(bounceErr.message)}`,
        stats,
      });
    }

    ensureNotStopped();

    const allValidUsers = users
      .map((u, index) => ({
        ...u,
        rowNumber: index + 2,
      }))
      .filter((u) => u.name && u.email);

    stats.validUsers = allValidUsers.length;

    // ── Categorise by current sheet status ──────────────────────────────────
    const sentUsers    = allValidUsers.filter((u) => u.status?.toLowerCase() === "sent");
    const invalidUsers = allValidUsers.filter((u) => u.status?.toLowerCase() === "invalid");
    const bouncedUsers = allValidUsers.filter((u) => u.status?.toLowerCase() === "bounced");
    const failedUsers  = allValidUsers.filter((u) => u.status?.toLowerCase() === "failed");
    const pendingUsers = allValidUsers.filter((u) => !u.status || u.status.trim() === "");

    const preSkippedCount = sentUsers.length + invalidUsers.length + bouncedUsers.length;

    // Pre-count already-sent and permanently skipped rows so stats stay accurate
    stats.skipped   = sentUsers.length;
    stats.invalid   = invalidUsers.length;
    stats.bounced   = bouncedUsers.length;
    stats.processed = preSkippedCount;

    emit({
      type: "progress",
      level: "info",
      message: `📊 Sheet Summary → ✅ ${sentUsers.length} sent | 🚫 ${invalidUsers.length} invalid | 🪃 ${bouncedUsers.length} bounced (permanently skipped) | ♻️ ${failedUsers.length} failed (retrying) | 📬 ${pendingUsers.length} pending`,
      total: allValidUsers.length,
      stats,
    });

    if (failedUsers.length > 0) {
      emit({
        type: "progress",
        level: "warn",
        message: `🔁 ${failedUsers.length} previously failed contact(s) will be retried before new ones.`,
        stats,
      });
    }

    // Failed contacts first → then new/pending ones (Invalid & Bounced permanently skipped)
    const toProcess = [...failedUsers, ...pendingUsers];

    if (toProcess.length === 0) {
      emit({
        type: "status",
        phase: "completed",
        level: "success",
        message: "✅ Nothing left to send (all contacts are Sent, Invalid, or Bounced).",
        stats,
      });
      return { stopped: false, stats };
    }

    let currentRateLimitBackoff = 10;
    let smtpBlockedNoticeEmitted = false;

    for (let i = 0; i < toProcess.length; i++) {
      ensureNotStopped();

      if (limit && stats.sent >= limit) {
        emit({
          type: "status",
          phase: "stopping",
          level: "info",
          message: `Limit of ${limit} emails reached. Stopping further sending.`,
          stats,
        });
        break;
      }

      const { name, email, status, rowNumber, company, role } = toProcess[i];
      const position = i + 1;
      const isRetry = status?.toLowerCase() === "failed";

      emit({
        type: "progress",
        level: "info",
        stage: "verifying",
        message: `[${position}/${toProcess.length}] 🔍 Verifying ${email}...`,
        currentEmail: email,
        position,
        total: toProcess.length,
        stats,
      });

      // ── Free pre-send verification (syntax + typo + disposable + MX + SMTP) ──
      const verification = await verifyEmailBeforeSend(email);
      ensureNotStopped();

      if (verification.smtpBlocked && !smtpBlockedNoticeEmitted) {
        smtpBlockedNoticeEmitted = true;
        emit({
          type: "progress",
          level: "warn",
          message:
            "⚠️ Outbound SMTP port 25 is blocked on this network — continuing with Syntax + DNS MX checks + Gmail Bounce Scanner.",
          currentEmail: email,
          position,
          total: toProcess.length,
          stats,
        });
      }

      if (!verification.valid) {
        stats.invalid += 1;
        stats.processed += 1;
        await updateStatusInGoogleSheet(rowNumber, "Invalid", 3, 2000, verification.reason);
        emit({
          type: "progress",
          level: "warn",
          message: `🚫 Invalid email marked & skipped: ${email} (Row ${rowNumber}) — ${verification.reason}`,
          currentEmail: email,
          position,
          total: toProcess.length,
          stats,
        });
        continue;
      }

      emit({
        type: "progress",
        level: "info",
        stage: "preparing",
        message: `[${position}/${toProcess.length}] ${isRetry ? "♻️ Retrying" : "📬 Processing"} ${email} (Generating AI Content...)`,
        currentEmail: email,
        position,
        total: toProcess.length,
        stats,
      });

      try {
        const companyName = resolveCompanyName(company, email);

        const { subject, html, signatureSubtitle, trackLabel, resumeLink } = await generateEmail(
          name,
          companyName,
          { role, track },
        );
        ensureNotStopped();

        const sendResult = await sendEmailSafely(email, subject, html, {
          signatureSubtitle,
          resumeLink,
          onEvent: (mailEvent) => {
            // Only emit if it's not a wait message (we handle timer separately)
            if (mailEvent.level !== "wait") {
              emit({
                type: "progress",
                ...mailEvent,
                currentEmail: email,
                position,
                total: toProcess.length,
                stats,
              });
            }
          },
          shouldStop,
        });

        if (!sendResult.sent) {
          // sendResult.sent can be false only if email wasn't actually sent
          stats.failed += 1;
          stats.processed += 1;
          await updateStatusInGoogleSheet(rowNumber, "Failed", 3, 2000, "Dispatcher returned sent=false");
          emit({
            type: "progress",
            level: "error",
            message: `Email not sent to ${email} — GAS returned sent=false`,
            currentEmail: email,
            position,
            total: toProcess.length,
            stats,
          });
          continue;
        }

        await updateStatusInGoogleSheet(rowNumber, "Sent", 3, 2000, "");
        stats.sent += 1;
        stats.processed += 1;

        // Reset rate limit backoff on successful send
        currentRateLimitBackoff = 10;

        emit({
          type: "progress",
          level: "success",
          message: `Successfully dispatched [${trackLabel}] to ${email} (Row ${rowNumber})`,
          currentEmail: email,
          position,
          total: toProcess.length,
          stats,
        });

        if (position < toProcess.length && sendResult.waitSeconds > 0) {
          await waitWithCountdown(sendResult.waitSeconds, {
            onEvent: (mailEvent) =>
              emit({
                type: "progress",
                ...mailEvent,
                currentEmail: email,
                position,
                total: toProcess.length,
                stats,
              }),
            shouldStop,
          });
        }

      } catch (err) {
        if (err.message === "Automation stopped by user") {
          throw err;
        }

        // GAS daily quota exhausted — retrying won't help until tomorrow
        if (err.isDailyQuota) {
          emit({
            type: "progress",
            level: "error",
            message: `⛔ GAS Daily Quota Exhausted! ${stats.sent} emails sent today. Remaining ${toProcess.length - (stats.processed - preSkippedCount)} contacts untouched — they will be processed on next run. Automation stopping.`,
            currentEmail: email,
            position,
            total: toProcess.length,
            stats,
          });
          throw new Error("GAS daily quota exhausted");
        }

        // GAS temporary rate limit — exponential backoff then retry same contact
        if (err.isRateLimit) {
          emit({
            type: "progress",
            level: "warn",
            message: `Rate limit hit. Waiting ${currentRateLimitBackoff}s before retrying ${email}...`,
            currentEmail: email,
            position,
            total: toProcess.length,
            stats,
          });

          await waitWithCountdown(currentRateLimitBackoff, {
            onEvent: (mailEvent) =>
              emit({
                type: "progress",
                ...mailEvent,
                currentEmail: email,
                position,
                total: toProcess.length,
                stats,
              }),
            shouldStop,
          });

          // Exponentially increase backoff for next rate limit (up to ~1 hour)
          currentRateLimitBackoff = Math.min(currentRateLimitBackoff * 2, 3600);

          // Decrement i to retry the same contact on next iteration
          i--;
          continue;
        }

        // ── Permanent recipient rejection during SMTP send → mark Invalid (don't retry forever) ──
        if (isPermanentRecipientError(err)) {
          const reason = compactErrorNote(err.response || err.message);
          stats.invalid += 1;
          stats.processed += 1;
          await updateStatusInGoogleSheet(rowNumber, "Invalid", 3, 2000, reason);
          emit({
            type: "progress",
            level: "warn",
            message: `🚫 Recipient rejected permanently — marked Invalid: ${email} (${reason})`,
            currentEmail: email,
            position,
            total: toProcess.length,
            stats,
          });
          continue;
        }

        // ── Any other error → mark Failed in sheet so next run retries it ──
        stats.failed += 1;
        stats.processed += 1;
        emit({
          type: "progress",
          level: "error",
          message: `Failed for ${email}: ${err.message}`,
          currentEmail: email,
          position,
          total: toProcess.length,
          stats,
        });

        await updateStatusInGoogleSheet(rowNumber, "Failed", 3, 2000, compactErrorNote(err.message));

        // Wait briefly after a failure before continuing
        if (position < toProcess.length) {
          emit({
            type: "progress",
            level: "info",
            message: `Waiting 5s after failure before continuing...`,
            currentEmail: email,
            position,
            total: toProcess.length,
            stats,
          });
          await waitWithCountdown(5, {
            onEvent: (mailEvent) =>
              emit({
                type: "progress",
                ...mailEvent,
                currentEmail: email,
                position,
                total: toProcess.length,
                stats,
              }),
            shouldStop,
          });
        }
      }
    }

    // ── Post-run bounce sync so bounces arriving mid-batch get marked right away ──
    try {
      emit({
        type: "progress",
        level: "info",
        message: "🔎 Running post-send bounce check (waiting 10s for late bounces)...",
        stats,
      });
      await waitWithCountdown(10, {
        onEvent: () => {},
        shouldStop,
      });
      const postBounceSync = await syncBouncesWithGoogleSheet({ daysBack: 2 });
      if (!postBounceSync.skipped && postBounceSync.updated > 0) {
        stats.bounced += postBounceSync.updated;
        emit({
          type: "progress",
          level: "warn",
          message: `🪃 Post-run bounce sync marked ${postBounceSync.updated} email(s) as Bounced: ${postBounceSync.updatedEmails.map((u) => `${u.email} (Row ${u.rowNumber})`).join(", ")}`,
          stats,
        });
      } else if (!postBounceSync.skipped) {
        emit({
          type: "progress",
          level: "success",
          message: `✅ Post-run bounce sync clean (${postBounceSync.scannedMessages} message(s) checked, 0 new matches).`,
          stats,
        });
      }
    } catch (postBounceErr) {
      if (postBounceErr.message === "Automation stopped by user") {
        throw postBounceErr;
      }
      emit({
        type: "progress",
        level: "warn",
        message: `⚠️ Post-run bounce sync skipped: ${compactErrorNote(postBounceErr.message)}`,
        stats,
      });
    }

    emit({
      type: "status",
      phase: "completed",
      level: "success",
      message: `✅ Done. Sent: ${stats.sent} | Invalid: ${stats.invalid} | Bounced: ${stats.bounced} | Failed: ${stats.failed} | Skipped (already sent): ${stats.skipped}`,
      stats,
    });

    return { stopped: false, stats };

  } catch (err) {
    if (err.message === "Automation stopped by user") {
      emit({
        type: "status",
        phase: "stopped",
        level: "warn",
        message: "Automation stopped by user",
        stats,
      });
      return { stopped: true, stats };
    }

    // Daily quota hit — treat as a graceful completion (not a crash)
    if (err.message === "GAS daily quota exhausted") {
      emit({
        type: "status",
        phase: "completed",
        level: "warn",
        message: `⚠️ Daily email quota exhausted. ${stats.sent} emails sent. Resume tomorrow to continue from where you left off. Remaining contacts are untouched in the sheet.`,
        stats,
      });
      return { stopped: false, stats };
    }

    emit({
      type: "status",
      phase: "error",
      level: "error",
      message: `Error in workflow: ${err.message}`,
      stats,
    });
    throw err;
  }
}
