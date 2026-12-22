"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Folder,
  FileText,
  Star,
  Download,
  ExternalLink,
  Search,
  Plus,
  Trash2,
  Eye,
  X,
  Clock,
  Upload,
  Edit3,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { cn, formatBytes } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
const TYPE_LABELS: Record<string, string> = {
  ALL: "Όλα τα είδη",
  PDF: "PDF",
  WORKSHEET: "Φυλλάδιο Ασκήσεων",
  FORMULA_SHEET: "Τυπολόγιο",
  PRESENTATION: "Παρουσίαση",
  IMAGE: "Εικόνα",
  VIDEO_LINK: "Βίντεο / Σύνδεσμος",
  PAST_PAPER: "Παλιά Θέματα",
  WORKED_SOLUTION: "Λυμένες Ασκήσεις",
  REVISION: "Επανάληψη",
};

export default function ResourcesPage() {
  const { user, toast } = useApp();
  const isTeacher = user?.role === "TEACHER";

  const [resources, setResources] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [folderFilter, setFolderFilter] = useState("ALL");
  const [viewFilter, setViewFilter] = useState<"all" | "favorites" | "recent">("all");
  const [previewItem, setPreviewItem] = useState<any>(null);
  const [editingRes, setEditingRes] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    resourceType: "PDF",
    folder: "Ανάλυση / Σημειώσεις",
    educationalLevel: "Γ' Λυκείου",
    topic: "Ανάλυση",
    chapter: "",
    tags: "",
    externalUrl: "",
    fileId: "",
    classId: "",
    studentId: "",
    isPublicToAllStudents: true,
  });
  const [uploadedFileName, setUploadedFileName] = useState("");

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (searchQ.trim()) params.set("q", searchQ.trim());
    if (typeFilter !== "ALL") params.set("type", typeFilter);
    if (folderFilter !== "ALL") params.set("folder", folderFilter);

    const res = await fetch(`/api/resources?${params.toString()}`, { cache: "no-store" });
    if (res.ok) setResources((await res.json()).resources || []);

    if (isTeacher) {
      const [cRes, sRes] = await Promise.all([fetch("/api/classes"), fetch("/api/students")]);
      if (cRes.ok) setClasses((await cRes.json()).classes || []);
      if (sRes.ok) setStudents((await sRes.json()).students || []);
    }
  }, [searchQ, typeFilter, folderFilter, isTeacher]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  const folders = useMemo(() => {
    const set = new Set<string>();
    resources.forEach((r) => r.folder && set.add(r.folder));
    return ["ALL", ...Array.from(set).sort()];
  }, [resources]);

  const displayedResources = useMemo(() => {
    if (viewFilter === "favorites") return resources.filter((r) => r.isFavorite);
    if (viewFilter === "recent")
      return [...resources]
        .filter((r) => r.lastAccessedAt)
        .sort((a, b) => new Date(b.lastAccessedAt).getTime() - new Date(a.lastAccessedAt).getTime());
    return resources;
  }, [resources, viewFilter]);

  const toggleFavorite = async (id: string) => {
    await fetch(`/api/resources/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "favorite" }),
    });
    loadData();
  };

  const trackAccess = async (r: any) => {
    await fetch(`/api/resources/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "access" }),
    }).catch(() => {});
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scopeType", "RESOURCE");
    fd.append("scopeId", "pending");
    const res = await fetch("/api/files", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok && d.file) {
      setForm((f) => ({ ...f, fileId: d.file.id, title: f.title || d.file.originalName }));
      setUploadedFileName(d.file.originalName);
      toast({ title: "Το αρχείο ανέβηκε!", variant: "success" });
    } else {
      toast({ title: d.error || "Αποτυχία μεταφόρτωσης", variant: "error" });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        fileId: form.fileId || null,
        classId: form.classId || null,
        studentId: form.studentId || null,
      }),
    });
    if (!res.ok) {
      toast({ title: "Αποτυχία αποθήκευσης", variant: "error" });
      return;
    }
    toast({ title: "Το υλικό προστέθηκε στη βιβλιοθήκη!", variant: "success" });
    setShowCreate(false);
    setUploadedFileName("");
    setForm((f) => ({ ...f, title: "", description: "", externalUrl: "", fileId: "" }));
    loadData();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/resources/${id}`, { method: "DELETE" });
    toast({ title: "Το υλικό διαγράφηκε" });
    loadData();
  };

  const handleSaveEditedRes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRes) return;
    const res = await fetch(`/api/resources/${editingRes.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editingRes.title,
        description: editingRes.description,
        folder: editingRes.folder,
        topic: editingRes.topic,
        chapter: editingRes.chapter,
      }),
    });
    if (res.ok) {
      toast({ title: "Το υλικό ενημερώθηκε!", variant: "success" });
      setEditingRes(null);
      loadData();
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">
              Βιβλιοθήκη Υλικού
            </h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Φυλλάδια ασκήσεων, τυπολόγια, παλιά θέματα και σημειώσεις οργανωμένα ανά φάκελο.
            </p>
          </div>
          {isTeacher && (
            <button onClick={() => setShowCreate(true)} className="btn-primary text-xs">
              <Plus className="w-4 h-4" /> Ανέβασμα Υλικού
            </button>
          )}
        </div>

        <div className="card-aritma p-3.5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Αναζήτηση αρχείου, κεφαλαίου ή ενότητας..."
              className="input-aritma w-full pl-8 text-xs"
            />
          </div>

          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-aritma text-xs">
            {Object.entries(TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-border p-1 bg-surface-subtle text-xs">
            {[
              { id: "all", label: "Όλα" },
              { id: "favorites", label: "Αγαπημένα" },
              { id: "recent", label: "Πρόσφατα" },
            ].map((v) => (
              <button
                key={v.id}
                onClick={() => setViewFilter(v.id as any)}
                className={cn(
                  "px-3 py-1 rounded-lg font-semibold",
                  viewFilter === v.id ? "bg-accent text-white shadow-sm" : "text-ink-secondary"
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-3 card-aritma p-3 space-y-1">
            <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Φάκελοι
            </p>
            {folders.map((folder) => (
              <button
                key={folder}
                onClick={() => setFolderFilter(folder)}
                className={cn(
                  "w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center gap-2 font-semibold transition-colors",
                  folderFilter === folder
                    ? "bg-[#EDFFB8] text-[#4C6504] dark:bg-lime-500/20 dark:text-lime-300"
                    : "text-ink-secondary hover:bg-surface-subtle"
                )}
              >
                <Folder className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{folder === "ALL" ? "Όλοι οι φάκελοι" : folder}</span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-9 grid sm:grid-cols-2 gap-4">
            {displayedResources.map((r) => (
              <div key={r.id} className="card-aritma card-interactive p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#EDFFB8] text-[#567004] dark:bg-lime-500/20 dark:text-lime-300">
                      {TYPE_LABELS[r.resourceType] || r.resourceType}
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => toggleFavorite(r.id)} className="btn-ghost p-1" title="Αγαπημένο">
                        <Star className={cn("w-4 h-4", r.isFavorite ? "fill-amber-400 text-amber-400" : "text-ink-muted")} />
                      </button>
                      {isTeacher && (
                        <>
                          <button onClick={() => setEditingRes({ ...r })} className="btn-ghost p-1" title="Επεξεργασία">
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(r.id)} className="btn-ghost p-1 text-danger" title="Διαγραφή">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-ink">{r.title}</h3>
                  {r.description && <p className="text-xs text-ink-secondary line-clamp-2">{r.description}</p>}
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                    {r.topic && <span className="px-2 py-0.5 rounded-full bg-surface-subtle font-medium text-ink-secondary">{r.topic}</span>}
                    {r.classGroup?.name && <span className="px-2 py-0.5 rounded-full bg-accent-soft font-medium text-accent">{r.classGroup.name}</span>}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
                  <span className="text-[11px] text-ink-muted inline-flex items-center gap-1">
                    {r.file ? (
                      <>
                        <FileText className="w-3.5 h-3.5" /> {formatBytes(r.file.sizeBytes)}
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" /> Σύνδεσμος
                      </>
                    )}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {r.file && (
                      <>
                        <button onClick={() => { trackAccess(r); setPreviewItem(r); }} className="btn-ghost text-xs py-1 px-2">
                          <Eye className="w-3.5 h-3.5" /> Προβολή
                        </button>
                        <a href={`/api/files/${r.file.id}?download=1`} onClick={() => trackAccess(r)} className="btn-primary text-xs py-1 px-3">
                          <Download className="w-3.5 h-3.5" /> Λήψη
                        </a>
                      </>
                    )}
                    {r.externalUrl && (
                      <a href={r.externalUrl} target="_blank" rel="noreferrer" onClick={() => trackAccess(r)} className="btn-primary text-xs py-1 px-3">
                        <ExternalLink className="w-3.5 h-3.5" /> Άνοιγμα
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {previewItem?.file && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50" onClick={() => setPreviewItem(null)} />
            <div className="relative z-10 w-full max-w-3xl h-[80vh] card-aritma p-4 shadow-elevated flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink">{previewItem.title}</h3>
                <button onClick={() => setPreviewItem(null)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <iframe src={`/api/files/${previewItem.file.id}`} title={previewItem.title} className="flex-1 w-full rounded-xl border border-border bg-white" />
            </div>
          </div>
        )}

        {editingRes && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setEditingRes(null)} />
            <form onSubmit={handleSaveEditedRes} className="relative z-10 w-full max-w-md card-aritma p-6 shadow-elevated space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Επεξεργασία Υλικού</h3>
                <button type="button" onClick={() => setEditingRes(null)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <input required value={editingRes.title} onChange={(e) => setEditingRes({ ...editingRes, title: e.target.value })} placeholder="Τίτλος" className="input-aritma w-full" />
              <div className="grid grid-cols-2 gap-2">
                <input value={editingRes.folder || ""} onChange={(e) => setEditingRes({ ...editingRes, folder: e.target.value })} placeholder="Φάκελος" className="input-aritma" />
                <input value={editingRes.topic || ""} onChange={(e) => setEditingRes({ ...editingRes, topic: e.target.value })} placeholder="Ενότητα" className="input-aritma" />
              </div>
              <input value={editingRes.chapter || ""} onChange={(e) => setEditingRes({ ...editingRes, chapter: e.target.value })} placeholder="Κεφάλαιο" className="input-aritma w-full" />
              <textarea rows={3} value={editingRes.description || ""} onChange={(e) => setEditingRes({ ...editingRes, description: e.target.value })} placeholder="Περιγραφή" className="input-aritma w-full" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditingRes(null)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Αποθήκευση</button>
              </div>
            </form>
          </div>
        )}

        {showCreate && isTeacher && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/45" onClick={() => setShowCreate(false)} />
            <form onSubmit={handleCreate} className="relative z-10 w-full max-w-lg card-aritma p-6 shadow-elevated space-y-4 max-h-[90vh] overflow-y-auto text-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-ink">Προσθήκη Εκπαιδευτικού Υλικού</h3>
                <button type="button" onClick={() => setShowCreate(false)} className="btn-ghost p-1"><X className="w-4 h-4" /></button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Τίτλος" className="input-aritma sm:col-span-2" />
                <select value={form.resourceType} onChange={(e) => setForm({ ...form, resourceType: e.target.value })} className="input-aritma">
                  {Object.entries(TYPE_LABELS).filter(([k]) => k !== "ALL").map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
                <input value={form.folder} onChange={(e) => setForm({ ...form, folder: e.target.value })} placeholder="Φάκελος" className="input-aritma" />
                <input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} placeholder="Ενότητα" className="input-aritma" />
                <input value={form.chapter} onChange={(e) => setForm({ ...form, chapter: e.target.value })} placeholder="Κεφάλαιο" className="input-aritma" />
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Σύντομη περιγραφή" className="input-aritma sm:col-span-2" />
                <div className="sm:col-span-2 p-3.5 rounded-xl border-2 border-dashed border-accent/40 bg-accent-soft/20">
                  <label className="cursor-pointer inline-flex items-center gap-2 font-bold text-accent">
                    <Upload className="w-4 h-4" />
                    <span>{uploadedFileName || "Επιλογή αρχείου (PDF, εικόνα, έγγραφο)"}</span>
                    <input type="file" className="hidden" onChange={handleUploadFile} />
                  </label>
                </div>
                <input type="url" value={form.externalUrl} onChange={(e) => setForm({ ...form, externalUrl: e.target.value })} placeholder="Ή εξωτερικός σύνδεσμος (YouTube κλπ.)" className="input-aritma sm:col-span-2" />
                <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value, isPublicToAllStudents: !e.target.value && !form.studentId })} className="input-aritma">
                  <option value="">Όλοι οι μαθητές</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value, isPublicToAllStudents: !e.target.value && !form.classId })} className="input-aritma">
                  <option value="">Ή ένας μαθητής</option>
                  {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">Ακύρωση</button>
                <button type="submit" className="btn-primary">Αποθήκευση</button>
              </div>
            </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
