"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, KeyRound, ShieldAlert } from "lucide-react";
import { AritmaLogo } from "@/components/AritmaLogo";
import { MathBackground } from "@/components/MathBackground";
import { useApp } from "@/components/AppProvider";

function RegisterFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { refreshUser } = useApp();

  const [token, setToken] = useState(params.get("token") || "");
  const [inviteInfo, setInviteInfo] = useState<{
    email: string;
    studentName: string;
    educationalLevel: string;
  } | null>(null);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const verifyToken = async (tok: string) => {
    if (!tok.trim()) return;
    setError("");
    const res = await fetch(`/api/auth/register?token=${encodeURIComponent(tok.trim())}`);
    const data = await res.json();
    if (!res.ok) {
      setInviteInfo(null);
      setError(data.error || "Μη έγκυρος ή ληγμένος σύνδεσμος πρόσκλησης.");
      return;
    }
    setInviteInfo(data);
    setName(data.studentName || "");
  };

  useEffect(() => {
    const initial = params.get("token");
    if (initial) verifyToken(initial);
  }, [params]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim(), name, password, locale: "el" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Αποτυχία εγγραφής.");
        return;
      }
      await refreshUser();
      router.replace("/");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative">
      <MathBackground />
      <div className="w-full max-w-md card-aritma p-8 shadow-elevated space-y-6 relative z-10">
        <AritmaLogo size="md" />
        <div>
          <h1 className="text-xl font-extrabold text-ink">Εγγραφή με Πρόσκληση</h1>
          <p className="text-xs text-ink-secondary mt-1">
            Εισήγαγε τον κωδικό πρόσκλησης που σου έστειλε ο καθηγητής σου.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs flex items-center gap-2 font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!inviteInfo ? (
          <div className="space-y-3">
            <label className="block text-xs font-bold text-ink-secondary">Κωδικός Πρόσκλησης</label>
            <input type="text" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Επικόλλησε τον κωδικό εδώ" className="input-aritma w-full font-mono text-xs" />
            <button type="button" onClick={() => verifyToken(token)} className="btn-primary w-full">
              <KeyRound className="w-4 h-4" /> Έλεγχος Πρόσκλησης
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="p-3 rounded-xl bg-success-soft text-success text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Έγκυρη πρόσκληση για {inviteInfo.email}</p>
                {inviteInfo.educationalLevel && <p>Τάξη: {inviteInfo.educationalLevel}</p>}
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Ονοματεπώνυμο</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="input-aritma w-full" />
            </div>
            <div>
              <label className="block text-xs font-bold text-ink-secondary mb-1">Κωδικός Πρόσβασης (τουλάχιστον 8 χαρακτήρες)</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input-aritma w-full" />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? "Ενεργοποίηση..." : "Ολοκλήρωση Εγγραφής"}
            </button>
          </form>
        )}

        <p className="text-xs text-center text-ink-muted">
          Έχεις ήδη λογαριασμό;{" "}
          <Link href="/login" className="text-accent hover:underline font-bold">Σύνδεση</Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <RegisterFormInner />
    </Suspense>
  );
}
