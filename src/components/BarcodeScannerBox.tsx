"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Camera, StopCircle } from "lucide-react";

export function BarcodeScannerBox({
  onDetected,
}: {
  onDetected: (code: string) => void;
}) {
  const regionId = `qr-reader-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const firedRef = useRef(false);

  async function stopScanner() {
    const inst = scannerRef.current;
    scannerRef.current = null;
    setActive(false);
    if (inst) {
      try {
        await inst.stop();
      } catch {
        // ignore if already stopped
      }
      try {
        inst.clear();
      } catch {
        // ignore
      }
    }
  }

  async function startScanner() {
    setError(null);
    firedRef.current = false;

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setError(
        "Live camera scanning needs HTTPS (or localhost). Type the barcode below, or open over HTTPS once deployed."
      );
      return;
    }

    setActive(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode(regionId);
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 250, height: 110 },
          aspectRatio: 1.77,
        },
        (decodedText) => {
          const clean = decodedText.replace(/[^\d]/g, "");
          if (clean.length >= 6 && !firedRef.current) {
            firedRef.current = true;
            void stopScanner().then(() => onDetected(clean));
          }
        },
        () => {
          // ignore per-frame miss
        }
      );
    } catch {
      await stopScanner();
      setError(
        "Could not start camera (permission denied or HTTP connection). Type the barcode digits below or snap the nutrition label."
      );
    }
  }

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  return (
    <div className="space-y-2.5">
      {!active ? (
        <button
          type="button"
          onClick={() => void startScanner()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          Open Live Barcode Camera
        </button>
      ) : (
        <div className="space-y-2">
          <div
            id={regionId}
            className="overflow-hidden rounded-2xl border border-emerald-500/35 bg-black min-h-[190px]"
          />
          <button
            type="button"
            onClick={() => void stopScanner()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-3 py-2 text-xs font-medium text-zinc-200"
          >
            <StopCircle className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
            Stop Camera
          </button>
        </div>
      )}

      {/* Hidden mount placeholder when inactive so Html5Qrcode always finds the ID */}
      {!active && <div id={regionId} className="hidden" />}

      {error && (
        <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-200">
          {error}
        </p>
      )}
    </div>
  );
}
