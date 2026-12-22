"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders mixed prose + LaTeX mathematical notation safely.
 * Supports display blocks ($$...$$) and inline expressions ($...$),
 * plus lightweight bold (**text**) and line breaks.
 */
export function MathText({ text, className = "" }: MathTextProps) {
  const rendered = useMemo(() => {
    if (!text) return "";
    // Split on display math $$...$$ or inline math $...$
    const tokens = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);

    return tokens
      .map((token) => {
        if (token.startsWith("$$") && token.endsWith("$$")) {
          const expr = token.slice(2, -2).trim();
          try {
            return katex.renderToString(expr, {
              displayMode: true,
              throwOnError: false,
              strict: false,
            });
          } catch {
            return `<code>${escapeHtml(expr)}</code>`;
          }
        }
        if (token.startsWith("$") && token.endsWith("$") && token.length > 2) {
          const expr = token.slice(1, -1).trim();
          try {
            return katex.renderToString(expr, {
              displayMode: false,
              throwOnError: false,
              strict: false,
            });
          } catch {
            return `<code>${escapeHtml(expr)}</code>`;
          }
        }
        // Escape plain text, then convert simple markdown (**bold**, `code`, newlines)
        let safe = escapeHtml(token);
        safe = safe.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        safe = safe.replace(
          /`([^`]+)`/g,
          '<code class="px-1 py-0.5 rounded bg-surface-subtle font-mono text-[0.85em]">$1</code>'
        );
        safe = safe.replace(/\n/g, "<br />");
        return safe;
      })
      .join("");
  }, [text]);

  return (
    <div
      className={`leading-relaxed break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  );
}

export function MathBlock({ latex, display = true }: { latex: string; display?: boolean }) {
  const html = useMemo(() => {
    if (!latex.trim()) return "";
    try {
      return katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return escapeHtml(latex);
    }
  }, [latex, display]);

  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
