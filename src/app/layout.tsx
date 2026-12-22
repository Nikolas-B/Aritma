import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";

const inter = Inter({
  subsets: ["latin", "greek"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "greek"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "aritma. — Μαθηματικά, συνδεδεμένα.",
  description:
    "Ο έξυπνος, σύγχρονος ψηφιακός χώρος για καθηγητές μαθηματικών και μαθητές: μαθήματα, εργασίες, ημερολόγιο, εργαστήριο μαθηματικών και πρόοδος.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#5B46F6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="el"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased bg-canvas text-ink">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
