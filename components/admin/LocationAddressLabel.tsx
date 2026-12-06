"use client";

import { useEffect, useState } from "react";

type Props = { latitude?: number | string | null; longitude?: number | string | null; className?: string };

const cache = new Map<string, string>();

export function LocationAddressLabel({ latitude, longitude, className = "" }: Props) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const key = Number.isFinite(lat) && Number.isFinite(lon) ? `${lat.toFixed(5)},${lon.toFixed(5)}` : "";
  const [label, setLabel] = useState(() => cache.get(key) || "Finding address…");

  useEffect(() => {
    let active = true;
    if (!key) { setLabel("Location unavailable"); return; }
    const cached = cache.get(key);
    if (cached) { setLabel(cached); return; }
    setLabel("Finding address…");
    const lookup = async () => {
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`, {
          headers: { "Accept-Language": "en" },
        });
        if (!response.ok) throw new Error("Address lookup failed");
        const data = await response.json();
        const a = data.address || {};
        const city = a.city || a.town || a.municipality || a.village || a.county || a.state || "";
        const area = [...new Set([
          a.city_district, a.suburb, a.neighbourhood, a.quarter, a.hamlet, a.residential, a.road,
        ].filter(Boolean))].filter((part: string) => part.toLowerCase() !== String(city).toLowerCase());
        const value = [city, ...area].filter(Boolean).join(", ") || data.name || data.display_name?.split(",").slice(0, 4).join(", ") || "Address unavailable";
        cache.set(key, value);
        if (active) setLabel(value);
      } catch {
        if (active) setLabel("Address unavailable");
      }
    };
    void lookup();
    return () => { active = false; };
  }, [key, lat, lon]);

  return <span className={className}>{label}</span>;
}
