"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  FileCheck2,
  MessageSquare,
  Users,
  Plus,
  Upload,
  Megaphone,
  ArrowUpRight,
  Pin,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  FolderOpen,
  Target,
  Sigma,
  Sparkles,
  Video,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatLocalizedDate, formatLocalizedTime } from "@/lib/i18n";
import { cn, getInitials, getStatusStyle } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function DashboardPage() {
  const { user, locale, dict } = useApp();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    fetch("/api/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [user]);

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return dict.dashboard.goodMorning;
    if (h < 18) return dict.dashboard.goodAfternoon;
    return dict.dashboard.goodEvening;
  })();

  const firstName = user?.name.split(" ")[0] || "";

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Vibrant Orange + Lime Welcome Hero */}
        <section className="rounded-2xl hero-gradient p-6 sm:p-7 text-white shadow-lg shadow-orange-700/20 relative overflow-hidden">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5 text-[#EDFFB8]" />
                {formatLocalizedDate(new Date(), locale, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-2.5 tracking-tight">
                {greeting}, {firstName}!
              </h1>
              <p className="text-sm text-white/95 mt-1">
                {user?.role === "TEACHER"
                  ? "Όλα τα μαθήματα, οι ασκήσεις, τα Google Meet και ο πίνακας iPad σε μια ματιά."
                  : "Δες τα επόμενα μαθήματα, μπες στο Google Meet και παρακολούθησε τις ασκήσεις σου."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {user?.role === "TEACHER" ? (
                <>
                  <Link
                    href="/classroom"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EDFFB8] hover:bg-[#F5FFD7] text-[#354603] font-extrabold text-xs shadow-sm transition-colors"
                  >
                    <Video className="w-4 h-4" /> Ζωντανή Τάξη
                  </Link>
                  <Link
                    href="/homework"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#D5661B] font-extrabold text-xs shadow-sm hover:bg-[#FFF1E6] transition-colors"
                  >
                    <Plus className="w-4 h-4" /> Νέα Άσκηση
                  </Link>
                  <Link
                    href="/math-lab"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/30 backdrop-blur-sm transition-colors"
                  >
                    <Sigma className="w-4 h-4" /> Πίνακας iPad
                  </Link>
                  <Link
                    href="/calendar"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/30 backdrop-blur-sm transition-colors"
                  >
                    <Calendar className="w-4 h-4" /> Νέο Μάθημα / Meet
                  </Link>
                  <Link
                    href="/resources"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/30 backdrop-blur-sm transition-colors"
                  >
                    <Upload className="w-4 h-4" /> Ανέβασμα Υλικού
                  </Link>
                  <Link
                    href="/announcements"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/30 backdrop-blur-sm transition-colors"
                  >
                    <Megaphone className="w-4 h-4" /> Ανακοίνωση
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/classroom"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EDFFB8] hover:bg-[#F5FFD7] text-[#354603] font-extrabold text-xs shadow-sm transition-colors"
                  >
                    <Video className="w-4 h-4" /> Ζωντανή Τάξη
                  </Link>
                  <Link
                    href="/homework"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#D5661B] font-extrabold text-xs shadow-sm hover:bg-[#FFF1E6] transition-colors"
                  >
                    <FileCheck2 className="w-4 h-4" /> Οι Ασκήσεις μου
                  </Link>
                  <Link
                    href="/math-lab"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EDFFB8] hover:bg-[#F5FFD7] text-[#354603] font-extrabold text-xs shadow-sm transition-colors"
                  >
                    <Sigma className="w-4 h-4" /> Πίνακας &amp; Εργαστήριο
                  </Link>
                  <Link
                    href="/messages"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 hover:bg-white/30 text-white font-bold text-xs border border-white/30 backdrop-blur-sm transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" /> Μήνυμα στον Καθηγητή
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        {loading || !data ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card-aritma p-5 h-28 animate-pulse bg-surface-subtle/60" />
            ))}
          </div>
        ) : data.role === "TEACHER" ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <ColorStatCard
                label="Σημερινά Μαθήματα"
                value={data.stats.todaysLessonsCount}
                icon={Calendar}
                href="/calendar"
                pill="bg-[#FFE3D1] text-[#D5661B]"
                border="border-t-[#D5661B]"
              />
              <ColorStatCard
                label="Προς Διόρθωση"
                value={data.stats.awaitingGradingCount}
                icon={FileCheck2}
                href="/homework"
                pill="bg-[#FFF1E6] text-[#FD9647]"
                border="border-t-[#FD9647]"
              />
              <ColorStatCard
                label="Νέα Μηνύματα"
                value={data.stats.unreadMessages}
                icon={MessageSquare}
                href="/messages"
                pill="bg-[#EDFFB8] text-[#729508]"
                border="border-t-[#729508]"
              />
              <ColorStatCard
                label="Ενεργοί Μαθητές"
                value={data.stats.activeStudents}
                icon={Users}
                href="/students"
                pill="bg-[#F5FFD7] text-[#729508]"
                border="border-t-[#B9DB51]"
              />
            </div>

            {data.pendingRescheduleRequests?.length > 0 && (
              <div className="card-aritma p-4 border-l-4 border-l-[#D5661B] bg-[#FFF1E6] dark:bg-orange-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-[#D5661B] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-ink">
                      {data.pendingRescheduleRequests.length} εκκρεμές αίτημα αλλαγής ώρας
                    </p>
                    <p className="text-xs text-ink-secondary">
                      {data.pendingRescheduleRequests[0].student.name} —{" "}
                      {data.pendingRescheduleRequests[0].event.title}
                    </p>
                  </div>
                </div>
                <Link href="/calendar" className="btn-primary text-xs shrink-0">
                  Έλεγχος στο Ημερολόγιο
                </Link>
              </div>
            )}

            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-ink">Σημερινά &amp; Επόμενα Μαθήματα</h2>
                    <Link href="/calendar" className="text-xs font-bold text-accent hover:underline inline-flex items-center gap-1">
                      Όλο το Ημερολόγιο <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  <div className="space-y-2.5">
                    {[...(data.todaysLessons || []), ...(data.upcomingEvents || [])]
                      .slice(0, 6)
                      .map((ev: any) => (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-border hover:border-accent hover:bg-surface-subtle/60 transition-all"
                        >
                          <Link href={`/lessons?id=${ev.id}`} className="flex items-center gap-3 min-w-0 flex-1">
                            <span
                              className="w-2 h-10 rounded-full shrink-0"
                              style={{ backgroundColor: ev.classGroup?.color || "#D5661B" }}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-ink truncate">{ev.title}</p>
                              <p className="text-xs text-ink-muted truncate">
                                {ev.classGroup?.name || ev.student?.name || "Μάθημα"}
                                {ev.topic ? ` · ${ev.topic}` : ""}
                              </p>
                            </div>
                          </Link>
                          <div className="flex items-center gap-2 shrink-0">
                            <Link
                              href={`/classroom?room=${ev.id}`}
                              className="btn-lime text-[11px] py-1.5 px-3"
                            >
                              <Video className="w-3.5 h-3.5" /> Ζωντανή Τάξη
                            </Link>
                            <div className="text-right">
                              <p className="text-xs font-mono font-bold text-accent">
                                {formatLocalizedTime(ev.startTime, locale)}
                              </p>
                              <p className="text-[11px] text-ink-muted">
                                {formatLocalizedDate(ev.startTime, locale, { month: "short", day: "numeric" })}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </section>

                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-ink">Ασκήσεις προς Διόρθωση</h2>
                    <Link href="/homework" className="text-xs font-bold text-accent hover:underline inline-flex items-center gap-1">
                      Προβολή όλων <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  {data.awaitingGrading?.length === 0 ? (
                    <div className="py-6 text-center text-xs text-ink-muted flex flex-col items-center gap-2">
                      <CheckCircle2 className="w-6 h-6 text-[#729508]" />
                      Όλες οι ασκήσεις έχουν διορθωθεί!
                    </div>
                  ) : (
                    <div className="divide-y divide-border">
                      {data.awaitingGrading.map((sub: any) => (
                        <div key={sub.id} className="py-3 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-8 h-8 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0"
                              style={{ backgroundColor: sub.student.avatarColor }}
                            >
                              {getInitials(sub.student.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-ink truncate">{sub.assignment.title}</p>
                              <p className="text-xs text-ink-muted">{sub.student.name}</p>
                            </div>
                          </div>
                          <Link href={`/homework?id=${sub.assignment.id}`} className="btn-primary text-xs py-1.5 shrink-0">
                            Βαθμολόγηση
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              <div className="space-y-6">
                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-ink">Επίδοση Τμημάτων</h2>
                    <Link href="/classes" className="text-xs font-bold text-accent hover:underline">Τμήματα</Link>
                  </div>
                  <div className="space-y-3">
                    {data.classSummaries?.map((c: any) => (
                      <div key={c.id} className="p-3.5 rounded-xl bg-surface-subtle border border-border">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                            <p className="text-xs font-bold text-ink truncate">{c.name}</p>
                          </div>
                          <span className="font-mono text-xs font-extrabold text-[#729508]">
                            {c.averagePct !== null ? `${c.averagePct}%` : "—"}
                          </span>
                        </div>
                        <div className="mt-2 h-2 rounded-full bg-border overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${c.averagePct ?? 0}%`, backgroundColor: c.color }} />
                        </div>
                        <p className="text-[11px] text-ink-muted mt-1.5">
                          {c.studentCount} μαθητές · {c.assignmentCount} ασκήσεις
                        </p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-ink">Ανακοινώσεις</h2>
                    <Link href="/announcements" className="text-xs font-bold text-accent hover:underline">Όλες</Link>
                  </div>
                  <div className="space-y-2.5">
                    {data.recentAnnouncements?.map((a: any) => (
                      <Link key={a.id} href="/announcements" className="block p-3.5 rounded-xl border border-border hover:border-accent hover:bg-surface-subtle/50 transition-all">
                        <div className="flex items-center gap-1.5">
                          {a.pinned && <Pin className="w-3.5 h-3.5 text-[#D5661B] shrink-0" />}
                          <p className="text-xs font-bold text-ink truncate">{a.title}</p>
                        </div>
                        <p className="text-[11px] text-ink-muted mt-1">
                          {a.targetClass?.name || "Όλοι οι μαθητές"} · {a._count.reads} αναγνώσεις
                        </p>
                      </Link>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </>
        ) : (
          /* STUDENT DASHBOARD */
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <ColorStatCard label="Επόμενα Μαθήματα" value={data.stats.upcomingLessonsCount} icon={Calendar} href="/calendar" pill="bg-[#FFE3D1] text-[#D5661B]" border="border-t-[#D5661B]" />
              <ColorStatCard label="Εκκρεμείς Ασκήσεις" value={data.stats.pendingHomeworkCount} icon={FileCheck2} href="/homework" pill="bg-[#FFF1E6] text-[#FD9647]" border="border-t-[#FD9647]" />
              <ColorStatCard label="Μέσος Όρος" value={data.stats.averageGradePct !== null ? `${data.stats.averageGradePct}%` : "—"} icon={BookOpen} href="/progress" pill="bg-[#EDFFB8] text-[#729508]" border="border-t-[#729508]" />
              <ColorStatCard label="Παρουσίες" value={`${data.stats.attendanceRate}%`} icon={Clock} href="/progress" pill="bg-[#F5FFD7] text-[#729508]" border="border-t-[#B9DB51]" />
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-ink">Ασκήσεις που εκκρεμούν</h2>
                    <Link href="/homework" className="text-xs font-bold text-accent hover:underline inline-flex items-center gap-1">
                      Όλες οι Ασκήσεις <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                  {data.pendingAssignments?.length === 0 ? (
                    <div className="py-6 text-center text-xs text-ink-muted">
                      Μπράβο! Δεν έχεις εκκρεμείς ασκήσεις αυτή τη στιγμή.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.pendingAssignments.map((a: any) => (
                        <Link key={a.id} href={`/homework?id=${a.id}`} className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border hover:border-accent hover:bg-surface-subtle/50 transition-all">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink truncate">{a.title}</p>
                            <p className="text-xs text-ink-muted mt-0.5">
                              {a.className} · Προθεσμία {formatLocalizedDate(a.dueDate, locale, { month: "short", day: "numeric" })}
                            </p>
                          </div>
                          <span className={cn("text-[11px] font-bold px-3 py-1 rounded-full border shrink-0", getStatusStyle(a.status))}>
                            {(dict.status as Record<string, string>)[a.status] || a.status}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-ink">Επόμενα Μαθήματα</h2>
                    <Link href="/calendar" className="text-xs font-bold text-accent hover:underline">Ημερολόγιο</Link>
                  </div>
                  <div className="space-y-2.5">
                    {data.upcomingLessons?.map((ev: any) => (
                      <div key={ev.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-border hover:border-accent transition-all">
                        <Link href={`/lessons?id=${ev.id}`} className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-ink truncate">{ev.title}</p>
                          <p className="text-xs text-ink-muted truncate">
                            {ev.classGroup?.name || "Ιδιαίτερο Μάθημα"}
                            {ev.location ? ` · ${ev.location}` : ""}
                          </p>
                        </Link>
                        <div className="flex items-center gap-2 shrink-0">
                          <Link href={`/classroom?room=${ev.id}`} className="btn-lime text-[11px] py-1.5 px-3">
                            <Video className="w-3.5 h-3.5" /> Ζωντανή Τάξη
                          </Link>
                          <div className="text-right">
                            <p className="text-xs font-mono font-bold text-accent">{formatLocalizedTime(ev.startTime, locale)}</p>
                            <p className="text-[11px] text-ink-muted">
                              {formatLocalizedDate(ev.startTime, locale, { weekday: "short", day: "numeric", month: "short" })}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-base font-bold text-ink">Πρόσφατοι Βαθμοί &amp; Σχόλια</h2>
                    <Link href="/progress" className="text-xs font-bold text-accent hover:underline">Πρόοδος</Link>
                  </div>
                  <div className="space-y-3">
                    {data.latestGrades?.map((g: any) => (
                      <div key={g.id} className="p-4 rounded-xl bg-surface-subtle border border-border">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-ink">{g.title}</p>
                          <span className="font-mono text-sm font-extrabold px-2.5 py-0.5 rounded-full bg-[#EDFFB8] text-[#567004]">
                            {g.grade} / {g.maxMarks}
                          </span>
                        </div>
                        {g.feedback && <p className="text-xs text-ink-secondary mt-2 leading-relaxed">«{g.feedback}»</p>}
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="space-y-6">
                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-ink">Ανακοινώσεις</h2>
                    <Link href="/announcements" className="text-xs font-bold text-accent hover:underline">Όλες</Link>
                  </div>
                  <div className="space-y-2.5">
                    {data.recentAnnouncements?.map((a: any) => (
                      <Link key={a.id} href="/announcements" className="block p-3 rounded-xl border border-border hover:border-accent">
                        <p className="text-xs font-bold text-ink line-clamp-2">{a.title}</p>
                        <p className="text-[11px] text-ink-muted mt-1">{formatLocalizedDate(a.publishAt, locale)}</p>
                      </Link>
                    ))}
                  </div>
                </section>

                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-ink flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-[#729508]" /> Οι Στόχοι μου
                    </h2>
                    <Link href="/progress" className="text-xs font-bold text-accent hover:underline">Επεξεργασία</Link>
                  </div>
                  <div className="space-y-3">
                    {data.goals?.map((goal: any) => (
                      <div key={goal.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-ink truncate pr-2">{goal.title}</span>
                          <span className="font-mono font-bold text-[#729508]">{goal.progressPct}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-[#D5661B] to-[#98BE18] rounded-full" style={{ width: `${goal.progressPct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="card-aritma p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-bold text-ink flex items-center gap-1.5">
                      <FolderOpen className="w-4 h-4 text-[#D5661B]" /> Πρόσφατο Υλικό
                    </h2>
                    <Link href="/resources" className="text-xs font-bold text-accent hover:underline">Βιβλιοθήκη</Link>
                  </div>
                  <div className="space-y-2">
                    {data.recentResources?.map((r: any) => (
                      <Link key={r.id} href="/resources" className="flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-surface-subtle text-xs">
                        <span className="truncate font-bold text-ink">{r.title}</span>
                        <span className="text-[10px] font-bold text-[#729508] shrink-0">Προβολή</span>
                      </Link>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function ColorStatCard({
  label,
  value,
  icon: Icon,
  href,
  pill,
  border,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  href: string;
  pill: string;
  border: string;
}) {
  return (
    <Link href={href} className={cn("card-aritma card-interactive p-5 border-t-4", border)}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-ink-secondary">{label}</span>
        <span className={cn("w-9 h-9 rounded-xl flex items-center justify-center", pill)}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className="text-3xl font-extrabold font-mono tracking-tight text-ink mt-2.5">{value}</p>
    </Link>
  );
}
