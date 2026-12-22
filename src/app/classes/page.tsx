"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Archive, Users, FileCheck2, Calendar, FolderOpen, X, Edit3 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { cn, getInitials } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
const CLASS_COLORS = ["#D5661B", "#729508", "#FD9647", "#98BE18", "#B5520E", "#5A7804"];

export default function ClassesPage() {
  const { user, toast } = useApp();
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const [form, setForm] = useState({
    name: "",
    code: "",
    subject: "Μαθηματικά",
    educationalLevel: "Γ' Λυκείου",
    description: "",
    color: "#5B46F6",
    studentIds: [] as string[],
  });

  const loadData = useCallback(async () => {
    const [cRes, sRes] = await Promise.all([
      fetch("/api/classes", { cache: "no-store" }),
      fetch("/api/students", { cache: "no-store" }),
    ]);
    if (cRes.ok) setClasses((await cRes.json()).classes || []);
    if (sRes.ok) setStudents((await sRes.json()).students || []);
  }, []);

  useEffect(() => {
    if (user?.role === "TEACHER") loadData();
  }, [user, loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      toast({ title: "Αποτυχία δημιουργίας τμήματος", variant: "error" });
      return;
    }
    toast({ title: "Το τμήμα δημιουργήθηκε!", variant: "success" });
    setShowCreate(false);
    setForm({ name: "", code: "", subject: "Μαθηματικά", educationalLevel: "Γ' Λυκείου", description: "", color: "#5B46F6", studentIds: [] });
    loadData();
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch("/api/classes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editing.id,
        name: editing.name,
        subject: editing.subject,
        educationalLevel: editing.educationalLevel,
        description: editing.description,
        color: editing.color,
        studentIds: editing.selectedStudentIds,
      }),
    });
    if (res.ok) {
      toast({ title: "Το τμήμα ενημερώθηκε!", variant: "success" });
      setEditing(null);
      loadData();
    }
  };

  const toggleArchive = async (c: any) => {
    await fetch("/api/classes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, archived: !c.archived }),
    });
    toast({ title: c.archived ? "Το τμήμα επανήλθε" : "Το τμήμα αρχειοθετήθηκε" });
    loadData();
  };

  if (user?.role !== "TEACHER") {
    return (
      <AppShell>
        <div className="card-aritma p-10 text-center text-sm text-ink-muted">Απαιτείται πρόσβαση Καθηγητή.</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Τμήματα &amp; Ομάδες</h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Οργάνωσε τα τμήματα και τους μαθητές σου με χρωματική κωδικοποίηση.
            </p>
          </div>
          <button onClick={() => setShowCreate(true)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" /> Νέο Τμήμα
          </button>
        </div>

        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {classes.map((c) => (
            <div
              key={c.id}
              className={cn("card-aritma card-interactive p-5 flex flex-col justify-between gap-4 border-t-4", c.archived && "opacity-60")}
              style={{ borderTopColor: c.color }}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-surface-subtle text-ink-secondary">
                    {c.code}
                  </span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setEditing({ ...c, selectedStudentIds: c.enrollments.map((e: any) => e.student.id) })} className="btn-ghost p-1" title="Επεξεργασία"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => toggleArchive(c)} className="btn-ghost p-1" title="Αρχειοθέτηση"><Archive className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
                <div>
                  <h2 className="text-base font-bold text-ink">{c.name}</h2>
                  <p className="text-xs text-ink-muted mt-0.5">{c.subject} · {c.educationalLevel}</p>
                  {c.description && <p className="text-xs text-ink-secondary mt-2 line-clamp-2">{c.description}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {c.enrollments?.map((e: any) => (
                    <span key={e.student.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-subtle text-[11px] font-semibold">
                      <span className="w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center" style={{ backgroundColor: e.student.avatarColor }}>
                        {getInitials(e.student.name)}
                      </span>
                      {e.student.name}
                    </span>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-3 border-t border-border text-center text-[11px] font-semibold text-ink-muted">
                <div><Users className="w-3.5 h-3.5 mx-auto mb-0.5 text-accent" />{c._count?.enrollments || 0}</div>
                <div><FileCheck2 className="w-3.5 h-3.5 mx-auto mb-0.5 text-amber-500" />{c._count?.assignments || 0}</div>
                <div><Calendar className="w-3.5 h-3.5 mx-auto mb-0.5 text-sky-500" />{c._count?.events || 0}</div>
                <div><FolderOpen className="w-3.5 h-3.5 mx-auto mb-0.5 text-cyan-500" />{c._count?.resources || 0}</div>
              </div>
            </div>
          ))}
        </div>

        {(showCreate || editing) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => { setShowCreate(false); setEditing(null); }} />
            <form onSubmit={editing ? handleUpdate : handleCreate} className="relative z-10 w-full max-w-md card-aritma p-6 shadow-elevated space-y-4 text-xs max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">{editing ? `Επεξεργασία: ${editing.name}` : "Νέο Τμήμα"}</h3>
                <button type="button" onClick={() => { setShowCreate(false); setEditing(null); }} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-3">
                <input required value={editing ? editing.name : form.name} onChange={(e) => editing ? setEditing({ ...editing, name: e.target.value }) : setForm({ ...form, name: e.target.value })} placeholder="Όνομα τμήματος" className="input-aritma w-full" />
                {!editing && <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Κωδικός (π.χ. MATH-301)" className="input-aritma w-full font-mono" />}
                <div className="grid grid-cols-2 gap-2">
                  <input value={editing ? editing.subject : form.subject} onChange={(e) => editing ? setEditing({ ...editing, subject: e.target.value }) : setForm({ ...form, subject: e.target.value })} placeholder="Αντικείμενο" className="input-aritma" />
                  <input value={editing ? editing.educationalLevel : form.educationalLevel} onChange={(e) => editing ? setEditing({ ...editing, educationalLevel: e.target.value }) : setForm({ ...form, educationalLevel: e.target.value })} placeholder="Τάξη" className="input-aritma" />
                </div>
                <textarea rows={2} value={editing ? editing.description : form.description} onChange={(e) => editing ? setEditing({ ...editing, description: e.target.value }) : setForm({ ...form, description: e.target.value })} placeholder="Περιγραφή..." className="input-aritma w-full" />
                <div className="flex gap-2">
                  {CLASS_COLORS.map((col) => {
                    const activeCol = editing ? editing.color : form.color;
                    return (
                      <button key={col} type="button" onClick={() => editing ? setEditing({ ...editing, color: col }) : setForm({ ...form, color: col })} className={cn("w-6 h-6 rounded-full border-2", activeCol === col ? "border-ink scale-110" : "border-transparent")} style={{ backgroundColor: col }} />
                    );
                  })}
                </div>
                <div>
                  <p className="font-semibold text-ink-secondary mb-1">Μαθητές:</p>
                  {students.filter((s) => s.status === "ACTIVE").map((s) => {
                    const list: string[] = editing ? editing.selectedStudentIds : form.studentIds;
                    return (
                      <label key={s.id} className="flex items-center gap-2 py-0.5">
                        <input type="checkbox" checked={list.includes(s.id)} onChange={(e) => {
                          const next = e.target.checked ? [...list, s.id] : list.filter((x) => x !== s.id);
                          if (editing) setEditing({ ...editing, selectedStudentIds: next });
                          else setForm({ ...form, studentIds: next });
                        }} />
                        {s.name}
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => { setShowCreate(false); setEditing(null); }} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Αποθήκευση</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
