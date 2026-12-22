"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Plus,
  Copy,
  Trash2,
  Paperclip,
  Send,
  Save,
  CheckCircle2,
  RotateCcw,
  Clock,
  FileText,
  X,
  Sigma,
  Edit3,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { MathText, MathBlock } from "@/components/MathText";
import { formatLocalizedDate } from "@/lib/i18n";
import { cn, getInitials, getStatusStyle } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function HomeworkPage() {
  const { user, locale, dict, toast } = useApp();
  const isTeacher = user?.role === "TEACHER";

  const [assignments, setAssignments] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [editingExercise, setEditingExercise] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [answerText, setAnswerText] = useState("");
  const [answerLatex, setAnswerLatex] = useState("");
  const [studentFiles, setStudentFiles] = useState<Array<{ id: string; originalName: string }>>([]);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [gradingSub, setGradingSub] = useState<any>(null);
  const [gradeInput, setGradeInput] = useState("");
  const [feedbackInput, setFeedbackInput] = useState("");

  const [createForm, setCreateForm] = useState({
    title: "",
    topic: "Διαφορικός Λογισμός",
    description: "",
    targetType: "CLASS",
    classId: "",
    studentId: "",
    dueDate: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 16),
    maxMarks: 20,
    gradingCriteria: "",
    allowLate: true,
  });
  const [assignmentUploadIds, setAssignmentUploadIds] = useState<Array<{ id: string; name: string }>>([]);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/assignments", { cache: "no-store" });
    if (res.ok) {
      const list = (await res.json()).assignments || [];
      setAssignments(list);
      setSelected((prev: any) =>
        prev ? list.find((x: any) => x.id === prev.id) || list[0] || null : list[0] || null
      );
    }
    if (isTeacher) {
      const [cRes, sRes] = await Promise.all([fetch("/api/classes"), fetch("/api/students")]);
      if (cRes.ok) setClasses((await cRes.json()).classes || []);
      if (sRes.ok) setStudents((await sRes.json()).students || []);
    }
  }, [isTeacher]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  useEffect(() => {
    if (!selected || isTeacher) return;
    const mySub = selected.submissions?.[0];
    setAnswerText(mySub?.answerText || "");
    setAnswerLatex(mySub?.answerLatex || "");
    setStudentFiles(mySub?.files || []);
    setDraftSavedAt(null);
  }, [selected?.id, isTeacher]);

  const computeStudentStatus = (a: any) => {
    const sub = a.submissions?.[0];
    const overdue =
      new Date(a.dueDate) < new Date() &&
      (!sub || ["NOT_STARTED", "IN_PROGRESS"].includes(sub.status));
    return overdue ? "OVERDUE" : sub?.status || "NOT_STARTED";
  };

  const handleSaveStudentWork = async (action: "draft" | "submit") => {
    if (!selected) return;
    setSaving(true);
    const res = await fetch(`/api/assignments/${selected.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        answerText,
        answerLatex,
        fileIds: studentFiles.map((f) => f.id),
      }),
    });
    const d = await res.json();
    setSaving(false);
    if (!res.ok) {
      toast({ title: d.error || "Αποτυχία αποθήκευσης", variant: "error" });
      return;
    }
    if (action === "submit") toast({ title: "Η άσκηση υποβλήθηκε επιτυχώς!", variant: "success" });
    else setDraftSavedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
    loadData();
  };

  const handleUploadSolutionFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scopeType", "SUBMISSION");
    fd.append("scopeId", selected.submissions?.[0]?.id || "pending");
    const res = await fetch("/api/files", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok && d.file) {
      setStudentFiles((prev) => [...prev, d.file]);
      toast({ title: "Το αρχείο επισυνάφθηκε!", variant: "success" });
    }
  };

  const handleUploadAssignmentAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scopeType", "ASSIGNMENT");
    fd.append("scopeId", "pending");
    const res = await fetch("/api/files", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok && d.file) {
      setAssignmentUploadIds((prev) => [...prev, { id: d.file.id, name: d.file.originalName }]);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...createForm,
        dueDate: new Date(createForm.dueDate).toISOString(),
        maxMarks: Number(createForm.maxMarks),
        fileIds: assignmentUploadIds.map((f) => f.id),
      }),
    });
    if (!res.ok) {
      toast({ title: "Αποτυχία δημιουργίας άσκησης", variant: "error" });
      return;
    }
    toast({ title: "Η άσκηση ανατέθηκε και προστέθηκε στο ημερολόγιο!", variant: "success" });
    setShowCreate(false);
    setAssignmentUploadIds([]);
    setCreateForm((f) => ({ ...f, title: "", description: "", gradingCriteria: "" }));
    loadData();
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch("/api/assignments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ duplicateFromId: id }),
    });
    if (res.ok) {
      toast({ title: "Δημιουργήθηκε αντίγραφο!", variant: "success" });
      loadData();
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    await fetch(`/api/assignments/${id}`, { method: "DELETE" });
    toast({ title: "Η άσκηση διαγράφηκε" });
    setSelected(null);
    loadData();
  };

  const handleSaveEditedExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExercise) return;
    const res = await fetch(`/api/assignments/${editingExercise.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editingExercise.title,
        topic: editingExercise.topic,
        description: editingExercise.description,
        dueDate: new Date(editingExercise.dueDate).toISOString(),
        maxMarks: Number(editingExercise.maxMarks),
        gradingCriteria: editingExercise.gradingCriteria,
        allowLate: editingExercise.allowLate,
      }),
    });
    if (res.ok) {
      toast({ title: "Η άσκηση ενημερώθηκε!", variant: "success" });
      setEditingExercise(null);
      loadData();
    }
  };

  const handleSubmitGrade = async (status: "GRADED" | "REVISION_REQUESTED") => {
    if (!selected || !gradingSub) return;
    const res = await fetch(`/api/assignments/${selected.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "grade",
        studentId: gradingSub.studentId,
        grade: gradeInput !== "" ? Number(gradeInput) : null,
        feedback: feedbackInput,
        status,
      }),
    });
    if (res.ok) {
      toast({
        title: status === "REVISION_REQUESTED" ? "Ζητήθηκε διόρθωση από τον μαθητή" : "Ο βαθμός δημοσιεύτηκε!",
        variant: "success",
      });
      setGradingSub(null);
      loadData();
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Ασκήσεις</h1>
            <p className="text-xs text-ink-muted mt-0.5">
              {isTeacher
                ? "Δημιούργησε ασκήσεις, δες τις απαντήσεις των μαθητών και βάλε βαθμό & σχόλια."
                : "Δες τις ασκήσεις σου, γράψε τη λύση ή ανέβασε φωτογραφία του τετραδίου σου."}
            </p>
          </div>
          {isTeacher && (
            <button onClick={() => setShowCreate(true)} className="btn-primary text-xs">
              <Plus className="w-4 h-4" /> Νέα Άσκηση
            </button>
          )}
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Assignment List */}
          <div className="lg:col-span-4 space-y-2.5">
            {assignments.map((a) => {
              const isSelected = selected?.id === a.id;
              const stStatus = !isTeacher ? computeStudentStatus(a) : a.status;
              return (
                <button
                  key={a.id}
                  onClick={() => setSelected(a)}
                  className={cn(
                    "w-full text-left card-aritma p-4 transition-all",
                    isSelected
                      ? "border-accent ring-2 ring-accent/25 bg-accent-soft/25"
                      : "hover:border-accent/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-ink line-clamp-2">{a.title}</p>
                    <span
                      className={cn(
                        "text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0",
                        getStatusStyle(stStatus)
                      )}
                    >
                      {(dict.status as Record<string, string>)[stStatus] || stStatus}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted mt-1.5">
                    {a.classGroup?.name || a.student?.name} · {a.topic}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-ink-muted mt-2.5 pt-2 border-t border-border">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-accent" />
                      Έως {formatLocalizedDate(a.dueDate, locale, { month: "short", day: "numeric" })}
                    </span>
                    <span className="font-mono font-bold text-ink">{a.maxMarks} μον.</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Assignment Workspace */}
          <div className="lg:col-span-8">
            {!selected ? (
              <div className="card-aritma p-12 text-center text-xs text-ink-muted">
                Διάλεξε μια άσκηση από αριστερά για να τη δεις.
              </div>
            ) : (
              <div className="card-aritma p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-border">
                  <div>
                    <span className="inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent mb-1.5">
                      {selected.topic} · {selected.classGroup?.name || selected.student?.name}
                    </span>
                    <h2 className="text-xl font-bold text-ink">{selected.title}</h2>
                    <p className="text-xs text-ink-muted mt-1">
                      Προθεσμία:{" "}
                      {formatLocalizedDate(selected.dueDate, locale, { dateStyle: "medium", timeStyle: "short" })}{" "}
                      · Μέγιστος βαθμός: {selected.maxMarks}
                    </p>
                  </div>
                  {isTeacher && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          setEditingExercise({
                            id: selected.id,
                            title: selected.title,
                            topic: selected.topic || "",
                            description: selected.description || "",
                            dueDate: new Date(selected.dueDate).toISOString().slice(0, 16),
                            maxMarks: selected.maxMarks,
                            gradingCriteria: selected.gradingCriteria || "",
                            allowLate: selected.allowLate,
                          })
                        }
                        className="btn-secondary text-xs py-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Επεξεργασία
                      </button>
                      <button onClick={() => handleDuplicate(selected.id)} className="btn-secondary text-xs py-1.5">
                        <Copy className="w-3.5 h-3.5" /> Αντιγραφή
                      </button>
                      <button onClick={() => handleDeleteAssignment(selected.id)} className="btn-ghost text-xs text-danger">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                    Εκφώνηση
                  </h3>
                  <MathText text={selected.description} className="text-sm text-ink" />
                  {selected.gradingCriteria && (
                    <p className="text-xs text-ink-secondary bg-surface-subtle p-3.5 rounded-xl">
                      <strong>Κριτήρια βαθμολόγησης:</strong> {selected.gradingCriteria}
                    </p>
                  )}
                  {selected.files?.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selected.files.map((f: any) => (
                        <a
                          key={f.id}
                          href={`/api/files/${f.id}?download=1`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border text-xs font-semibold hover:border-accent"
                        >
                          <Paperclip className="w-3.5 h-3.5 text-accent" /> {f.originalName}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {isTeacher ? (
                  <div className="space-y-4 pt-4 border-t border-border">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                      Υποβολές Μαθητών ({selected.submissions?.length || 0})
                    </h3>
                    {selected.submissions?.length === 0 ? (
                      <p className="text-xs text-ink-muted py-4">Δεν υπάρχουν ακόμα υποβολές.</p>
                    ) : (
                      <div className="space-y-3">
                        {selected.submissions.map((sub: any) => (
                          <div key={sub.id} className="p-4 rounded-xl border border-border bg-surface-subtle/40 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className="w-8 h-8 rounded-full text-xs font-bold text-white flex items-center justify-center"
                                  style={{ backgroundColor: sub.student?.avatarColor || "#5B46F6" }}
                                >
                                  {getInitials(sub.student?.name || "?")}
                                </div>
                                <div>
                                  <p className="text-sm font-bold text-ink">{sub.student?.name}</p>
                                  <p className="text-[11px] text-ink-muted">Έκδοση {sub.version}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {sub.grade !== null && (
                                  <span className="font-mono text-sm font-bold text-emerald-600">
                                    {sub.grade}/{selected.maxMarks}
                                  </span>
                                )}
                                <button
                                  onClick={() => {
                                    setGradingSub(sub);
                                    setGradeInput(sub.grade !== null ? String(sub.grade) : "");
                                    setFeedbackInput(sub.feedback || "");
                                  }}
                                  className="btn-primary text-xs py-1.5"
                                >
                                  Βαθμολόγηση
                                </button>
                              </div>
                            </div>
                            {sub.answerText && (
                              <MathText text={sub.answerText} className="text-xs text-ink-secondary bg-surface p-3 rounded-xl border border-border" />
                            )}
                            {sub.answerLatex && (
                              <div className="bg-surface p-3 rounded-xl border border-border overflow-x-auto">
                                <MathBlock latex={sub.answerLatex} />
                              </div>
                            )}
                            {sub.files?.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {sub.files.map((f: any) => (
                                  <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                                    <FileText className="w-3.5 h-3.5" /> {f.originalName}
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4 pt-4 border-t border-border">
                    {selected.submissions?.[0]?.feedback && (
                      <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            Σχόλια Καθηγητή
                          </span>
                          {selected.submissions[0].grade !== null && (
                            <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300">
                              Βαθμός: {selected.submissions[0].grade} / {selected.maxMarks}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-ink leading-relaxed">{selected.submissions[0].feedback}</p>
                      </div>
                    )}

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                          Η Λύση σου
                        </h3>
                        {draftSavedAt && (
                          <span className="text-[11px] font-semibold text-emerald-600">
                            Αποθηκεύτηκε στις {draftSavedAt}
                          </span>
                        )}
                      </div>

                      <textarea
                        rows={5}
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        placeholder="Γράψε εδώ τα βήματα της λύσης σου..."
                        className="input-aritma w-full text-sm"
                      />

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-ink-secondary inline-flex items-center gap-1">
                            <Sigma className="w-3.5 h-3.5 text-accent" /> Μαθηματικός Τύπος (προαιρετικό)
                          </label>
                          <div className="flex flex-wrap gap-1">
                            {[
                              { label: "Κλάσμα", code: "\\frac{a}{b}" },
                              { label: "Ολοκλήρωμα", code: "\\int_{a}^{b} f(x)\\,dx" },
                              { label: "Όριο", code: "\\lim_{x \\to 0}" },
                              { label: "Ρίζα", code: "\\sqrt{x}" },
                              { label: "⇒", code: "\\implies" },
                            ].map((s) => (
                              <button
                                key={s.label}
                                type="button"
                                onClick={() => setAnswerLatex((p) => (p ? `${p} ${s.code}` : s.code))}
                                className="px-2.5 py-1 rounded-lg bg-accent-soft text-accent text-[11px] font-semibold hover:brightness-95"
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <input
                          type="text"
                          value={answerLatex}
                          onChange={(e) => setAnswerLatex(e.target.value)}
                          placeholder="π.χ. \frac{d}{dx}(x^3) = 3x^2"
                          className="input-aritma w-full font-mono text-xs"
                        />
                        {answerLatex.trim() && (
                          <div className="p-3 rounded-xl bg-surface-subtle border border-border overflow-x-auto">
                            <MathBlock latex={answerLatex} />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border-2 border-dashed border-accent/40 bg-accent-soft/20">
                        <label className="text-xs font-semibold text-accent cursor-pointer inline-flex items-center gap-2">
                          <Paperclip className="w-4 h-4" />
                          <span>Ανέβασε φωτογραφία χειρόγραφης λύσης ή PDF</span>
                          <input type="file" className="hidden" onChange={handleUploadSolutionFile} />
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {studentFiles.map((f) => (
                            <a key={f.id} href={`/api/files/${f.id}`} target="_blank" rel="noreferrer" className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-surface text-accent hover:underline">
                              {f.originalName}
                            </a>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                        <button type="button" disabled={saving} onClick={() => handleSaveStudentWork("draft")} className="btn-secondary text-xs">
                          <Save className="w-3.5 h-3.5" /> Αποθήκευση Πρόχειρου
                        </button>
                        <button type="button" disabled={saving} onClick={() => handleSaveStudentWork("submit")} className="btn-primary text-xs">
                          <Send className="w-3.5 h-3.5" /> Υποβολή Άσκησης
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Grading Modal */}
        {gradingSub && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setGradingSub(null)} />
            <div className="relative z-10 w-full max-w-md card-aritma p-6 shadow-elevated space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Βαθμολόγηση — {gradingSub.student?.name}</h3>
                <button onClick={() => setGradingSub(null)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">
                    Βαθμός (έως {selected?.maxMarks})
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max={selected?.maxMarks || 100}
                    value={gradeInput}
                    onChange={(e) => setGradeInput(e.target.value)}
                    className="input-aritma w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-semibold text-ink-secondary">Σχόλια &amp; Παρατηρήσεις</label>
                  <textarea
                    rows={4}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Γράψε σχόλια για τον μαθητή..."
                    className="input-aritma w-full"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => handleSubmitGrade("REVISION_REQUESTED")} className="btn-secondary text-xs">
                  <RotateCcw className="w-3.5 h-3.5" /> Αίτημα Διόρθωσης
                </button>
                <button onClick={() => handleSubmitGrade("GRADED")} className="btn-primary text-xs">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Καταχώρηση Βαθμού
                </button>
              </div>
            </div>
          </div>
        )}

        {editingExercise && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setEditingExercise(null)} />
            <form onSubmit={handleSaveEditedExercise} className="relative z-10 w-full max-w-xl card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Επεξεργασία Άσκησης</h3>
                <button type="button" onClick={() => setEditingExercise(null)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input required value={editingExercise.title} onChange={(e) => setEditingExercise({ ...editingExercise, title: e.target.value })} placeholder="Τίτλος άσκησης" className="input-aritma sm:col-span-2" />
                <input value={editingExercise.topic} onChange={(e) => setEditingExercise({ ...editingExercise, topic: e.target.value })} placeholder="Ενότητα" className="input-aritma" />
                <input type="datetime-local" required value={editingExercise.dueDate} onChange={(e) => setEditingExercise({ ...editingExercise, dueDate: e.target.value })} className="input-aritma" />
                <input type="number" min="1" value={editingExercise.maxMarks} onChange={(e) => setEditingExercise({ ...editingExercise, maxMarks: Number(e.target.value) })} className="input-aritma" />
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={editingExercise.allowLate} onChange={(e) => setEditingExercise({ ...editingExercise, allowLate: e.target.checked })} />
                  Επιτρέπεται εκπρόθεσμη υποβολή
                </label>
                <textarea required rows={5} value={editingExercise.description} onChange={(e) => setEditingExercise({ ...editingExercise, description: e.target.value })} className="input-aritma sm:col-span-2" />
                <input value={editingExercise.gradingCriteria} onChange={(e) => setEditingExercise({ ...editingExercise, gradingCriteria: e.target.value })} placeholder="Κριτήρια βαθμολόγησης" className="input-aritma sm:col-span-2" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingExercise(null)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Αποθήκευση</button>
              </div>
            </form>
          </div>
        )}

        {/* Create Modal */}
        {showCreate && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setShowCreate(false)} />
            <form
              onSubmit={handleCreateAssignment}
              className="relative z-10 w-full max-w-xl card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Νέα Άσκηση</h3>
                <button type="button" onClick={() => setShowCreate(false)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  required
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                  placeholder="Τίτλος άσκησης"
                  className="input-aritma sm:col-span-2"
                />
                <select
                  value={createForm.targetType}
                  onChange={(e) => setCreateForm({ ...createForm, targetType: e.target.value })}
                  className="input-aritma"
                >
                  <option value="CLASS">Σε ολόκληρο τμήμα</option>
                  <option value="STUDENT">Σε έναν μαθητή</option>
                </select>
                {createForm.targetType === "CLASS" ? (
                  <select required value={createForm.classId} onChange={(e) => setCreateForm({ ...createForm, classId: e.target.value })} className="input-aritma">
                    <option value="">Επιλογή τμήματος</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                ) : (
                  <select required value={createForm.studentId} onChange={(e) => setCreateForm({ ...createForm, studentId: e.target.value })} className="input-aritma">
                    <option value="">Επιλογή μαθητή</option>
                    {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
                <input value={createForm.topic} onChange={(e) => setCreateForm({ ...createForm, topic: e.target.value })} placeholder="Ενότητα" className="input-aritma" />
                <input type="datetime-local" required value={createForm.dueDate} onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })} className="input-aritma" />
                <input type="number" min="1" value={createForm.maxMarks} onChange={(e) => setCreateForm({ ...createForm, maxMarks: Number(e.target.value) })} className="input-aritma" placeholder="Μέγιστος βαθμός" />
                <label className="flex items-center gap-2 font-medium">
                  <input type="checkbox" checked={createForm.allowLate} onChange={(e) => setCreateForm({ ...createForm, allowLate: e.target.checked })} />
                  Επιτρέπεται εκπρόθεσμη υποβολή
                </label>
                <textarea
                  required
                  rows={4}
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  placeholder="Εκφώνηση ασκήσεων (υποστηρίζει $LaTeX$)..."
                  className="input-aritma sm:col-span-2"
                />
                <div className="sm:col-span-2">
                  <input type="file" onChange={handleUploadAssignmentAttachment} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Ανάθεση Άσκησης</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
