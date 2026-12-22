import React from "react";
import { Lock } from "lucide-react";
import { AritmaLogo } from "@/components/AritmaLogo";
import { MathBackground } from "@/components/MathBackground";

export default function ComingSoonPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative">
      <MathBackground />
      <div className="relative z-10 w-full max-w-lg card-aritma p-10 text-center space-y-6 shadow-elevated">
        <div className="flex justify-center">
          <AritmaLogo size="lg" />
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#EDFFB8] text-[#4C6504] text-xs font-extrabold border border-[#B9DB51]">
          <Lock className="w-3.5 h-3.5" />
          Κλειστό για το κοινό — Υπό προετοιμασία
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">
            Ερχόμαστε σύντομα!
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Η ψηφιακή τάξη <strong>aritma.</strong> ετοιμάζεται. Πολύ σύντομα οι μαθητές θα
            λάβουν τον προσωπικό τους σύνδεσμο πρόσκλησης.
          </p>
        </div>

        <div className="pt-2 text-xs font-mono text-ink-muted">www.aritma.gr</div>
      </div>
    </div>
  );
}
