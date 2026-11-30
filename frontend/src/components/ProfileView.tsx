import {
  Award,
  Briefcase,
  CheckCircle2,
  Database,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Layers,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import type { ProfileResponse, TargetTrackKey } from "../types";

interface ProfileViewProps {
  data: ProfileResponse | null;
  loading: boolean;
  error: string | null;
}

export function ProfileView({ data, loading, error }: ProfileViewProps) {
  const [selectedTrack, setSelectedTrack] = useState<TargetTrackKey>("data-engineer");

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-[#0d111c] dark:text-slate-400">
        Loading candidate profile &amp; system diagnostics...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { profile, systemHealth } = data;
  const activeTrack = profile.tracks?.[selectedTrack];
  const activeExperience = activeTrack?.experience ?? profile.experience;
  const activeProjects = activeTrack?.projects ?? profile.projects;
  const activeSkills = activeTrack?.skills ?? profile.skills;
  const activeHeadline = activeTrack?.headline ?? profile.headline;
  const activeSummary = activeTrack?.summary ?? profile.summary;

  return (
    <div className="space-y-6">
      {/* Track Switcher Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#0d111c] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              Active Resume Tracks
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Data Engineer is set as{" "}
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                1st Priority
              </span>{" "}
              in Auto routing.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#090c14]">
          <button
            onClick={() => setSelectedTrack("data-engineer")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              selectedTrack === "data-engineer"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            Data Engineer
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] ${
                selectedTrack === "data-engineer"
                  ? "bg-emerald-400/25 text-emerald-100"
                  : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200"
              }`}
            >
              1st Priority
            </span>
          </button>
          <button
            onClick={() => setSelectedTrack("sde-ai")}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              selectedTrack === "sde-ai"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            AI Software / SDE
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Candidate Resume Context */}
        <div className="space-y-6 xl:col-span-8">
          {/* Identity Header */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d111c]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white shadow-lg shadow-indigo-600/25">
                  {profile.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    {profile.name}
                  </h2>
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                    {activeHeadline}
                  </p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {profile.education.shortDegree} · {profile.education.shortInstitution} (
                    {profile.education.gradYear})
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    {profile.email} · {profile.phone} · {profile.location}
                  </p>
                </div>
              </div>

              <div className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <Award className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                {profile.achievements.leetcode.title} ({profile.achievements.leetcode.rating} · Top{" "}
                {profile.achievements.leetcode.topPercent})
              </div>
            </div>

            <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700 dark:border-white/5 dark:bg-[#090c14] dark:text-slate-300">
              {activeSummary}
            </p>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-white/10">
              {Object.entries(profile.links).map(([label, href]) => {
                const resolvedHref =
                  label === "resume" ? (activeTrack?.resumeLink ?? href) : href;
                return (
                  <a
                    key={label}
                    href={resolvedHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium capitalize text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-indigo-500/40 dark:hover:bg-indigo-500/10"
                  >
                    {label === "resume"
                      ? `Resume (${activeTrack?.id === "sde-ai" ? "SDE" : "Data Eng"})`
                      : label}
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </a>
                );
              })}
            </div>
          </section>

          {/* Experience */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d111c]">
            <div className="mb-4 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Experience Context Used by AI
              </h3>
            </div>
            <div className="space-y-4">
              {activeExperience.map((exp) => (
                <div
                  key={`${exp.company}-${exp.timeline}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-[#090c14]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {exp.role}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400"> @ {exp.company}</span>
                    </div>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {exp.timeline}
                    </span>
                  </div>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {exp.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {exp.techStack.map((t) => (
                      <span
                        key={t}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 dark:border-transparent dark:bg-white/5 dark:text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Projects */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-[#0d111c]">
            <div className="mb-4 flex items-center gap-2">
              <FolderGit2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Projects ({activeTrack?.label ?? "Primary"})
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activeProjects.map((proj) => (
                <div
                  key={proj.name}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-[#090c14]"
                >
                  <div className="font-semibold text-slate-900 dark:text-white">{proj.name}</div>
                  <div className="mt-0.5 text-xs text-indigo-600 dark:text-indigo-300">
                    {proj.tagline}
                  </div>
                  <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-400">
                    {proj.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {proj.tech.map((t) => (
                      <span
                        key={t}
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 dark:border-transparent dark:bg-white/5 dark:text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right: System Health & Skills */}
        <div className="space-y-6 xl:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0d111c]">
            <div className="mb-4 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Environment &amp; Integrations
              </h3>
            </div>

            <div className="space-y-2.5 text-xs">
              <HealthItem
                label="Gemini 2.5 Flash (Primary AI)"
                ok={systemHealth.geminiConfigured}
              />
              <HealthItem
                label="Groq Fallback LLM"
                ok={systemHealth.groqConfigured}
              />
              <HealthItem
                label="Google Sheets Connection"
                ok={systemHealth.googleSheetConfigured}
                detail={`Tab: ${systemHealth.sheetName}`}
              />
              <HealthItem
                label="GAS Web App Mailer"
                ok={systemHealth.gasConfigured}
              />
              <HealthItem
                label="Gmail SMTP Fallback"
                ok={systemHealth.smtpConfigured}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0d111c]">
            <div className="mb-3 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Skill Matrix
              </h3>
            </div>
            <div className="space-y-3">
              {Object.entries(activeSkills).map(([group, items]) => (
                <div key={group}>
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {group}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {items.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 dark:border-white/5 dark:bg-white/5 dark:text-slate-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function HealthItem({
  label,
  ok,
  detail,
}: {
  label: string;
  ok: boolean;
  detail?: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 dark:border-white/5 dark:bg-[#090c14]">
      <div>
        <div className="font-medium text-slate-800 dark:text-slate-200">{label}</div>
        {detail && <div className="text-[11px] text-slate-500">{detail}</div>}
      </div>
      {ok ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          <CheckCircle2 className="h-3 w-3" />
          Ready
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-500/15 dark:text-slate-400">
          <XCircle className="h-3 w-3" />
          Not set
        </span>
      )}
    </div>
  );
}
