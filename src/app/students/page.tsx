"use client";

import React, { useCallback, useEffect, useState } from "react";
import { UserPlus, Copy, Archive, CheckCircle2, Ban, Shield, X, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatLocalizedDate } from "@/lib/i18n";
import { cn, getInitials, getStatusStyle } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function StudentsPage() {
  const { user, locale, toast } = useApp();
  const [students, setStudents] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showInvite, setShowInvite] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [editingStudent, setEditingStudent] = useState<any>(null);

  const [inviteForm, setInviteForm] = useState({
    studentName: "",
    email: "",
    educationalLevel: "Γ' Λυκείου",
    classIds: [] as string[],
  });

  const loadData = useCallback(async () => {
    const res = await fetch(`/api/students?status=${statusFilter}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setStudents(d.students || []);
      setInvitations(d.invitations || []);
      setClasses(d.classes || []);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (user?.role === "TEACHER") loadData();
  }, [user, loadData]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/students", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inviteForm),
    });
    const d = await res.json();
    if (!res.ok) {
      toast({ title: d.error || "Αποτυχία δημιουργίας πρόσκλησης", variant: "error" });
      return;
    }
    setGeneratedLink(d.inviteUrl);
    toast({ title: "Ο σύνδεσμος πρόσκλησης δημιουργήθηκε!", variant: "success" });
    setInviteForm({ studentName: "", email: "", educationalLevel: "Γ' Λυκείου", classIds: [] });
    loadData();
  };

  const updateStudentStatus = async (id: string, status: string) => {
    const res = await fetch("/api/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      toast({ title: "Η κατάσταση ενημερώθηκε", variant: "success" });
      loadData();
    }
  };

  const saveStudentEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    const res = await fetch("/api/students", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingStudent.id,
        educationalLevel: editingStudent.educationalLevel,
        subjects: editingStudent.subjects,
        guardianEmail: editingStudent.guardianEmail,
        classIds: editingStudent.selectedClassIds,
        permissions: editingStudent.parsedPermissions,
      }),
    });
    if (res.ok) {
      toast({ title: "Τα στοιχεία του μαθητή ενημερώθηκαν!", variant: "success" });
      setEditingStudent(null);
      loadData();
    }
  };

  if (user?.role !== "TEACHER") {
    return (
      <AppShell>
        <div className="card-aritma p-10 text-center text-sm text-ink-muted">
          Απαιτείται πρόσβαση Καθηγητή.
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Μαθητές</h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Πρόσκληση νέων μαθητών, ανάθεση σε τμήματα και διαχείριση λογαριασμών.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-aritma text-xs">
              <option value="ALL">Όλοι</option>
              <option value="ACTIVE">Ενεργοί</option>
              <option value="INACTIVE">Ανενεργοί</option>
              <option value="ARCHIVED">Αρχειοθετημένοι</option>
            </select>
            <button onClick={() => setShowInvite(true)} className="btn-primary text-xs">
              <UserPlus className="w-4 h-4" /> Πρόσκληση Μαθητή
            </button>
          </div>
        </div>

        {invitations.length > 0 && (
          <section className="card-aritma p-4 space-y-2.5">
            <h2 className="text-xs font-bold uppercase text-ink-muted">
              Ενεργοί Σύνδεσμοι Πρόσκλησης ({invitations.length})
            </h2>
            <div className="divide-y divide-border text-xs">
              {invitations.map((inv) => {
                const url = `${typeof window !== "undefined" ? window.location.origin : ""}/register?token=${inv.token}`;
                return (
                  <div key={inv.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">{inv.studentName} ({inv.email})</p>
                      <p className="text-[11px] text-ink-muted">Λήγει: {formatLocalizedDate(inv.expiresAt, locale)}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => { navigator.clipboard?.writeText(url); toast({ title: "Αντιγράφηκε!", variant: "success" }); }}
                        className="btn-secondary text-xs py-1"
                      >
                        <Copy className="w-3.5 h-3.5" /> Αντιγραφή Συνδέσμου
                      </button>
                      <button onClick={async () => { await fetch(`/api/students?inviteId=${inv.id}`, { method: "DELETE" }); loadData(); }} className="btn-ghost p-1 text-danger">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <div className="card-aritma overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-surface-subtle border-b border-border text-left text-[11px] uppercase text-ink-muted">
              <tr>
                <th className="p-3.5">Μαθητής</th>
                <th className="p-3.5">Τάξη</th>
                <th className="p-3.5">Τμήματα</th>
                <th className="p-3.5">Δραστηριότητα</th>
                <th className="p-3.5">Κατάσταση</th>
                <th className="p-3.5 text-right">Ενέργειες</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-surface-subtle/40">
                  <td className="p-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0" style={{ backgroundColor: s.avatarColor }}>
                        {getInitials(s.name)}
                      </div>
                      <div>
                        <p className="font-bold text-ink">{s.name}</p>
                        <p className="text-[11px] text-ink-muted">{s.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 text-ink-secondary">{s.educationalLevel || "—"}</td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap gap-1">
                      {s.enrollments?.map((e: any) => (
                        <span key={e.classGroup.id} className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-accent-soft text-accent">
                          {e.classGroup.name}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="p-3.5 font-mono text-ink-muted">
                    {s._count?.submissions || 0} ασκ. · {s._count?.quizAttempts || 0} κουίζ
                  </td>
                  <td className="p-3.5">
                    <span className={cn("px-2.5 py-0.5 rounded-full border text-[10px] font-bold", getStatusStyle(s.status))}>
                      {s.status === "ACTIVE" ? "Ενεργός" : s.status === "ARCHIVED" ? "Αρχείο" : "Ανενεργός"}
                    </span>
                  </td>
                  <td className="p-3.5 text-right space-x-1">
                    <button
                      onClick={() => {
                        let parsed = { canMessageClass: true, canRequestReschedule: true, canUseCollabWhiteboard: true };
                        try { parsed = { ...parsed, ...JSON.parse(s.permissions || "{}") }; } catch {}
                        setEditingStudent({ ...s, selectedClassIds: s.enrollments.map((e: any) => e.classGroup.id), parsedPermissions: parsed });
                      }}
                      className="btn-secondary text-xs py-1 px-2.5"
                    >
                      <Shield className="w-3 h-3" /> Διαχείριση
                    </button>
                    {s.status === "ACTIVE" ? (
                      <button onClick={() => updateStudentStatus(s.id, "INACTIVE")} className="btn-ghost p-1 text-warning" title="Απενεργοποίηση"><Ban className="w-3.5 h-3.5" /></button>
                    ) : (
                      <button onClick={() => updateStudentStatus(s.id, "ACTIVE")} className="btn-ghost p-1 text-success" title="Ενεργοποίηση"><CheckCircle2 className="w-3.5 h-3.5" /></button>
                    )}
                    {s.status !== "ARCHIVED" && (
                      <button onClick={() => updateStudentStatus(s.id, "ARCHIVED")} className="btn-ghost p-1 text-ink-muted" title="Αρχειοθέτηση"><Archive className="w-3.5 h-3.5" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showInvite && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setShowInvite(false)} />
            <form onSubmit={handleInvite} className="relative z-10 w-full max-w-md card-aritma p-6 shadow-elevated space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Πρόσκληση Νέου Μαθητή</h3>
                <button type="button" onClick={() => setShowInvite(false)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              {generatedLink && (
                <div className="p-3 rounded-xl bg-success-soft text-success space-y-1.5">
                  <p className="font-bold">Έτοιμος σύνδεσμος πρόσκλησης:</p>
                  <p className="font-mono text-[11px] break-all">{generatedLink}</p>
                </div>
              )}
              <div className="space-y-3">
                <input required value={inviteForm.studentName} onChange={(e) => setInviteForm({ ...inviteForm, studentName: e.target.value })} placeholder="Ονοματεπώνυμο μαθητή" className="input-aritma w-full" />
                <input type="email" required value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} placeholder="Email μαθητή" className="input-aritma w-full" />
                <input value={inviteForm.educationalLevel} onChange={(e) => setInviteForm({ ...inviteForm, educationalLevel: e.target.value })} placeholder="Τάξη (π.χ. Γ' Λυκείου)" className="input-aritma w-full" />
                <div>
                  <p className="font-semibold text-ink-secondary mb-1">Ένταξη σε τμήματα:</p>
                  {classes.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 py-0.5">
                      <input type="checkbox" checked={inviteForm.classIds.includes(c.id)} onChange={(e) => setInviteForm((p) => ({ ...p, classIds: e.target.checked ? [...p.classIds, c.id] : p.classIds.filter((x) => x !== c.id) }))} />
                      {c.name}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowInvite(false)} className="btn-secondary">Κλείσιμο</button>
                <button type="submit" className="btn-primary">Δημιουργία Συνδέσμου</button>
              </div>
            </form>
          </div>
        )}

        {editingStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setEditingStudent(null)} />
            <form onSubmit={saveStudentEdits} className="relative z-10 w-full max-w-md card-aritma p-6 shadow-elevated space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Διαχείριση — {editingStudent.name}</h3>
                <button type="button" onClick={() => setEditingStudent(null)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-3">
                <input value={editingStudent.educationalLevel || ""} onChange={(e) => setEditingStudent({ ...editingStudent, educationalLevel: e.target.value })} placeholder="Τάξη" className="input-aritma w-full" />
                <input value={editingStudent.guardianEmail || ""} onChange={(e) => setEditingStudent({ ...editingStudent, guardianEmail: e.target.value })} placeholder="Email γονέα" className="input-aritma w-full" />
                <div>
                  <p className="font-semibold text-ink-secondary mb-1">Τμήματα:</p>
                  {classes.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 py-0.5">
                      <input type="checkbox" checked={editingStudent.selectedClassIds.includes(c.id)} onChange={(e) => setEditingStudent((p: any) => ({ ...p, selectedClassIds: e.target.checked ? [...p.selectedClassIds, c.id] : p.selectedClassIds.filter((x: string) => x !== c.id) }))} />
                      {c.name}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingStudent(null)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Αποθήκευση</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
