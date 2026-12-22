"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, Activity, Lock, Users, FileText, KeyRound, Layers, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { formatLocalizedDate } from "@/lib/i18n";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function AdminPage() {
  const { user, locale } = useApp();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (user?.role === "TEACHER") {
      fetch("/api/admin", { cache: "no-store" }).then((r) => r.json()).then(setData);
    }
  }, [user]);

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
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Διαχείριση &amp; Ασφάλεια</h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Έλεγχος πρόσβασης, προστασία δεδομένων μαθητών και ιστορικό ενεργειών.
          </p>
        </div>

        {data && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: "Ενεργές Συνεδρίες", value: data.stats.activeSessions, icon: KeyRound },
                { label: "Ενεργοί Μαθητές", value: data.stats.activeStudents, icon: Users },
                { label: "Ενεργά Τμήματα", value: data.stats.activeClasses, icon: Layers },
                { label: "Ιδιωτικά Αρχεία", value: data.stats.privateFilesCount, icon: Lock },
                { label: "Ασκήσεις", value: data.stats.totalAssignments, icon: FileText },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <div key={m.label} className="card-aritma p-4">
                    <div className="flex items-center justify-between text-ink-muted">
                      <span className="text-xs font-semibold">{m.label}</span>
                      <Icon className="w-4 h-4 text-accent" />
                    </div>
                    <p className="font-mono text-2xl font-extrabold text-ink mt-2">{m.value}</p>
                  </div>
                );
              })}
            </div>

            <section className="card-aritma p-5 space-y-3">
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" /> Ενεργοί Κανόνες Ασφάλειας
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {[
                  { title: "Εγγραφή μόνο με πρόσκληση", desc: "Ασφαλείς σύνδεσμοι μίας χρήσης με ημερομηνία λήξης." },
                  { title: "Κλειστά μηνύματα μαθητών", desc: "Απαγορεύονται τα ιδιωτικά μηνύματα μεταξύ μαθητών." },
                  { title: "Προστατευμένα Αρχεία", desc: "Έλεγχος δικαιωμάτων σε κάθε λήψη αρχείου." },
                  { title: "Έλεγχος Ρόλων (RBAC)", desc: "Κάθε μαθητής βλέπει μόνο τα δικά του δεδομένα." },
                ].map((p) => (
                  <div key={p.title} className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 space-y-1">
                    <p className="font-bold text-ink flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> {p.title}
                    </p>
                    <p className="text-[11px] text-ink-secondary">{p.desc}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="card-aritma overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                  <Activity className="w-4 h-4 text-accent" /> Ιστορικό Ενεργειών (Audit Log)
                </h2>
                <span className="text-xs text-ink-muted">Τελευταίες {data.auditLogs.length} εγγραφές</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-surface-subtle border-b border-border text-left text-[11px] uppercase text-ink-muted">
                    <tr>
                      <th className="p-3">Ώρα</th>
                      <th className="p-3">Χρήστης</th>
                      <th className="p-3">Ενέργεια</th>
                      <th className="p-3">Τύπος</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.auditLogs.map((log: any) => (
                      <tr key={log.id} className="hover:bg-surface-subtle/30">
                        <td className="p-3 font-mono text-[11px] text-ink-muted whitespace-nowrap">
                          {formatLocalizedDate(log.createdAt, locale, { dateStyle: "short", timeStyle: "medium" })}
                        </td>
                        <td className="p-3 font-semibold text-ink">{log.actor ? log.actor.name : "Σύστημα"}</td>
                        <td className="p-3 font-mono font-semibold text-accent">{log.action}</td>
                        <td className="p-3 text-ink-secondary">{log.entityType}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
