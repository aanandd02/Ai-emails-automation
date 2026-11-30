const GENERIC_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "aol.com",
]);

/**
 * Derive a display company name from an explicit value or a non-generic email domain.
 */
export function resolveCompanyName(company = "", email = "") {
  if (company && company.trim()) {
    return company.trim();
  }

  if (email && email.includes("@")) {
    const domain = email.split("@")[1]?.toLowerCase().trim();
    if (domain && !GENERIC_DOMAINS.has(domain)) {
      const extracted = domain.split(".")[0];
      if (extracted) {
        return extracted.charAt(0).toUpperCase() + extracted.slice(1);
      }
    }
  }

  return "your company";
}
