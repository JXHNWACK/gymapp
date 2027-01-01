"use client";

import React, { useState } from "react";

interface MacroRingProps {
  value: number;
  target: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  sublabel?: string;
}

export function MacroRing({
  value,
  target,
  size = 152,
  strokeWidth = 10,
  color = "#10b981",
  label,
  sublabel,
}: MacroRingProps) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const pct = target > 0 ? Math.min(1.05, Math.max(0, value / target)) : 0;
  const dashOffset = circ * (1 - Math.min(1, pct));
  const over = value > target * 1.03;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.07)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={over ? "#fb7185" : color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          style={{
            transition: "stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="font-mono text-2xl font-semibold tracking-tight text-zinc-50 tabular-nums">
          {label ?? Math.round(value)}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[11px] font-medium text-zinc-400">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

interface DataPoint {
  label: string;
  value: number;
  note?: string;
}

export function ProgressLineChart({
  data,
  unit,
  color = "#10b981",
  height = 170,
  emptyText = "Log at least 2 entries to view trend.",
}: {
  data: DataPoint[];
  unit: string;
  color?: string;
  height?: number;
  emptyText?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length < 2) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-dashed border-white/[0.08] bg-white/[0.015] text-xs text-zinc-500"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const width = 520;
  const padX = 36;
  const padTop = 20;
  const padBottom = 26;
  const values = data.map((d) => d.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin || Math.max(1, rawMax * 0.1);
  const minVal = rawMin - span * 0.2;
  const maxVal = rawMax + span * 0.2;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const points = data.map((d, idx) => {
    const x = padX + (idx / (data.length - 1)) * innerW;
    const y = padTop + (1 - (d.value - minVal) / (maxVal - minVal)) * innerH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const gradId = `grad_${color.replace(/[^a-z0-9]/gi, "")}`;
  const active = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-400">
          {active.label}
          {active.note ? ` · ${active.note}` : ""}
        </span>
        <span className="font-mono font-semibold text-zinc-100 tabular-nums">
          {active.value.toFixed(1)} {unit}
        </span>
      </div>
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={`Trend chart in ${unit}`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((t) => {
            const y = padTop + t * innerH;
            const labelVal = maxVal - t * (maxVal - minVal);
            return (
              <g key={t}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 4"
                />
                <text
                  x={padX - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-zinc-500 font-mono text-[10px]"
                >
                  {labelVal.toFixed(0)}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((p, i) => {
            const isHighlighted =
              hoverIdx === i || (hoverIdx === null && i === points.length - 1);
            return (
              <g
                key={`${p.label}_${i}`}
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHighlighted ? 4.5 : 3}
                  fill={isHighlighted ? color : "#16181d"}
                  stroke={color}
                  strokeWidth="2"
                />
                {(i === 0 || i === points.length - 1 || (points.length <= 7)) && (
                  <text
                    x={p.x}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-zinc-500 font-mono text-[9.5px]"
                  >
                    {p.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function WeeklyBars({
  days,
  maxVal,
  accent = "#10b981",
}: {
  days: Array<{ label: string; value: number; highlight?: boolean; sub?: string }>;
  maxVal: number;
  accent?: string;
}) {
  const safeMax = Math.max(1, maxVal);
  return (
    <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
      {days.map((d, i) => {
        const pct = Math.min(100, Math.round((d.value / safeMax) * 100));
        return (
          <div key={`${d.label}_${i}`} className="flex flex-col items-center gap-1.5 h-full">
            <div className="relative flex w-full flex-1 items-end justify-center rounded-md bg-white/[0.03] overflow-hidden">
              <div
                className="w-full rounded-t-md transition-all duration-300"
                style={{
                  height: `${d.value > 0 ? Math.max(10, pct) : 4}%`,
                  backgroundColor: d.highlight
                    ? accent
                    : d.value > 0
                    ? "rgba(255,255,255,0.22)"
                    : "rgba(255,255,255,0.06)",
                }}
              />
            </div>
            <span
              className={`font-mono text-[10px] ${
                d.highlight ? "text-emerald-400 font-semibold" : "text-zinc-500"
              }`}
            >
              {d.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
