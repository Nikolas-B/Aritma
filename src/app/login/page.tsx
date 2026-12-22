"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Lock, Mail, KeyRound, Sparkles, GraduationCap, UserCheck } from "lucide-react";
import { AritmaLogo } from "@/components/AritmaLogo";
import { MathBackground } from "@/components/MathBackground";
import { useApp } from "@/components/AppProvider";

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useApp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [resetMode, setResetMode] = useState<"none" | "request" | "confirm">("none");
  const [resetEmail, setResetEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  const signInWith = async (loginEmail: string, loginPassword: string) => {
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Αποτυχία σύνδεσης. Έλεγξε τα στοιχεία σου.");
        return;
      }
      await refreshUser();
      router.replace("/");
    } catch {
      setError("Σφάλμα σύνδεσης. Προσπάθησε ξανά.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInWith(email, password);
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage("");
    setError("");
    const res = await fetch("/api/auth/password-reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "request", email: resetEmail }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Δεν ήταν δυνατή η επεξεργασία.");
      return;
    }
    setResetMessage(
      data.devResetToken
        ? `Εκδόθηκε κωδικός επαναφοράς: ${data.devResetToken}`
        : "Εάν υπάρχει λογαριασμός, στάλθηκαν οδηγίες επαναφοράς."
    );
    if (data.devResetToken) setResetToken(data.devResetToken);
    setResetMode("confirm");
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/auth/password-reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "confirm", token: resetToken, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Αποτυχία αλλαγής κωδικού.");
      return;
    }
    setResetMessage("Ο κωδικός ενημερώθηκε! Μπορείς να συνδεθείς.");
    setResetMode("none");
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 relative">
      <MathBackground />

      {/* Left Brand Orange + Lime Hero */}
      <div className="hidden lg:flex flex-col justify-between p-12 hero-gradient text-white relative overflow-hidden z-10">
        <div className="relative z-10">
          <AritmaLogo size="lg" light />
        </div>

        <div className="max-w-md space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/20 backdrop-blur-sm border border-white/30 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-[#EDFFB8]" />
            Ψηφιακή Τάξη Μαθηματικών
          </div>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Μάθε &amp; δίδαξε Μαθηματικά εύκολα, ζωντανά και οργανωμένα.
          </h1>
          <p className="text-sm leading-relaxed text-white/95">
            Ημερολόγιο μαθημάτων με Google Meet, ασκήσεις, ζωντανός πίνακας iPad &amp; Apple Pencil,
            γραφικές παραστάσεις, μηνύματα και παρακολούθηση προόδου σε έναν χώρο.
          </p>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 p-4">
              <p className="font-mono text-xl font-extrabold text-[#EDFFB8]">f(x)</p>
              <p className="text-xs text-white mt-1 font-semibold">Πίνακας &amp; Γραφήματα</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 p-4">
              <p className="font-mono text-xl font-extrabold text-[#EDFFB8]">iPad</p>
              <p className="text-xs text-white mt-1 font-semibold">Ζωντανή Σύνδεση QR</p>
            </div>
            <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 p-4">
              <p className="font-mono text-xl font-extrabold text-[#EDFFB8]">Meet</p>
              <p className="text-xs text-white mt-1 font-semibold">Online Μαθήματα</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-white/80 relative z-10 font-semibold">
          aritma. — Ιδιωτικός ψηφιακός χώρος Μαθηματικών
        </p>
      </div>

      {/* Right Straightforward Login Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10 relative z-10">
        <div className="w-full max-w-md card-aritma p-7 sm:p-8 shadow-elevated space-y-6">
          <div className="lg:hidden">
            <AritmaLogo size="lg" />
          </div>

          {resetMode === "none" ? (
            <>
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink">Καλώς ήρθες!</h2>
                <p className="text-sm text-ink-secondary mt-1">
                  Διάλεξε γρήγορη είσοδο με 1 κλικ ή συνδέσου με το email σου.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-accent">
                  Γρήγορη είσοδος με 1 κλικ
                </p>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => signInWith("elena@aritma.edu", "Aritma2026!")}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl bg-gradient-to-r from-[#D5661B] to-[#FD9647] text-white font-bold text-sm shadow-md shadow-orange-600/30 hover:brightness-105 transition-all"
                >
                  <span className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-white/20 flex items-center justify-center">
                      <GraduationCap className="w-5 h-5" />
                    </span>
                    <span className="text-left">
                      <span className="block">Είσοδος ως Καθηγήτρια</span>
                      <span className="block text-[11px] font-normal text-white/90">
                        Δρ. Έλενα Βανς · Πλήρης διαχείριση
                      </span>
                    </span>
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { name: "Νίκος", sub: "Γ' Λυκείου", email: "nikos@aritma.edu", bg: "bg-[#F5FFD7] border-[#B9DB51] hover:border-[#729508] text-[#2F3F03]" },
                    { name: "Σοφία", sub: "IB HL", email: "sofia@aritma.edu", bg: "bg-[#FFF1E6] border-[#FDC9A6] hover:border-[#D5661B] text-[#5C2908]" },
                    { name: "Άλεξ", sub: "Β' Λυκείου", email: "alex@aritma.edu", bg: "bg-[#EDFFB8] border-[#B9DB51] hover:border-[#729508] text-[#2F3F03]" },
                  ].map((st) => (
                    <button
                      key={st.email}
                      type="button"
                      disabled={submitting}
                      onClick={() => signInWith(st.email, "Student2026!")}
                      className={`p-2.5 rounded-xl border-2 text-left transition-all ${st.bg}`}
                    >
                      <UserCheck className="w-4 h-4 mb-1 opacity-80" />
                      <p className="text-xs font-extrabold">{st.name}</p>
                      <p className="text-[10px] opacity-80 font-semibold">{st.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-border" />
                <span className="shrink mx-3 text-[11px] font-semibold text-ink-muted">
                  ή με email &amp; κωδικό
                </span>
                <div className="flex-grow border-t border-border" />
              </div>

              {resetMessage && (
                <div className="p-3 rounded-xl bg-success-soft text-success text-xs font-semibold">
                  {resetMessage}
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs font-semibold">
                  {error}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-3.5">
                <div className="relative">
                  <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (π.χ. elena@aritma.edu)"
                    className="input-aritma w-full pl-10"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Κωδικός πρόσβασης"
                    className="input-aritma w-full pl-10"
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode("request");
                      setResetEmail(email);
                      setError("");
                    }}
                    className="text-accent font-semibold hover:underline"
                  >
                    Ξέχασες τον κωδικό;
                  </button>
                  <Link href="/register" className="text-ink-secondary hover:text-accent font-semibold">
                    Έχεις πρόσκληση;
                  </Link>
                </div>

                <button type="submit" disabled={submitting} className="btn-secondary w-full py-2.5">
                  {submitting ? "Σύνδεση..." : "Σύνδεση"}
                </button>
              </form>
            </>
          ) : resetMode === "request" ? (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <h2 className="text-xl font-bold text-ink">Επαναφορά κωδικού</h2>
              <p className="text-xs text-ink-secondary">
                Πληκτρολόγησε το email σου για να λάβεις κωδικό επαναφοράς.
              </p>
              {error && <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs">{error}</div>}
              <input type="email" required value={resetEmail} onChange={(e) => setResetEmail(e.target.value)} placeholder="name@aritma.edu" className="input-aritma w-full" />
              <div className="flex gap-2">
                <button type="submit" className="btn-primary flex-1"><KeyRound className="w-4 h-4" /> Αποστολή</button>
                <button type="button" onClick={() => setResetMode("none")} className="btn-secondary">Πίσω</button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleConfirmReset} className="space-y-4">
              <h2 className="text-xl font-bold text-ink">Νέος κωδικός</h2>
              {resetMessage && <p className="text-xs text-info bg-info-soft p-3 rounded-xl break-all">{resetMessage}</p>}
              {error && <div className="p-3 rounded-xl bg-danger-soft text-danger text-xs">{error}</div>}
              <input type="text" required value={resetToken} onChange={(e) => setResetToken(e.target.value)} placeholder="Κωδικός επαναφοράς" className="input-aritma w-full font-mono text-xs" />
              <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Νέος κωδικός (τουλάχιστον 8 χαρακτήρες)" className="input-aritma w-full" />
              <div className="flex gap-2">
                <button type="submit" className="btn-primary flex-1">Αποθήκευση</button>
                <button type="button" onClick={() => setResetMode("none")} className="btn-secondary">Πίσω</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
