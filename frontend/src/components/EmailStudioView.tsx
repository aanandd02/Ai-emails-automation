import { useEffect, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  Monitor,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { previewEmail } from "../api/client";
import type { PreviewEmailResponse, SheetContact, TrackMode } from "../types";

interface EmailStudioViewProps {
  contacts: SheetContact[];
  initialContact: SheetContact | null;
}

export function EmailStudioView({ contacts, initialContact }: EmailStudioViewProps) {
  const [name, setName] = useState(initialContact?.name ?? "Priya Sharma");
  const [email, setEmail] = useState(initialContact?.email ?? "priya@razorpay.com");
  const [company, setCompany] = useState(
    initialContact?.company || initialContact?.inferredCompany || "Razorpay",
  );
  const [role, setRole] = useState(initialContact?.role ?? "Data Engineer");
  const [track, setTrack] = useState<TrackMode>("auto");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PreviewEmailResponse | null>(null);
  const [viewMode, setViewMode] = useState<"desktop" | "mobile" | "html">("desktop");
  const [copiedField, setCopiedField] = useState<"subject" | "html" | null>(null);

  useEffect(() => {
    if (!initialContact) return;
    setName(initialContact.name);
    setEmail(initialContact.email);
    setCompany(initialContact.company || initialContact.inferredCompany);
    setRole(initialContact.role || "");
  }, [initialContact]);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await previewEmail({ name, company, email, role, track });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate email");
    } finally {
      setLoading(false);
    }
  };

  const handlePickContact = (rowNum: string) => {
    const found = contacts.find((c) => String(c.rowNumber) === rowNum);
    if (!found) return;
    setName(found.name);
    setEmail(found.email);
    setCompany(found.company || found.inferredCompany);
    setRole(found.role || "");
  };

  const copyText = async (value: string, field: "subject" | "html") => {
    await navigator.clipboard.writeText(value);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      {/* Left Configurator */}
      <form
        onSubmit={handleGenerate}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0d111c] xl:col-span-4"
      >
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              AI Email Studio
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Preview the exact AI-generated pitch &amp; HTML signature for either your Data Engineer (1st priority) or AI Software / SDE resume.
          </p>
        </div>

        {contacts.length > 0 && (
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Quick-fill from Sheet
            </label>
            <select
              defaultValue=""
              onChange={(e) => handlePickContact(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#090c14] dark:text-slate-200"
            >
              <option value="" disabled>
                Choose a contact from Google Sheet...
              </option>
              {contacts.slice(0, 100).map((c) => (
                <option key={c.rowNumber} value={String(c.rowNumber)}>
                  #{c.rowNumber} · {c.name} ({c.company || c.inferredCompany})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Resume Track
            </label>
            <select
              value={track}
              onChange={(e) => setTrack(e.target.value as TrackMode)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#090c14] dark:text-slate-100"
            >
              <option value="auto">Auto (Data Engineer 1st Priority)</option>
              <option value="data-engineer">Data Engineer</option>
              <option value="sde-ai">AI Software Engineer / SDE</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Recipient Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Sharma"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#090c14] dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Recipient Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. priya@company.com"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#090c14] dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Target Company
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Auto from domain"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#090c14] dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Sheet Role (optional)
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Data Engineer / SDE"
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500/60 focus:outline-none dark:border-white/10 dark:bg-[#090c14] dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating with AI...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate Email Preview
            </>
          )}
        </button>
      </form>

      {/* Right Preview Canvas */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#0b0e17] xl:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-[#0f131f]">
          <div className="flex flex-wrap items-center gap-2">
            <Eye className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Rendered Output
            </span>
            {result && (
              <>
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {result.companyName}
                </span>
                <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300">
                  {result.trackLabel}
                </span>
                <a
                  href={result.resumeLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-indigo-500/40"
                >
                  Resume PDF
                  <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-white/10 dark:bg-[#090c14]">
              <button
                type="button"
                onClick={() => setViewMode("desktop")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 transition ${
                  viewMode === "desktop"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewMode("mobile")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 transition ${
                  viewMode === "mobile"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Mobile
              </button>
              <button
                type="button"
                onClick={() => setViewMode("html")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 transition ${
                  viewMode === "html"
                    ? "bg-indigo-600 text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                HTML
              </button>
            </div>

            {result && (
              <button
                type="button"
                onClick={() => copyText(result.html, "html")}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                {copiedField === "html" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedField === "html" ? "Copied HTML" : "Copy HTML"}
              </button>
            )}
          </div>
        </div>

        {/* Subject Bar */}
        {result && (
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/50 px-4 py-2.5 dark:border-white/10 dark:bg-[#0d111c]">
            <div className="min-w-0">
              <span className="mr-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Subject:
              </span>
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                {result.subject}
              </span>
            </div>
            <button
              type="button"
              onClick={() => copyText(result.subject, "subject")}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
            >
              {copiedField === "subject" ? (
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copiedField === "subject" ? "Copied" : "Copy"}
            </button>
          </div>
        )}

        {/* Body Preview */}
        <div className="flex min-h-[480px] flex-1 items-center justify-center bg-slate-100/70 p-4 dark:bg-[#080a10]">
          {!result ? (
            <div className="max-w-sm space-y-2 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-indigo-500/60 dark:text-indigo-400/60" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Ready to generate a preview
              </p>
              <p className="text-xs text-slate-500">
                Choose a resume track or contact on the left and click Generate Email Preview to inspect the AI pitch &amp; responsive card.
              </p>
            </div>
          ) : viewMode === "html" ? (
            <pre className="h-[460px] w-full overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-4 font-mono text-xs text-sky-200 dark:border-white/10 dark:bg-[#0d111c]">
              {result.html}
            </pre>
          ) : (
            <iframe
              title="AI Email Preview"
              sandbox=""
              srcDoc={result.html}
              className={`h-[480px] rounded-xl border border-slate-200 bg-white shadow-sm transition-all duration-300 dark:border-white/10 ${
                viewMode === "mobile" ? "w-[375px]" : "w-full"
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
