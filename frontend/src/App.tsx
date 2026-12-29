import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Menu,
  Moon,
  Radio,
  Sparkles,
  Sun,
  Table2,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import { fetchContacts, fetchProfile } from "./api/client";
import { useAutomationStream } from "./hooks/useAutomationStream";
import { useTheme } from "./hooks/useTheme";
import { MissionControlView } from "./components/MissionControlView";
import { ContactsView } from "./components/ContactsView";
import { EmailStudioView } from "./components/EmailStudioView";
import { ProfileView } from "./components/ProfileView";
import type { ContactsSummary, ProfileResponse, SheetContact } from "./types";

type NavTab = "dashboard" | "contacts" | "studio" | "profile";

const EMPTY_SUMMARY: ContactsSummary = {
  totalRows: 0,
  validContacts: 0,
  sent: 0,
  failed: 0,
  invalid: 0,
  bounced: 0,
  pending: 0,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { theme, setTheme } = useTheme();

  const {
    state,
    connection,
    actionBusy,
    actionError,
    clearActionError,
    countdownRemaining,
    handleStart,
    handleStop,
    clearLogsView,
  } = useAutomationStream();

  // Contacts state (shared between ContactsView and EmailStudioView)
  const [contacts, setContacts] = useState<SheetContact[]>([]);
  const [summary, setSummary] = useState<ContactsSummary>(EMPTY_SUMMARY);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [selectedContact, setSelectedContact] = useState<SheetContact | null>(null);

  // Profile & system health state
  const [profileData, setProfileData] = useState<ProfileResponse | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadContacts = useCallback(async () => {
    setContactsLoading(true);
    setContactsError(null);
    try {
      const res = await fetchContacts();
      setContacts(res.contacts);
      setSummary(res.summary);
    } catch (err) {
      setContactsError(
        err instanceof Error ? err.message : "Failed to fetch Google Sheet contacts",
      );
    } finally {
      setContactsLoading(false);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setProfileLoading(true);
    setProfileError(null);
    try {
      const res = await fetchProfile();
      setProfileData(res);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Failed to fetch profile info",
      );
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
    loadProfile();
  }, [loadContacts, loadProfile]);

  const handlePreviewContact = (contact: SheetContact) => {
    setSelectedContact(contact);
    setActiveTab("studio");
  };

  const handleStatusUpdated = (rowNumber: number, nextStatus: string) => {
    setContacts((prev) => {
      const updated = prev.map((c) =>
        c.rowNumber === rowNumber
          ? {
              ...c,
              status: nextStatus,
              ...(nextStatus === "" || nextStatus === "Sent" ? { note: "" } : {}),
            }
          : c,
      );
      setSummary({
        totalRows: summary.totalRows,
        validContacts: updated.length,
        sent: updated.filter((c) => c.status.toLowerCase() === "sent").length,
        failed: updated.filter((c) => c.status.toLowerCase() === "failed").length,
        invalid: updated.filter((c) => c.status.toLowerCase() === "invalid").length,
        bounced: updated.filter((c) => c.status.toLowerCase() === "bounced").length,
        pending: updated.filter((c) => !c.status || c.status.trim() === "").length,
      });
      return updated;
    });
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }> = [
    {
      id: "dashboard",
      label: "Mission Control",
      icon: <Activity className="h-4 w-4" />,
      badge: state.isRunning ? "LIVE" : undefined,
    },
    {
      id: "contacts",
      label: "Contacts & Sheet",
      icon: <Table2 className="h-4 w-4" />,
      badge: summary.validContacts || undefined,
    },
    {
      id: "studio",
      label: "AI Email Studio",
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      id: "profile",
      label: "Profile & Health",
      icon: <UserCheck className="h-4 w-4" />,
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 transition-colors duration-200 dark:bg-[#07090e] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-white/10 dark:bg-[#0a0d15] lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5 dark:border-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 shadow-md shadow-indigo-600/25">
            <Zap className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              OutreachOS
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              AI Cold Email Engine
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-600/15 dark:text-indigo-300 dark:ring-indigo-500/30"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-200"
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      item.badge === "LIVE"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : "bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Connection Card */}
        <div className="border-t border-slate-200 p-4 dark:border-white/10">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-white/10 dark:bg-[#0f131f]">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Event Stream</span>
              <StreamStatusPill connection={connection} />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>Candidate</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {profileData?.profile.name ?? "Anand Shukla"}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md dark:border-white/10 dark:bg-[#0a0d15]/85 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-slate-200 bg-slate-100 p-2 text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 lg:hidden"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <h1 className="text-sm font-semibold text-slate-900 dark:text-white sm:text-base">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {/* Theme Switcher */}
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-white/10 dark:bg-[#0f131f]"
            >
              <button
                type="button"
                onClick={() => setTheme("light")}
                aria-pressed={theme === "light"}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  theme === "light"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                aria-pressed={theme === "dark"}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  theme === "dark"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dark</span>
              </button>
            </div>

            <StreamStatusPill connection={connection} />
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-[#0a0d15] lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium ${
                    activeTab === item.id
                      ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-600/20 dark:text-indigo-300 dark:ring-indigo-500/30"
                      : "bg-slate-100 text-slate-700 dark:bg-white/5 dark:text-slate-300"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active View */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {activeTab === "dashboard" && (
            <MissionControlView
              state={state}
              actionBusy={actionBusy}
              actionError={actionError}
              countdownRemaining={countdownRemaining}
              onStart={handleStart}
              onStop={handleStop}
              onClearLogs={clearLogsView}
              onDismissError={clearActionError}
            />
          )}

          {activeTab === "contacts" && (
            <ContactsView
              contacts={contacts}
              summary={summary}
              loading={contactsLoading}
              error={contactsError}
              onRefresh={loadContacts}
              onPreviewContact={handlePreviewContact}
              onStatusUpdated={handleStatusUpdated}
            />
          )}

          {activeTab === "studio" && (
            <EmailStudioView
              contacts={contacts}
              initialContact={selectedContact}
            />
          )}

          {activeTab === "profile" && (
            <ProfileView
              data={profileData}
              loading={profileLoading}
              error={profileError}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function StreamStatusPill({
  connection,
}: {
  connection: "connecting" | "connected" | "reconnecting";
}) {
  if (connection === "connected") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
        <Radio className="h-3 w-3 animate-pulse" />
        Live SSE
      </span>
    );
  }
  if (connection === "reconnecting") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        Reconnecting
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-300">
      Connecting
    </span>
  );
}
