"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Calendar,
  Megaphone,
  FileCheck2,
  BookOpen,
  FolderOpen,
  Sigma,
  MessageSquare,
  TrendingUp,
  Settings,
  Users,
  Layers,
  Table2,
  ShieldCheck,
  Search,
  Bell,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  CheckCheck,
  Globe,
  AlertTriangle,
  Clock,
  ArrowRight,
  BellRing,
  Video,
} from "lucide-react";
import { useApp } from "./AppProvider";
import { AritmaLogo } from "./AritmaLogo";
import { MathBackground } from "./MathBackground";
import { cn, getInitials } from "@/lib/utils";
import { formatLocalizedDate, formatLocalizedTime } from "@/lib/i18n";

interface NotificationRecord {
  id: string;
  category: string;
  title: string;
  body: string;
  linkUrl: string;
  readAt: string | null;
  createdAt: string;
}

interface SearchResult {
  type: string;
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

interface WarningAlert {
  id: string;
  kind: "lesson" | "incoming";
  title: string;
  body: string;
  href: string;
  cta: string;
  meetingUrl?: string;
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore autoplay restriction
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    user,
    loading,
    locale,
    theme,
    dict,
    unreadNotifications,
    refreshNotificationsCount,
    setLocale,
    toggleTheme,
    refreshUser,
    subscribeRealtime,
  } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [lessonWarning, setLessonWarning] = useState<WarningAlert | null>(null);
  const [incomingWarning, setIncomingWarning] = useState<WarningAlert | null>(null);
  const [dismissedLesson, setDismissedLesson] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const checkWarnings = useCallback(async () => {
    if (!user) return;
    try {
      const [calRes, notifRes] = await Promise.all([
        fetch("/api/calendar", { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
      ]);

      if (calRes.ok) {
        const calData = await calRes.json();
        const now = Date.now();
        const next24h = now + 24 * 60 * 60 * 1000;
        const upcoming = (calData.events || [])
          .filter(
            (e: { status: string; type: string; startTime: string }) =>
              e.status !== "CANCELLED" &&
              ["INDIVIDUAL_LESSON", "GROUP_LESSON", "EXAM"].includes(e.type) &&
              new Date(e.startTime).getTime() >= now - 15 * 60 * 1000 &&
              new Date(e.startTime).getTime() <= next24h
          )
          .sort(
            (a: { startTime: string }, b: { startTime: string }) =>
              new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
          )[0];

        if (upcoming) {
          const diffMins = Math.round((new Date(upcoming.startTime).getTime() - now) / 60000);
          const timeText =
            diffMins <= 0
              ? "Είναι σε εξέλιξη τώρα!"
              : diffMins < 60
                ? `Ξεκινά σε ${diffMins} λεπτά (${formatLocalizedTime(upcoming.startTime, locale)})`
                : `Σήμερα / εντός 24 ωρών στις ${formatLocalizedTime(upcoming.startTime, locale)}`;

          setLessonWarning({
            id: upcoming.id,
            kind: "lesson",
            title: `Επερχόμενο Μάθημα: ${upcoming.title}`,
            body: `${timeText}${upcoming.location ? ` · ${upcoming.location}` : ""}`,
            href: `/lessons?id=${upcoming.sourceEventId || upcoming.id}`,
            cta: "Σελίδα Μαθήματος",
            meetingUrl: upcoming.meetingUrl || undefined,
          });
        } else {
          setLessonWarning(null);
        }
      }

      if (notifRes.ok) {
        const nData = await notifRes.json();
        const unreadList: NotificationRecord[] = (nData.notifications || []).filter(
          (n: NotificationRecord) => !n.readAt
        );
        if (unreadList.length > 0) {
          const latest = unreadList[0];
          setIncomingWarning({
            id: latest.id,
            kind: "incoming",
            title:
              unreadList.length === 1
                ? `Νέα Ειδοποίηση: ${latest.title}`
                : `Έχεις ${unreadList.length} νέες ειδοποιήσεις — ${latest.title}`,
            body: latest.body,
            href: latest.linkUrl || "/",
            cta: "Προβολή τώρα",
          });
        }
      }
    } catch {
      // ignore
    }
  }, [user, locale]);

  useEffect(() => {
    checkWarnings();
    const interval = setInterval(checkWarnings, 60_000);
    return () => clearInterval(interval);
  }, [checkWarnings]);

  useEffect(() => {
    return subscribeRealtime((ev) => {
      if (ev.type === "notification:new" || ev.type === "message:new") {
        playNotificationChime();
        const payload = ev.payload || {};
        setIncomingWarning({
          id: `${Date.now()}`,
          kind: "incoming",
          title:
            ev.type === "message:new"
              ? "Νέο Μήνυμα μόλις εστάλη!"
              : `Νέα Ειδοποίηση: ${String(payload.title || "Ενημέρωση")}`,
          body:
            ev.type === "message:new"
              ? String((payload.message as { content?: string })?.content || "Νέο μήνυμα στη συνομιλία")
              : String(payload.body || ""),
          href: ev.type === "message:new" ? "/messages" : String(payload.linkUrl || "/"),
          cta: "Άνοιγμα",
        });
        refreshNotificationsCount();
      }
    });
  }, [subscribeRealtime, refreshNotificationsCount]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!searchOpen || searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.results || []);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  const loadNotifications = async () => {
    const res = await fetch("/api/notifications", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications || []);
    }
  };

  const handleToggleNotif = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) loadNotifications();
  };

  const markNotificationRead = async (id?: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    if (!id) setIncomingWarning(null);
    await loadNotifications();
    await refreshNotificationsCount();
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    await refreshUser();
    router.replace("/login");
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <MathBackground />
        <div className="relative z-10 flex flex-col items-center gap-3">
          <AritmaLogo size="lg" />
          <p className="text-xs font-bold text-ink-secondary">{dict.common.loading}</p>
        </div>
      </div>
    );
  }

  // Harmonized Orange + Lime pill colors on deep olive-espresso sidebar
  const primaryNav = [
    { href: "/", label: dict.nav.overview, icon: LayoutDashboard, pill: "bg-[#FD9647]/25 text-[#FFE3D1]" },
    { href: "/classroom", label: locale === "en" ? "Live Classroom" : "Ζωντανή Τάξη", icon: Video, pill: "bg-[#B9DB51]/35 text-[#EDFFB8]" },
    { href: "/calendar", label: dict.nav.calendar, icon: Calendar, pill: "bg-[#B9DB51]/25 text-[#EDFFB8]" },
    { href: "/homework", label: dict.nav.homework, icon: FileCheck2, pill: "bg-[#FD9647]/25 text-[#FDC9A6]" },
    { href: "/lessons", label: dict.nav.lessons, icon: BookOpen, pill: "bg-[#B9DB51]/25 text-[#D2EA88]" },
    { href: "/math-lab", label: dict.nav.mathLab, icon: Sigma, pill: "bg-[#D5661B]/40 text-[#FFE3D1]" },
    { href: "/resources", label: dict.nav.resources, icon: FolderOpen, pill: "bg-[#B9DB51]/25 text-[#EDFFB8]" },
    { href: "/announcements", label: dict.nav.announcements, icon: Megaphone, pill: "bg-[#FD9647]/25 text-[#FFE3D1]" },
    { href: "/messages", label: dict.nav.messages, icon: MessageSquare, pill: "bg-[#B9DB51]/25 text-[#EDFFB8]" },
    { href: "/progress", label: dict.nav.progress, icon: TrendingUp, pill: "bg-[#FD9647]/25 text-[#FDC9A6]" },
    { href: "/settings", label: dict.nav.settings, icon: Settings, pill: "bg-white/15 text-[#FFF1E6]" },
  ];

  const teacherNav = [
    { href: "/students", label: dict.nav.students, icon: Users, pill: "bg-[#B9DB51]/25 text-[#EDFFB8]" },
    { href: "/classes", label: dict.nav.classes, icon: Layers, pill: "bg-[#FD9647]/25 text-[#FFE3D1]" },
    { href: "/gradebook", label: dict.nav.gradebook, icon: Table2, pill: "bg-[#B9DB51]/25 text-[#EDFFB8]" },
    { href: "/admin", label: dict.nav.administration, icon: ShieldCheck, pill: "bg-[#FD9647]/25 text-[#FFE3D1]" },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const SidebarContent = (
    <div className="flex flex-col h-full sidebar-gradient text-white shadow-2xl border-r border-[#B9DB51]/20">
      <div className="h-24 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link href="/" onClick={() => setMobileOpen(false)}>
          <AritmaLogo size="md" light />
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden p-1.5 rounded-lg text-white/75 hover:bg-white/10"
          aria-label="Κλείσιμο μενού"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6" aria-label="Κύριο μενού">
        <div>
          <p className="px-3 mb-2.5 text-[11px] font-bold uppercase tracking-widest text-[#D2EA88]/75">
            {dict.nav.workspace}
          </p>
          <ul className="space-y-1.5">
            {primaryNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-[15px] font-bold transition-all",
                      active
                        ? "bg-gradient-to-r from-[#D5661B] to-[#FD9647] text-white shadow-lg shadow-orange-900/35"
                        : "text-[#FFF1E6]/90 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <span
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors",
                        active ? "bg-white/25 text-white" : item.pill
                      )}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {user.role === "TEACHER" && (
          <div>
            <p className="px-3 mb-2.5 text-[11px] font-bold uppercase tracking-widest text-[#FDC9A6]/80">
              {dict.nav.teaching}
            </p>
            <ul className="space-y-1.5">
              {teacherNav.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-[15px] font-bold transition-all",
                        active
                          ? "bg-gradient-to-r from-[#729508] to-[#98BE18] text-white shadow-lg shadow-lime-950/35"
                          : "text-[#FFF1E6]/90 hover:bg-white/10 hover:text-white"
                      )}
                    >
                      <span
                        className={cn(
                          "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                          active ? "bg-white/25 text-white" : item.pill
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-white/10 shrink-0">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/10 backdrop-blur-sm">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 ring-2 ring-[#B9DB51]/70"
            style={{ backgroundColor: user.avatarColor }}
          >
            {getInitials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-[#EDFFB8] font-semibold truncate">
              {user.role === "TEACHER" ? dict.common.teacher : dict.common.student}
            </p>
          </div>
          <button
            onClick={handleSignOut}
            className="p-2 rounded-lg text-white/75 hover:text-[#FD9647] hover:bg-white/10 transition-colors"
            title={dict.common.signOut}
            aria-label={dict.common.signOut}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex text-ink relative">
      <MathBackground />

      <aside className="hidden md:block w-72 shrink-0 sticky top-0 h-screen z-20">
        {SidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{SidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <header className="sticky top-0 z-30 h-[72px] bg-surface/88 backdrop-blur-md border-b border-border px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden btn-secondary p-2"
              aria-label="Άνοιγμα μενού"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="w-full max-w-md flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-surface border border-border-strong text-xs text-ink-muted hover:border-accent transition-colors text-left shadow-sm"
            >
              <Search className="w-4 h-4 text-accent shrink-0" />
              <span className="truncate flex-1">{dict.common.searchPlaceholder}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLocale(locale === "el" ? "en" : "el")}
              className="btn-secondary px-3 py-1.5 text-xs font-mono uppercase"
              title="Αλλαγή γλώσσας (Ελληνικά / English)"
            >
              <Globe className="w-3.5 h-3.5 text-[#729508]" />
              <span>{locale === "el" ? "ΕΛ" : "EN"}</span>
            </button>

            <button
              onClick={toggleTheme}
              className="btn-secondary p-2"
              aria-label="Αλλαγή θέματος"
              title="Φωτεινό / Σκοτεινό θέμα"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-[#FD9647]" />
              ) : (
                <Moon className="w-4 h-4 text-[#D5661B]" />
              )}
            </button>

            <div className="relative">
              <button
                onClick={handleToggleNotif}
                className="btn-secondary p-2 relative"
                aria-label={dict.common.notifications}
              >
                <Bell className={cn("w-4 h-4", unreadNotifications > 0 && "text-[#D5661B]")} />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#D5661B] text-white text-[10px] font-extrabold flex items-center justify-center shadow-md animate-pulse">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 card-aritma shadow-elevated z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-surface-subtle">
                    <h3 className="text-sm font-bold">{dict.common.notifications}</h3>
                    <button
                      onClick={() => markNotificationRead()}
                      className="text-xs text-accent font-bold hover:underline inline-flex items-center gap-1"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      {dict.common.markAllRead}
                    </button>
                  </div>
                  <div className="max-h-96 overflow-y-auto divide-y divide-border">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-ink-muted">
                        {dict.common.noNotifications}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={async () => {
                            if (!n.readAt) await markNotificationRead(n.id);
                            setNotifOpen(false);
                            router.push(n.linkUrl || "/");
                          }}
                          className={cn(
                            "w-full text-left px-4 py-3 hover:bg-surface-subtle transition-colors",
                            !n.readAt && "bg-[#FFF1E6] dark:bg-orange-500/15"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-ink">{n.title}</span>
                            {!n.readAt && (
                              <span className="w-2.5 h-2.5 rounded-full bg-[#D5661B] shrink-0 mt-1" />
                            )}
                          </div>
                          <p className="text-xs text-ink-secondary mt-0.5 line-clamp-2">{n.body}</p>
                          <p className="text-[10px] text-ink-muted mt-1">
                            {formatLocalizedDate(n.createdAt, locale, {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Prominent Orange & Lime Warning Banners */}
        {((lessonWarning && !dismissedLesson) || incomingWarning) && (
          <div className="px-4 lg:px-8 pt-4 space-y-2.5 max-w-[1440px] w-full mx-auto">
            {lessonWarning && !dismissedLesson && (
              <div
                role="alert"
                className="rounded-2xl bg-gradient-to-r from-[#D5661B] to-[#FD9647] text-white px-4 py-3 shadow-lg shadow-orange-600/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start sm:items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 animate-pulse" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-[#EDFFB8] flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> Προειδοποίηση Επερχόμενου Μαθήματος
                    </p>
                    <p className="text-sm font-bold">{lessonWarning.title}</p>
                    <p className="text-xs text-white/95">{lessonWarning.body}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/classroom?room=${lessonWarning.id}`}
                    className="px-3.5 py-2 rounded-xl bg-[#EDFFB8] text-[#354603] font-extrabold text-xs hover:bg-[#F5FFD7] inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <Video className="w-3.5 h-3.5" /> Είσοδος στη Ζωντανή Τάξη
                  </Link>
                  <Link
                    href={lessonWarning.href}
                    className="px-3.5 py-2 rounded-xl bg-white text-[#D5661B] font-extrabold text-xs hover:bg-[#FFF1E6] inline-flex items-center gap-1.5 shadow-sm"
                  >
                    {lessonWarning.cta} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    onClick={() => setDismissedLesson(true)}
                    className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
                    aria-label="Απόκρυψη"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {incomingWarning && (
              <div
                role="alert"
                className="rounded-2xl bg-[#F5FFD7] dark:bg-lime-500/20 border-2 border-[#B9DB51] text-[#283503] dark:text-[#EDFFB8] px-4 py-3 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start sm:items-center gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#B9DB51]/50 text-[#4C6504] dark:text-[#EDFFB8] flex items-center justify-center shrink-0">
                    <BellRing className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold">{incomingWarning.title}</p>
                    <p className="text-xs opacity-90 line-clamp-1">{incomingWarning.body}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      const target = incomingWarning.href;
                      setIncomingWarning(null);
                      router.push(target);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#729508] hover:bg-[#5E7C05] text-white font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    {incomingWarning.cta} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setIncomingWarning(null)}
                    className="p-1.5 rounded-lg hover:bg-[#D2EA88]/50"
                    aria-label="Κλείσιμο"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <main className="flex-1 px-4 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl card-aritma shadow-elevated overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
              <Search className="w-4 h-4 text-accent" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={dict.common.searchPlaceholder}
                className="flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <button
                onClick={() => setSearchOpen(false)}
                className="text-xs text-ink-muted hover:text-ink px-2 py-0.5 rounded border border-border"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-border">
              {searchQuery.trim().length < 2 ? (
                <p className="p-6 text-center text-xs text-ink-muted">
                  Πληκτρολόγησε τουλάχιστον 2 χαρακτήρες για αναζήτηση.
                </p>
              ) : searchResults.length === 0 ? (
                <p className="p-6 text-center text-xs text-ink-muted">Δεν βρέθηκαν αποτελέσματα.</p>
              ) : (
                searchResults.map((r) => (
                  <button
                    key={`${r.type}-${r.id}`}
                    onClick={() => {
                      setSearchOpen(false);
                      setSearchQuery("");
                      router.push(r.href);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-surface-subtle flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink truncate">{r.title}</p>
                      <p className="text-xs text-ink-muted truncate">{r.subtitle}</p>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EDFFB8] text-[#567004] shrink-0">
                      {r.type}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
