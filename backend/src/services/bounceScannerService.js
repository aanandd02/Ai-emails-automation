import tls from "tls";
import logger from "../utils/logger.js";
import {
  readGoogleSheetData,
  batchUpdateStatusesInGoogleSheet,
} from "./googleSheetService.js";

const IMAP_HOST = "imap.gmail.com";
const IMAP_PORT = 993;
const IMAP_TIMEOUT_MS = 20000;
const MAX_MESSAGES_TO_SCAN = 100;
const FETCH_BYTE_LIMIT = 20000;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const EMAIL_EXTRACT_REGEX = /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/g;

const PERMANENT_BOUNCE_PATTERNS = [
  /\b5\.1\.[0126]\b/,
  /\b5\.1\.10\b/,
  /\b5\.2\.1\b/,
  /\b5\.4\.[14]\b/,
  /\b5\.7\.(?:0|1|25|26|27|509)\b/,
  /\b550\b/,
  /\b551\b/,
  /\b553\b/,
  /\b554\b/,
  /address (not found|couldn'?t be found|rejected)/i,
  /domain (not found|couldn'?t be found|does not exist)/i,
  /wasn'?t delivered to/i,
  /could not be delivered/i,
  /message blocked/i,
  /has been blocked/i,
  /policy that prohibited/i,
  /recipient enterprise administrator/i,
  /support\.google\.com\/a\/answer\/172179/i,
  /user unknown/i,
  /unknown user/i,
  /no such user/i,
  /no such recipient/i,
  /does not exist/i,
  /doesn'?t exist/i,
  /mailbox (not found|unavailable|disabled|closed)/i,
  /account (has been )?(disabled|inactive|closed|deleted)/i,
  /recipient (not found|rejected|address rejected)/i,
  /invalid (recipient|address|mailbox)/i,
  /bad destination/i,
  /message not delivered/i,
];

const TEMPORARY_BOUNCE_PATTERNS = [
  /delivery incomplete/i,
  /temporary problem delivering/i,
  /will keep trying/i,
  /retry will continue/i,
  /action:\s*delayed/i,
  /\b4\.\d+\.\d+\b/,
  /mailbox (is )?full/i,
  /over quota/i,
];

function quoteImapString(str) {
  const escaped = String(str).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `"${escaped}"`;
}

function formatImapDate(date) {
  const d = String(date.getDate()).padStart(2, "0");
  const m = MONTHS[date.getMonth()];
  const y = date.getFullYear();
  return `${d}-${m}-${y}`;
}

function decodeQuotedPrintable(input) {
  return String(input || "")
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-Fa-f]{2})/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function isIgnoredSystemAddress(email, senderEmail) {
  const lower = email.toLowerCase();
  if (senderEmail && lower === senderEmail.toLowerCase()) return true;
  if (lower.startsWith("mailer-daemon@") || lower.startsWith("postmaster@")) return true;
  if (lower.endsWith(".google.com") || lower.endsWith(".googlemail.com")) return true;
  if (lower.endsWith("amazonses.com") || lower.endsWith("protection.outlook.com")) return true;
  if (/^[0-9a-f]{16,}@/.test(lower)) return true; // Message-IDs
  return false;
}

/**
 * Pure parser for a raw bounce email snippet (headers + body).
 * Returns Map<lowercaseEmail, reasonString> containing ONLY permanent hard bounces.
 */
export function parseBounceMessage(rawText, senderEmail = "") {
  const bounced = new Map();
  const decoded = decodeQuotedPrintable(rawText).replace(/\r\n/g, "\n");
  // Unfold folded MIME headers
  const unfolded = decoded.replace(/\n[ \t]+/g, " ");

  const hasPermanent = PERMANENT_BOUNCE_PATTERNS.some((re) => re.test(unfolded));
  const hasTemporary = TEMPORARY_BOUNCE_PATTERNS.some((re) => re.test(unfolded));

  // Ignore pure temporary "delivery incomplete / mailbox full" warnings
  if (!hasPermanent && hasTemporary) {
    return bounced;
  }
  if (!hasPermanent) {
    return bounced;
  }

  let reason = "Bounce: Permanent delivery failure";
  const statusMatch = unfolded.match(/\b(5\.\d+\.\d+)\b/);
  if (
    /message blocked|has been blocked|policy that prohibited|recipient enterprise administrator|support\.google\.com\/a\/answer\/172179/i.test(
      unfolded,
    )
  ) {
    reason = statusMatch
      ? `Bounce (${statusMatch[1]}): Blocked by recipient/domain policy`
      : "Bounce (policy): Blocked by recipient/domain policy";
  } else if (/address (not found|couldn'?t be found)|wasn'?t delivered/i.test(unfolded)) {
    reason = statusMatch
      ? `Bounce (${statusMatch[1]}): Address not found`
      : "Bounce: Address not found";
  } else if (/domain (not found|couldn'?t be found|does not exist)/i.test(unfolded)) {
    reason = statusMatch
      ? `Bounce (${statusMatch[1]}): Domain not found`
      : "Bounce: Domain not found";
  } else if (/user unknown|no such user|does not exist|doesn'?t exist/i.test(unfolded)) {
    reason = statusMatch
      ? `Bounce (${statusMatch[1]}): User does not exist`
      : "Bounce: User does not exist";
  } else if (/account (has been )?(disabled|inactive|closed|deleted)/i.test(unfolded)) {
    reason = statusMatch
      ? `Bounce (${statusMatch[1]}): Account disabled/closed`
      : "Bounce: Account disabled/closed";
  } else if (/mailbox (not found|unavailable|disabled|closed)/i.test(unfolded)) {
    reason = statusMatch
      ? `Bounce (${statusMatch[1]}): Mailbox unavailable`
      : "Bounce: Mailbox unavailable";
  } else if (statusMatch) {
    reason = `Bounce (${statusMatch[1]}): Permanent failure`;
  }

  const addCandidate = (candidate) => {
    const email = String(candidate || "")
      .trim()
      .replace(/^[<("']+|[>)"'.,;:]+$/g, "")
      .toLowerCase();
    if (!email || !email.includes("@")) return;
    if (isIgnoredSystemAddress(email, senderEmail)) return;
    bounced.set(email, reason);
  };

  // Priority 1: Structured DSN headers (most accurate)
  const headerPatterns = [
    /^X-Failed-Recipients:\s*(.+)$/gim,
    /^(?:Final|Original)-Recipient:\s*(?:rfc822;)?\s*([^\s<>(),;]+@[^\s<>(),;]+)/gim,
  ];

  for (const re of headerPatterns) {
    for (const match of unfolded.matchAll(re)) {
      const emails = match[1].match(EMAIL_EXTRACT_REGEX) || [];
      emails.forEach(addCandidate);
    }
  }

  // Priority 2: Common Gmail / Outlook / Postfix bounce body sentences
  const bodyPatterns = [
    /wasn'?t delivered to\s+([^\s<>(),;]+@[^\s<>(),;]+)/gi,
    /could not be delivered to\s+([^\s<>(),;]+@[^\s<>(),;]+)/gi,
    /delivery to the following recipient(?:s)? failed(?: permanently)?[:\s]+([^\s<>(),;]+@[^\s<>(),;]+)/gi,
    /message to\s+([^\s<>(),;]+@[^\s<>(),;]+)\s+(?:has been blocked|couldn'?t be delivered|failed)/gi,
    /<([^\s<>]+@[^\s<>]+)>:\s*(?:550|551|553|User unknown|Recipient|No such)/gi,
  ];

  for (const re of bodyPatterns) {
    for (const match of unfolded.matchAll(re)) {
      addCandidate(match[1]);
    }
  }

  return bounced;
}

class MinimalImapClient {
  constructor(host, port) {
    this.host = host;
    this.port = port;
    this.socket = null;
    this.buffer = Buffer.alloc(0);
    this.tagCounter = 0;
    this.pending = null;
    this.greetingResolve = null;
    this.greetingReject = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      let greeted = false;
      this.greetingResolve = () => {
        if (!greeted) {
          greeted = true;
          resolve();
        }
      };
      this.greetingReject = (err) => {
        if (!greeted) {
          greeted = true;
          reject(err);
        }
      };

      this.socket = tls.connect({
        host: this.host,
        port: this.port,
        servername: this.host,
      });

      this.socket.setTimeout(IMAP_TIMEOUT_MS);

      this.socket.on("data", (chunk) => {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        this.#processBuffer();
      });

      this.socket.on("timeout", () => {
        const err = new Error("IMAP connection timed out");
        this.#failAll(err);
        this.close();
      });

      this.socket.on("error", (err) => {
        this.#failAll(err);
      });

      this.socket.on("close", () => {
        this.#failAll(new Error("IMAP connection closed unexpectedly"));
      });
    });
  }

  #failAll(err) {
    if (this.greetingReject) {
      const rej = this.greetingReject;
      this.greetingResolve = null;
      this.greetingReject = null;
      rej(err);
    }
    if (this.pending) {
      const { reject } = this.pending;
      this.pending = null;
      reject(err);
    }
  }

  #processBuffer() {
    if (this.greetingResolve) {
      const lineEnd = this.buffer.indexOf("\r\n");
      if (lineEnd !== -1) {
        const line = this.buffer.subarray(0, lineEnd).toString("utf8");
        this.buffer = this.buffer.subarray(lineEnd + 2);
        const res = this.greetingResolve;
        const rej = this.greetingReject;
        this.greetingResolve = null;
        this.greetingReject = null;
        if (line.startsWith("* OK") || line.startsWith("* PREAUTH")) {
          res();
        } else {
          rej(new Error(`Unexpected IMAP greeting: ${line}`));
        }
      }
      if (!this.pending) return;
    }

    if (!this.pending) return;
    const { tag, resolve, reject } = this.pending;

    // Scan buffer from offset 0 handling IMAP byte literals {<n>}\r\n<n bytes>
    // Only commit once the tagged completion line "<tag> OK|NO|BAD ..." is fully received.
    let offset = 0;
    while (offset < this.buffer.length) {
      const lineEnd = this.buffer.indexOf("\r\n", offset);
      if (lineEnd === -1) return; // Wait for more bytes

      const line = this.buffer.subarray(offset, lineEnd).toString("utf8");
      offset = lineEnd + 2;

      // Check if line ends with a literal byte count {<n>}
      const litMatch = line.match(/\{(\d+)\}$/);
      if (litMatch) {
        const litBytes = Number(litMatch[1]);
        if (offset + litBytes > this.buffer.length) {
          return; // Incomplete literal body — wait for more bytes
        }
        offset += litBytes;
        continue;
      }

      if (line.startsWith(`${tag} `)) {
        const fullPayload = this.buffer.subarray(0, offset);
        this.buffer = this.buffer.subarray(offset);
        this.pending = null;

        const statusLine = line.slice(tag.length + 1);
        if (statusLine.startsWith("OK")) {
          resolve({ statusLine, raw: fullPayload });
        } else {
          reject(new Error(`IMAP command failed: ${statusLine}`));
        }
        return;
      }
    }
  }

  sendCommand(cmd) {
    return new Promise((resolve, reject) => {
      if (!this.socket || this.socket.destroyed) {
        reject(new Error("IMAP socket is not connected"));
        return;
      }
      this.tagCounter += 1;
      const tag = `A${this.tagCounter}`;
      this.pending = { tag, resolve, reject };
      this.socket.write(`${tag} ${cmd}\r\n`);
    });
  }

  async logout() {
    try {
      await this.sendCommand("LOGOUT");
    } catch {
      // ignore logout errors
    } finally {
      this.close();
    }
  }

  close() {
    if (this.socket && !this.socket.destroyed) {
      this.socket.destroy();
    }
  }
}

function extractUidList(searchText) {
  const match = searchText.match(/^\* SEARCH(?:\s+([\d\s]+))?\r?$/m);
  if (!match || !match[1]) return [];
  return match[1]
    .trim()
    .split(/\s+/)
    .filter((id) => /^\d+$/.test(id));
}

function splitImapFetchBlocks(rawBuffer) {
  const text = rawBuffer.toString("utf8");
  return text.split(/\r?\n(?=\* \d+ FETCH )/g).filter((block) => /^\* \d+ FETCH /.test(block));
}

/**
 * Connects to Gmail IMAP (read-only EXAMINE INBOX, BODY.PEEK so nothing is marked read)
 * and extracts all permanently bounced recipient emails within the last `daysBack` days.
 */
export async function scanGmailBounces(options = {}) {
  const user = (process.env.GMAIL_USER || "").trim();
  const appPass = (process.env.GMAIL_APP_PASS || "").replace(/\s+/g, "");

  if (!user || !appPass) {
    return {
      skipped: true,
      reason: "GMAIL_USER / GMAIL_APP_PASS not configured (IMAP bounce scan requires Gmail App Password)",
      scannedMessages: 0,
      bouncedMap: new Map(),
    };
  }

  const daysBack = Math.max(1, Math.min(180, Number(options.daysBack) || 30));
  const sinceDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
  const sinceStr = formatImapDate(sinceDate);

  const client = new MinimalImapClient(IMAP_HOST, IMAP_PORT);
  const bouncedMap = new Map();
  let scannedMessages = 0;

  const scanMailbox = async (mailboxName) => {
    await client.sendCommand(`EXAMINE ${quoteImapString(mailboxName)}`);

    const uidSet = new Set();
    const searchQueries = [
      `UID SEARCH SINCE ${sinceStr} FROM "mailer-daemon"`,
      `UID SEARCH SINCE ${sinceStr} FROM "postmaster"`,
      `UID SEARCH SINCE ${sinceStr} SUBJECT "Delivery Status Notification"`,
      `UID SEARCH SINCE ${sinceStr} SUBJECT "Undeliverable"`,
    ];

    for (const query of searchQueries) {
      try {
        const res = await client.sendCommand(query);
        const uids = extractUidList(res.raw.toString("utf8"));
        uids.forEach((uid) => uidSet.add(uid));
      } catch (err) {
        logger.warn(`⚠️ Bounce IMAP query skipped (${mailboxName}: ${query}): ${err.message}`);
      }
    }

    const sortedUids = Array.from(uidSet)
      .map(Number)
      .sort((a, b) => b - a) // newest first
      .slice(0, MAX_MESSAGES_TO_SCAN);

    if (sortedUids.length === 0) return;

    // Fetch in small batches to keep responses manageable
    const batchSize = 15;
    for (let i = 0; i < sortedUids.length; i += batchSize) {
      const batch = sortedUids.slice(i, i + batchSize).join(",");
      const fetchRes = await client.sendCommand(
        `UID FETCH ${batch} (BODY.PEEK[]<0.${FETCH_BYTE_LIMIT}>)`,
      );
      const blocks = splitImapFetchBlocks(fetchRes.raw);
      scannedMessages += blocks.length;
      for (const block of blocks) {
        const parsed = parseBounceMessage(block, user);
        for (const [email, reason] of parsed.entries()) {
          if (!bouncedMap.has(email)) {
            bouncedMap.set(email, reason);
          }
        }
      }
    }
  };

  try {
    await client.connect();
    await client.sendCommand(`LOGIN ${quoteImapString(user)} ${quoteImapString(appPass)}`);

    // Scan All Mail (covers INBOX + archived) and Trash (covers deleted bounces).
    // Fall back to INBOX if Gmail's localized/special folders aren't available.
    let examinedAllMail = false;
    try {
      await scanMailbox("[Gmail]/All Mail");
      examinedAllMail = true;
    } catch {
      await scanMailbox("INBOX");
    }

    if (examinedAllMail) {
      try {
        await scanMailbox("[Gmail]/Trash");
      } catch (err) {
        logger.warn(`⚠️ Trash bounce scan skipped: ${err.message}`);
      }
    }

    return {
      skipped: false,
      scannedMessages,
      bouncedMap,
    };
  } finally {
    await client.logout();
  }
}

/**
 * Scans Gmail inbox for bounce messages and marks matching Google Sheet rows as "Bounced"
 * (with reason in Column F) so they are permanently skipped in future runs.
 */
export async function syncBouncesWithGoogleSheet(options = {}) {
  const { daysBack = 30, existingRows = null } = options;

  const scanResult = await scanGmailBounces({ daysBack });
  if (scanResult.skipped) {
    return {
      skipped: true,
      reason: scanResult.reason,
      scannedMessages: 0,
      bouncedAddressesFound: 0,
      matchedRows: 0,
      updated: 0,
      updatedEmails: [],
    };
  }

  const bouncedMap = scanResult.bouncedMap;
  if (bouncedMap.size === 0) {
    return {
      skipped: false,
      scannedMessages: scanResult.scannedMessages,
      bouncedAddressesFound: 0,
      matchedRows: 0,
      updated: 0,
      updatedEmails: [],
    };
  }

  const rows = existingRows || (await readGoogleSheetData());
  const updates = [];
  const updatedEmails = [];

  rows.forEach((row, index) => {
    const email = (row.email || "").trim().toLowerCase();
    if (!email || !bouncedMap.has(email)) return;

    const currentStatus = (row.status || "").trim().toLowerCase();
    if (currentStatus === "bounced" || currentStatus === "invalid") return;

    const rowNumber = index + 2;
    const reason = bouncedMap.get(email);
    updates.push({ rowNumber, status: "Bounced", note: reason });
    updatedEmails.push({ rowNumber, email: row.email, reason });
  });

  if (updates.length > 0) {
    await batchUpdateStatusesInGoogleSheet(updates);
  }

  return {
    skipped: false,
    scannedMessages: scanResult.scannedMessages,
    bouncedAddressesFound: bouncedMap.size,
    matchedRows: updates.length,
    updated: updates.length,
    updatedEmails,
  };
}
