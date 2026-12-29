import { Router } from "express";
import { automationRunner } from "../runner/automationRunner.js";
import {
  batchUpdateStatusesInGoogleSheet,
  readGoogleSheetData,
  updateStatusInGoogleSheet,
} from "../services/googleSheetService.js";
import {
  isSmtpProbeBlocked,
  resetSmtpCircuitBreaker,
  verifyEmailBeforeSend,
} from "../services/emailVerifierService.js";
import { syncBouncesWithGoogleSheet } from "../services/bounceScannerService.js";
import { generateEmail } from "../services/aiService.js";
import profile from "../config/profile.js";
import { resolveCompanyName } from "../utils/companyResolver.js";
import { resolveTargetTrack, TRACK_MODES } from "../utils/trackResolver.js";

const router = Router();

const ALLOWED_CONTACT_STATUSES = new Set(["", "Sent", "Failed", "Invalid", "Bounced"]);

router.get("/status", (_req, res) => {
  res.json(automationRunner.getState());
});

router.post("/start", async (req, res) => {
  const rawLimit = req.body?.limit;
  const parsedLimit =
    rawLimit !== undefined && rawLimit !== null && rawLimit !== ""
      ? Number(rawLimit)
      : undefined;

  if (parsedLimit !== undefined && (!Number.isInteger(parsedLimit) || parsedLimit <= 0)) {
    res.status(400).json({ started: false, reason: "limit must be a positive integer" });
    return;
  }

  const rawTrack = typeof req.body?.track === "string" ? req.body.track.trim() : "auto";
  if (!TRACK_MODES.has(rawTrack)) {
    res.status(400).json({ started: false, reason: "track must be auto, data-engineer, or sde-ai" });
    return;
  }

  const result = await automationRunner.start({
    ...(parsedLimit ? { limit: parsedLimit } : {}),
    track: rawTrack,
  });
  if (!result.started) {
    res.status(409).json(result);
    return;
  }

  res.status(202).json(result);
});

router.post("/stop", (_req, res) => {
  const result = automationRunner.stop();
  if (!result.stopped) {
    res.status(409).json(result);
    return;
  }

  res.status(202).json(result);
});

router.get("/contacts", async (_req, res) => {
  try {
    const rows = await readGoogleSheetData();
    const contacts = rows
      .map((row, index) => ({
        ...row,
        rowNumber: index + 2,
        inferredCompany: resolveCompanyName(row.company, row.email),
        resolvedTrack: resolveTargetTrack("auto", row.role),
      }))
      .filter((row) => row.name && row.email);

    const summary = {
      totalRows: rows.length,
      validContacts: contacts.length,
      sent: contacts.filter((c) => c.status.toLowerCase() === "sent").length,
      failed: contacts.filter((c) => c.status.toLowerCase() === "failed").length,
      invalid: contacts.filter((c) => c.status.toLowerCase() === "invalid").length,
      bounced: contacts.filter((c) => c.status.toLowerCase() === "bounced").length,
      pending: contacts.filter((c) => !c.status || c.status.trim() === "").length,
    };

    res.json({ contacts, summary });
  } catch (error) {
    res.status(500).json({ error: error.message || "Failed to read Google Sheet" });
  }
});

router.post("/contacts/verify-pending", async (req, res) => {
  if (automationRunner.isRunning) {
    res.status(409).json({ error: "Cannot bulk-verify while automation is running" });
    return;
  }

  const skipSmtp = Boolean(req.body?.skipSmtp);

  try {
    resetSmtpCircuitBreaker();
    const rows = await readGoogleSheetData();
    const candidates = rows
      .map((row, index) => ({ ...row, rowNumber: index + 2 }))
      .filter((row) => {
        if (!row.name || !row.email) return false;
        const st = (row.status || "").trim().toLowerCase();
        return st === "" || st === "failed";
      });

    let valid = 0;
    let unknown = 0;
    let smtpBlocked = false;
    const updates = [];
    const invalidContacts = [];

    const concurrency = 3;
    let cursor = 0;

    const worker = async () => {
      while (cursor < candidates.length) {
        const currentIndex = cursor;
        cursor += 1;
        const contact = candidates[currentIndex];
        const result = await verifyEmailBeforeSend(contact.email, { skipSmtp });

        if (result.smtpBlocked) {
          smtpBlocked = true;
        }

        if (!result.valid) {
          updates.push({
            rowNumber: contact.rowNumber,
            status: "Invalid",
            note: result.reason,
          });
          invalidContacts.push({
            rowNumber: contact.rowNumber,
            email: contact.email,
            reason: result.reason,
          });
        } else if (result.status === "valid") {
          valid += 1;
        } else {
          unknown += 1;
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(concurrency, candidates.length) }, () => worker()),
    );

    if (updates.length > 0) {
      await batchUpdateStatusesInGoogleSheet(updates);
    }

    res.json({
      checked: candidates.length,
      valid,
      invalid: updates.length,
      unknown,
      smtpBlocked: smtpBlocked || isSmtpProbeBlocked(),
      invalidContacts,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || "Failed to verify contacts" });
  }
});

router.post("/contacts/sync-bounces", async (req, res) => {
  const rawDays = Number(req.body?.daysBack);
  const daysBack = Number.isFinite(rawDays) ? Math.max(1, Math.min(180, Math.round(rawDays))) : 30;

  try {
    const result = await syncBouncesWithGoogleSheet({ daysBack });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message || "Failed to scan Gmail inbox for bounces" });
  }
});

router.patch("/contacts/:rowNumber/status", async (req, res) => {
  const rowNumber = Number(req.params.rowNumber);
  const status = typeof req.body?.status === "string" ? req.body.status.trim() : null;

  if (!Number.isInteger(rowNumber) || rowNumber < 2) {
    res.status(400).json({ error: "Invalid rowNumber; must be an integer >= 2" });
    return;
  }

  if (status === null || !ALLOWED_CONTACT_STATUSES.has(status)) {
    res
      .status(400)
      .json({ error: 'status must be one of "", "Sent", "Failed", "Invalid", or "Bounced"' });
    return;
  }

  try {
    const note = status === "" || status === "Sent" ? "" : undefined;
    await updateStatusInGoogleSheet(rowNumber, status, 3, 2000, note);
    res.json({ updated: true, rowNumber, status, ...(note !== undefined ? { note } : {}) });
  } catch (error) {
    res.status(500).json({ error: error.message || "Failed to update sheet status" });
  }
});

router.post("/preview-email", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const company = typeof req.body?.company === "string" ? req.body.company.trim() : "";
  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const role = typeof req.body?.role === "string" ? req.body.role.trim() : "";
  const track = typeof req.body?.track === "string" ? req.body.track.trim() : "auto";
  const companyName = resolveCompanyName(company, email);

  if (!TRACK_MODES.has(track)) {
    res.status(400).json({ error: "track must be auto, data-engineer, or sde-ai" });
    return;
  }

  try {
    const generated = await generateEmail(name, companyName, { role, track });
    res.json({
      ...generated,
      companyName,
      recipientName: name,
    });
  } catch (error) {
    res.status(500).json({ error: error.message || "Failed to generate email preview" });
  }
});

router.get("/profile", (_req, res) => {
  const { rawResume: _rawResume, tracks: rawTracks, ...publicProfile } = profile;
  const publicTracks = Object.fromEntries(
    Object.entries(rawTracks).map(([key, track]) => {
      const { rawResume: _tRaw, ...rest } = track;
      return [key, rest];
    }),
  );

  res.json({
    profile: {
      ...publicProfile,
      tracks: publicTracks,
    },
    systemHealth: {
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      groqConfigured: Boolean(process.env.GROQ_API_KEY),
      gasConfigured: Boolean(process.env.GAS_WEB_APP_URL),
      smtpConfigured: Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASS),
      googleSheetConfigured: Boolean(process.env.GOOGLE_SHEET_ID),
      sheetName: process.env.GOOGLE_SHEET_NAME || "Sheet1",
    },
  });
});

router.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const sendEvent = (event) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  sendEvent({ type: "snapshot", ...automationRunner.getState() });

  const listener = (event) => sendEvent(event);
  automationRunner.on("update", listener);

  const keepAlive = setInterval(() => {
    res.write(": keep-alive\n\n");
  }, 15000);

  req.on("close", () => {
    clearInterval(keepAlive);
    automationRunner.off("update", listener);
    res.end();
  });
});

export default router;
