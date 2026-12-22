"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import { cn, getInitials } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */
export default function GradebookPage() {
  const { user } = useApp();
  const [classFilter, setClassFilter] = useState("ALL");
  const [data, setData] = useState<{ columns: any[]; rows: any[]; classes: any[] }>({
    columns: [],
    rows: [],
    classes: [],
  });

  const loadData = useCallback(async () => {
    const qs = classFilter !== "ALL" ? `?classId=${classFilter}` : "";
    const res = await fetch(`/api/gradebook${qs}`, { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, [classFilter]);

  useEffect(() => {
    if (user?.role === "TEACHER") loadData();
  }, [user, loadData]);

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
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">Βαθμολόγιο</h1>
            <p className="text-xs text-ink-muted mt-0.5">
              Συγκεντρωτικός πίνακας όλων των βαθμών σε ασκήσεις και κουίζ.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="input-aritma text-xs">
              <option value="ALL">Όλα τα τμήματα</option>
              {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <a href={`/api/gradebook?export=csv${classFilter !== "ALL" ? `&classId=${classFilter}` : ""}`} className="btn-primary text-xs">
              <Download className="w-3.5 h-3.5" /> Εξαγωγή CSV
            </a>
          </div>
        </div>

        <div className="card-aritma overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-surface-subtle border-b border-border text-left">
              <tr>
                <th className="p-3.5 font-bold text-ink sticky left-0 bg-surface-subtle min-w-[200px]">Μαθητής</th>
                <th className="p-3.5 font-bold text-ink text-center">Μέσος Όρος</th>
                {data.columns.map((col) => (
                  <th key={col.id} className="p-3.5 min-w-[140px]">
                    <p className="text-[10px] font-bold uppercase text-accent">{col.kind === "QUIZ" ? "Κουίζ" : "Άσκηση"}</p>
                    <p className="font-bold text-ink line-clamp-1">{col.title}</p>
                    <p className="text-[10px] font-mono text-ink-muted">/{col.maxMarks}</p>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.rows.map((row) => (
                <tr key={row.studentId} className="hover:bg-surface-subtle/40">
                  <td className="p-3.5 sticky left-0 bg-surface">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full text-[11px] font-bold text-white flex items-center justify-center shrink-0" style={{ backgroundColor: row.avatarColor }}>
                        {getInitials(row.name)}
                      </div>
                      <div>
                        <p className="font-bold text-ink">{row.name}</p>
                        <p className="text-[10px] text-ink-muted">{row.classes.join(", ")}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 text-center font-mono font-bold">
                    {row.averagePct !== null ? (
                      <span className={cn("px-2.5 py-0.5 rounded-full", row.averagePct >= 80 ? "bg-emerald-100 text-emerald-700" : "bg-accent-soft text-accent")}>
                        {row.averagePct}%
                      </span>
                    ) : "—"}
                  </td>
                  {data.columns.map((col) => {
                    const cell = row.cells[col.id];
                    return (
                      <td key={col.id} className="p-3.5 font-mono">
                        {cell?.score !== null && cell?.score !== undefined ? (
                          <span className="font-bold text-ink">{cell.score}<span className="text-ink-muted font-normal">/{cell.max}</span></span>
                        ) : (
                          <span className="text-[11px] text-ink-muted">{cell?.status === "SUBMITTED" ? "Εκκρεμεί" : "—"}</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
