export const TRACK_MODES = new Set(["auto", "data-engineer", "sde-ai"]);

const DATA_KEYWORDS = [
  "data engineer",
  "data eng",
  "etl",
  "elt",
  "pipeline",
  "warehouse",
  "big data",
  "analytics engineer",
  "data platform",
  "data",
];

const SDE_AI_KEYWORDS = [
  "sde",
  "swe",
  "software engineer",
  "software developer",
  "backend",
  "full stack",
  "fullstack",
  "ai engineer",
  "ai software",
  "ml engineer",
  "generative ai",
  "llm",
  "developer",
];

/**
 * Resolve which resume track ("data-engineer" or "sde-ai") to use.
 * Data Engineer is always first priority in "auto" mode unless the sheet role
 * explicitly targets SDE / Backend / AI Software engineering.
 */
export function resolveTargetTrack(trackMode = "auto", sheetRole = "") {
  if (trackMode === "data-engineer" || trackMode === "sde-ai") {
    return trackMode;
  }

  const normalizedRole = String(sheetRole || "").toLowerCase().trim();
  if (!normalizedRole) {
    return "data-engineer";
  }

  if (DATA_KEYWORDS.some((kw) => normalizedRole.includes(kw))) {
    return "data-engineer";
  }

  if (SDE_AI_KEYWORDS.some((kw) => normalizedRole.includes(kw))) {
    return "sde-ai";
  }

  return "data-engineer";
}
