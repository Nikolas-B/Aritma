"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Send, Paperclip, Search, Hash, User, Plus, Sigma, ShieldCheck, FileText } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { MathText } from "@/components/MathText";
import { formatLocalizedTime } from "@/lib/i18n";
import { cn, getInitials } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function MessagesPage() {
  const { user, locale, toast, subscribeRealtime } = useApp();
  const [conversations, setConversations] = useState<any[]>([]);
  const [recipients, setRecipients] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchQ, setSearchQ] = useState("");
  const [draft, setDraft] = useState("");
  const [pendingFile, setPendingFile] = useState<{ id: string; originalName: string } | null>(null);
  const [showNewDm, setShowNewDm] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadData = useCallback(async () => {
    const qs = searchQ.trim() ? `?q=${encodeURIComponent(searchQ.trim())}` : "";
    const res = await fetch(`/api/messages${qs}`, { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      const list = d.conversations || [];
      setConversations(list);
      setRecipients(d.recipients || []);
      setSelectedId((prev) => prev || list[0]?.id || null);
    }
  }, [searchQ]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  useEffect(() => {
    return subscribeRealtime((ev) => {
      if (ev.type === "message:new") loadData();
    });
  }, [subscribeRealtime, loadData]);

  const activeConv = conversations.find((c) => c.id === selectedId) || null;

  useEffect(() => {
    if (!selectedId) return;
    fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_read", conversationId: selectedId }),
    }).catch(() => {});
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedId, activeConv?.messages?.length]);

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("scopeType", "MESSAGE");
    fd.append("scopeId", selectedId);
    const res = await fetch("/api/files", { method: "POST", body: fd });
    const d = await res.json();
    if (res.ok && d.file) setPendingFile(d.file);
    else toast({ title: d.error || "Αποτυχία μεταφόρτωσης", variant: "error" });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || (!draft.trim() && !pendingFile)) return;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: selectedId, content: draft.trim(), fileId: pendingFile?.id || null }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast({ title: d.error || "Αποτυχία αποστολής", variant: "error" });
      return;
    }
    setDraft("");
    setPendingFile(null);
    loadData();
  };

  const handleStartDirect = async (targetUserId: string) => {
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start_direct", targetUserId }),
    });
    const d = await res.json();
    if (res.ok && d.conversation) {
      setShowNewDm(false);
      await loadData();
      setSelectedId(d.conversation.id);
    } else {
      toast({ title: d.error || "Δεν επιτρέπεται η συνομιλία", variant: "error" });
    }
  };

  return (
    <AppShell>
      <div className="h-[calc(100vh-7.5rem)] flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Μηνύματα</h1>
            <p className="text-xs text-ink-muted flex items-center gap-1.5 mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Ασφαλής ζωντανή επικοινωνία καθηγητή-μαθητή και κανάλια τμημάτων
            </p>
          </div>
          <button onClick={() => setShowNewDm((v) => !v)} className="btn-primary text-xs">
            <Plus className="w-4 h-4" /> Νέο Μήνυμα
          </button>
        </div>

        {showNewDm && (
          <div className="card-aritma p-3.5 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-ink-secondary">Ξεκίνα συνομιλία με:</span>
            {recipients.map((r) => (
              <button key={r.id} onClick={() => handleStartDirect(r.id)} className="btn-secondary text-xs py-1">
                {r.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 min-h-0 card-aritma grid md:grid-cols-12 overflow-hidden">
          <div className="md:col-span-4 border-r border-border flex flex-col min-h-0">
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Αναζήτηση μηνυμάτων..."
                  className="input-aritma w-full pl-8 text-xs"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {conversations.map((c) => {
                const lastMsg = c.messages?.[c.messages.length - 1];
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={cn(
                      "w-full text-left p-3.5 hover:bg-surface-subtle transition-colors flex items-start gap-3",
                      selectedId === c.id && "bg-accent-soft/60"
                    )}
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#EDFFB8] text-[#567004] dark:bg-lime-500/20 dark:text-lime-300 flex items-center justify-center shrink-0">
                      {c.type === "CLASS_CHANNEL" ? <Hash className="w-4 h-4" /> : <User className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-ink truncate">{c.displayTitle}</p>
                        {c.unreadCount > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-ink-muted truncate mt-0.5">
                        {lastMsg ? lastMsg.content || "Συνημμένο αρχείο" : "Κανένα μήνυμα ακόμα"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-8 flex flex-col min-h-0">
            {!activeConv ? (
              <div className="flex-1 flex items-center justify-center text-xs text-ink-muted">
                Διάλεξε μια συνομιλία από αριστερά.
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/50">
                  <h2 className="text-sm font-bold text-ink">{activeConv.displayTitle}</h2>
                  <p className="text-[11px] text-ink-muted">
                    {activeConv.type === "CLASS_CHANNEL"
                      ? `Κανάλι τμήματος · ${activeConv.participants.length} μέλη`
                      : "Ιδιωτική συνομιλία"}
                  </p>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  {activeConv.messages.map((m: any) => {
                    const isMine = m.senderId === user?.id;
                    return (
                      <div key={m.id} className={cn("flex gap-2.5", isMine ? "justify-end" : "justify-start")}>
                        {!isMine && (
                          <div
                            className="w-7 h-7 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0 mt-1"
                            style={{ backgroundColor: m.sender?.avatarColor || "#5B46F6" }}
                          >
                            {getInitials(m.sender?.name || "?")}
                          </div>
                        )}
                        <div
                          className={cn(
                            "max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1.5 shadow-sm",
                            isMine
                              ? "bg-gradient-to-br from-[#D5661B] to-[#FD9647] text-white rounded-br-sm"
                              : "bg-surface-subtle text-ink border border-border rounded-bl-sm"
                          )}
                        >
                          {!isMine && <p className="text-[10px] font-bold opacity-80">{m.sender?.name}</p>}
                          {m.content && <MathText text={m.content} />}
                          {m.file && (
                            <a href={`/api/files/${m.file.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 underline font-semibold">
                              <FileText className="w-3.5 h-3.5" /> {m.file.originalName}
                            </a>
                          )}
                          <p className={cn("text-[10px] text-right", isMine ? "opacity-75" : "text-ink-muted")}>
                            {formatLocalizedTime(m.createdAt, locale)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                <form onSubmit={handleSend} className="p-3.5 border-t border-border space-y-2">
                  {pendingFile && (
                    <div className="text-xs px-2.5 py-1 rounded-lg bg-accent-soft text-accent font-semibold inline-flex items-center gap-2">
                      <Paperclip className="w-3 h-3" /> {pendingFile.originalName}
                      <button type="button" onClick={() => setPendingFile(null)} className="text-danger ml-1">×</button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <label className="btn-ghost p-2 cursor-pointer" title="Επισύναψη αρχείου">
                      <Paperclip className="w-4 h-4 text-accent" />
                      <input type="file" className="hidden" onChange={handleUploadAttachment} />
                    </label>
                    <button type="button" onClick={() => setDraft((d) => `${d} $\\frac{a}{b}$`)} className="btn-ghost p-2" title="Εισαγωγή τύπου">
                      <Sigma className="w-4 h-4 text-accent" />
                    </button>
                    <input
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Γράψε ένα μήνυμα..."
                      className="input-aritma flex-1 text-xs"
                    />
                    <button type="submit" className="btn-primary text-xs px-4">
                      <Send className="w-3.5 h-3.5" /> Αποστολή
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
