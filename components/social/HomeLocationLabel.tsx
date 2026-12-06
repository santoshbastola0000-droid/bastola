"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPin, Loader2, LocateFixed } from "lucide-react";
import { userService } from "@/http/services/user.service";

type PlaceLabel = { city: string; locality: string };

const STORAGE_KEY = "roomkhoj-viewer-location";

function uniqueParts(parts: string[]) {
  return [...new Set(parts.map((part) => part.trim()).filter(Boolean))];
}

function formatPlace(address: Record<string, string> = {}): PlaceLabel {
  const city = address.city || address.town || address.municipality || address.village || address.county || address.state || "";
  const localityParts = uniqueParts([
    address.city_district,
    address.suburb,
    address.neighbourhood,
    address.quarter,
    address.hamlet,
    address.residential,
    address.road,
  ]).filter((part) => part.toLowerCase() !== city.toLowerCase());
  return { city, locality: localityParts.join(", ") };
}

async function reverseLookup(latitude: number, longitude: number): Promise<PlaceLabel> {
  const response = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
    { headers: { "Accept-Language": "en" } },
  );
  if (!response.ok) throw new Error("Reverse geocoding failed");
  const data = await response.json();
  return formatPlace(data.address || {});
}

export function HomeLocationLabel() {
  const [place, setPlace] = useState<PlaceLabel>({ city: "", locality: "" });
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState<"gps" | "ip" | "">("");

  const useCoordinates = useCallback(async (latitude: number, longitude: number, kind: "gps" | "ip") => {
    try {
      const label = await reverseLookup(latitude, longitude);
      if (label.city || label.locality) {
        setPlace(label);
        setSource(kind);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            latitude, longitude, city: label.city, locality: label.locality, updatedAt: Date.now(),
          }));
        } catch { /* Storage may be unavailable. */ }
      }
    } catch {
      // Keep the last saved human-readable location if reverse lookup is unavailable.
    }
  }, []);

  const loadIpLocation = useCallback(async () => {
    try {
      const response = await fetch("https://ipapi.co/json/");
      if (!response.ok) return;
      const data = await response.json();
      const city = String(data.city || data.region || "").trim();
      if (city) {
        const label = { city, locality: "" };
        setPlace(label);
        setSource("ip");
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...label, updatedAt: Date.now(), source: "ip" }));
        } catch { /* Storage may be unavailable. */ }
      }
    } catch {
      // IP lookup is a best-effort approximate fallback.
    }
  }, []);

  const requestGps = useCallback(() => {
    if (!navigator.geolocation) {
      void loadIpLocation();
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ latitude, longitude, updatedAt: Date.now() }));
        } catch { /* Storage may be unavailable. */ }
        void userService.updateLocation({ latitude, longitude }).catch(() => undefined);
        void useCoordinates(latitude, longitude, "gps").finally(() => setLoading(false));
      },
      () => {
        setLoading(false);
        void loadIpLocation();
      },
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 },
    );
  }, [loadIpLocation, useCoordinates]);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          // A chosen location stays fixed until the user explicitly taps Update.
          if (parsed.city || parsed.locality) {
            setPlace({ city: String(parsed.city || ""), locality: String(parsed.locality || "") });
            setSource(parsed.source === "ip" ? "ip" : "gps");
            return;
          }
          if (Number.isFinite(parsed.latitude) && Number.isFinite(parsed.longitude)) {
            await useCoordinates(parsed.latitude, parsed.longitude, "gps");
            return;
          }
        }
        if (!active) return;
        // Only ask for GPS automatically when no location has been saved before.
        if (navigator.permissions?.query) {
          const permission = await navigator.permissions.query({ name: "geolocation" as PermissionName });
          if (!active) return;
          if (permission.state === "granted") {
            navigator.geolocation.getCurrentPosition(
              (position) => {
                if (!active) return;
                const { latitude, longitude } = position.coords;
                void userService.updateLocation({ latitude, longitude }).catch(() => undefined);
                void useCoordinates(latitude, longitude, "gps");
              },
              () => { if (active) void loadIpLocation(); },
              { enableHighAccuracy: true, maximumAge: 300000, timeout: 12000 },
            );
            return;
          }
        }
        if (active) await loadIpLocation();
      } catch {
        if (active) await loadIpLocation();
      }
    };
    void init();
    return () => { active = false; };
  }, [loadIpLocation, useCoordinates]);

  const label = [place.city, place.locality].filter(Boolean).join(", ");

  return (
    <div className="flex items-center justify-between gap-3 border-y border-slate-100 bg-white px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-2">
        <MapPin className="h-4 w-4 shrink-0 text-red-600" />
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Your location</div>
          <div className="truncate text-sm font-semibold text-slate-800">
            {label || (loading ? "Finding location…" : "Location unavailable")}
          </div>
        </div>
      </div>
      <button type="button" onClick={requestGps} disabled={loading} className="flex shrink-0 items-center gap-1.5 rounded-full bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-60" aria-label="Update current location">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />}
        {source === "gps" ? "Update" : "Use GPS"}
      </button>
    </div>
  );
}
