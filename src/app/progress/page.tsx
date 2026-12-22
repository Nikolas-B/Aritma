"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Target, Plus, Save, CheckCircle2, TrendingUp, Award, Clock, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatLocalizedDate } from "@/lib/i18n";
import { cn, getInitials, getStatusStyle } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function ProgressPage() {
  const { user, locale, toast } = useApp();
  const isTeacher = user?.role === "TEACHER";

  const [students, setStudents] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [privateNotes, setPrivateNotes] = useState("");
  const [newGoalTitle, setNewGoalTitle] = useState("");

  const loadData = useCallback(async () => {
    const res = await fetch("/api/progress", { cache: "no-store" });
    if (res.ok) {
      const list = (await res.json()).students || [];
      setStudents(list);
      setSelectedId((prev) => prev || list[0]?.id || "");
    }
  }, []);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  const current = students.find((s) => s.id === selectedId) || students[0] || null;

  useEffect(() => {
    if (current) setPrivateNotes(current.privateNotes || "");
  }, [current?.id]);

  const savePrivateNotes = async () => {
    if (!current) return;
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_notes", studentId: current.id, privateNotes }),
    });
    if (res.ok) toast({ title: "Οι παρατηρήσεις αποθηκεύτηκαν!", variant: "success" });
  };

  const addGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_goal", title: newGoalTitle.trim(), topic: "Μαθηματικά", studentId: current?.id }),
    });
    if (res.ok) {
      setNewGoalTitle("");
      toast({ title: "Ο στόχος προστέθηκε!", variant: "success" });
      loadData();
    }
  };

  const updateGoalProgress = async (id: string, progressPct: number) => {
    await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_goal", id, progressPct }),
    });
    loadData();
  };

  const deleteGoal = async (id: string) => {
    await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_goal", id }),
    });
    loadData();
  };

  const chartPoints = (() => {
    const timeline = current?.gradeTimeline || [];
    if (!timeline.length) return [];
    const w = 520;
    const h = 150;
    return timeline.map((pt: any, idx: number) => ({
      ...pt,
      x: timeline.length === 1 ? w / 2 : 24 + (idx / (timeline.length - 1)) * (w - 48),
      y: h - 20 - (pt.pct / 100) * (h - 40),
    }));
  })();

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Πρόοδος &amp; Επίδοση</h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Καθαρή εικόνα για την εξέλιξη βαθμών, την κατάκτηση ενοτήτων, τις παρουσίες και τους στόχους.
            </p>
          </div>
          {isTeacher && (
            <div className="flex items-center gap-2">
              <select value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="input-aritma text-xs font-semibold">
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <a href="/api/progress?export=csv" className="btn-secondary text-xs">
                <Download className="w-3.5 h-3.5" /> Εξαγωγή CSV
              </a>
            </div>
          )}
        </div>

        {current && (
          <>
            <div className="card-aritma p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#FFF1E6] via-white to-[#F5FFD7] dark:from-orange-500/10 dark:via-surface dark:to-lime-500/10">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl text-sm font-bold text-white flex items-center justify-center shadow-sm" style={{ backgroundColor: current.avatarColor }}>
                  {getInitials(current.name)}
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">{current.name}</h2>
                  <p className="text-xs text-ink-muted">
                    {current.educationalLevel} · {current.classes.map((c: any) => c.name).join(", ")}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-6 text-center">
                <div>
                  <p className="text-[11px] font-semibold text-ink-muted">Μέσος Όρος</p>
                  <p className="font-mono text-2xl font-extrabold text-accent">{current.overallAveragePct !== null ? `${current.overallAveragePct}%` : "—"}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-ink-muted">Ολοκλήρωση</p>
                  <p className="font-mono text-2xl font-extrabold text-sky-600">{current.completionRate}%</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-ink-muted">Παρουσίες</p>
                  <p className="font-mono text-2xl font-extrabold text-emerald-600">{current.attendanceRate}%</p>
                </div>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-6">
                <section className="card-aritma p-5 space-y-3">
                  <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-accent" /> Πορεία Βαθμολογίας
                  </h3>
                  {chartPoints.length === 0 ? (
                    <p className="text-xs text-ink-muted py-8 text-center">Δεν υπάρχουν ακόμα βαθμολογημένες ασκήσεις.</p>
                  ) : (
                    <svg viewBox="0 0 520 160" className="w-full h-44">
                      {[25, 50, 75, 100].map((v) => {
                        const y = 130 - (v / 100) * 110;
                        return (
                          <g key={v}>
                            <line x1={24} y1={y} x2={504} y2={y} stroke="currentColor" className="text-border" strokeDasharray="3 3" />
                            <text x={2} y={y + 3} className="fill-ink-muted text-[9px] font-mono">{v}%</text>
                          </g>
                        );
                      })}
                      {chartPoints.length > 1 && (
                        <polyline fill="none" stroke="#D5661B" strokeWidth="3" points={chartPoints.map((p: any) => `${p.x},${p.y}`).join(" ")} />
                      )}
                      {chartPoints.map((p: any, i: number) => (
                        <g key={i}>
                          <circle cx={p.x} cy={p.y} r="5" fill="#729508" />
                          <text x={p.x} y={p.y - 10} textAnchor="middle" className="fill-ink text-[10px] font-mono font-bold">{p.pct}%</text>
                        </g>
                      ))}
                    </svg>
                  )}
                </section>

                <section className="card-aritma p-5 space-y-4">
                  <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-500" /> Επίδοση ανά Ενότητα
                  </h3>
                  <div className="space-y-3">
                    {current.topicMastery.map((t: any) => (
                      <div key={t.topic} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-bold text-ink">{t.topic}</span>
                          <span className="font-mono font-bold text-accent">{t.averagePct}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${t.averagePct}%`,
                              background: t.averagePct >= 80 ? "linear-gradient(90deg,#729508,#B9DB51)" : "linear-gradient(90deg,#D5661B,#FD9647)",
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="lg:col-span-5 space-y-6">
                <section className="card-aritma p-5 space-y-4">
                  <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                    <Target className="w-4 h-4 text-accent" /> Προσωπικοί Στόχοι
                  </h3>
                  <div className="space-y-3">
                    {current.goals.map((g: any) => (
                      <div key={g.id} className="p-3 rounded-xl border border-border space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-ink flex items-center gap-1.5">
                            {g.completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                            {g.title}
                          </p>
                          <button onClick={() => deleteGoal(g.id)} className="text-ink-muted hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <div className="flex items-center gap-2">
                          <input type="range" min="0" max="100" step="5" value={g.progressPct} onChange={(e) => updateGoalProgress(g.id, Number(e.target.value))} className="flex-1 accent-accent" />
                          <span className="font-mono font-bold text-accent w-9 text-right">{g.progressPct}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={addGoal} className="flex gap-2">
                    <input value={newGoalTitle} onChange={(e) => setNewGoalTitle(e.target.value)} placeholder="Νέος στόχος μάθησης..." className="input-aritma flex-1 text-xs" />
                    <button type="submit" className="btn-primary text-xs px-3"><Plus className="w-4 h-4" /></button>
                  </form>
                </section>

                <section className="card-aritma p-5 space-y-3">
                  <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                    <Clock className="w-4 h-4 text-sky-500" /> Ιστορικό Παρουσιών
                  </h3>
                  <div className="divide-y divide-border text-xs">
                    {current.attendanceHistory.map((a: any) => (
                      <div key={a.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-ink">{a.event?.title}</p>
                          <p className="text-[11px] text-ink-muted">{a.event?.startTime ? formatLocalizedDate(a.event.startTime, locale) : ""}</p>
                        </div>
                        <span className={cn("text-[10px] font-bold px-2.5 py-0.5 rounded-full border", getStatusStyle(a.status))}>
                          {a.status === "PRESENT" ? "Παρών" : a.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                {isTeacher && (
                  <section className="card-aritma p-5 space-y-3 border-amber-300">
                    <h3 className="text-sm font-bold text-ink">Ιδιωτικές Παρατηρήσεις Καθηγητή</h3>
                    <textarea rows={3} value={privateNotes} onChange={(e) => setPrivateNotes(e.target.value)} className="input-aritma w-full text-xs" />
                    <button onClick={savePrivateNotes} className="btn-primary text-xs"><Save className="w-3.5 h-3.5" /> Αποθήκευση</button>
                  </section>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
