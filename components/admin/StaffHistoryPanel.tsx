"use client";

import { useEffect, useState } from "react";
import { Clock3, MapPin, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LocationAddressLabel } from "@/components/admin/LocationAddressLabel";
import { staffTrackingService } from "@/http/services/staff-tracking.service";

const ranges = [
  { value: "1", label: "1 दिन" },
  { value: "30", label: "1 महिना" },
  { value: "60", label: "2 महिना" },
  { value: "all", label: "सबै रेकर्ड" },
];

const dateTime = (value?: string | null) =>
  value ? new Date(value).toLocaleString("en-GB", {
    year: "numeric", month: "short", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  }) : "—";

const duration = (minutes: unknown) => {
  const total = Math.max(0, Number(minutes || 0));
  return `${Math.floor(total / 60)} घण्टा ${total % 60} मिनेट`;
};

export function StaffHistoryPanel({ profile, onClose }: { profile: any; onClose: () => void }) {
  const [range, setRange] = useState("all");
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const load = async (nextRange = range) => {
    try {
      setLoading(true);
      setData(await staffTrackingService.history(profile.id, nextRange));
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Staff history load हुन सकेन");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id, range]);

  return (
    <section className="space-y-4 rounded-2xl border border-primary/20 bg-background p-4 shadow-sm md:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold">{profile.name} — Staff History</h2>
            <Badge variant="outline">{profile.staffType}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">पहिलो उपलब्ध रेकर्डदेखि हालसम्मको काम, लोकेशन अपडेट र Field Visit इतिहास।</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button variant="ghost" size="sm" onClick={onClose}><X className="mr-1 h-4 w-4" /> बन्द</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {ranges.map((item) => (
          <button key={item.value} type="button" onClick={() => setRange(item.value)}
            className={`rounded-lg border px-3 py-2 text-sm font-medium ${range === item.value ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"}`}>
            {item.label}
          </button>
        ))}
      </div>

      {loading && !data ? <div className="py-10 text-center text-sm text-muted-foreground">इतिहास लोड हुँदैछ...</div> : null}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
            <Summary label="कामका दिन" value={data.summary?.completedDays ?? 0} />
            <Summary label="कुल Sessions" value={data.summary?.totalSessions ?? 0} />
            <Summary label="कुल काम समय" value={duration(data.summary?.workedMinutes)} />
            <Summary label="लोकेशन अपडेट" value={data.summary?.totalLocationUpdates ?? 0} />
            <Summary label="Field Visits" value={data.summary?.totalVisits ?? 0} />
          </div>

          <div className="overflow-hidden rounded-xl border">
            <div className="border-b bg-muted/60 px-3 py-3">
              <h3 className="font-semibold">दैनिक हाजिरी र कामको समय</h3>
              <p className="text-xs text-muted-foreground">प्रत्येक दिनको सुरु/अन्त्य समय र काम गरेको अवधि</p>
            </div>
            <div className="max-h-[360px] overflow-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="sticky top-0 bg-muted">
                  <tr><Th>मिति</Th><Th>काम सुरु</Th><Th>काम समाप्त</Th><Th>काम अवधि</Th><Th>Visits</Th><Th>Status</Th></tr>
                </thead>
                <tbody>
                  {data.sessions?.map((s: any) => (
                    <tr key={s.id} className="border-t">
                      <Td>{new Date(s.workDate).toLocaleDateString("en-GB")}</Td>
                      <Td>{dateTime(s.startedAt)}</Td>
                      <Td>{dateTime(s.endedAt)}</Td>
                      <Td>{duration(s.totalMinutes)}</Td>
                      <Td>{s.visitCount || 0}</Td>
                      <Td><Badge variant={s.status === "COMPLETED" ? "secondary" : "default"}>{s.status || "UNKNOWN"}</Badge></Td>
                    </tr>
                  ))}
                  {!data.sessions?.length && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">यो अवधिमा कामको रेकर्ड छैन।</td></tr>}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border">
            <div className="border-b bg-muted/60 px-3 py-3">
              <h3 className="font-semibold">सम्पूर्ण गतिविधि इतिहास</h3>
              <p className="text-xs text-muted-foreground">सबैभन्दा नयाँदेखि पुरानो क्रमसम्म — काम सुरु/समाप्त, प्रत्येक GPS अपडेट, Field Visit र Profile परिवर्तन।</p>
            </div>
            <div className="max-h-[560px] overflow-auto">
              <table className="w-full min-w-[850px] text-sm">
                <thead className="sticky top-0 z-10 bg-muted">
                  <tr><Th>मिति / समय</Th><Th>गतिविधि</Th><Th>स्थान</Th><Th>विवरण</Th></tr>
                </thead>
                <tbody>
                  {data.events?.map((event: any) => (
                    <tr key={event.id} className="border-t align-top hover:bg-muted/30">
                      <Td><span className="whitespace-nowrap font-medium">{dateTime(event.happenedAt)}</span></Td>
                      <Td>
                        <div className="font-semibold">{event.title}</div>
                        <div className="mt-1 text-xs text-muted-foreground">{event.eventType === "LOCATION_UPDATE" ? "GPS Update" : event.eventType === "WORK_START" ? "Start" : event.eventType === "WORK_END" ? "End" : event.eventType === "FIELD_VISIT" ? "Visit" : "Profile"}</div>
                      </Td>
                      <Td>
                        {event.latitude != null && event.longitude != null ? (
                          <span className="inline-flex items-start gap-1"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" /><LocationAddressLabel latitude={event.latitude} longitude={event.longitude} /></span>
                        ) : <span className="text-muted-foreground">स्थान रेकर्ड छैन</span>}
                      </Td>
                      <Td>
                        {typeof event.detail === "string" ? event.detail : event.detail ? <pre className="max-w-[360px] whitespace-pre-wrap break-words text-xs">{JSON.stringify(event.detail, null, 2)}</pre> : "—"}
                        {event.accuracy != null && <div className="mt-1 text-xs text-muted-foreground">GPS accuracy: ±{Math.round(Number(event.accuracy))}m</div>}
                      </Td>
                    </tr>
                  ))}
                  {!data.events?.length && <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">यो अवधिमा गतिविधि रेकर्ड छैन।</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">नोट: सिस्टममा सुरक्षित भएका रेकर्ड मात्र देखिन्छन्। GPS बन्द, नेटवर्क नभएको वा अनुमति नदिएको समयमा लोकेशन रेकर्ड नभएको हुन सक्छ। पुराना रेकर्ड मेटिँदैनन्।</p>
        </>
      )}
    </section>
  );
}

function Summary({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl border bg-muted/20 p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 text-lg font-bold">{value}</div></div>;
}
function Th({ children }: any) { return <th className="whitespace-nowrap px-3 py-3 text-left font-semibold">{children}</th>; }
function Td({ children }: any) { return <td className="px-3 py-3 align-top">{children}</td>; }
