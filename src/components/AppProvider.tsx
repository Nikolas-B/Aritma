"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getDict, Locale, Dictionary } from "@/lib/i18n";

export interface ClientUser {
  id: string;
  email: string;
  name: string;
  role: "TEACHER" | "STUDENT";
  status: string;
  avatarColor: string;
  bio: string;
  educationalLevel: string;
  subjects: string;
  phone: string;
  guardianEmail: string;
  locale: Locale;
  theme: "light" | "dark";
  timezone: string;
  notificationPrefs: string;
  permissions: string;
  enrolledClassIds: string[];
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "error";
}

interface RealtimeListener {
  (event: { type: string; payload: Record<string, unknown> }): void;
}

interface AppContextValue {
  user: ClientUser | null;
  loading: boolean;
  locale: Locale;
  theme: "light" | "dark";
  dict: Dictionary;
  unreadNotifications: number;
  refreshUser: () => Promise<void>;
  refreshNotificationsCount: () => Promise<void>;
  setLocale: (loc: Locale) => Promise<void>;
  toggleTheme: () => Promise<void>;
  toast: (t: Omit<ToastItem, "id">) => void;
  subscribeRealtime: (fn: RealtimeListener) => () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [locale, setLocaleState] = useState<Locale>("el");
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const listenersRef = React.useRef<Set<RealtimeListener>>(new Set());

  const toast = useCallback((t: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const applyThemeClass = useCallback((t: "light" | "dark") => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", t === "dark");
    }
  }, []);

  const refreshNotificationsCount = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUnreadNotifications(data.unreadCount ?? 0);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.user) {
          setUser(data.user);
          const loc: Locale = data.user.locale === "en" ? "en" : "el";
          const th: "light" | "dark" = data.user.theme === "dark" ? "dark" : "light";
          setLocaleState(loc);
          setThemeState(th);
          applyThemeClass(th);
          refreshNotificationsCount();
        } else {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyThemeClass, refreshNotificationsCount]);

  useEffect(() => {
    refreshUser();
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, [refreshUser]);

  useEffect(() => {
    if (!user) return;
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.type === "notification:new") {
          setUnreadNotifications((c) => c + 1);
          toast({
            title: String(parsed.payload?.title || "Νέα ειδοποίηση"),
            description: String(parsed.payload?.body || ""),
          });
        }
        listenersRef.current.forEach((fn) => fn(parsed));
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [user, toast]);

  const setLocale = useCallback(
    async (loc: Locale) => {
      setLocaleState(loc);
      if (user) {
        await fetch("/api/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale: loc }),
        }).catch(() => {});
        setUser((prev) => (prev ? { ...prev, locale: loc } : null));
      }
    },
    [user]
  );

  const toggleTheme = useCallback(async () => {
    const next: "light" | "dark" = theme === "dark" ? "light" : "dark";
    setThemeState(next);
    applyThemeClass(next);
    if (user) {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: next }),
      }).catch(() => {});
      setUser((prev) => (prev ? { ...prev, theme: next } : null));
    }
  }, [theme, applyThemeClass, user]);

  const subscribeRealtime = useCallback((fn: RealtimeListener) => {
    listenersRef.current.add(fn);
    return () => {
      listenersRef.current.delete(fn);
    };
  }, []);

  const dict = getDict(locale);

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        locale,
        theme,
        dict,
        unreadNotifications,
        refreshUser,
        refreshNotificationsCount,
        setLocale,
        toggleTheme,
        toast,
        subscribeRealtime,
      }}
    >
      {children}
      <div
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto card-aritma px-4 py-3 shadow-elevated border-l-4 transition-all ${
              t.variant === "error"
                ? "border-l-danger"
                : t.variant === "success"
                  ? "border-l-success"
                  : "border-l-accent"
            }`}
          >
            <p className="text-sm font-semibold text-ink">{t.title}</p>
            {t.description && (
              <p className="text-xs text-ink-secondary mt-0.5 line-clamp-2">{t.description}</p>
            )}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
