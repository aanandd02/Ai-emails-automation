import logger from "../utils/logger.js";
import profile from "../config/profile.js";
import { resolveTargetTrack } from "../utils/trackResolver.js";

const MODEL = "gemini-2.5-flash";

const SUBJECT_POOLS = {
  "data-engineer": [
    "Data Engineer (Python · SQL · AWS · YugabyteDB) - Anand Shukla (KFintech)",
    "Data Engineer opportunities at {company}? - Anand Shukla (IIIT Nagpur '26)",
    "Data Engineer | Pipeline Validation, Python & AWS - Anand Shukla",
    "Exploring Data Engineer roles at {company} - Ex-Synup, KFintech",
    "Data Engineer (Python · SQL · AWS · S3/SQS/Lambda) - Quick intro from Anand",
  ],
  "sde-ai": [
    "AI Software Engineer / SDE-1 (Backend & Cloud) - Anand Shukla (IIIT Nagpur '26)",
    "Exploring SDE-1 / AI Software Engineer roles at {company} - Anand Shukla",
    "Backend & AI Engineer (Node.js · Python · AWS · Gemini) - Anand Shukla",
    "SDE-1 / AI Software Engineer opening at {company}? - LeetCode Knight (2006)",
    "Full-time SDE / AI Engineer - KFintech, Ex-Synup & BrandX - Anand Shukla",
  ],
};

function getDefaultSubject(trackKey, companyName = "your company") {
  const pool = SUBJECT_POOLS[trackKey] ?? SUBJECT_POOLS["data-engineer"];
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return chosen.replace("{company}", companyName);
}

export async function generateUniqueSubject(companyName = "your company", trackKey = "data-engineer") {
  return getDefaultSubject(trackKey, companyName);
}

function buildPrompt(recipientName = "", companyName = "your company", trackConfig, targetRole = "") {
  const isDataTrack = trackConfig.id === "data-engineer";
  const roleHeadline = isDataTrack
    ? "Data Engineer roles (Primary Track)"
    : "AI Software Engineer / SDE-1 (Backend & Cloud) roles";

  const focusGuidance = isDataTrack
    ? `- Emphasize Anand's current Data Engineer role at KFintech (Sep 2026 - Present): Python scripts & SQL queries validating end-to-end data pipelines across AWS-hosted datasets and YugabyteDB, source-to-target checks, record-level verification, and mismatch investigation.
   - Highlight prior backend & data-pipeline internships at Synup (AWS Lambda, MySQL, Elasticsearch event-driven fan-out pipeline, transaction-safe MySQL concurrency fixes) and BrandX (Node.js, MongoDB atomic workflows, compound indexing).
   - Showcase data & AI pipeline projects: Multimodal Document Intelligence (AWS S3/SQS/Lambda, OCR, Vision LLM) and Enterprise RAG & Agent Platform (PostgreSQL, Qdrant, Redis, Celery).`
    : `- Emphasize Anand's experience building backend services, REST APIs, serverless AWS workflows, and AI-powered applications across KFintech (Data Engineer), Synup (SDE Intern: AWS Lambda, MySQL, Elasticsearch microservices, transaction-safe updates), and BrandX (SDE Intern: Node.js, MongoDB atomic booking module, compound indexing).
   - Showcase relevant engineering projects: SikhoFlow (multi-tenant SaaS with Node.js, React, Google Gemini, WebSockets, AWS Lambda/API Gateway/DynamoDB), SVR Logistics (Node.js, Express.js, JWT, REST APIs), and CodeSavant-AI (Groq LLM, Auth0).`;

  return `You are writing a high-converting, personalized cold email for Anand Shukla applying for ${roleHeadline}.

Target Company: ${companyName}
${targetRole ? `Target Role in Sheet: ${targetRole}\n` : ""}Recipient: ${recipientName || "Hiring Team"}

Candidate Resume (${trackConfig.label}):
${trackConfig.rawResume}

Instructions:
1. Write a tailored, persuasive 3-to-4 paragraph cold email pitched specifically for ${companyName}.
2. Use ONLY facts present in the Candidate Resume above (do not invent metrics or numbers not in the resume):
   ${focusGuidance}
   - Mention LeetCode Knight (rating 2006, top 2.44% globally, 400+ problems solved) briefly to reinforce strong CS fundamentals.
3. Structure:
   - Paragraph 1: Personalized hook about ${companyName} and why Anand is excited about their ${isDataTrack ? "data platform / engineering" : "backend / AI engineering"} work.
   - Paragraph 2: Current role at KFintech + internship work at Synup and BrandX.
   - Paragraph 3: Relevant projects from the resume above + LeetCode Knight (2006, top 2.44%).
   - Paragraph 4: Clear call-to-action asking if they are open to a brief 10-minute chat regarding ${isDataTrack ? "Data Engineer" : "SDE-1 or AI Software Engineer"} opportunities.
4. Strict Rules:
   - Do NOT include any greeting (e.g. "Dear...", "Hi...") - greeting is rendered automatically.
   - Do NOT include any sign-off or name (e.g. "Best regards...", "Sincerely...", "Anand Shukla") - signature card is added automatically.
   - Keep total word count between 120 and 175 words. Punchy, authentic engineer voice, zero corporate fluff.
   - Use <b> tags around key companies, technologies, and credentials (e.g. <b>KFintech</b>, <b>YugabyteDB</b>, <b>AWS</b>).
   - Do NOT use em dashes (—). Use hyphens (-) if needed.

Return ONLY a valid JSON object matching this schema:
{
  "subject": "A compelling 6-10 word email subject tailored to the company and role",
  "paragraphs": [
    "paragraph 1 text with optional <b> tags",
    "paragraph 2 text with optional <b> tags",
    "paragraph 3 text with optional <b> tags",
    "paragraph 4 text with optional <b> tags"
  ]
}`;
}

async function generateWithGroq(prompt) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is missing in environment variables.");
  }
  const url = "https://api.groq.com/openai/v1/chat/completions";
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages: [{ role: "user", content: prompt }],
      model: "openai/gpt-oss-120b",
      temperature: 0.7,
      max_tokens: 900,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData?.error?.message || `Groq HTTP Error: ${response.status}`);
  }

  const data = await response.json();
  if (data && data.choices && data.choices.length > 0) {
    return data.choices[0].message.content;
  }
  throw new Error("Unexpected Groq API response format.");
}

function cleanAndParseResponse(rawText, companyName, trackKey) {
  const cleaned = rawText
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0]);
    } else {
      throw new Error(`Failed to parse AI JSON response: ${err.message}`);
    }
  }

  let subject = parsed.subject?.replace(/—/g, "-").replace(/`/g, "").trim();
  if (!subject || subject.length < 8) {
    subject = getDefaultSubject(trackKey, companyName);
  }

  let paragraphs = Array.isArray(parsed.paragraphs) ? parsed.paragraphs : [];

  paragraphs = paragraphs
    .map((p) =>
      p
        .replace(/—/g, "-")
        .replace(/`/g, "")
        .replace(/\n+/g, " ")
        .trim(),
    )
    .filter((p) => {
      if (!p || p.length < 15) return false;
      const lower = p.toLowerCase();
      if (
        lower.startsWith("hi ") ||
        lower.startsWith("hello ") ||
        lower.startsWith("dear ") ||
        lower.startsWith("hey ")
      ) {
        return false;
      }
      if (
        lower.startsWith("best regards") ||
        lower.startsWith("sincerely") ||
        lower.startsWith("thanks,") ||
        lower.startsWith("thank you,") ||
        lower === "anand shukla"
      ) {
        return false;
      }
      return true;
    });

  if (paragraphs.length === 0) {
    throw new Error("AI returned empty paragraphs");
  }

  return { subject, paragraphs };
}

function getDefaultParagraphs(companyName, trackKey) {
  if (trackKey === "sde-ai") {
    return [
      `I have been following the engineering work at ${companyName} and wanted to reach out regarding full-time <b>AI Software Engineer</b> or <b>SDE-1</b> opportunities.`,
      `I'm Anand (IIIT Nagpur '26), currently a Data Engineer at <b>KFintech</b> validating AWS and YugabyteDB pipelines with Python and SQL, following SDE internships at <b>Synup</b> (serverless AWS Lambda, MySQL, Elasticsearch fan-out pipeline & transaction-safe concurrency fixes) and <b>BrandX</b> (Node.js, MongoDB atomic booking workflows & compound indexing).`,
      `I have also built full-stack and AI products including <b>SikhoFlow</b> (multi-tenant SaaS with Google Gemini, WebSockets, AWS Lambda/DynamoDB), <b>SVR Logistics</b> (Node.js/Express REST APIs with JWT auth), and <b>CodeSavant-AI</b> (Groq LLM code review platform), alongside a <b>LeetCode Knight</b> rating of 2006 (Top 2.44%, 400+ solved).`,
      `Would you be open to a brief 10-minute chat to see if my backend, cloud, and AI engineering background fits your team at ${companyName}?`,
    ];
  }

  return [
    `I have been exploring data engineering teams building reliable cloud-scale systems and wanted to reach out regarding <b>Data Engineer</b> opportunities at ${companyName}.`,
    `I'm Anand (IIIT Nagpur '26), currently working as a <b>Data Engineer at KFintech</b>, where I write <b>Python</b> scripts and <b>SQL</b> queries to validate end-to-end data pipelines across <b>AWS-hosted datasets</b> and <b>YugabyteDB</b>, performing source-to-target checks, record-level verification, and mismatch investigation.`,
    `Previously, I interned at <b>Synup</b> (event-driven AWS Lambda, MySQL, Elasticsearch fan-out pipeline and transaction-safe updates) and <b>BrandX</b> (Node.js, MongoDB atomic workflows and query optimization). I also built asynchronous processing projects like <b>Multimodal Document Intelligence</b> (AWS S3/SQS/Lambda, OCR, Vision LLM) and an <b>Enterprise RAG Platform</b> (PostgreSQL, Redis, Celery, Qdrant), and hold a <b>LeetCode Knight</b> rating of 2006 (Top 2.44%).`,
    `Would you be open to a quick 10-minute conversation about how I could contribute to data engineering and pipeline reliability at ${companyName}?`,
  ];
}

export async function generateEmail(recipientName = "", companyName = "your company", options = {}) {
  const trackKey = resolveTargetTrack(options.track, options.role);
  const trackConfig = profile.tracks[trackKey] ?? profile.tracks["data-engineer"];
  const greeting = recipientName ? `Hi ${recipientName},` : "Hi,";
  const prompt = buildPrompt(recipientName, companyName, trackConfig, options.role);

  logger.info(
    `🤖 Generating [${trackConfig.label}] email for ${recipientName || "Recipient"} at ${companyName}...`,
  );

  let retries = 3;
  let backoff = 10000;
  let generatedSubject = "";
  let generatedParagraphs = [];

  while (retries >= 0) {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is missing in environment variables.");
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

      const fetchPromise = fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.7,
            maxOutputTokens: 1000,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      });

      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => {
          const err = new Error("Gemini API timeout");
          err.status = 408;
          reject(err);
        }, 18000);
      });

      const response = await Promise.race([fetchPromise, timeoutPromise]);

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const errorMsg = errData?.error?.message || `HTTP Error: ${response.status}`;
        const err = new Error(errorMsg);
        err.status = response.status;
        throw err;
      }

      const data = await response.json();

      if (data && data.candidates && data.candidates.length > 0) {
        const rawText = data.candidates[0].content.parts[0].text;
        const result = cleanAndParseResponse(rawText, companyName, trackKey);
        generatedSubject = result.subject;
        generatedParagraphs = result.paragraphs;
        logger.info(`✅ Gemini generated tailored [${trackConfig.label}] email`);
        break;
      } else {
        throw new Error("Unexpected Gemini API response format.");
      }
    } catch (error) {
      const isRateLimit =
        error.status === 429 || (error.message && error.message.includes("429"));

      if (isRateLimit) {
        logger.warn("Gemini rate limit hit. Falling back to Groq...");
        try {
          const groqRaw = await generateWithGroq(prompt);
          const result = cleanAndParseResponse(groqRaw, companyName, trackKey);
          generatedSubject = result.subject;
          generatedParagraphs = result.paragraphs;
          logger.info(`✅ Groq generated tailored [${trackConfig.label}] email as fallback`);
          break;
        } catch (groqError) {
          logger.error(`Groq fallback failed: ${groqError.message}`);
          const waitSeconds = backoff / 1000;
          const rlError = new Error("Both Gemini and Groq (fallback) failed due to rate limit/errors");
          rlError.isRateLimit = true;
          rlError.waitSeconds = waitSeconds;
          backoff *= 2;
          throw rlError;
        }
      } else {
        retries--;
        if (retries < 0) {
          logger.warn(`Gemini retries exhausted (${error.message}). Attempting Groq fallback...`);
          try {
            const groqRaw = await generateWithGroq(prompt);
            const result = cleanAndParseResponse(groqRaw, companyName, trackKey);
            generatedSubject = result.subject;
            generatedParagraphs = result.paragraphs;
            logger.info(`✅ Groq fallback succeeded [${trackConfig.label}] after Gemini failure`);
            break;
          } catch (groqError) {
            logger.error(
              `Groq fallback also failed: ${groqError.message}. Using default [${trackConfig.label}] template.`,
            );
            generatedSubject = getDefaultSubject(trackKey, companyName);
            generatedParagraphs = getDefaultParagraphs(companyName, trackKey);
            break;
          }
        }
        logger.warn(`Gemini API error (${error.message}). Retries left: ${retries}`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  if (generatedParagraphs.length === 0) {
    generatedParagraphs = getDefaultParagraphs(companyName, trackKey);
  }
  if (!generatedSubject) {
    generatedSubject = getDefaultSubject(trackKey, companyName);
  }

  return {
    subject: generatedSubject,
    html: buildBeautifulTemplate(greeting, generatedParagraphs, trackConfig),
    track: trackKey,
    trackLabel: trackConfig.label,
    signatureSubtitle: trackConfig.signatureSubtitle,
    resumeLink: trackConfig.resumeLink || profile.links.resume,
  };
}

function buildBeautifulTemplate(greeting, paragraphs, trackConfig) {
  const bodyHtml = paragraphs
    .map((para) => `<p style="margin:0 0 16px 0;line-height:1.75;color:#374151;">${para}</p>`)
    .join("");

  const subtitleHtml = (trackConfig?.signatureSubtitle || profile.tracks["data-engineer"].signatureSubtitle)
    .replace(/&/g, "&amp;")
    .replace(/·/g, "&nbsp;·&nbsp;");
  const resumeHref = trackConfig?.resumeLink || profile.links.resume;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">

<div style="max-width:620px;margin:28px auto;background:#ffffff;padding:32px;border-radius:10px;border:1px solid #e5e7eb;box-shadow:0 2px 8px rgba(0,0,0,0.04);">

  <!-- Greeting -->
  <div style="font-size:15px;line-height:1.7;color:#111827;margin-bottom:14px;font-weight:500;">
    ${greeting}
  </div>

  <!-- Body Content -->
  <div style="font-size:14.5px;color:#374151;margin-bottom:24px;">
    ${bodyHtml}
  </div>

  <!-- Signature -->
  <table style="margin-top:24px;padding-top:20px;border-top:1px solid #e5e7eb;width:100%;border-collapse:collapse;">
    <tr>
      <td style="width:48px;vertical-align:top;padding-right:14px;">
        <table style="border-collapse:collapse;">
          <tr>
            <td style="width:44px;height:44px;border-radius:50%;background:#1d4ed8;text-align:center;vertical-align:middle;font-size:14px;font-weight:700;color:#ffffff;letter-spacing:0.5px;line-height:44px;">
              AS
            </td>
          </tr>
        </table>
      </td>
      <td style="vertical-align:top;">
        <div style="font-size:15px;font-weight:700;color:#111827;line-height:1.3;">
          ${profile.name}
        </div>
        <div style="font-size:12.5px;color:#4b5563;margin-top:3px;line-height:1.4;">
          ${subtitleHtml}
        </div>
        <div style="font-size:12px;color:#6b7280;margin-top:3px;">
          <a href="tel:${profile.phone}" style="color:#4b5563;text-decoration:none;">${profile.phone}</a> &nbsp;|&nbsp;
          <a href="mailto:${profile.email}" style="color:#4b5563;text-decoration:none;">${profile.email}</a>
        </div>
        <div style="margin-top:12px;line-height:2.2;">
          <a href="${resumeHref}" target="_blank" style="display:inline-block;padding:5px 12px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:5px;font-size:11.5px;font-weight:600;margin-right:6px;">📄 Resume</a>
          <a href="${profile.links.portfolio}" target="_blank" style="display:inline-block;padding:5px 12px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:5px;font-size:11.5px;font-weight:600;margin-right:6px;">🌐 Portfolio</a>
          <a href="${profile.links.linkedin}" target="_blank" style="display:inline-block;padding:5px 12px;background:#0a66c2;color:#ffffff;text-decoration:none;border-radius:5px;font-size:11.5px;font-weight:600;margin-right:6px;">💼 LinkedIn</a>
          <a href="${profile.links.github}" target="_blank" style="display:inline-block;padding:5px 12px;background:#24292f;color:#ffffff;text-decoration:none;border-radius:5px;font-size:11.5px;font-weight:600;margin-right:6px;">🐙 GitHub</a>
          <a href="${profile.links.leetcode}" target="_blank" style="display:inline-block;padding:5px 12px;background:#d97706;color:#ffffff;text-decoration:none;border-radius:5px;font-size:11.5px;font-weight:600;">⚔️ LeetCode (2006)</a>
        </div>
      </td>
    </tr>
  </table>

</div>

</body>
</html>
`;
}
