"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock3, MapPin, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { staffTrackingService } from "@/http/services/staff-tracking.service";
import { LocationAddressLabel } from "@/components/admin/LocationAddressLabel";

type Props = {
  profile: any;
  onClose: () => void;
};

const monthValue = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const shiftMonth = (month: string, offset: number) => {
  const [year, monthNumber] = month.split("-").map(Number);
  return monthValue(new Date(year, monthNumber - 1 + offset, 1));
};

const hours = (minutes: number) => `${(minutes / 60).toFixed(1)} hrs`;

export function StaffAttendanceHistory({ profile, onClose }: Props) {
  const [range, setRange] = useState<1 | 2>(1);
  const [month, setMonth] = useState(monthValue(new Date()));
  const [reports, setReports] = useState<any[]>([]);
  const [routes, setRoutes] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const months = useMemo(
    () => (range === 1 ? [month] : [shiftMonth(month, -1), month]),
    [month, range],
  );

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const loaded = await Promise.all(
        months.map((value) => staffTrackingService.monthly(profile.id, value)),
      );
      setReports(loaded);
      const sessions = loaded.flatMap((report) => report.sessions || []);
      const routeEntries = await Promise.all(
        sessions.map(async (session: any) => {
          try {
            return [session.id, await staffTrackingService.route(session.id)] as const;
          } catch {
            return [session.id, { points: [] }] as const;
          }
        }),
      );
      setRoutes(Object.fromEntries(routeEntries));
    } catch (e: any) {
      setError(e?.response?.data?.message || "Attendance history load failed");
      setReports([]);
      setRoutes({});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id, months.join(",")]);

  const sessions = reports.flatMap((report) => report.sessions || []).sort(
    (a, b) => String(a.workDate).localeCompare(String(b.workDate)),
  );
  const workedDays = new Set(sessions.map((session) => String(session.workDate).slice(0, 10))).size;
  const totalMinutes = sessions.reduce(
    (sum, session) => sum + Number(session.totalMinutes || 0),
    0,
  );

  return (
    <Card className="border-primary/30">
      <CardHeader className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" /> {profile.name} — Attendance History
            </CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              Saved work sessions and every GPS location received by the server
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close history">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(event) => setRange(Number(event.target.value) as 1 | 2)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
            aria-label="History range"
          >
            <option value={1}>1 month</option>
            <option value={2}>2 months</option>
          </select>
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
            aria-label="Select month"
          />
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          <Summary label="Days worked" value={String(workedDays)} />
          <Summary label="Total hours" value={hours(totalMinutes)} />
          <Summary label="Sessions" value={String(sessions.length)} />
          <Summary label="GPS points" value={String(Object.values(routes).reduce((n: number, r: any) => n + (r.points?.length || 0), 0))} />
        </div>
        {loading ? (
          <div className="py-8 text-center text-sm text-muted-foreground">Loading attendance history…</div>
        ) : sessions.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">No saved work sessions for this period.</div>
        ) : (
          <div className="space-y-3">
            {sessions.map((session: any) => {
              const points = routes[session.id]?.points || [];
              let previousLocation = "";
              return (
                <div key={session.id} className="rounded-xl border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold">
                      {new Date(session.workDate).toLocaleDateString([], {
                        weekday: "short", year: "numeric", month: "short", day: "numeric",
                      })}
                    </div>
                    <Badge variant={session.status === "COMPLETED" ? "secondary" : "default"}>
                      {session.status || "UNKNOWN"}
                    </Badge>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                    <Summary label="Clock in" value={session.startedAt ? new Date(session.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"} />
                    <Summary label="Clock out" value={session.endedAt ? new Date(session.endedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Not checked out"} />
                    <Summary label="Worked" value={hours(Number(session.totalMinutes || 0))} />
                    <Summary label="GPS updates" value={String(points.length)} />
                  </div>
                  <div className="mt-3 grid gap-2 text-xs md:grid-cols-2">
                    <div className="rounded-lg bg-muted/50 p-2">
                      <div className="text-muted-foreground">Start location</div>
                      <div className="mt-1 inline-flex items-center gap-1 font-medium">
                        <MapPin className="h-3.5 w-3.5" />
                        <LocationAddressLabel latitude={session.startLatitude} longitude={session.startLongitude} />
                      </div>
                    </div>
                    <div className="rounded-lg bg-muted/50 p-2">
                      <div className="text-muted-foreground">End location</div>
                      <div className="mt-1 inline-flex items-center gap-1 font-medium">
                        <MapPin className="h-3.5 w-3.5" />
                        <LocationAddressLabel latitude={session.endLatitude} longitude={session.endLongitude} />
                      </div>
                    </div>
                  </div>
                  {points.length > 0 && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-semibold">
                        GPS Location History ({points.length})
                      </summary>
                      <div className="mt-2 space-y-1">
                        {points.map((point: any) => {
                          const locationKey = `${Number(point.latitude).toFixed(3)},${Number(point.longitude).toFixed(3)}`;
                          const changed = Boolean(previousLocation && previousLocation !== locationKey);
                          previousLocation = locationKey;
                          return (
                            <div key={point.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-2 text-xs">
                              <div>
                                {changed && <Badge className="mb-1 bg-blue-600">New location update</Badge>}
                                <div className="inline-flex items-center gap-1 font-medium">
                                  <MapPin className="h-3 w-3" />
                                  <LocationAddressLabel latitude={point.latitude} longitude={point.longitude} />
                                </div>
                                <div className="mt-0.5 text-muted-foreground">
                                  {point.source || "GPS"} · {new Date(point.receivedAt).toLocaleString()}
                                </div>
                              </div>
                              <div className="text-right text-muted-foreground">
                                {point.withinRadius === false ? "Outside work zone" : "Recorded"}
                                {point.accuracy != null && <div>Accuracy ±{Math.round(Number(point.accuracy))}m</div>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-background p-2">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 flex items-center gap-1 font-semibold">
        {label.toLowerCase().includes("hour") && <Clock3 className="h-3.5 w-3.5" />}
        {value}
      </div>
    </div>
  );
}
