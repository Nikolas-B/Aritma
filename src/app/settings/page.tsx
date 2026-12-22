"use client";

import React, { useEffect, useState } from "react";
import { Save, Lock, Download, Globe, Moon, Sun, Bell } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";

export default function SettingsPage() {
  const { user, locale, theme, setLocale, toggleTheme, refreshUser, toast } = useApp();

  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [educationalLevel, setEducationalLevel] = useState("");
  const [subjects, setSubjects] = useState("");
  const [timezone, setTimezone] = useState("Europe/Athens");
  const [notifPrefs, setNotifPrefs] = useState({
    emailAssignments: true,
    emailLessons: true,
    emailMessages: true,
    inAppAll: true,
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setBio(user.bio);
    setPhone(user.phone);
    setEducationalLevel(user.educationalLevel);
    setSubjects(user.subjects);
    setTimezone(user.timezone || "Europe/Athens");
    try {
      setNotifPrefs((prev) => ({ ...prev, ...JSON.parse(user.notificationPrefs || "{}") }));
    } catch {}
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, bio, phone, educationalLevel, subjects, timezone, notificationPrefs: notifPrefs }),
    });
    if (res.ok) {
      await refreshUser();
      toast({ title: "Οι ρυθμίσεις αποθηκεύτηκαν!", variant: "success" });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "change_password", currentPassword, newPassword }),
    });
    const d = await res.json();
    if (!res.ok) {
      toast({ title: d.error || "Αποτυχία αλλαγής κωδικού", variant: "error" });
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    toast({ title: "Ο κωδικός ενημερώθηκε!", variant: "success" });
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Ρυθμίσεις</h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Προφίλ, γλώσσα, εμφάνιση, ειδοποιήσεις και εξαγωγή των δεδομένων σου.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="card-aritma p-6 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-ink">Προσωπικό Προφίλ</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1 font-semibold text-ink-secondary">Ονοματεπώνυμο</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="input-aritma w-full" />
            </div>
            <div>
              <label className="block mb-1 font-semibold text-ink-secondary">Email</label>
              <input value={user?.email || ""} disabled className="input-aritma w-full opacity-60" />
            </div>
            <div>
              <label className="block mb-1 font-semibold text-ink-secondary">Τάξη / Επίπεδο</label>
              <input value={educationalLevel} onChange={(e) => setEducationalLevel(e.target.value)} className="input-aritma w-full" />
            </div>
            <div>
              <label className="block mb-1 font-semibold text-ink-secondary">Μαθήματα</label>
              <input value={subjects} onChange={(e) => setSubjects(e.target.value)} className="input-aritma w-full" />
            </div>
            <div>
              <label className="block mb-1 font-semibold text-ink-secondary">Τηλέφωνο</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-aritma w-full" />
            </div>
            <div>
              <label className="block mb-1 font-semibold text-ink-secondary">Ζώνη Ώρας</label>
              <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="input-aritma w-full">
                <option value="Europe/Athens">Ελλάδα (Europe/Athens)</option>
                <option value="Europe/London">Λονδίνο (GMT)</option>
                <option value="Europe/Berlin">Κεντρική Ευρώπη (CET)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block mb-1 font-semibold text-ink-secondary">Σύντομο Βιογραφικό</label>
              <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} className="input-aritma w-full" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-border">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-subtle">
              <span className="font-semibold inline-flex items-center gap-2">
                <Globe className="w-4 h-4 text-accent" /> Γλώσσα
              </span>
              <div className="inline-flex rounded-lg border border-border overflow-hidden">
                <button type="button" onClick={() => setLocale("el")} className={`px-3 py-1 text-xs font-bold ${locale === "el" ? "bg-accent text-white" : "bg-surface"}`}>
                  Ελληνικά
                </button>
                <button type="button" onClick={() => setLocale("en")} className={`px-3 py-1 text-xs font-bold ${locale === "en" ? "bg-accent text-white" : "bg-surface"}`}>
                  English
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-subtle">
              <span className="font-semibold inline-flex items-center gap-2">
                {theme === "dark" ? <Moon className="w-4 h-4 text-accent" /> : <Sun className="w-4 h-4 text-amber-500" />}
                Εμφάνιση
              </span>
              <button type="button" onClick={toggleTheme} className="btn-secondary text-xs py-1">
                {theme === "dark" ? "Φωτεινό θέμα" : "Σκοτεινό θέμα"}
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-border space-y-2">
            <h3 className="font-bold text-ink inline-flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-accent" /> Ειδοποιήσεις
            </h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {[
                { key: "inAppAll", label: "Ειδοποιήσεις σε πραγματικό χρόνο" },
                { key: "emailAssignments", label: "Email για νέες ασκήσεις & βαθμούς" },
                { key: "emailLessons", label: "Υπενθυμίσεις για μαθήματα" },
                { key: "emailMessages", label: "Email για νέα μηνύματα" },
              ].map((item) => (
                <label key={item.key} className="flex items-center gap-2 text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={(notifPrefs as Record<string, boolean>)[item.key]}
                    onChange={(e) => setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn-primary text-xs"><Save className="w-3.5 h-3.5" /> Αποθήκευση</button>
          </div>
        </form>

        <form onSubmit={handleChangePassword} className="card-aritma p-6 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-ink flex items-center gap-2">
            <Lock className="w-4 h-4 text-accent" /> Αλλαγή Κωδικού Πρόσβασης
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Τρέχων κωδικός" className="input-aritma" />
            <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Νέος κωδικός (8+ χαρακτήρες)" className="input-aritma" />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn-secondary text-xs">Ενημέρωση Κωδικού</button>
          </div>
        </form>

        <div className="card-aritma p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-ink">Εξαγωγή Προσωπικών Δεδομένων</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Κατέβασε αντίγραφο του προφίλ, των βαθμών, των σημειώσεων και των στόχων σου.
            </p>
          </div>
          <a href="/api/settings?export=json" className="btn-secondary text-xs shrink-0">
            <Download className="w-3.5 h-3.5" /> Λήψη (.json)
          </a>
        </div>
      </div>
    </AppShell>
  );
}
