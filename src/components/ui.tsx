"use client";

import React, { useEffect, useRef } from "react";
import { CheckCircle2, Sparkles, Tag, UserCheck, Utensils, X } from "lucide-react";
import { sourceLabel } from "@/lib/nutrition";
import { FoodSource } from "@/lib/types";

export function SourceBadge({ source }: { source: FoodSource }) {
  const styles: Record<FoodSource, string> = {
    open_food_facts:
      "bg-emerald-500/12 text-emerald-300 border-emerald-500/25",
    label_scan: "bg-emerald-500/12 text-emerald-300 border-emerald-500/25",
    uk_reference: "bg-sky-500/10 text-sky-300 border-sky-500/20",
    ai_estimate: "bg-amber-500/12 text-amber-300 border-amber-500/25",
    custom: "bg-zinc-500/15 text-zinc-300 border-white/10",
  };

  const icon =
    source === "open_food_facts" || source === "label_scan" ? (
      <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
    ) : source === "uk_reference" ? (
      <Utensils className="h-3 w-3 shrink-0" aria-hidden="true" />
    ) : source === "ai_estimate" ? (
      <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
    ) : (
      <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
    );

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${styles[source]}`}
    >
      {icon}
      {sourceLabel(source)}
    </span>
  );
}

export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        width="32"
        height="32"
        rx="9"
        fill="#121417"
        stroke="rgba(255,255,255,0.12)"
      />
      <circle
        cx="16"
        cy="16"
        r="8.5"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="2.6"
      />
      <path
        d="M16 7.5 A8.5 8.5 0 1 1 8.6 20.2"
        stroke="#10B981"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="1.8" fill="#F4F4F5" />
    </svg>
  );
}

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
  fullMobile?: boolean;
  lightDismiss?: boolean;
}

export function ModalDialog({
  open,
  onClose,
  titleId,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-xl",
  fullMobile = false,
  lightDismiss = true,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for closedby="any" light dismiss
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !lightDismiss) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, [lightDismiss]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onClose();
      }}
      {...(lightDismiss ? { closedby: "any" } : {})}
      className={`w-full ${maxWidthClass} ${
        fullMobile ? "dialog-mobile-top max-h-[100dvh] sm:max-h-[90dvh]" : ""
      }`}
    >
      <div
        className={`surface-elevated mx-auto w-full ${maxWidthClass} flex flex-col overflow-hidden text-zinc-100 shadow-2xl shadow-black/70 ${
          fullMobile
            ? "rounded-2xl max-h-[calc(var(--vvh,100dvh)-1.25rem)] sm:max-h-[88dvh]"
            : "rounded-2xl max-h-[88dvh]"
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h1
              id={titleId}
              className="text-[15px] sm:text-base font-semibold tracking-tight text-zinc-100"
            >
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-[11px] sm:text-xs text-zinc-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4 overscroll-contain">
          {children}
        </div>
      </div>
    </dialog>
  );
}

/** Lightweight safe inline markdown renderer (bold, italic, code, headings, bullets, numbered lists) without dangerouslySetInnerHTML. */
export function MarkdownLite({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const lines = text.split("\n");

  const renderInline = (line: string, lineKey: string) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|_[^_\n]+_)/g);
    return parts.map((part, idx) => {
      const k = `${lineKey}_${idx}`;
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return (
          <strong key={k} className="font-semibold text-zinc-50">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
        return (
          <code
            key={k}
            className="rounded bg-white/[0.08] px-1 py-0.5 font-mono text-[11px] text-emerald-300"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      if (
        ((part.startsWith("*") && part.endsWith("*")) ||
          (part.startsWith("_") && part.endsWith("_"))) &&
        part.length > 2
      ) {
        return (
          <em key={k} className="text-zinc-400 italic">
            {part.slice(1, -1)}
          </em>
        );
      }
      return <React.Fragment key={k}>{part}</React.Fragment>;
    });
  };

  return (
    <div
      className={
        compact
          ? "space-y-1 text-[12.5px] leading-[1.52] text-zinc-300"
          : "space-y-1.5 text-sm leading-relaxed text-zinc-300"
      }
    >
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={`sp_${i}`} className="h-0.5" />;

        if (/^#{1,3}\s+/.test(trimmed)) {
          return (
            <p
              key={`h_${i}`}
              className={`pt-1 font-semibold text-zinc-50 ${
                compact ? "text-[12.5px]" : "text-sm"
              }`}
            >
              {renderInline(trimmed.replace(/^#{1,3}\s+/, ""), `h_${i}`)}
            </p>
          );
        }

        if (/^([-*•])\s+/.test(trimmed)) {
          return (
            <div key={`li_${i}`} className="flex items-start gap-2 pl-0.5">
              <span
                className={`shrink-0 rounded-full bg-emerald-400/85 ${
                  compact ? "mt-[7px] h-1 w-1" : "mt-2 h-1.5 w-1.5"
                }`}
                aria-hidden="true"
              />
              <p className="min-w-0 flex-1">
                {renderInline(trimmed.replace(/^([-*•])\s+/, ""), `b_${i}`)}
              </p>
            </div>
          );
        }

        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={`ol_${i}`} className="flex items-start gap-2 pl-0.5">
              <span
                className={`font-mono font-semibold text-emerald-400 ${
                  compact ? "mt-[1px] min-w-[14px] text-[11px]" : "mt-0.5 min-w-[18px] text-xs"
                }`}
              >
                {numMatch[1]}.
              </span>
              <p className="min-w-0 flex-1">
                {renderInline(numMatch[2], `ol_${i}`)}
              </p>
            </div>
          );
        }

        return <p key={`p_${i}`}>{renderInline(trimmed, `p_${i}`)}</p>;
      })}
    </div>
  );
}

export function StatusPill({
  icon,
  label,
  tone = "neutral",
}: {
  icon?: React.ReactNode;
  label: string;
  tone?: "emerald" | "sky" | "amber" | "neutral";
}) {
  const toneClass = {
    emerald: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
    sky: "border-sky-500/25 bg-sky-500/10 text-sky-300",
    amber: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    neutral: "border-white/[0.08] bg-white/[0.04] text-zinc-300",
  }[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${toneClass}`}
    >
      {icon ?? <UserCheck className="h-3 w-3 opacity-80" aria-hidden="true" />}
      {label}
    </span>
  );
}
