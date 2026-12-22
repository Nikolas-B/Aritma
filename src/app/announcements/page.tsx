"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Pin,
  Plus,
  MessageSquare,
  CheckCircle2,
  Eye,
  Archive,
  Trash2,
  Send,
  Paperclip,
  X,
  Edit3,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { formatLocalizedDate } from "@/lib/i18n";
import { cn, getInitials } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function AnnouncementsPage() {
  const { user, locale, toast } = useApp();
  const isTeacher = user?.role === "TEACHER";

  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [editingAnn, setEditingAnn] = useState<any>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ id: string; name: string }>>([]);

  const [form, setForm] = useState({
    title: "",
    content: "",
    targetType: "ALL",
    targetClassId: "",
    targetStudentId: "",
    pinned: false,
    allowComments: true,
    publishAt: "",
  });

  const loadData = useCallback(async () => {
    const res = await fetch("/api/announcements", { cache: "no-store" });
    if (res.ok) setAnnouncements((await res.json()).announcements || []);
    if (isTeacher) {
      const [cRes, sRes] = await Promise.all([fetch("/api/classes"), fetch("/api/students")]);
      if (cRes.ok) setClasses((await cRes.json()).classes || []);
      if (sRes.ok) setStudents((await sRes.json()).students || []);
    }
  }, [isTeacher]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scopeType", "ANNOUNCEMENT");
    fd.append("scopeId", "pending");
    const res = await fetch("/api/files", { method: "POST", body: fd });
    const d = await res.json();
    setUploading(false);
    if (res.ok && d.file) {
      setUploadedFiles((prev) => [...prev, { id: d.file.id, name: d.file.originalName }]);
    } else {
      toast({ title: d.error || "Αποτυχία μεταφόρτωσης", variant: "error" });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        publishAt: form.publishAt ? new Date(form.publishAt).toISOString() : undefined,
        fileIds: uploadedFiles.map((f) => f.id),
      }),
    });
    if (!res.ok) {
      toast({ title: "Αποτυχία δημοσίευσης", variant: "error" });
      return;
    }
    toast({ title: "Η ανακοίνωση δημοσιεύτηκε!", variant: "success" });
    setShowCreate(false);
    setUploadedFiles([]);
    setForm({
      title: "",
      content: "",
      targetType: "ALL",
      targetClassId: "",
      targetStudentId: "",
      pinned: false,
      allowComments: true,
      publishAt: "",
    });
    loadData();
  };

  const togglePin = async (a: any) => {
    await fetch(`/api/announcements/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !a.pinned }),
    });
    loadData();
  };

  const toggleArchive = async (a: any) => {
    await fetch(`/api/announcements/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ archived: !a.archived }),
    });
    loadData();
  };

  const deleteAnnouncement = async (id: string) => {
    await fetch(`/api/announcements/${id}`, { method: "DELETE" });
    toast({ title: "Η ανακοίνωση διαγράφηκε" });
    loadData();
  };

  const saveEditedAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAnn) return;
    const res = await fetch(`/api/announcements/${editingAnn.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editingAnn.title,
        content: editingAnn.content,
        pinned: editingAnn.pinned,
        allowComments: editingAnn.allowComments,
      }),
    });
    if (res.ok) {
      toast({ title: "Η ανακοίνωση ενημερώθηκε!", variant: "success" });
      setEditingAnn(null);
      loadData();
    }
  };

  const acknowledge = async (id: string) => {
    await fetch(`/api/announcements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "acknowledge" }),
    });
    toast({ title: "Επιβεβαιώθηκε η ανάγνωση!", variant: "success" });
    loadData();
  };

  const postComment = async (id: string) => {
    const content = (commentDrafts[id] || "").trim();
    if (!content) return;
    const res = await fetch(`/api/announcements/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "comment", content }),
    });
    if (res.ok) {
      setCommentDrafts((prev) => ({ ...prev, [id]: "" }));
      loadData();
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Ανακοινώσεις</h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Σημαντικές ενημερώσεις, ύλη διαγωνισμάτων και νέα των τμημάτων.
            </p>
          </div>
          {isTeacher && (
            <button onClick={() => setShowCreate(true)} className="btn-primary text-xs">
              <Plus className="w-4 h-4" /> Νέα Ανακοίνωση
            </button>
          )}
        </div>

        <div className="space-y-4">
          {announcements.map((a) => {
            const myRead = a.reads?.find((r: any) => r.userId === user?.id);
            return (
              <article
                key={a.id}
                className={cn(
                  "card-aritma p-6 space-y-4",
                  a.pinned && "border-l-4 border-l-rose-500",
                  a.archived && "opacity-60"
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.pinned && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
                          <Pin className="w-3 h-3" /> Καρφιτσωμένη
                        </span>
                      )}
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-accent-soft text-accent">
                        {a.targetType === "ALL"
                          ? "Όλοι οι μαθητές"
                          : a.targetType === "CLASS"
                            ? a.targetClass?.name || "Τμήμα"
                            : a.targetStudent?.name || "Μαθητής"}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-ink">{a.title}</h2>
                    <p className="text-xs text-ink-muted">
                      {a.author?.name} ·{" "}
                      {formatLocalizedDate(a.publishAt, locale, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>

                  {isTeacher && (
                    <div className="flex items-center gap-1">
                      <button onClick={() => setEditingAnn({ ...a })} className="btn-ghost p-1.5" title="Επεξεργασία">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => togglePin(a)} className="btn-ghost p-1.5" title="Καρφίτσωμα">
                        <Pin className={cn("w-4 h-4", a.pinned && "text-rose-500")} />
                      </button>
                      <button onClick={() => toggleArchive(a)} className="btn-ghost p-1.5" title="Αρχειοθέτηση">
                        <Archive className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteAnnouncement(a.id)} className="btn-ghost p-1.5 text-danger" title="Διαγραφή">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <MathText text={a.content} className="text-sm text-ink-secondary" />

                {a.files?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {a.files.map((f: any) => (
                      <a
                        key={f.id}
                        href={`/api/files/${f.id}?download=1`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface-subtle text-xs font-medium hover:border-accent"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-accent" />
                        {f.originalName}
                      </a>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border text-xs">
                  {isTeacher ? (
                    <div className="flex items-center gap-2 text-ink-muted">
                      <Eye className="w-3.5 h-3.5 text-accent" />
                      <span>
                        Διαβάστηκε από {a.reads?.length || 0} μαθητές
                        {a.reads?.length > 0 ? `: ${a.reads.map((r: any) => r.user?.name).join(", ")}` : ""}
                      </span>
                    </div>
                  ) : (
                    <button
                      onClick={() => acknowledge(a.id)}
                      disabled={myRead?.acknowledged}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors",
                        myRead?.acknowledged
                          ? "bg-success-soft text-success border-success/25"
                          : "bg-surface hover:bg-surface-subtle border-border-strong text-ink"
                      )}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {myRead?.acknowledged ? "Το είδα ✓" : "Επιβεβαίωση ανάγνωσης"}
                    </button>
                  )}

                  <span className="text-ink-muted inline-flex items-center gap-1 font-medium">
                    <MessageSquare className="w-3.5 h-3.5" />
                    {a.comments?.length || 0} σχόλια
                  </span>
                </div>

                {(a.allowComments || a.comments?.length > 0) && (
                  <div className="space-y-3 pt-1">
                    {a.comments?.map((c: any) => (
                      <div key={c.id} className="flex gap-2.5 text-xs">
                        <div
                          className="w-7 h-7 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0 mt-0.5"
                          style={{ backgroundColor: c.author?.avatarColor || "#5B46F6" }}
                        >
                          {getInitials(c.author?.name || "?")}
                        </div>
                        <div className="flex-1 bg-surface-subtle rounded-xl px-3.5 py-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-ink">{c.author?.name}</span>
                            <span className="text-[10px] text-ink-muted">
                              {formatLocalizedDate(c.createdAt, locale, { dateStyle: "short", timeStyle: "short" })}
                            </span>
                          </div>
                          <MathText text={c.content} className="text-ink-secondary mt-1" />
                        </div>
                      </div>
                    ))}

                    {a.allowComments && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentDrafts[a.id] || ""}
                          onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [a.id]: e.target.value }))}
                          onKeyDown={(e) => e.key === "Enter" && postComment(a.id)}
                          placeholder="Γράψε σχόλιο ή απορία..."
                          className="input-aritma flex-1 text-xs"
                        />
                        <button onClick={() => postComment(a.id)} className="btn-primary text-xs px-3.5">
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {editingAnn && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setEditingAnn(null)} />
            <form onSubmit={saveEditedAnnouncement} className="relative z-10 w-full max-w-xl card-aritma p-6 shadow-elevated space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Επεξεργασία Ανακοίνωσης</h3>
                <button type="button" onClick={() => setEditingAnn(null)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <input required value={editingAnn.title} onChange={(e) => setEditingAnn({ ...editingAnn, title: e.target.value })} className="input-aritma w-full" />
              <textarea required rows={5} value={editingAnn.content} onChange={(e) => setEditingAnn({ ...editingAnn, content: e.target.value })} className="input-aritma w-full" />
              <div className="flex gap-4">
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={editingAnn.pinned} onChange={(e) => setEditingAnn({ ...editingAnn, pinned: e.target.checked })} /> Καρφιτσωμένη
                </label>
                <label className="flex items-center gap-2 font-semibold">
                  <input type="checkbox" checked={editingAnn.allowComments} onChange={(e) => setEditingAnn({ ...editingAnn, allowComments: e.target.checked })} /> Επιτρέπονται σχόλια
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingAnn(null)} className="btn-secondary">Ακύρωση</button>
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
              onSubmit={handleCreate}
              className="relative z-10 w-full max-w-xl card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Νέα Ανακοίνωση</h3>
                <button type="button" onClick={() => setShowCreate(false)} className="btn-ghost p-1">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="input-aritma w-full"
                  placeholder="Τίτλος ανακοίνωσης"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={form.targetType}
                    onChange={(e) => setForm({ ...form, targetType: e.target.value })}
                    className="input-aritma w-full"
                  >
                    <option value="ALL">Προς όλους τους μαθητές</option>
                    <option value="CLASS">Συγκεκριμένο τμήμα</option>
                    <option value="STUDENT">Συγκεκριμένος μαθητής</option>
                  </select>
                  {form.targetType === "CLASS" && (
                    <select
                      required
                      value={form.targetClassId}
                      onChange={(e) => setForm({ ...form, targetClassId: e.target.value })}
                      className="input-aritma w-full"
                    >
                      <option value="">Επιλογή τμήματος</option>
                      {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  )}
                  {form.targetType === "STUDENT" && (
                    <select
                      required
                      value={form.targetStudentId}
                      onChange={(e) => setForm({ ...form, targetStudentId: e.target.value })}
                      className="input-aritma w-full"
                    >
                      <option value="">Επιλογή μαθητή</option>
                      {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  )}
                </div>
                <textarea
                  required
                  rows={5}
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                  className="input-aritma w-full"
                  placeholder="Κείμενο ανακοίνωσης (υποστηρίζει μαθηματικούς τύπους $...$)..."
                />
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 font-medium">
                    <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
                    Καρφίτσωμα στην κορυφή
                  </label>
                  <label className="flex items-center gap-2 font-medium">
                    <input type="checkbox" checked={form.allowComments} onChange={(e) => setForm({ ...form, allowComments: e.target.checked })} />
                    Επιτρέπονται σχόλια
                  </label>
                </div>
                <div>
                  <input type="file" onChange={handleUploadFile} />
                  {uploading && <span className="ml-2 text-ink-muted">Μεταφόρτωση...</span>}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Δημοσίευση</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
