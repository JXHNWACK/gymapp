"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, Share2 } from "lucide-react";
import { BRAND } from "@/lib/brand";
import {
  addDays,
  goalLabel,
  sumMacros,
  toIsoDate,
} from "@/lib/nutrition";
import { UserData } from "@/lib/types";
import { ModalDialog } from "./ui";

export function RecapCardModal({
  open,
  onClose,
  user,
}: {
  open: boolean;
  onClose: () => void;
  user: UserData;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const stats = useMemo(() => {
    const today = toIsoDate();
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(today, -i));
    const sessions = user.sessions.filter((s) => s.date >= addDays(today, -6));
    const volumeKg = Math.round(sessions.reduce((sum, s) => sum + s.totalVolumeKg, 0));
    const volumeDisplay =
      user.profile.unit === "lb"
        ? Math.round(volumeKg * 2.20462)
        : volumeKg;
    const prs = sessions.reduce((sum, s) => sum + s.prCount, 0);
    const mealDays = weekDates
      .map((d) => sumMacros(user.meals.filter((m) => m.date === d)))
      .filter((m) => m.kcal > 0);
    const avgProtein =
      mealDays.length > 0
        ? Math.round(mealDays.reduce((s, m) => s + m.protein, 0) / mealDays.length)
        : 0;

    return {
      workouts: sessions.length,
      volumeDisplay,
      prs,
      avgProtein,
      daysLogged: mealDays.length,
    };
  }, [user]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 720;
    const H = 900;
    canvas.width = W;
    canvas.height = H;

    // Background obsidian gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0b1110");
    bg.addColorStop(0.4, "#09090b");
    bg.addColorStop(1, "#050507");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle emerald glow top right
    const glow = ctx.createRadialGradient(W * 0.78, H * 0.14, 10, W * 0.78, H * 0.14, 340);
    glow.addColorStop(0, "rgba(16,185,129,0.28)");
    glow.addColorStop(1, "rgba(16,185,129,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Outer frame border
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    ctx.roundRect(36, 36, W - 72, H - 72, 36);
    ctx.stroke();

    // Brand mark
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(96, 104, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f4f4f5";
    ctx.font = "600 28px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(BRAND.name, 126, 114);

    ctx.fillStyle = "#71717a";
    ctx.font = "500 18px ui-monospace, monospace";
    ctx.fillText("WEEKLY RECAP", W - 216, 112);

    // Title
    ctx.fillStyle = "#f4f4f5";
    ctx.font = "700 58px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(user.profile.name, 76, 232);

    ctx.fillStyle = "#10b981";
    ctx.font = "600 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(goalLabel(user.profile.goal).toUpperCase(), 76, 274);

    // 4 Stat Cards
    const cards = [
      { label: "WORKOUTS", value: String(stats.workouts), accent: "#f4f4f5" },
      {
        label: `VOLUME (${user.profile.unit.toUpperCase()})`,
        value: stats.volumeDisplay.toLocaleString(),
        accent: "#10b981",
      },
      { label: "PERSONAL RECORDS", value: String(stats.prs), accent: "#38bdf8" },
      {
        label: "AVG PROTEIN / DAY",
        value: stats.avgProtein ? `${stats.avgProtein}g` : "—",
        accent: "#f59e0b",
      },
    ];

    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 76 + col * 292;
      const y = 340 + row * 190;
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, 276, 166, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#71717a";
      ctx.font = "600 15px ui-monospace, monospace";
      ctx.fillText(c.label, x + 28, y + 48);

      ctx.fillStyle = c.accent;
      ctx.font = "700 54px ui-monospace, monospace";
      ctx.fillText(c.value, x + 28, y + 122);
    });

    // Footer line
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(76, 760, W - 152, 1.5);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 20px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(`${stats.daysLogged} / 7 nutrition days logged this week`, 76, 810);

    setDataUrl(canvas.toDataURL("image/png"));
  }, [open, stats, user.profile]);

  async function handleShare() {
    if (!canvasRef.current) return;
    canvasRef.current.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `${BRAND.name}-recap.png`, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${user.profile.name}'s Weekly Recap`,
          });
          setMsg("Shared!");
        } catch {
          // cancelled
        }
      } else {
        handleDownload();
      }
    });
  }

  function handleDownload() {
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${BRAND.name}-${user.profile.name.toLowerCase()}-weekly-recap.png`;
    a.click();
    setMsg("Saved image!");
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="recap-card-title"
      title="Weekly Recap Card"
      subtitle="Share your week in the group chat"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <canvas ref={canvasRef} className="hidden" />
        {dataUrl && (
          <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={dataUrl} alt="Weekly recap card" className="w-full h-auto" />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Share
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2.5 text-sm font-medium text-zinc-100 hover:bg-white/[0.1]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Save PNG
          </button>
        </div>
        {msg && <p className="text-center text-xs text-emerald-300">{msg}</p>}
      </div>
    </ModalDialog>
  );
}
