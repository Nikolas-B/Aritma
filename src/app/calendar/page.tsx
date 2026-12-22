"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Download,
  Search,
  Clock,
  MapPin,
  Video,
  Repeat,
  AlertTriangle,
  Check,
  X,
  Trash2,
  Calendar as CalendarIcon,
  Edit3,
  ExternalLink,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatLocalizedDate, formatLocalizedTime } from "@/lib/i18n";
import { cn, getEventTypeColor, getStatusStyle } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
type ViewMode = "month" | "week" | "day" | "agenda";

const EVENT_TYPES = [
  { value: "ALL", label: "Όλες οι κατηγορίες" },
  { value: "INDIVIDUAL_LESSON", label: "Ιδιαίτερο Μάθημα" },
  { value: "GROUP_LESSON", label: "Ομαδικό Μάθημα" },
  { value: "EXAM", label: "Διαγώνισμα / Τεστ" },
  { value: "HOMEWORK_DEADLINE", label: "Προθεσμία Άσκησης" },
  { value: "MEETING", label: "Συνάντηση" },
  { value: "HOLIDAY", label: "Αργία / Κενό" },
  { value: "CUSTOM", label: "Άλλο" },
];

const VIEW_LABELS: Record<ViewMode, string> = {
  month: "Μήνας",
  week: "Εβδομάδα",
  day: "Ημέρα",
  agenda: "Λίστα",
};

export default function CalendarPage() {
  const { user, locale, toast, subscribeRealtime } = useApp();
  const isTeacher = user?.role === "TEACHER";

  const [view, setView] = useState<ViewMode>("month");
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [events, setEvents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [searchQ, setSearchQ] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [dragEventId, setDragEventId] = useState<string | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<{
    message: string;
    retryAction: () => Promise<void>;
  } | null>(null);

  const [form, setForm] = useState({
    title: "",
    type: "GROUP_LESSON",
    date: new Date().toISOString().slice(0, 10),
    startHour: "17:00",
    endHour: "18:30",
    recurrenceRule: "NONE",
    classId: "",
    studentId: "",
    topic: "",
    location: "",
    meetingUrl: "",
    description: "",
    privateTeacherNotes: "",
    reminderMinutes: 30,
  });

  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleForm, setRescheduleForm] = useState({
    requestType: "RESCHEDULE",
    proposedDate: "",
    proposedTime: "17:00",
    reason: "",
  });

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (typeFilter !== "ALL") params.set("type", typeFilter);
    if (searchQ.trim()) params.set("q", searchQ.trim());

    const [evRes, clsRes] = await Promise.all([
      fetch(`/api/calendar?${params.toString()}`, { cache: "no-store" }),
      fetch("/api/classes", { cache: "no-store" }),
    ]);
    if (evRes.ok) setEvents((await evRes.json()).events || []);
    if (clsRes.ok) setClasses((await clsRes.json()).classes || []);
    if (isTeacher) {
      const stRes = await fetch("/api/students", { cache: "no-store" });
      if (stRes.ok) setStudents((await stRes.json()).students || []);
    }
  }, [typeFilter, searchQ, isTeacher]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  useEffect(() => {
    return subscribeRealtime((ev) => {
      if (ev.type === "calendar:updated") loadData();
    });
  }, [subscribeRealtime, loadData]);

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (view === "month") next.setMonth(next.getMonth() + dir);
    else if (view === "week") next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursorDate(next);
  };

  const handleCreateEvent = async (allowConflictOverride = false) => {
    const startTime = new Date(`${form.date}T${form.startHour}:00`).toISOString();
    const endTime = new Date(`${form.date}T${form.endHour}:00`).toISOString();

    const res = await fetch("/api/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        type: form.type,
        startTime,
        endTime,
        recurrenceRule: form.recurrenceRule,
        classId: form.classId || null,
        studentId: form.studentId || null,
        topic: form.topic,
        location: form.location,
        meetingUrl: form.meetingUrl,
        description: form.description,
        privateTeacherNotes: form.privateTeacherNotes,
        reminderMinutes: Number(form.reminderMinutes),
        allowConflictOverride,
      }),
    });
    const data = await res.json();
    if (res.status === 409 && data.code === "CONFLICT") {
      setConflictPrompt({
        message: data.error,
        retryAction: async () => {
          setConflictPrompt(null);
          await handleCreateEvent(true);
        },
      });
      return;
    }
    if (!res.ok) {
      toast({ title: data.error || "Δεν αποθηκεύτηκε το μάθημα", variant: "error" });
      return;
    }
    toast({ title: "Το μάθημα προστέθηκε στο ημερολόγιο!", variant: "success" });
    setShowCreate(false);
    setForm((f) => ({ ...f, title: "", topic: "", description: "", privateTeacherNotes: "" }));
    loadData();
  };

  const handleDropOnDay = async (targetDate: Date, allowConflictOverride = false, overrideId?: string) => {
    const id = overrideId || dragEventId;
    if (!isTeacher || !id) return;
    const ev = events.find((e) => e.id === id);
    if (!ev) return;

    const origStart = new Date(ev.startTime);
    const origEnd = new Date(ev.endTime);
    const duration = origEnd.getTime() - origStart.getTime();
    const newStart = new Date(targetDate);
    newStart.setHours(origStart.getHours(), origStart.getMinutes(), 0, 0);
    const newEnd = new Date(newStart.getTime() + duration);

    const res = await fetch(`/api/calendar/${ev.sourceEventId || ev.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startTime: newStart.toISOString(),
        endTime: newEnd.toISOString(),
        allowConflictOverride,
      }),
    });
    const data = await res.json();
    if (res.status === 409 && data.code === "CONFLICT") {
      setConflictPrompt({
        message: data.error,
        retryAction: async () => {
          setConflictPrompt(null);
          await handleDropOnDay(targetDate, true, id);
        },
      });
      return;
    }
    if (res.ok) {
      toast({ title: `Μεταφέρθηκε: «${ev.title}»`, variant: "success" });
      loadData();
    }
    setDragEventId(null);
  };

  const handleDeleteEvent = async (id: string) => {
    const res = await fetch(`/api/calendar/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Διαγράφηκε από το ημερολόγιο" });
      setSelectedEvent(null);
      loadData();
    }
  };

  const handleSaveEditedEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent) return;
    const startTime = new Date(`${editingEvent.date}T${editingEvent.startHour}:00`).toISOString();
    const endTime = new Date(`${editingEvent.date}T${editingEvent.endHour}:00`).toISOString();
    const res = await fetch(`/api/calendar/${editingEvent.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editingEvent.title,
        type: editingEvent.type,
        startTime,
        endTime,
        topic: editingEvent.topic,
        location: editingEvent.location,
        meetingUrl: editingEvent.meetingUrl,
        description: editingEvent.description,
        privateTeacherNotes: editingEvent.privateTeacherNotes,
        status: editingEvent.status,
        allowConflictOverride: true,
      }),
    });
    if (res.ok) {
      toast({ title: "Το μάθημα ενημερώθηκε επιτυχώς!", variant: "success" });
      setEditingEvent(null);
      setSelectedEvent(null);
      loadData();
    } else {
      toast({ title: "Αποτυχία ενημέρωσης", variant: "error" });
    }
  };

  const handleSubmitRescheduleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    const proposedStart =
      rescheduleForm.requestType === "RESCHEDULE" && rescheduleForm.proposedDate
        ? new Date(`${rescheduleForm.proposedDate}T${rescheduleForm.proposedTime}:00`).toISOString()
        : null;
    const res = await fetch(
      `/api/calendar/${selectedEvent.sourceEventId || selectedEvent.id}/reschedule-request`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: rescheduleForm.requestType,
          proposedStart,
          reason: rescheduleForm.reason,
        }),
      }
    );
    const d = await res.json();
    if (!res.ok) {
      toast({ title: d.error || "Αποτυχία αποστολής αιτήματος", variant: "error" });
      return;
    }
    toast({ title: "Το αίτημα στάλθηκε στον καθηγητή!", variant: "success" });
    setRescheduleOpen(false);
    setRescheduleForm({ requestType: "RESCHEDULE", proposedDate: "", proposedTime: "17:00", reason: "" });
    loadData();
  };

  const handleResolveRequest = async (requestId: string, status: "APPROVED" | "DECLINED") => {
    const res = await fetch(`/api/calendar/${requestId}/reschedule-request`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast({
        title: status === "APPROVED" ? "Το αίτημα εγκρίθηκε!" : "Το αίτημα απορρίφθηκε",
        variant: "success",
      });
      setSelectedEvent(null);
      loadData();
    }
  };

  const monthDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 42 }, (_, idx) => {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + idx);
      return d;
    });
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const d = new Date(cursorDate);
    const offset = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - offset);
    return Array.from({ length: 7 }, (_, i) => {
      const day = new Date(d);
      day.setDate(d.getDate() + i);
      return day;
    });
  }, [cursorDate]);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const today = new Date();

  const pendingRequests = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const ev of events) {
      for (const req of ev.rescheduleRequests || []) {
        if (req.status === "PENDING" && !seen.has(req.id)) {
          seen.add(req.id);
          list.push({ ...req, eventTitle: ev.title, eventStart: ev.startTime });
        }
      }
    }
    return list;
  }, [events]);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">
              Ημερολόγιο &amp; Πρόγραμμα
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              {isTeacher
                ? "Σύρε οποιοδήποτε μάθημα σε άλλη μέρα για εύκολη αλλαγή ημερομηνίας."
                : "Δες τα μαθήματα και τις προθεσμίες σου ή ζήτησε αλλαγή ώρας."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a href="/api/calendar/ics" className="btn-secondary text-xs">
              <Download className="w-3.5 h-3.5" /> Εξαγωγή .ICS
            </a>
            {isTeacher && (
              <button onClick={() => setShowCreate(true)} className="btn-primary text-xs">
                <Plus className="w-4 h-4" /> Νέο Μάθημα / Εκδήλωση
              </button>
            )}
          </div>
        </div>

        {isTeacher && pendingRequests.length > 0 && (
          <div className="card-aritma p-4 space-y-2.5 border-l-4 border-l-amber-500 bg-amber-50/70 dark:bg-amber-500/10">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Εκκρεμή Αιτήματα Μαθητών ({pendingRequests.length})
            </p>
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-surface border border-border"
              >
                <div className="text-xs">
                  <p className="font-bold text-ink">
                    {req.student?.name} · {req.requestType === "CANCEL" ? "Ακύρωση" : "Αλλαγή Ώρας"} — {req.eventTitle}
                  </p>
                  <p className="text-ink-secondary mt-0.5">«{req.reason}»</p>
                  {req.proposedStart && (
                    <p className="text-accent font-mono font-semibold mt-1">
                      Προτεινόμενη ώρα:{" "}
                      {formatLocalizedDate(req.proposedStart, locale, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleResolveRequest(req.id, "APPROVED")}
                    className="btn-primary text-xs py-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> Έγκριση
                  </button>
                  <button
                    onClick={() => handleResolveRequest(req.id, "DECLINED")}
                    className="btn-secondary text-xs py-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> Απόρριψη
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Toolbar */}
        <div className="card-aritma p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate(-1)} className="btn-secondary p-2" aria-label="Προηγούμενο">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => setCursorDate(new Date())} className="btn-secondary text-xs px-3 py-1.5">
              Σήμερα
            </button>
            <button onClick={() => navigate(1)} className="btn-secondary p-2" aria-label="Επόμενο">
              <ChevronRight className="w-4 h-4" />
            </button>
            <h2 className="text-sm font-bold text-ink ml-2 capitalize">
              {formatLocalizedDate(cursorDate, locale, {
                month: "long",
                year: "numeric",
                ...(view === "day" ? { day: "numeric", weekday: "short" } : {}),
              })}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Αναζήτηση..."
                className="input-aritma pl-8 py-1.5 text-xs w-36"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-aritma py-1.5 text-xs"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-border p-1 bg-surface-subtle">
              {(["month", "week", "day", "agenda"] as ViewMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setView(m)}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-colors",
                    view === m ? "bg-accent text-white shadow-sm" : "text-ink-secondary hover:text-ink"
                  )}
                >
                  {VIEW_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Month Grid */}
        {view === "month" && (
          <div className="card-aritma overflow-hidden">
            <div className="grid grid-cols-7 border-b border-border bg-surface-subtle">
              {["Δευ", "Τρί", "Τετ", "Πέμ", "Παρ", "Σάβ", "Κυρ"].map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-ink-secondary"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-border">
              {monthDays.map((day, idx) => {
                const isToday = sameDay(day, today);
                const isCurrentMonth = day.getMonth() === cursorDate.getMonth();
                const dayEvents = events.filter((e) => sameDay(new Date(e.startTime), day));

                return (
                  <div
                    key={idx}
                    onDragOver={(e) => isTeacher && e.preventDefault()}
                    onDrop={() => handleDropOnDay(day)}
                    className={cn(
                      "min-h-[112px] p-2 transition-colors",
                      !isCurrentMonth && "bg-surface-subtle/40 text-ink-muted",
                      isToday && "bg-accent-soft/45"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={cn(
                          "text-xs font-mono w-6 h-6 rounded-full flex items-center justify-center font-bold",
                          isToday ? "bg-accent text-white shadow-sm" : "text-ink-secondary"
                        )}
                      >
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          draggable={isTeacher && !ev.isRecurrenceInstance}
                          onDragStart={() => setDragEventId(ev.id)}
                          onClick={() => setSelectedEvent(ev)}
                          className="w-full text-left px-2 py-1 rounded-md text-[11px] font-semibold truncate flex items-center gap-1.5 hover:brightness-95 transition-all"
                          style={{
                            backgroundColor: `${getEventTypeColor(ev.type)}20`,
                            color: getEventTypeColor(ev.type),
                            borderLeft: `3px solid ${getEventTypeColor(ev.type)}`,
                          }}
                        >
                          <span className="font-mono text-[10px] shrink-0">
                            {ev.allDay ? "Όλη μέρα" : formatLocalizedTime(ev.startTime, locale)}
                          </span>
                          <span className="truncate">{ev.title}</span>
                        </button>
                      ))}
                      {dayEvents.length > 3 && (
                        <p className="text-[10px] font-semibold text-accent pl-1">
                          +{dayEvents.length - 3} ακόμα
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Week Grid */}
        {view === "week" && (
          <div className="card-aritma overflow-x-auto">
            <div className="grid grid-cols-7 min-w-[780px] divide-x divide-border">
              {weekDays.map((day, idx) => {
                const isToday = sameDay(day, today);
                const dayEvents = events.filter((e) => sameDay(new Date(e.startTime), day));
                return (
                  <div
                    key={idx}
                    onDragOver={(e) => isTeacher && e.preventDefault()}
                    onDrop={() => handleDropOnDay(day)}
                    className="min-h-[420px] flex flex-col"
                  >
                    <div className={cn("p-3 border-b border-border text-center", isToday && "bg-accent-soft")}>
                      <p className="text-[11px] font-bold uppercase text-ink-muted">
                        {formatLocalizedDate(day, locale, { weekday: "short" })}
                      </p>
                      <p className={cn("text-sm font-mono font-bold mt-0.5", isToday ? "text-accent" : "text-ink")}>
                        {day.getDate()}
                      </p>
                    </div>
                    <div className="p-2 space-y-2 flex-1">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          draggable={isTeacher && !ev.isRecurrenceInstance}
                          onDragStart={() => setDragEventId(ev.id)}
                          onClick={() => setSelectedEvent(ev)}
                          className="w-full text-left p-2.5 rounded-xl text-xs border transition-all hover:shadow-sm"
                          style={{
                            backgroundColor: `${getEventTypeColor(ev.type)}16`,
                            borderColor: `${getEventTypeColor(ev.type)}45`,
                          }}
                        >
                          <p className="font-mono text-[10px] font-bold" style={{ color: getEventTypeColor(ev.type) }}>
                            {formatLocalizedTime(ev.startTime, locale)} – {formatLocalizedTime(ev.endTime, locale)}
                          </p>
                          <p className="font-bold text-ink mt-0.5 line-clamp-2">{ev.title}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Day / Agenda List */}
        {(view === "day" || view === "agenda") && (
          <div className="card-aritma divide-y divide-border">
            {(view === "day"
              ? events.filter((e) => sameDay(new Date(e.startTime), cursorDate))
              : events.filter((e) => new Date(e.startTime) >= new Date(Date.now() - 86400_000))
            ).map((ev) => (
              <div
                key={ev.id}
                onClick={() => setSelectedEvent(ev)}
                className="p-4 hover:bg-surface-subtle cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <span
                    className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: getEventTypeColor(ev.type) }}
                  />
                  <div>
                    <p className="text-sm font-bold text-ink">{ev.title}</p>
                    <p className="text-xs text-ink-secondary mt-0.5">
                      {ev.classGroup?.name || ev.student?.name || "Μάθημα"}
                      {ev.topic ? ` · ${ev.topic}` : ""}
                      {ev.location ? ` · ${ev.location}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-xs font-mono font-bold text-ink">
                      {formatLocalizedDate(ev.startTime, locale, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                    <p className="text-[11px] font-mono text-ink-muted">
                      {formatLocalizedTime(ev.startTime, locale)} – {formatLocalizedTime(ev.endTime, locale)}
                    </p>
                  </div>
                  <span className={cn("text-[11px] font-semibold px-2.5 py-0.5 rounded-full border", getStatusStyle(ev.status))}>
                    {ev.status === "COMPLETED" ? "Ολοκληρώθηκε" : ev.status === "CANCELLED" ? "Ακυρώθηκε" : ev.status === "RESCHEDULE_REQUESTED" ? "Αίτημα Αλλαγής" : "Προγραμματισμένο"}
                  </span>
                </div>
              </div>
            ))}
            {(view === "day"
              ? events.filter((e) => sameDay(new Date(e.startTime), cursorDate))
              : events
            ).length === 0 && (
              <div className="p-10 text-center text-xs text-ink-muted">
                <CalendarIcon className="w-6 h-6 mx-auto mb-2 opacity-50" />
                Δεν υπάρχουν προγραμματισμένα μαθήματα εδώ.
              </div>
            )}
          </div>
        )}

        {/* Event Detail Modal */}
        {selectedEvent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="fixed inset-0 bg-black/45"
              onClick={() => {
                setSelectedEvent(null);
                setRescheduleOpen(false);
              }}
            />
            <div className="relative z-10 w-full max-w-lg card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span
                    className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-1.5"
                    style={{
                      backgroundColor: `${getEventTypeColor(selectedEvent.type)}20`,
                      color: getEventTypeColor(selectedEvent.type),
                    }}
                  >
                    {EVENT_TYPES.find((t) => t.value === selectedEvent.type)?.label || selectedEvent.type}
                  </span>
                  <h3 className="text-lg font-bold text-ink">{selectedEvent.title}</h3>
                </div>
                <button
                  onClick={() => {
                    setSelectedEvent(null);
                    setRescheduleOpen(false);
                  }}
                  className="btn-ghost p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs text-ink-secondary">
                <p className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-accent" />
                  {formatLocalizedDate(selectedEvent.startTime, locale, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}{" "}
                  · {formatLocalizedTime(selectedEvent.startTime, locale)} –{" "}
                  {formatLocalizedTime(selectedEvent.endTime, locale)}
                </p>
                {selectedEvent.recurrenceRule && selectedEvent.recurrenceRule !== "NONE" && (
                  <p className="flex items-center gap-2">
                    <Repeat className="w-3.5 h-3.5 text-accent" /> Επαναλαμβανόμενο ({selectedEvent.recurrenceRule === "WEEKLY" ? "Εβδομαδιαίο" : selectedEvent.recurrenceRule === "DAILY" ? "Καθημερινό" : "Κάθε 2 εβδομάδες"})
                  </p>
                )}
                {selectedEvent.location && (
                  <p className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-accent" /> {selectedEvent.location}
                  </p>
                )}
                {selectedEvent.meetingUrl && (
                  <div className="pt-1">
                    <a
                      href={selectedEvent.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-lime text-xs py-2 px-3.5"
                    >
                      <Video className="w-4 h-4" /> Είσοδος στη Βιντεοκλήση (Google Meet / Zoom)
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>

              {selectedEvent.description && (
                <p className="text-xs text-ink-secondary leading-relaxed p-3.5 rounded-xl bg-surface-subtle">
                  {selectedEvent.description}
                </p>
              )}

              {isTeacher && selectedEvent.privateTeacherNotes && (
                <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-500/10 text-xs">
                  <p className="font-bold text-amber-700 dark:text-amber-300 mb-1">
                    Ιδιωτικές σημειώσεις καθηγητή
                  </p>
                  <p className="text-ink-secondary">{selectedEvent.privateTeacherNotes}</p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/classroom?room=${selectedEvent.sourceEventId || selectedEvent.id}`}
                    className="btn-lime text-xs"
                  >
                    <Video className="w-3.5 h-3.5" /> Ζωντανή Τάξη
                  </Link>
                  <Link
                    href={`/lessons?id=${selectedEvent.sourceEventId || selectedEvent.id}`}
                    className="btn-primary text-xs"
                  >
                    Σελίδα Μαθήματος
                  </Link>
                </div>

                {isTeacher ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        const s = new Date(selectedEvent.startTime);
                        const e = new Date(selectedEvent.endTime);
                        const pad = (n: number) => String(n).padStart(2, "0");
                        setEditingEvent({
                          id: selectedEvent.sourceEventId || selectedEvent.id,
                          title: selectedEvent.title,
                          type: selectedEvent.type,
                          date: `${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`,
                          startHour: `${pad(s.getHours())}:${pad(s.getMinutes())}`,
                          endHour: `${pad(e.getHours())}:${pad(e.getMinutes())}`,
                          topic: selectedEvent.topic || "",
                          location: selectedEvent.location || "",
                          meetingUrl: selectedEvent.meetingUrl || "",
                          description: selectedEvent.description || "",
                          privateTeacherNotes: selectedEvent.privateTeacherNotes || "",
                          status: selectedEvent.status || "SCHEDULED",
                        });
                      }}
                      className="btn-secondary text-xs"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Επεξεργασία
                    </button>
                    <button
                      onClick={() => handleDeleteEvent(selectedEvent.sourceEventId || selectedEvent.id)}
                      className="btn-ghost text-xs text-danger hover:bg-danger-soft"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Διαγραφή
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setRescheduleOpen((v) => !v)} className="btn-secondary text-xs">
                    Αίτημα Αλλαγής Ώρας / Ακύρωσης
                  </button>
                )}
              </div>

              {!isTeacher && rescheduleOpen && (
                <form onSubmit={handleSubmitRescheduleRequest} className="space-y-3 pt-3 border-t border-border">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={rescheduleForm.requestType}
                      onChange={(e) => setRescheduleForm({ ...rescheduleForm, requestType: e.target.value })}
                      className="input-aritma text-xs"
                    >
                      <option value="RESCHEDULE">Αλλαγή ημέρας / ώρας</option>
                      <option value="CANCEL">Ακύρωση μαθήματος</option>
                    </select>
                    {rescheduleForm.requestType === "RESCHEDULE" && (
                      <input
                        type="date"
                        required
                        value={rescheduleForm.proposedDate}
                        onChange={(e) => setRescheduleForm({ ...rescheduleForm, proposedDate: e.target.value })}
                        className="input-aritma text-xs"
                      />
                    )}
                  </div>
                  {rescheduleForm.requestType === "RESCHEDULE" && (
                    <input
                      type="time"
                      value={rescheduleForm.proposedTime}
                      onChange={(e) => setRescheduleForm({ ...rescheduleForm, proposedTime: e.target.value })}
                      className="input-aritma text-xs w-full"
                    />
                  )}
                  <textarea
                    required
                    rows={2}
                    value={rescheduleForm.reason}
                    onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
                    placeholder="Γράψε σύντομα τον λόγο..."
                    className="input-aritma text-xs w-full"
                  />
                  <button type="submit" className="btn-primary text-xs w-full">
                    Αποστολή Αιτήματος
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Create Event Modal */}
        {showCreate && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setShowCreate(false)} />
            <div className="relative z-10 w-full max-w-lg card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Νέο Μάθημα ή Εκδήλωση</h3>
                <button onClick={() => setShowCreate(false)} className="btn-ghost p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block mb-1 font-semibold text-ink-secondary">Τίτλος</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="π.χ. Ολοκληρώματα — Επανάληψη"
                    className="input-aritma w-full"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Κατηγορία</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="input-aritma w-full"
                  >
                    {EVENT_TYPES.filter((t) => t.value !== "ALL").map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Επανάληψη</label>
                  <select
                    value={form.recurrenceRule}
                    onChange={(e) => setForm({ ...form, recurrenceRule: e.target.value })}
                    className="input-aritma w-full"
                  >
                    <option value="NONE">Μία φορά</option>
                    <option value="DAILY">Καθημερινά</option>
                    <option value="WEEKLY">Κάθε εβδομάδα</option>
                    <option value="BIWEEKLY">Κάθε 2 εβδομάδες</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Ημερομηνία</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="input-aritma w-full"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block mb-1 font-semibold text-ink-secondary">Έναρξη</label>
                    <input
                      type="time"
                      value={form.startHour}
                      onChange={(e) => setForm({ ...form, startHour: e.target.value })}
                      className="input-aritma w-full"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 font-semibold text-ink-secondary">Λήξη</label>
                    <input
                      type="time"
                      value={form.endHour}
                      onChange={(e) => setForm({ ...form, endHour: e.target.value })}
                      className="input-aritma w-full"
                    />
                  </div>
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Τμήμα</label>
                  <select
                    value={form.classId}
                    onChange={(e) => setForm({ ...form, classId: e.target.value })}
                    className="input-aritma w-full"
                  >
                    <option value="">Κανένα</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Ή Μαθητής</label>
                  <select
                    value={form.studentId}
                    onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                    className="input-aritma w-full"
                  >
                    <option value="">Κανένας</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Ενότητα</label>
                  <input
                    value={form.topic}
                    onChange={(e) => setForm({ ...form, topic: e.target.value })}
                    placeholder="π.χ. Ανάλυση"
                    className="input-aritma w-full"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Αίθουσα / Online</label>
                  <input
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    placeholder="Αίθουσα Α ή Online"
                    className="input-aritma w-full"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-ink-secondary">
                      Σύνδεσμος Βιντεοκλήσης (Google Meet / Zoom / Teams)
                    </label>
                    <a
                      href="https://meet.google.com/new"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-[#729508] hover:underline inline-flex items-center gap-1"
                    >
                      <Video className="w-3 h-3" /> Δημιουργία νέου Google Meet
                    </a>
                  </div>
                  <input
                    type="url"
                    value={form.meetingUrl}
                    onChange={(e) => setForm({ ...form, meetingUrl: e.target.value })}
                    placeholder="https://meet.google.com/xxx-yyyy-zzz"
                    className="input-aritma w-full"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block mb-1 font-semibold text-ink-secondary">Περιγραφή</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="input-aritma w-full"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setShowCreate(false)} className="btn-secondary text-xs">
                  Ακύρωση
                </button>
                <button onClick={() => handleCreateEvent(false)} className="btn-primary text-xs">
                  Αποθήκευση
                </button>
              </div>
            </div>
          </div>
        )}

        {editingEvent && isTeacher && (
          <div className="fixed inset-0 z-[55] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setEditingEvent(null)} />
            <form
              onSubmit={handleSaveEditedEvent}
              className="relative z-10 w-full max-w-lg card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Επεξεργασία Μαθήματος</h3>
                <button type="button" onClick={() => setEditingEvent(null)} className="btn-ghost p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block mb-1 font-semibold text-ink-secondary">Τίτλος</label>
                  <input required value={editingEvent.title} onChange={(e) => setEditingEvent({ ...editingEvent, title: e.target.value })} className="input-aritma w-full" />
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Ημερομηνία</label>
                  <input type="date" value={editingEvent.date} onChange={(e) => setEditingEvent({ ...editingEvent, date: e.target.value })} className="input-aritma w-full" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block mb-1 font-semibold text-ink-secondary">Έναρξη</label>
                    <input type="time" value={editingEvent.startHour} onChange={(e) => setEditingEvent({ ...editingEvent, startHour: e.target.value })} className="input-aritma w-full" />
                  </div>
                  <div>
                    <label className="block mb-1 font-semibold text-ink-secondary">Λήξη</label>
                    <input type="time" value={editingEvent.endHour} onChange={(e) => setEditingEvent({ ...editingEvent, endHour: e.target.value })} className="input-aritma w-full" />
                  </div>
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Ενότητα</label>
                  <input value={editingEvent.topic} onChange={(e) => setEditingEvent({ ...editingEvent, topic: e.target.value })} className="input-aritma w-full" />
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Κατάσταση</label>
                  <select value={editingEvent.status} onChange={(e) => setEditingEvent({ ...editingEvent, status: e.target.value })} className="input-aritma w-full">
                    <option value="SCHEDULED">Προγραμματισμένο</option>
                    <option value="COMPLETED">Ολοκληρώθηκε</option>
                    <option value="CANCELLED">Ακυρώθηκε</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-ink-secondary">Σύνδεσμος Google Meet / Zoom</label>
                    <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" className="text-[11px] font-bold text-[#729508] hover:underline inline-flex items-center gap-1">
                      <Video className="w-3 h-3" /> Νέο Google Meet
                    </a>
                  </div>
                  <input type="url" value={editingEvent.meetingUrl} onChange={(e) => setEditingEvent({ ...editingEvent, meetingUrl: e.target.value })} placeholder="https://meet.google.com/..." className="input-aritma w-full" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block mb-1 font-semibold text-ink-secondary">Αίθουσα / Τοποθεσία</label>
                  <input value={editingEvent.location} onChange={(e) => setEditingEvent({ ...editingEvent, location: e.target.value })} className="input-aritma w-full" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block mb-1 font-semibold text-ink-secondary">Περιγραφή</label>
                  <textarea rows={2} value={editingEvent.description} onChange={(e) => setEditingEvent({ ...editingEvent, description: e.target.value })} className="input-aritma w-full" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block mb-1 font-semibold text-ink-secondary">Ιδιωτικές Σημειώσεις Καθηγητή</label>
                  <textarea rows={2} value={editingEvent.privateTeacherNotes} onChange={(e) => setEditingEvent({ ...editingEvent, privateTeacherNotes: e.target.value })} className="input-aritma w-full" />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingEvent(null)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Αποθήκευση Αλλαγών</button>
              </div>
            </form>
          </div>
        )}

        {conflictPrompt && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setConflictPrompt(null)} />
            <div className="relative z-10 max-w-md w-full card-aritma p-6 shadow-elevated space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-ink">Υπάρχει επικάλυψη ωρών!</h4>
                  <p className="text-xs text-ink-secondary mt-1">{conflictPrompt.message}</p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setConflictPrompt(null)} className="btn-secondary text-xs">
                  Ακύρωση
                </button>
                <button onClick={conflictPrompt.retryAction} className="btn-primary text-xs">
                  Αποθήκευση παρόλα αυτά
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
