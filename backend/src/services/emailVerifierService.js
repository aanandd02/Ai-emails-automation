import dns from "dns/promises";
import net from "net";
import logger from "../utils/logger.js";

const DNS_TIMEOUT_MS = 5000;
const SMTP_CONNECT_TIMEOUT_MS = 6000;
const SMTP_COMMAND_TIMEOUT_MS = 6000;
const MAX_MX_HOSTS_TO_TRY = 2;
const MX_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SMTP_BLOCKED_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes
const CONSECUTIVE_NET_FAILS_TO_TRIP = 2;

const EMAIL_SYNTAX_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const COMMON_DOMAIN_TYPOS = {
  "gmial.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmali.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cmo": "gmail.com",
  "gmai.com": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yhoo.com": "yahoo.com",
  "yaho.co": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yahoo.cm": "yahoo.com",
  "hotmal.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "hotnail.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "hotmail.cm": "hotmail.com",
  "outlok.com": "outlook.com",
  "outllok.com": "outlook.com",
  "outlook.cm": "outlook.com",
  "outlook.con": "outlook.com",
  "iclod.com": "icloud.com",
  "icould.com": "icloud.com",
  "icloud.con": "icloud.com",
  "live.cm": "live.com",
  "protonmal.com": "protonmail.com",
  "rediffmal.com": "rediffmail.com",
};

const DISPOSABLE_DOMAINS = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "dispostable.com",
  "emailondeck.com",
  "fakeinbox.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.net",
  "guerrillamail.org",
  "maildrop.cc",
  "mailinator.com",
  "mailinator.net",
  "mailnesia.com",
  "mohmal.com",
  "sharklasers.com",
  "spam4.me",
  "temp-mail.io",
  "temp-mail.org",
  "tempmail.com",
  "tempmail.net",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

// Patterns that indicate IP blocklist, policy, auth, or rate-limit rejection (NOT invalid mailbox!)
const POLICY_OR_BLOCK_PATTERNS = [
  /spamhaus/i,
  /barracuda/i,
  /proofpoint/i,
  /mimecast/i,
  /sorbs/i,
  /spamcop/i,
  /dnsbl/i,
  /\brbl\b/i,
  /black\s?list/i,
  /block\s?list/i,
  /\bblocked\b/i,
  /poor reputation/i,
  /\breputation\b/i,
  /\bpolicy\b/i,
  /\bspam\b/i,
  /\babuse\b/i,
  /\bptr\b/i,
  /reverse dns/i,
  /\bspf\b/i,
  /\bdkim\b/i,
  /\bdmarc\b/i,
  /relay(ing)?\s+(denied|not permitted|prohibited)/i,
  /access denied/i,
  /service unavailable/i,
  /try again/i,
  /temporar(y|ily)/i,
  /greylist/i,
  /rate[\s-]?limit/i,
  /too many/i,
  /starttls/i,
  /must issue a starttls/i,
  /auth(entication)? required/i,
  /unauthenticated/i,
  /client host/i,
  /residential/i,
  /dynamic ip/i,
  /dial[\s-]?up/i,
  /not allowed to send/i,
  /sender (rejected|blocked|denied|address rejected)/i,
  /helo|ehlo/i,
  /connection refused/i,
  /bandwidth|over quota|mailbox full/i,
];

// Patterns that explicitly confirm the recipient mailbox does not exist / is closed
const MAILBOX_NOT_FOUND_PATTERNS = [
  /\b5\.1\.1\b/,
  /\b5\.1\.2\b/,
  /\b5\.1\.6\b/,
  /\b5\.1\.10\b/,
  /user unknown/i,
  /unknown user/i,
  /no such user/i,
  /no such recipient/i,
  /no such mailbox/i,
  /no mailbox/i,
  /mailbox (not found|unavailable|does not exist|disabled|inactive|closed)/i,
  /does not exist/i,
  /doesn'?t exist/i,
  /address (not found|rejected|couldn'?t be found)/i,
  /recipient (not found|rejected|unknown|address rejected)/i,
  /invalid (recipient|mailbox|address|user)/i,
  /user (not found|disabled|inactive|doesn'?t exist)/i,
  /account (disabled|inactive|has been disabled|closed|deleted|not found)/i,
  /bad destination mailbox/i,
  /undeliverable/i,
  /not a valid (recipient|mailbox|user)/i,
];

const mxCache = new Map();
let consecutiveNetworkFailures = 0;
let smtpBlockedUntil = 0;

export function resetSmtpCircuitBreaker() {
  consecutiveNetworkFailures = 0;
  smtpBlockedUntil = 0;
}

export function isSmtpProbeBlocked() {
  return Date.now() < smtpBlockedUntil;
}

export function isSmtpVerificationEnabled() {
  return process.env.ENABLE_SMTP_VERIFY !== "false";
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${ms}ms`);
      err.code = "ETIMEOUT";
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function checkEmailSyntax(rawEmail) {
  const email = String(rawEmail || "").trim();

  if (!email) {
    return { valid: false, reason: "Email is empty" };
  }
  if (email.length > 254) {
    return { valid: false, reason: "Email exceeds max length (254)" };
  }
  if (/\s/.test(email)) {
    return { valid: false, reason: "Email contains spaces" };
  }
  if (!EMAIL_SYNTAX_REGEX.test(email)) {
    return { valid: false, reason: "Invalid email format" };
  }

  const [local, domain] = email.split("@");
  if (!local || !domain || local.length > 64 || domain.length > 253) {
    return { valid: false, reason: "Invalid email length" };
  }
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return { valid: false, reason: "Invalid dots in email address" };
  }
  if (domain.includes("..")) {
    return { valid: false, reason: "Invalid dots in domain" };
  }

  const labels = domain.split(".");
  if (labels.some((l) => !l || l.length > 63 || l.startsWith("-") || l.endsWith("-"))) {
    return { valid: false, reason: "Invalid domain format" };
  }

  const tld = labels[labels.length - 1];
  if (!tld || tld.length < 2 || /^\d+$/.test(tld)) {
    return { valid: false, reason: `Invalid top-level domain (.${tld})` };
  }

  const lowerDomain = domain.toLowerCase();
  if (COMMON_DOMAIN_TYPOS[lowerDomain]) {
    return {
      valid: false,
      check: "typo",
      reason: `Typo in domain (${lowerDomain} -> ${COMMON_DOMAIN_TYPOS[lowerDomain]})`,
    };
  }

  if (DISPOSABLE_DOMAINS.has(lowerDomain)) {
    return {
      valid: false,
      check: "disposable",
      reason: `Disposable email domain (${lowerDomain})`,
    };
  }

  return { valid: true, email, domain: lowerDomain };
}

export async function lookupMxHosts(domain) {
  const cached = mxCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  let result;
  try {
    const records = await withTimeout(dns.resolveMx(domain), DNS_TIMEOUT_MS, "DNS MX lookup");

    if (!records || records.length === 0) {
      result = await checkImplicitMxFallback(domain);
    } else {
      // RFC 7505 Null MX: single record with empty or "." exchange explicitly refuses email
      const validRecords = records
        .filter((r) => r.exchange && r.exchange.trim() !== "" && r.exchange.trim() !== ".")
        .sort((a, b) => a.priority - b.priority);

      if (validRecords.length === 0) {
        result = {
          state: "invalid",
          hosts: [],
          reason: `Domain rejects email (null MX: ${domain})`,
        };
      } else {
        result = {
          state: "ok",
          hosts: validRecords.map((r) => r.exchange.replace(/\.$/, "")),
        };
      }
    }
  } catch (err) {
    const code = err?.code || "";
    if (code === "ENOTFOUND") {
      result = {
        state: "invalid",
        hosts: [],
        reason: `Domain does not exist (${domain})`,
      };
    } else if (code === "ENODATA") {
      result = await checkImplicitMxFallback(domain);
    } else {
      // Temporary DNS failure — do NOT cache as invalid and do NOT block sending
      return {
        state: "unknown",
        hosts: [],
        reason: `DNS lookup unavailable (${code || err.message})`,
      };
    }
  }

  mxCache.set(domain, { result, expiresAt: Date.now() + MX_CACHE_TTL_MS });
  return result;
}

async function checkImplicitMxFallback(domain) {
  // RFC 5321 allows delivery to A/AAAA address if MX is absent
  let hasError = false;
  try {
    const v4 = await withTimeout(dns.resolve4(domain), DNS_TIMEOUT_MS, "DNS A lookup");
    if (v4 && v4.length > 0) {
      return { state: "ok", hosts: [domain] };
    }
  } catch (err) {
    if (err?.code !== "ENODATA" && err?.code !== "ENOTFOUND") {
      hasError = true;
    }
  }

  try {
    const v6 = await withTimeout(dns.resolve6(domain), DNS_TIMEOUT_MS, "DNS AAAA lookup");
    if (v6 && v6.length > 0) {
      return { state: "ok", hosts: [domain] };
    }
  } catch (err) {
    if (err?.code !== "ENODATA" && err?.code !== "ENOTFOUND") {
      hasError = true;
    }
  }

  if (hasError) {
    return {
      state: "unknown",
      hosts: [],
      reason: `No MX record and DNS fallback errored (${domain})`,
    };
  }

  return {
    state: "invalid",
    hosts: [],
    reason: `No mail server (MX) found for ${domain}`,
  };
}

export function classifySmtpRcptResponse(code, message = "") {
  if (code === 250 || code === 251) {
    return { state: "valid", reason: "Accepted by mail server" };
  }

  // 4xx and 552 (mailbox full/quota) are temporary — never mark permanently invalid
  if ((code >= 400 && code < 500) || code === 552) {
    return { state: "unknown", reason: `Temporary SMTP response (${code})` };
  }

  if (code === 550 || code === 551 || code === 553 || code === 554) {
    const msg = String(message || "");
    if (POLICY_OR_BLOCK_PATTERNS.some((re) => re.test(msg))) {
      return { state: "unknown", reason: `SMTP policy/IP restriction (${code})` };
    }
    if (MAILBOX_NOT_FOUND_PATTERNS.some((re) => re.test(msg))) {
      const compact = msg.replace(/\s+/g, " ").trim().slice(0, 120);
      return {
        state: "invalid",
        reason: compact ? `Mailbox rejected (${code}: ${compact})` : `Mailbox not found (${code})`,
      };
    }
    // Generic 550 without clear mailbox-missing wording could be anti-probe firewall
    return { state: "unknown", reason: `Ambiguous SMTP rejection (${code})` };
  }

  return { state: "unknown", reason: `Unrecognized SMTP response (${code || "none"})` };
}

function isNetworkBlockedError(err) {
  const code = err?.code || "";
  return [
    "ETIMEDOUT",
    "ECONNREFUSED",
    "ENETUNREACH",
    "EHOSTUNREACH",
    "EACCES",
    "TIMEOUT",
  ].includes(code);
}

function probeSingleMx(mxHost, recipientEmail, heloDomain, mailFrom) {
  return new Promise((resolve) => {
    let settled = false;
    let buffer = "";
    let step = "connect";
    let commandTimer = null;
    let pendingResponseText = [];

    const finish = (outcome) => {
      if (settled) return;
      settled = true;
      if (commandTimer) clearTimeout(commandTimer);
      try {
        if (!socket.destroyed) {
          socket.write("QUIT\r\n");
          socket.end();
        }
      } catch {
        // ignore write errors during teardown
      }
      setTimeout(() => {
        if (!socket.destroyed) socket.destroy();
      }, 150).unref?.();
      resolve(outcome);
    };

    const socket = net.createConnection({ host: mxHost, port: 25 });
    socket.setEncoding("utf8");
    socket.setTimeout(SMTP_CONNECT_TIMEOUT_MS);

    const resetCommandTimer = () => {
      if (commandTimer) clearTimeout(commandTimer);
      commandTimer = setTimeout(() => {
        finish({ state: "unknown", networkBlocked: true, reason: "SMTP command timeout" });
      }, SMTP_COMMAND_TIMEOUT_MS);
    };

    socket.on("connect", () => {
      socket.setTimeout(SMTP_COMMAND_TIMEOUT_MS);
      resetCommandTimer();
    });

    socket.on("timeout", () => {
      finish({ state: "unknown", networkBlocked: true, reason: "SMTP port 25 timed out" });
    });

    socket.on("error", (err) => {
      finish({
        state: "unknown",
        networkBlocked: isNetworkBlockedError(err),
        reason: `SMTP connection failed (${err?.code || err.message})`,
      });
    });

    socket.on("end", () => {
      finish({ state: "unknown", networkBlocked: false, reason: "SMTP closed connection early" });
    });

    socket.on("data", (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";

      let finalCode = null;

      for (const line of lines) {
        if (!line) continue;
        // Multi-line SMTP reply: "250-..." continues, "250 ..." terminates
        const match = line.match(/^(\d{3})([ -])(.*)$/);
        if (match) {
          pendingResponseText.push(match[3]);
          if (match[2] === " ") {
            finalCode = Number(match[1]);
          }
        }
      }

      if (finalCode === null) return;
      const fullMessage = pendingResponseText.join(" ").trim();
      pendingResponseText = [];
      resetCommandTimer();

      if (step === "connect") {
        if (finalCode !== 220) {
          finish({ state: "unknown", networkBlocked: false, reason: `SMTP greeting ${finalCode}` });
          return;
        }
        step = "ehlo";
        socket.write(`EHLO ${heloDomain}\r\n`);
      } else if (step === "ehlo") {
        if (finalCode >= 400) {
          step = "helo";
          socket.write(`HELO ${heloDomain}\r\n`);
          return;
        }
        step = "mail";
        socket.write(`MAIL FROM:<${mailFrom}>\r\n`);
      } else if (step === "helo") {
        if (finalCode >= 400) {
          finish({ state: "unknown", networkBlocked: false, reason: `SMTP HELO ${finalCode}` });
          return;
        }
        step = "mail";
        socket.write(`MAIL FROM:<${mailFrom}>\r\n`);
      } else if (step === "mail") {
        if (finalCode >= 400) {
          finish({ state: "unknown", networkBlocked: false, reason: `SMTP MAIL FROM ${finalCode}` });
          return;
        }
        step = "rcpt";
        socket.write(`RCPT TO:<${recipientEmail}>\r\n`);
      } else if (step === "rcpt") {
        const verdict = classifySmtpRcptResponse(finalCode, fullMessage);
        finish({
          state: verdict.state,
          networkBlocked: false,
          reason: verdict.reason,
          code: finalCode,
        });
      }
    });
  });
}

async function probeSmtpMailbox(recipientEmail, mxHosts) {
  if (!isSmtpVerificationEnabled()) {
    return { state: "unknown", reason: "SMTP verify disabled" };
  }

  if (isSmtpProbeBlocked()) {
    return {
      state: "unknown",
      smtpBlocked: true,
      reason: "Port 25 appears blocked on this network — skipped SMTP probe",
    };
  }

  const mailFrom = (process.env.GMAIL_USER || "verify@localhost").trim();
  const heloDomain = mailFrom.includes("@") ? mailFrom.split("@")[1] : "localhost";

  const hosts = mxHosts.slice(0, MAX_MX_HOSTS_TO_TRY);
  let lastResult = { state: "unknown", reason: "No MX hosts responded" };

  for (const host of hosts) {
    const res = await probeSingleMx(host, recipientEmail, heloDomain, mailFrom);
    lastResult = res;

    if (res.state === "valid" || res.state === "invalid") {
      consecutiveNetworkFailures = 0;
      return res;
    }

    if (res.networkBlocked) {
      consecutiveNetworkFailures += 1;
      if (consecutiveNetworkFailures >= CONSECUTIVE_NET_FAILS_TO_TRIP) {
        smtpBlockedUntil = Date.now() + SMTP_BLOCKED_COOLDOWN_MS;
        logger.warn(
          "⚠️ Outbound SMTP port 25 appears blocked on this network. Falling back to DNS MX + Gmail Bounce Scanner for 5m.",
        );
        return {
          state: "unknown",
          smtpBlocked: true,
          reason: "Port 25 blocked on this network — using MX check + Bounce Scanner",
        };
      }
    } else {
      // Server responded (even with 4xx/policy), so port 25 is actually open
      consecutiveNetworkFailures = 0;
      return res;
    }
  }

  return lastResult;
}

/**
 * Multi-layer 100% free pre-send email verification:
 *   1) Syntax + typo + disposable domain checks
 *   2) DNS MX record lookup (with RFC 7505 null-MX + RFC 5321 A/AAAA fallback)
 *   3) Polite SMTP RCPT TO probe (auto-bypasses cleanly if port 25 is blocked)
 *
 * Returns { email, valid, status: "valid" | "invalid" | "unknown", check, reason, smtpBlocked? }
 * Only returns valid: false when there is strong proof the email is dead/invalid.
 */
export async function verifyEmailBeforeSend(rawEmail, options = {}) {
  const { skipSmtp = false } = options;

  // Layer 1: Syntax, typo, disposable
  const syntax = checkEmailSyntax(rawEmail);
  if (!syntax.valid) {
    return {
      email: String(rawEmail || "").trim(),
      valid: false,
      status: "invalid",
      check: syntax.check || "syntax",
      reason: syntax.reason,
    };
  }

  // Layer 2: DNS MX lookup
  const mx = await lookupMxHosts(syntax.domain);
  if (mx.state === "invalid") {
    return {
      email: syntax.email,
      valid: false,
      status: "invalid",
      check: "dns_mx",
      reason: mx.reason,
    };
  }

  if (mx.state === "unknown") {
    return {
      email: syntax.email,
      valid: true,
      status: "unknown",
      check: "dns_mx",
      reason: mx.reason,
    };
  }

  // Layer 3: SMTP RCPT TO mailbox probe
  if (skipSmtp) {
    return {
      email: syntax.email,
      valid: true,
      status: "valid",
      check: "dns_mx",
      reason: "Syntax & MX record OK",
    };
  }

  const smtp = await probeSmtpMailbox(syntax.email, mx.hosts);
  if (smtp.state === "invalid") {
    return {
      email: syntax.email,
      valid: false,
      status: "invalid",
      check: "smtp",
      reason: smtp.reason,
    };
  }

  if (smtp.state === "valid") {
    return {
      email: syntax.email,
      valid: true,
      status: "valid",
      check: "smtp",
      reason: smtp.reason,
    };
  }

  return {
    email: syntax.email,
    valid: true,
    status: "unknown",
    check: "smtp",
    reason: smtp.reason,
    ...(smtp.smtpBlocked ? { smtpBlocked: true } : {}),
  };
}

/**
 * Checks whether a Nodemailer / Gmail SMTP dispatch error is a permanent
 * recipient-not-found rejection (so we mark Invalid instead of retrying Forever).
 */
export function isPermanentRecipientError(error) {
  const code = Number(error?.responseCode || 0);
  const text = `${error?.response || ""} ${error?.message || ""}`;
  if (code === 550 || code === 551 || code === 553 || code === 554) {
    return classifySmtpRcptResponse(code, text).state === "invalid";
  }
  return MAILBOX_NOT_FOUND_PATTERNS.some((re) => re.test(text)) &&
    !POLICY_OR_BLOCK_PATTERNS.some((re) => re.test(text));
}
