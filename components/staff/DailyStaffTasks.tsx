"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, ClipboardList, Clock3, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useUserStore } from "@/stores/user-store";
import { NEPALI_MONTHS } from "@/lib/nepali-date.utils";
import { BS_YEARS, adToBs, bsDate, bsToAd, bsTaskRange, daysInBsMonth, demandPeriodPrefix, todayBs, type DemandPeriod } from "@/lib/bs-demand-period";
import { staffTasksService, type StaffTask, type NewStaffTask } from "@/http/services/staff-tasks.service";

const nepaliDate = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "";
  return get("year") + "-" + get("month") + "-" + get("day");
};
const nepaliTime = (date: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
const formatTime = (value: string) => {
  const [h, m] = value.slice(0, 5).split(":").map(Number);
  return (h % 12 || 12) + ":" + String(m).padStart(2, "0") + (h < 12 ? " AM" : " PM");
};
const errorMessage = (error: unknown) => {
  const err = error as { response?: { data?: { message?: string | string[] }; status?: number }; message?: string };
  const msg = err?.response?.data?.message;
  if (err?.response?.status === 403) return "Active staff access is required. Please contact your admin.";
  return Array.isArray(msg) ? msg.join(", ") : msg || err?.message || "Something went wrong. Please try again.";
};
const blankForm = (date: string, profileId = ""): NewStaffTask => ({
  staffProfileId: profileId, taskDate: date, startTime: "09:00", endTime: "10:00", title: "", description: "",
});
const fieldClass = "h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

export default function DailyStaffTasks({ admin }: { admin: boolean }) {
  const queryClient = useQueryClient();
  const userId = useUserStore((state) => state.user?.id);
  const [date, setDate] = useState(() => nepaliDate());
  const [scope,setScope]=useState<Exclude<DemandPeriod,"all">>("daily");
  const selectedBs=adToBs(date);
  const [year,month,day]=selectedBs.split("/").map(Number);
  const range=bsTaskRange(scope,selectedBs);
  const [profileFilter, setProfileFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [form, setForm] = useState(() => blankForm(nepaliDate()));
  const [now, setNow] = useState(() => new Date());
  const [showForm, setShowForm] = useState(false);
  const [closing, setClosing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [reviewing, setReviewing] = useState<{id: string; decision: "APPROVED" | "REJECTED"; submissionVersion: number} | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const key = ["staff-daily-tasks", userId, admin ? "admin" : "mine", range.start, range.end, profileFilter];
  const profiles = useQuery({
    queryKey: ["staff-daily-task-profiles", userId],
    queryFn: staffTasksService.profiles,
    enabled: admin && !!userId,
    retry: false,
  });
  const tasks = useQuery({
    queryKey: key,
    queryFn: () => admin ? staffTasksService.listAdmin(range.start, profileFilter, range.end) : staffTasksService.listMine(range.start, range.end),
    enabled: !!userId && !!date,
    refetchInterval: 30_000,
    retry: false,
  });
  const rows = tasks.data || [];
  const stateOf = (task: StaffTask) => task.reviewStatus || (task.status === "CLOSED" ? "PENDING" : "NOT_SUBMITTED");
  const needsWork = (task: StaffTask) => stateOf(task) === "NOT_SUBMITTED" || stateOf(task) === "REJECTED";
  const countApproved = rows.filter(task => stateOf(task) === "APPROVED").length;
  const countOpen = rows.filter(task => stateOf(task) === "NOT_SUBMITTED").length;
  const countReview = rows.filter(task => stateOf(task) === "PENDING").length;
  const countRejected = rows.filter(task => stateOf(task) === "REJECTED").length;
  const overdue = (task: StaffTask) =>
    needsWork(task) && (task.taskDate < nepaliDate(now) || (task.taskDate === nepaliDate(now) && task.endTime < nepaliTime(now)));
  const countOverdue = rows.filter(overdue).length;
  const filtered = rows.filter((task) => statusFilter === "ALL" || (statusFilter === "OVERDUE" ? overdue(task) : stateOf(task) === statusFilter));

  const invalidate = async () => { await queryClient.invalidateQueries({ queryKey: ["staff-daily-tasks", userId] }); };
  const assign = useMutation({
    mutationFn: staffTasksService.assign,
    onSuccess: async (_result, submitted) => {
      toast.success("Task assigned");
      setForm(blankForm(submitted.taskDate, submitted.staffProfileId));
      setDate(submitted.taskDate);
      setScope("daily");
      setProfileFilter("");
      setStatusFilter("ALL");
      setShowForm(false);
      await invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const close = useMutation({
    mutationFn: ({ id, completionNote, submissionVersion }: { id: string; completionNote: string; submissionVersion: number }) => staffTasksService.close(id, completionNote, submissionVersion),
    onSuccess: async () => {
      toast.success("Task submitted for admin approval");
      setClosing(null);
      setNote("");
      await invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const review = useMutation({
    mutationFn: staffTasksService.review,
    onSuccess: async (_result, submitted) => {
      toast.success(submitted.decision === "APPROVED" ? "Task approved" : "Task rejected and returned to staff");
      setReviewing(null);
      setReviewNote("");
      await invalidate();
    },
    onError: (error) => { toast.error(errorMessage(error)); void invalidate(); },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { adToBs(form.taskDate); } catch { toast.error("Choose a date within the supported B.S. calendar years 2000–2090"); return; }
    if (form.endTime <= form.startTime) { toast.error("End time must be after start time"); return; }
    if (!form.staffProfileId || !form.title.trim()) { toast.error("Choose a staff member and enter a task title"); return; }
    assign.mutate({ ...form, title: form.title.trim() });
  }

  const staffChoices = profiles.data || [];
  const percent = rows.length ? Math.round(countApproved / rows.length * 100) : 0;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary"><ClipboardList className="h-6 w-6" /><span className="text-sm font-semibold">RoomKhoj Staff</span></div>
          <h1 className="mt-1 text-2xl font-bold md:text-3xl">{admin ? "Daily Tasks" : "My Daily Tasks"}</h1>
          <p className="text-sm text-muted-foreground">{admin ? "Assign tasks, review submissions and approve or return work." : "Close tasks after finishing, then check your admin's decision."} All times are Nepal time.</p>
          <p className="mt-2 inline-flex rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-900">Today (B.S.): {todayBs(now)}</p>
        </div>
        {admin && <Button onClick={() => { setForm(blankForm(date, profileFilter)); setShowForm(!showForm); }}><Plus className="mr-2 h-4 w-4" />{showForm ? "Hide form" : "Assign task"}</Button>}
      </div>
      {admin && showForm && (
        <Card>
          <CardHeader><CardTitle>Assign a daily task</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label htmlFor="task-staff">Staff member</Label><select id="task-staff" required className={fieldClass} value={form.staffProfileId} onChange={(e) => setForm((f) => ({ ...f, staffProfileId: e.target.value }))}><option value="">Select active staff</option>{staffChoices.map((staff) => <option key={staff.id} value={staff.id}>{staff.name} · {staff.staffType}</option>)}</select>{profiles.isError && <p className="text-sm text-red-600">{errorMessage(profiles.error)}</p>}{!profiles.isLoading && !profiles.isError && staffChoices.length === 0 && <p className="text-sm text-muted-foreground">No active staff. Add a profile in Staff Tracking first.</p>}</div>
                <div className="space-y-1"><Label htmlFor="task-date">Date</Label><Input id="task-date" type="date" required value={form.taskDate} onChange={(e) => setForm((f) => ({ ...f, taskDate: e.target.value }))} /></div>
                <div className="space-y-1"><Label htmlFor="task-start">Start time</Label><Input id="task-start" type="time" required value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} /></div>
                <div className="space-y-1"><Label htmlFor="task-end">End time / deadline</Label><Input id="task-end" type="time" required value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} /></div>
              </div>
              <div className="space-y-1"><Label htmlFor="task-title">Task title</Label><Input id="task-title" required maxLength={160} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Call 10 room owners" /></div>
              <div className="space-y-1"><Label htmlFor="task-description">Instructions (optional)</Label><Textarea id="task-description" maxLength={2000} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="What should the staff member do?" /></div>
              <Button type="submit" disabled={assign.isPending || !staffChoices.length}>{assign.isPending ? "Assigning…" : "Assign task"}</Button>
            </form>
          </CardContent>
        </Card>
      )}
      <Card><CardContent className="space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[["Total", rows.length, "text-foreground"], ["Pending", countOpen, "text-amber-700"], ["Awaiting review", countReview, "text-blue-700"], ["Approved", countApproved, "text-green-700"], ["Rejected", countRejected, "text-red-700"], ["Overdue", countOverdue, "text-red-600"]].map(([label, count, color]) => <div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={"mt-1 text-2xl font-bold " + color}>{tasks.isError || tasks.isLoading ? "—" : count}</p></div>)}
        </div>
        {!tasks.isLoading && !tasks.isError && <div><div className="mb-1 flex justify-between text-sm"><span>Approved progress</span><strong>{percent}%</strong></div><div role="progressbar" aria-label="Daily task completion" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-green-600 transition-all" style={{ width: percent + "%" }} /></div></div>}
      </CardContent></Card>
      <div className="space-y-3 rounded-xl border bg-muted/20 p-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Task reporting period">{(["daily","monthly","yearly"] as const).map(item=><Button type="button" key={item} variant={scope===item?"default":"outline"} aria-pressed={scope===item} onClick={()=>{setScope(item);setClosing(null);setNote("");setReviewing(null);setReviewNote("");}}>{item==="daily"?"Daily":item==="monthly"?"Monthly":"Yearly"}</Button>)}</div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-24 flex-1 text-xs font-semibold">B.S. year<select className={fieldClass} value={year} onChange={e=>{setDate(bsToAd(bsDate(Number(e.target.value),month,day)));setClosing(null);setReviewing(null);}}>{BS_YEARS.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
          {scope!=="yearly"&&<label className="min-w-32 flex-1 text-xs font-semibold">Month<select className={fieldClass} value={month} onChange={e=>{setDate(bsToAd(bsDate(year,Number(e.target.value),day)));setClosing(null);setReviewing(null);}}>{NEPALI_MONTHS.map(m=><option key={m.month} value={m.month}>{String(m.month).padStart(2,"0")} · {m.name}</option>)}</select></label>}
          {scope==="daily"&&<label className="min-w-20 flex-1 text-xs font-semibold">Day<select className={fieldClass} value={day} onChange={e=>{setDate(bsToAd(bsDate(year,month,Number(e.target.value))));setClosing(null);setReviewing(null);}}>{Array.from({length:daysInBsMonth(year,month)},(_,i)=>i+1).map(d=><option key={d} value={d}>{String(d).padStart(2,"0")}</option>)}</select></label>}
        </div>
        <p className="text-sm font-semibold">Showing: {demandPeriodPrefix(scope,selectedBs)}</p>
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {admin && <div className="space-y-1"><Label htmlFor="daily-filter-staff">Staff</Label><select id="daily-filter-staff" className={fieldClass} value={profileFilter} onChange={(e) => setProfileFilter(e.target.value)}><option value="">All staff</option>{staffChoices.map((staff) => <option key={staff.id} value={staff.id}>{staff.name}</option>)}</select></div>}
        <div className="space-y-1"><Label htmlFor="daily-filter-status">Status</Label><select id="daily-filter-status" className={fieldClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="ALL">All tasks</option><option value="NOT_SUBMITTED">Pending work</option><option value="PENDING">Awaiting approval</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="OVERDUE">Overdue</option></select></div>
        <div className="flex gap-2"><Button variant="outline" type="button" onClick={() => { setDate(nepaliDate()); setScope("daily"); setClosing(null); setNote(""); setReviewing(null); setReviewNote(""); }}><CalendarDays className="mr-1 h-4 w-4" />Today</Button><Button variant="outline" type="button" onClick={() => { void tasks.refetch(); if (admin) void profiles.refetch(); }} disabled={tasks.isFetching}><RefreshCw className="mr-1 h-4 w-4" />Refresh</Button></div>
      </div>
      <section className="space-y-3">
        <h2 className="font-semibold">{scope==="daily"?"Daily schedule":scope==="monthly"?"Monthly schedule":"Yearly schedule"}</h2>
        {tasks.isLoading ? <p role="status" className="rounded-lg border p-5 text-muted-foreground">Loading daily tasks…</p> : tasks.isError ? <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{errorMessage(tasks.error)}</p> : !filtered.length ? <p className="rounded-lg border p-5 text-sm text-muted-foreground">No tasks match this date and filter.</p> : filtered.map((task) => (
          <Card key={task.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-primary"><Clock3 className="h-4 w-4" />{adToBs(task.taskDate)} · {formatTime(task.startTime)} – {formatTime(task.endTime)}</div>
                  <h3 className="mt-1 break-words text-lg font-bold">{task.title}</h3>
                </div>
                <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (stateOf(task) === "APPROVED" ? "bg-green-100 text-green-800" : stateOf(task) === "PENDING" ? "bg-blue-100 text-blue-800" : stateOf(task) === "REJECTED" || overdue(task) ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>{stateOf(task) === "APPROVED" ? "Approved" : stateOf(task) === "PENDING" ? "Awaiting approval" : stateOf(task) === "REJECTED" ? "Rejected · redo" : overdue(task) ? "Overdue" : "Pending"}</span>
              </div>
              {admin && <p className="text-sm font-medium">Staff: {task.staffName}</p>}
              {task.description && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{task.description}</p>}
              {task.assignedByName && <p className="text-xs text-muted-foreground">Assigned by {task.assignedByName}</p>}
              {task.status === "CLOSED" && (
                <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                  <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" /> Submitted{task.closedByName ? " by " + task.closedByName : ""}</p>
                  {task.closedAt && <p className="mt-1">{new Date(task.closedAt).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" })} NPT</p>}
                  {task.completionNote && <p className="mt-2 whitespace-pre-wrap break-words">Completion note: {task.completionNote}</p>}
                </div>
              )}
              {(stateOf(task) === "APPROVED" || stateOf(task) === "REJECTED") && (
                <div className={"rounded-lg p-3 text-sm " + (stateOf(task) === "APPROVED" ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900")}>
                  <p className="font-semibold">{stateOf(task) === "APPROVED" ? "Approved" : "Rejected — please correct and resubmit"}{task.reviewedByName ? " by " + task.reviewedByName : ""}</p>
                  {task.reviewedAt && <p className="mt-1">{new Date(task.reviewedAt).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" })} NPT</p>}
                  {task.reviewNote && <p className="mt-2 whitespace-pre-wrap break-words">{task.reviewNote}</p>}
                </div>
              )}
              {admin && stateOf(task) === "PENDING" && (reviewing?.id === task.id ? (
                <div className="space-y-2 rounded-lg border p-3">
                  <Label htmlFor="review-note">{reviewing.decision === "REJECTED" ? "Reason for rejection (required)" : "Approval note (optional)"}</Label>
                  <Textarea id="review-note" maxLength={2000} value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} />
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={review.isPending || reviewing.submissionVersion !== task.submissionVersion || (reviewing.decision === "REJECTED" && !reviewNote.trim())}
                      variant={reviewing.decision === "REJECTED" ? "destructive" : "default"}
                      onClick={() => review.mutate({ id: task.id, decision: reviewing.decision, reviewNote: reviewNote.trim(), submissionVersion: reviewing.submissionVersion })}>
                      {review.isPending ? "Saving…" : reviewing.decision === "REJECTED" ? "Confirm Reject" : "Confirm Approve"}
                    </Button>
                    <Button variant="outline" disabled={review.isPending} onClick={() => { setReviewing(null); setReviewNote(""); }}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button disabled={review.isPending} className="bg-green-700 text-white hover:bg-green-800" onClick={() => { setReviewing({id: task.id, decision: "APPROVED", submissionVersion: task.submissionVersion}); setReviewNote(""); }}>Approve</Button>
                  <Button disabled={review.isPending} variant="destructive" onClick={() => { setReviewing({id: task.id, decision: "REJECTED", submissionVersion: task.submissionVersion}); setReviewNote(""); }}>Reject</Button>
                </div>
              ))}
              {!admin && needsWork(task) && (closing === task.id ? (
                <div className="space-y-2 rounded-lg border p-3">
                  <Label htmlFor="completion-note">Completion note (optional)</Label>
                  <Textarea id="completion-note" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you complete?" />
                  <div className="flex flex-wrap gap-2"><Button disabled={close.isPending} onClick={() => close.mutate({ id: task.id, completionNote: note, submissionVersion: task.submissionVersion || 0 })}>{close.isPending ? "Submitting…" : "Submit for approval"}</Button><Button variant="outline" disabled={close.isPending} onClick={() => { setClosing(null); setNote(""); }}>Cancel</Button></div>
                </div>
              ) : <Button type="button" variant="outline" disabled={close.isPending} className="border-green-600 text-green-700" onClick={() => { setClosing(task.id); setNote(""); }}><CheckCircle2 className="mr-2 h-4 w-4" /> {stateOf(task) === "REJECTED" ? "Resubmit Task" : "Close Task"}</Button>)}
              {!!task.reviewHistory?.length && <details className="rounded-lg border p-3 text-sm"><summary className="cursor-pointer font-medium">Submission &amp; review history ({task.reviewHistory.length})</summary><ul className="mt-2 space-y-2">{task.reviewHistory.map(event => <li key={event.id} className="border-l-2 pl-3"><strong>{event.eventType}</strong> · Attempt {event.version}{event.actorName ? " · " + event.actorName : ""}<p className="text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" })} NPT</p>{event.note && <p className="whitespace-pre-wrap break-words">{event.note}</p>}</li>)}</ul></details>}
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
