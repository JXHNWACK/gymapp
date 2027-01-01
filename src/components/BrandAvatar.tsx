"use client";

import React, { useState } from "react";
import { findUkBrand, getLogoDevUrl, UkBrandMeta } from "@/lib/brands-uk";
import { resolveDishPhoto } from "@/lib/food-images";

/** Renders an official brand mark: Logo.dev live logo (if token configured),
 *  bundled simple-icons official SVG path, or signature color badge. */
export function BrandMarkBadge({
  brand,
  size = 20,
  className = "",
}: {
  brand: UkBrandMeta;
  size?: number;
  className?: string;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const logoDevUrl = !logoFailed ? getLogoDevUrl(brand.domain, 128) : null;

  if (logoDevUrl) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-white shadow-md border border-white/25 ${className}`}
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoDevUrl}
          alt={brand.officialName}
          loading="lazy"
          onError={() => setLogoFailed(true)}
          className="h-full w-full object-contain p-[1px]"
        />
      </span>
    );
  }

  if (brand.svgPath) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-md shadow-md ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: brand.bg,
          border: `1px solid ${brand.ring}`,
        }}
      >
        <svg
          viewBox="0 0 24 24"
          width={Math.round(size * 0.68)}
          height={Math.round(size * 0.68)}
          fill={brand.svgHex ?? brand.fg}
          aria-hidden="true"
        >
          <path d={brand.svgPath} />
        </svg>
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-md px-1 font-bold leading-none shadow-md ${className}`}
      style={{
        height: size,
        minWidth: size,
        backgroundColor: brand.bg,
        color: brand.fg,
        border: `1px solid ${brand.ring}`,
        fontSize: brand.mark.length >= 3 ? Math.max(6.5, size * 0.35) : Math.max(8, size * 0.44),
      }}
    >
      {brand.mark}
    </span>
  );
}

export function BrandAvatar({
  brand,
  name,
  imageUrl,
  size = 44,
}: {
  brand?: string;
  name?: string;
  imageUrl?: string;
  size?: number;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const primarySrc = imageUrl && failedSrc !== imageUrl ? imageUrl : undefined;
  const isOfficialPack = Boolean(
    primarySrc &&
      (primarySrc.startsWith("https://images.openfoodfacts.org/") ||
        primarySrc.startsWith("data:image/"))
  );
  const dishFallback = resolveDishPhoto(name, brand);
  const finalSrc =
    primarySrc ?? (dishFallback && failedSrc !== dishFallback ? dishFallback : undefined);
  const brandMeta = findUkBrand(brand, name);

  const fallbackInitials = (brand || name || "UK")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {finalSrc ? (
        <div
          className={`h-full w-full overflow-hidden rounded-xl border border-white/[0.1] ${
            isOfficialPack && finalSrc.startsWith("https://")
              ? "bg-white p-0.5"
              : "bg-zinc-900"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={finalSrc}
            alt={name || brand || "Food"}
            loading="lazy"
            onError={() => setFailedSrc(finalSrc)}
            className={`h-full w-full rounded-[9px] ${
              isOfficialPack && finalSrc.startsWith("https://")
                ? "object-contain"
                : "object-cover"
            }`}
          />
        </div>
      ) : brandMeta ? (
        <BrandMarkBadge brand={brandMeta} size={size} className="rounded-xl" />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full items-center justify-center rounded-xl border border-white/[0.12] bg-[#181a20] font-bold text-zinc-300"
          style={{ fontSize: 12 }}
        >
          {fallbackInitials || "UK"}
        </div>
      )}

      {/* Official brand mark tucked cleanly in corner of the food photo */}
      {finalSrc && brandMeta && (
        <BrandMarkBadge
          brand={brandMeta}
          size={Math.max(18, Math.round(size * 0.44))}
          className="absolute -bottom-1 -right-1"
        />
      )}
    </div>
  );
}
