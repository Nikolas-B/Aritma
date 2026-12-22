"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  NotebookPen,
  Plus,
  Save,
  Send,
  Trash2,
  CheckCircle2,
  HelpCircle,
  Users,
  FileCheck2,
  Edit3,
  Video,
  ExternalLink,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { formatLocalizedDate, formatLocalizedTime } from "@/lib/i18n";
import { cn, getStatusStyle } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function LessonsPage() {
  const { user, locale, toast } = useApp();
  const isTeacher = user?.role === "TEACHER";

  const [tab, setTab] = useState<"lessons" | "notebooks">("lessons");
  const [lessons, setLessons] = useState<any[]>([]);
  const [selectedLesson, setSelectedLesson] = useState<any>(null);
  const [editingNotes, setEditingNotes] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [descDraft, setDescDraft] = useState("");
  const [meetingUrlDraft, setMeetingUrlDraft] = useState("");
  const [objectivesDraft, setObjectivesDraft] = useState("");
  const [sharedNotesDraft, setSharedNotesDraft] = useState("");
  const [privateNotesDraft, setPrivateNotesDraft] = useState("");
  const [examplesDraft, setExamplesDraft] = useState<Array<{ title: string; problem: string; solution: string }>>([]);
  const [questionInput, setQuestionInput] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [pages, setPages] = useState<any[]>([]);
  const [selectedPage, setSelectedPage] = useState<any>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [pageSection, setPageSection] = useState("Γενικά");
  const [pageContent, setPageContent] = useState("");
  const [pageShared, setPageShared] = useState(false);
  const [classes, setClasses] = useState<any[]>([]);
  const [pageClassId, setPageClassId] = useState("");

  const loadData = useCallback(async () => {
    const [evRes, nbRes, clsRes] = await Promise.all([
      fetch("/api/calendar", { cache: "no-store" }),
      fetch("/api/notebooks", { cache: "no-store" }),
      fetch("/api/classes", { cache: "no-store" }),
    ]);

    if (evRes.ok) {
      const lessonList = ((await evRes.json()).events || []).filter(
        (e: any) => !e.isRecurrenceInstance && ["INDIVIDUAL_LESSON", "GROUP_LESSON", "EXAM"].includes(e.type)
      );
      setLessons(lessonList);
      setSelectedLesson((prev: any) =>
        prev ? lessonList.find((x: any) => x.id === prev.id) || lessonList[0] || null : lessonList[0] || null
      );
    }

    if (nbRes.ok) {
      const list = (await nbRes.json()).pages || [];
      setPages(list);
      setSelectedPage((prev: any) =>
        prev ? list.find((x: any) => x.id === prev.id) || list[0] || null : list[0] || null
      );
    }

    if (clsRes.ok) setClasses((await clsRes.json()).classes || []);
  }, []);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  useEffect(() => {
    if (selectedLesson) {
      setTitleDraft(selectedLesson.title || "");
      setDescDraft(selectedLesson.description || "");
      setMeetingUrlDraft(selectedLesson.meetingUrl || "");
      setObjectivesDraft(selectedLesson.objectives || "");
      setSharedNotesDraft(selectedLesson.sharedNotes || "");
      setPrivateNotesDraft(selectedLesson.privateTeacherNotes || "");
      try {
        setExamplesDraft(JSON.parse(selectedLesson.workedExamplesJson || "[]"));
      } catch {
        setExamplesDraft([]);
      }
      setEditingNotes(false);
    }
  }, [selectedLesson?.id]);

  useEffect(() => {
    if (selectedPage) {
      setPageTitle(selectedPage.title || "");
      setPageSection(selectedPage.section || "Γενικά");
      setPageContent(selectedPage.content || "");
      setPageShared(Boolean(selectedPage.isShared));
      setPageClassId(selectedPage.classId || "");
    }
  }, [selectedPage?.id]);

  const handleSaveLessonNotes = async () => {
    if (!selectedLesson) return;
    const res = await fetch(`/api/calendar/${selectedLesson.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: titleDraft,
        description: descDraft,
        meetingUrl: meetingUrlDraft,
        objectives: objectivesDraft,
        sharedNotes: sharedNotesDraft,
        privateTeacherNotes: privateNotesDraft,
        workedExamplesJson: JSON.stringify(examplesDraft),
        summaryPublished: true,
      }),
    });
    if (res.ok) {
      toast({ title: "Το μάθημα ενημερώθηκε επιτυχώς!", variant: "success" });
      setEditingNotes(false);
      loadData();
    }
  };

  const handleAttendance = async (studentId: string, status: string) => {
    if (!selectedLesson) return;
    const res = await fetch(`/api/calendar/${selectedLesson.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attendance: [{ studentId, status }] }),
    });
    if (res.ok) {
      toast({ title: "Η παρουσία ενημερώθηκε", variant: "success" });
      loadData();
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLesson || !questionInput.trim()) return;
    const res = await fetch(`/api/lessons/${selectedLesson.id}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: questionInput }),
    });
    if (res.ok) {
      setQuestionInput("");
      toast({ title: "Η ερώτησή σου στάλθηκε!", variant: "success" });
      loadData();
    }
  };

  const handleAnswerQuestion = async (questionId: string) => {
    if (!selectedLesson || !replyDrafts[questionId]?.trim()) return;
    const res = await fetch(`/api/lessons/${selectedLesson.id}/questions`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId, answer: replyDrafts[questionId] }),
    });
    if (res.ok) {
      setReplyDrafts((p) => ({ ...p, [questionId]: "" }));
      toast({ title: "Η απάντηση δημοσιεύτηκε!", variant: "success" });
      loadData();
    }
  };

  const handleCreateNotebookPage = async () => {
    const res = await fetch("/api/notebooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Νέα Σελίδα Σημειώσεων",
        section: "Μαθηματικά",
        content: "Γράψε εδώ τις σημειώσεις σου. Μπορείς να βάλεις και τύπους:\n\n$$\\frac{d}{dx}(e^x) = e^x$$",
        isShared: false,
      }),
    });
    if (res.ok) {
      const d = await res.json();
      toast({ title: "Νέα σελίδα τετραδίου!", variant: "success" });
      await loadData();
      setSelectedPage(d.page);
    }
  };

  const handleSaveNotebookPage = async () => {
    if (!selectedPage) return;
    const res = await fetch("/api/notebooks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: selectedPage.id,
        title: pageTitle,
        section: pageSection,
        content: pageContent,
        isShared: pageShared,
        classId: pageClassId || null,
      }),
    });
    if (res.ok) {
      toast({ title: "Το τετράδιο αποθηκεύτηκε!", variant: "success" });
      loadData();
    }
  };

  const handleDeleteNotebookPage = async (id: string) => {
    await fetch(`/api/notebooks?id=${id}`, { method: "DELETE" });
    toast({ title: "Η σελίδα διαγράφηκε" });
    setSelectedPage(null);
    loadData();
  };

  const workedExamples: Array<{ title: string; problem: string; solution: string }> = (() => {
    try {
      return JSON.parse(selectedLesson?.workedExamplesJson || "[]");
    } catch {
      return [];
    }
  })();

  const lessonStudents = (() => {
    if (!selectedLesson) return [];
    const list: Array<{ id: string; name: string }> = [];
    if (selectedLesson.student) list.push(selectedLesson.student);
    if (selectedLesson.classGroup?.enrollments) {
      for (const en of selectedLesson.classGroup.enrollments) {
        if (!list.some((x) => x.id === en.student.id)) list.push(en.student);
      }
    }
    return list;
  })();

  const attendanceLabels: Record<string, string> = {
    PRESENT: "Παρών",
    LATE: "Καθυστέρηση",
    ABSENT: "Απών",
    EXCUSED: "Δικαιολογημένος",
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">
              Μαθήματα &amp; Ψηφιακά Τετράδια
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Σημειώσεις κάθε μαθήματος, λυμένα παραδείγματα, απορίες και το προσωπικό σου τετράδιο.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-border p-1 bg-surface-subtle">
            <button
              onClick={() => setTab("lessons")}
              className={cn(
                "px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors",
                tab === "lessons" ? "bg-accent text-white shadow-sm" : "text-ink-secondary"
              )}
            >
              <BookOpen className="w-3.5 h-3.5" /> Ιστορικό Μαθημάτων
            </button>
            <button
              onClick={() => setTab("notebooks")}
              className={cn(
                "px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors",
                tab === "notebooks" ? "bg-accent text-white shadow-sm" : "text-ink-secondary"
              )}
            >
              <NotebookPen className="w-3.5 h-3.5" /> Ψηφιακό Τετράδιο
            </button>
          </div>
        </div>

        {tab === "lessons" ? (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-2.5">
              {lessons.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setSelectedLesson(l)}
                  className={cn(
                    "w-full text-left card-aritma p-4 transition-all",
                    selectedLesson?.id === l.id
                      ? "border-accent ring-2 ring-accent/25 bg-accent-soft/25"
                      : "hover:border-accent/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-ink line-clamp-2">{l.title}</p>
                    <span className={cn("text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0", getStatusStyle(l.status))}>
                      {l.status === "COMPLETED" ? "Ολοκληρώθηκε" : "Προγραμματισμένο"}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted mt-1">
                    {l.topic || "Μαθηματικά"} · {l.classGroup?.name || l.student?.name}
                  </p>
                  <p className="text-[11px] font-mono text-accent font-semibold mt-2">
                    {formatLocalizedDate(l.startTime, locale, { dateStyle: "medium" })} ·{" "}
                    {formatLocalizedTime(l.startTime, locale)}
                  </p>
                </button>
              ))}
            </div>

            <div className="lg:col-span-8">
              {!selectedLesson ? (
                <div className="card-aritma p-12 text-center text-xs text-ink-muted">
                  Διάλεξε ένα μάθημα από αριστερά.
                </div>
              ) : (
                <div className="card-aritma p-6 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-border">
                    <div>
                      <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 mb-1.5">
                        {selectedLesson.topic || "Μάθημα"}
                      </span>
                      <h2 className="text-xl font-bold text-ink">{selectedLesson.title}</h2>
                      <p className="text-xs text-ink-secondary mt-1">{selectedLesson.description}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/classroom?room=${selectedLesson.id}`}
                        className="btn-lime text-xs"
                      >
                        <Video className="w-3.5 h-3.5" /> Ζωντανή Τάξη
                      </Link>
                      {selectedLesson.meetingUrl && (
                        <a
                          href={selectedLesson.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-secondary text-xs"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Google Meet
                        </a>
                      )}
                      {isTeacher && (
                        <button onClick={() => setEditingNotes((v) => !v)} className="btn-secondary text-xs">
                          <Edit3 className="w-3.5 h-3.5" />
                          {editingNotes ? "Ακύρωση" : "Επεξεργασία Μαθήματος"}
                        </button>
                      )}
                    </div>
                  </div>

                  {editingNotes && isTeacher ? (
                    <div className="space-y-3 text-xs">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block mb-1 font-bold text-ink-secondary">Τίτλος Μαθήματος</label>
                          <input value={titleDraft} onChange={(e) => setTitleDraft(e.target.value)} className="input-aritma w-full" />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-bold text-ink-secondary">Σύνδεσμος Google Meet / Zoom</label>
                            <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" className="text-[11px] font-bold text-[#729508] hover:underline">
                              + Νέο Google Meet
                            </a>
                          </div>
                          <input type="url" value={meetingUrlDraft} onChange={(e) => setMeetingUrlDraft(e.target.value)} placeholder="https://meet.google.com/..." className="input-aritma w-full" />
                        </div>
                      </div>
                      <div>
                        <label className="block mb-1 font-bold text-ink-secondary">Περιγραφή</label>
                        <input value={descDraft} onChange={(e) => setDescDraft(e.target.value)} className="input-aritma w-full" />
                      </div>
                      <div>
                        <label className="block mb-1 font-bold text-ink-secondary">Στόχοι Μαθήματος</label>
                        <textarea rows={3} value={objectivesDraft} onChange={(e) => setObjectivesDraft(e.target.value)} className="input-aritma w-full" />
                      </div>
                      <div>
                        <label className="block mb-1 font-bold text-ink-secondary">Σημειώσεις &amp; Θεωρήματα (υποστηρίζει $LaTeX$)</label>
                        <textarea rows={5} value={sharedNotesDraft} onChange={(e) => setSharedNotesDraft(e.target.value)} className="input-aritma w-full font-mono" />
                      </div>
                      <div className="space-y-2 pt-2 border-t border-border">
                        <div className="flex items-center justify-between">
                          <label className="font-bold text-ink-secondary">Λυμένα Παραδείγματα ({examplesDraft.length})</label>
                          <button
                            type="button"
                            onClick={() => setExamplesDraft((prev) => [...prev, { title: "Νέο Παράδειγμα", problem: "", solution: "" }])}
                            className="btn-secondary text-xs py-1"
                          >
                            + Προσθήκη Παραδείγματος
                          </button>
                        </div>
                        {examplesDraft.map((ex, idx) => (
                          <div key={idx} className="p-3 rounded-xl border border-border bg-surface-subtle space-y-2">
                            <div className="flex items-center gap-2">
                              <input
                                value={ex.title}
                                onChange={(e) => setExamplesDraft((p) => p.map((item, i) => i === idx ? { ...item, title: e.target.value } : item))}
                                placeholder="Τίτλος παραδείγματος"
                                className="input-aritma flex-1"
                              />
                              <button
                                type="button"
                                onClick={() => setExamplesDraft((p) => p.filter((_, i) => i !== idx))}
                                className="btn-ghost text-danger p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <input
                              value={ex.problem}
                              onChange={(e) => setExamplesDraft((p) => p.map((item, i) => i === idx ? { ...item, problem: e.target.value } : item))}
                              placeholder="Εκφώνηση (υποστηρίζει $LaTeX$)"
                              className="input-aritma w-full"
                            />
                            <textarea
                              rows={2}
                              value={ex.solution}
                              onChange={(e) => setExamplesDraft((p) => p.map((item, i) => i === idx ? { ...item, solution: e.target.value } : item))}
                              placeholder="Αναλυτική λύση"
                              className="input-aritma w-full"
                            />
                          </div>
                        ))}
                      </div>
                      <div>
                        <label className="block mb-1 font-bold text-ink-secondary">Ιδιωτικές Σημειώσεις Καθηγητή</label>
                        <textarea rows={2} value={privateNotesDraft} onChange={(e) => setPrivateNotesDraft(e.target.value)} className="input-aritma w-full" />
                      </div>
                      <button onClick={handleSaveLessonNotes} className="btn-primary text-xs">
                        <Save className="w-3.5 h-3.5" /> Αποθήκευση Όλων
                      </button>
                    </div>
                  ) : (
                    <>
                      {selectedLesson.objectives && (
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                            Στόχοι Μαθήματος
                          </h3>
                          <MathText text={selectedLesson.objectives} className="text-sm text-ink-secondary bg-surface-subtle p-4 rounded-xl" />
                        </div>
                      )}
                      {selectedLesson.sharedNotes && (
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2">
                            Σημειώσεις &amp; Θεωρήματα
                          </h3>
                          <MathText text={selectedLesson.sharedNotes} className="text-sm text-ink p-4 rounded-xl border border-border" />
                        </div>
                      )}
                      {workedExamples.length > 0 && (
                        <div className="space-y-3">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                            Λυμένα Παραδείγματα
                          </h3>
                          {workedExamples.map((ex, i) => (
                            <div key={i} className="p-4 rounded-xl border border-border bg-accent-soft/20 space-y-2">
                              <p className="text-xs font-bold text-accent">Παράδειγμα {i + 1}: {ex.title}</p>
                              <MathText text={ex.problem} className="text-sm font-semibold text-ink" />
                              <div className="pt-2 border-t border-border">
                                <MathText text={ex.solution} className="text-xs text-ink-secondary" />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}

                  {selectedLesson.assignments?.length > 0 && (
                    <div className="pt-4 border-t border-border">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2 flex items-center gap-1.5">
                        <FileCheck2 className="w-3.5 h-3.5 text-amber-500" /> Σχετικές Ασκήσεις
                      </h3>
                      <div className="space-y-2">
                        {selectedLesson.assignments.map((a: any) => (
                          <Link key={a.id} href={`/homework?id=${a.id}`} className="flex items-center justify-between p-3 rounded-xl border border-border hover:border-accent text-xs font-semibold">
                            <span>{a.title}</span>
                            <span className="font-mono text-accent">{a.maxMarks} μον.</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {lessonStudents.length > 0 && (
                    <div className="pt-4 border-t border-border">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-sky-500" /> Παρουσίες
                      </h3>
                      {isTeacher ? (
                        <div className="space-y-2">
                          {lessonStudents.map((st) => {
                            const rec = selectedLesson.attendance?.find((r: any) => r.studentId === st.id);
                            return (
                              <div key={st.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-subtle text-xs">
                                <span className="font-bold text-ink">{st.name}</span>
                                <div className="flex flex-wrap gap-1">
                                  {["PRESENT", "LATE", "ABSENT", "EXCUSED"].map((stVal) => (
                                    <button
                                      key={stVal}
                                      onClick={() => handleAttendance(st.id, stVal)}
                                      className={cn(
                                        "px-2.5 py-1 rounded-lg text-[10px] font-bold border",
                                        rec?.status === stVal ? getStatusStyle(stVal) : "border-border text-ink-muted"
                                      )}
                                    >
                                      {attendanceLabels[stVal]}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-ink-secondary">
                          Κατάσταση: <strong>{attendanceLabels[selectedLesson.attendance?.[0]?.status] || "Δεν έχει καταχωρηθεί"}</strong>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="pt-4 border-t border-border space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-accent" /> Απορίες &amp; Ερωτήσεις
                    </h3>
                    {selectedLesson.questions?.map((q: any) => (
                      <div key={q.id} className="p-3.5 rounded-xl bg-surface-subtle space-y-2 text-xs">
                        <p className="font-bold text-ink">{q.author?.name}:</p>
                        <MathText text={q.content} className="text-ink-secondary" />
                        {q.answer ? (
                          <div className="pl-3 border-l-2 border-accent pt-1">
                            <p className="text-[11px] font-bold text-accent">Απάντηση Καθηγητή</p>
                            <MathText text={q.answer} className="text-ink mt-0.5" />
                          </div>
                        ) : (
                          isTeacher && (
                            <div className="flex gap-2 pt-1">
                              <input
                                value={replyDrafts[q.id] || ""}
                                onChange={(e) => setReplyDrafts((p) => ({ ...p, [q.id]: e.target.value }))}
                                placeholder="Γράψε απάντηση..."
                                className="input-aritma flex-1 text-xs"
                              />
                              <button onClick={() => handleAnswerQuestion(q.id)} className="btn-primary text-xs py-1">
                                Απάντηση
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    ))}
                    <form onSubmit={handleAskQuestion} className="flex gap-2">
                      <input
                        value={questionInput}
                        onChange={(e) => setQuestionInput(e.target.value)}
                        placeholder="Έχεις απορία από αυτό το μάθημα; Γράψε την εδώ..."
                        className="input-aritma flex-1 text-xs"
                      />
                      <button type="submit" className="btn-primary text-xs">
                        <Send className="w-3.5 h-3.5" /> Αποστολή
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-3">
              <button onClick={handleCreateNotebookPage} className="btn-primary w-full text-xs">
                <Plus className="w-4 h-4" /> Νέα Σελίδα Τετραδίου
              </button>
              <div className="space-y-2">
                {pages.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPage(p)}
                    className={cn(
                      "w-full text-left card-aritma p-3.5 transition-all",
                      selectedPage?.id === p.id
                        ? "border-accent ring-2 ring-accent/25 bg-accent-soft/25"
                        : "hover:border-accent/50"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase text-accent">{p.section}</span>
                      {p.isShared && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                          Κοινόχρηστο
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-ink mt-1 truncate">{p.title}</p>
                    <p className="text-[11px] text-ink-muted mt-1">{p.owner?.name}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8">
              {!selectedPage ? (
                <div className="card-aritma p-12 text-center text-xs text-ink-muted">
                  Διάλεξε ή δημιούργησε μια σελίδα τετραδίου.
                </div>
              ) : (
                <div className="card-aritma p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
                    <div className="flex-1 flex flex-wrap gap-2">
                      <input
                        value={pageSection}
                        disabled={selectedPage.ownerId !== user?.id}
                        onChange={(e) => setPageSection(e.target.value)}
                        className="input-aritma text-xs w-36 font-semibold"
                        placeholder="Ενότητα"
                      />
                      <input
                        value={pageTitle}
                        disabled={selectedPage.ownerId !== user?.id}
                        onChange={(e) => setPageTitle(e.target.value)}
                        className="input-aritma text-sm font-bold flex-1 min-w-[200px]"
                        placeholder="Τίτλος σελίδας"
                      />
                    </div>
                    {selectedPage.ownerId === user?.id && (
                      <div className="flex items-center gap-1.5">
                        <button onClick={handleSaveNotebookPage} className="btn-primary text-xs">
                          <Save className="w-3.5 h-3.5" /> Αποθήκευση
                        </button>
                        <button onClick={() => handleDeleteNotebookPage(selectedPage.id)} className="btn-ghost text-danger p-1.5">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {isTeacher && selectedPage.ownerId === user?.id && (
                    <div className="flex flex-wrap items-center gap-3 text-xs bg-surface-subtle p-3 rounded-xl">
                      <label className="flex items-center gap-2 font-semibold">
                        <input type="checkbox" checked={pageShared} onChange={(e) => setPageShared(e.target.checked)} />
                        Διαμοιρασμός με τμήμα
                      </label>
                      {pageShared && (
                        <select value={pageClassId} onChange={(e) => setPageClassId(e.target.value)} className="input-aritma py-1 text-xs">
                          <option value="">Επιλογή τμήματος</option>
                          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      )}
                    </div>
                  )}

                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase text-ink-muted mb-1.5">Επεξεργασία</p>
                      <textarea
                        rows={13}
                        disabled={selectedPage.ownerId !== user?.id}
                        value={pageContent}
                        onChange={(e) => setPageContent(e.target.value)}
                        className="input-aritma w-full font-mono text-xs leading-relaxed"
                      />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase text-ink-muted mb-1.5 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Προεπισκόπηση
                      </p>
                      <div className="p-4 rounded-xl border border-border bg-surface-subtle/50 min-h-[270px]">
                        <MathText text={pageContent} className="text-sm text-ink" />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
