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
  const [profileFilter, setProfileFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [form, setForm] = useState(() => blankForm(nepaliDate()));
  const [now, setNow] = useState(() => new Date());
  const [showForm, setShowForm] = useState(false);
  const [closing, setClosing] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const key = ["staff-daily-tasks", userId, admin ? "admin" : "mine", date, profileFilter];
  const profiles = useQuery({
    queryKey: ["staff-daily-task-profiles", userId],
    queryFn: staffTasksService.profiles,
    enabled: admin && !!userId,
    retry: false,
  });
  const tasks = useQuery({
    queryKey: key,
    queryFn: () => admin ? staffTasksService.listAdmin(date, profileFilter) : staffTasksService.listMine(date),
    enabled: !!userId && !!date,
    refetchInterval: 30_000,
    retry: false,
  });
  const rows = tasks.data || [];
  const countClosed = rows.filter((task) => task.status === "CLOSED").length;
  const countOpen = rows.length - countClosed;
  const overdue = (task: StaffTask) =>
    task.status === "OPEN" && (task.taskDate < nepaliDate(now) || (task.taskDate === nepaliDate(now) && task.endTime < nepaliTime(now)));
  const countOverdue = rows.filter(overdue).length;
  const filtered = rows.filter((task) => statusFilter === "ALL" || (statusFilter === "OVERDUE" ? overdue(task) : task.status === statusFilter));

  const invalidate = async () => { await queryClient.invalidateQueries({ queryKey: ["staff-daily-tasks", userId] }); };
  const assign = useMutation({
    mutationFn: staffTasksService.assign,
    onSuccess: async (_result, submitted) => {
      toast.success("Task assigned");
      setForm(blankForm(submitted.taskDate, submitted.staffProfileId));
      setDate(submitted.taskDate);
      setProfileFilter("");
      setStatusFilter("ALL");
      setShowForm(false);
      await invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const close = useMutation({
    mutationFn: ({ id, completionNote }: { id: string; completionNote: string }) => staffTasksService.close(id, completionNote),
    onSuccess: async () => {
      toast.success("Task closed");
      setClosing(null);
      setNote("");
      await invalidate();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (form.endTime <= form.startTime) { toast.error("End time must be after start time"); return; }
    if (!form.staffProfileId || !form.title.trim()) { toast.error("Choose a staff member and enter a task title"); return; }
    assign.mutate({ ...form, title: form.title.trim() });
  }

  const staffChoices = profiles.data || [];
  const percent = rows.length ? Math.round(countClosed / rows.length * 100) : 0;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary"><ClipboardList className="h-6 w-6" /><span className="text-sm font-semibold">RoomKhoj Staff</span></div>
          <h1 className="mt-1 text-2xl font-bold md:text-3xl">{admin ? "Daily Tasks" : "My Daily Tasks"}</h1>
          <p className="text-sm text-muted-foreground">{admin ? "Assign work and monitor completion throughout the day." : "Check your schedule and close each task after finishing."} All times are Nepal time.</p>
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Total", rows.length, "text-foreground"], ["Pending", countOpen, "text-amber-700"], ["Closed", countClosed, "text-green-700"], ["Overdue", countOverdue, "text-red-600"]].map(([label, count, color]) => <div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={"mt-1 text-2xl font-bold " + color}>{tasks.isError || tasks.isLoading ? "—" : count}</p></div>)}
        </div>
        {!tasks.isLoading && !tasks.isError && <div><div className="mb-1 flex justify-between text-sm"><span>Daily progress</span><strong>{percent}%</strong></div><div role="progressbar" aria-label="Daily task completion" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-green-600 transition-all" style={{ width: percent + "%" }} /></div></div>}
      </CardContent></Card>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1"><Label htmlFor="daily-filter-date">Schedule date</Label><Input id="daily-filter-date" type="date" value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setClosing(null); setNote(""); } }} /></div>
        {admin && <div className="space-y-1"><Label htmlFor="daily-filter-staff">Staff</Label><select id="daily-filter-staff" className={fieldClass} value={profileFilter} onChange={(e) => setProfileFilter(e.target.value)}><option value="">All staff</option>{staffChoices.map((staff) => <option key={staff.id} value={staff.id}>{staff.name}</option>)}</select></div>}
        <div className="space-y-1"><Label htmlFor="daily-filter-status">Status</Label><select id="daily-filter-status" className={fieldClass} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="ALL">All tasks</option><option value="OPEN">Pending</option><option value="CLOSED">Closed</option><option value="OVERDUE">Overdue</option></select></div>
        <div className="flex gap-2"><Button variant="outline" type="button" onClick={() => { setDate(nepaliDate()); setClosing(null); setNote(""); }}><CalendarDays className="mr-1 h-4 w-4" />Today</Button><Button variant="outline" type="button" onClick={() => { void tasks.refetch(); if (admin) void profiles.refetch(); }} disabled={tasks.isFetching}><RefreshCw className="mr-1 h-4 w-4" />Refresh</Button></div>
      </div>
      <section className="space-y-3">
        <h2 className="font-semibold">Daily schedule</h2>
        {tasks.isLoading ? <p role="status" className="rounded-lg border p-5 text-muted-foreground">Loading daily tasks…</p> : tasks.isError ? <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-red-800">{errorMessage(tasks.error)}</p> : !filtered.length ? <p className="rounded-lg border p-5 text-sm text-muted-foreground">No tasks match this date and filter.</p> : filtered.map((task) => (
          <Card key={task.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-primary"><Clock3 className="h-4 w-4" />{formatTime(task.startTime)} – {formatTime(task.endTime)}</div>
                  <h3 className="mt-1 break-words text-lg font-bold">{task.title}</h3>
                </div>
                <span className={"rounded-full px-3 py-1 text-xs font-semibold " + (task.status === "CLOSED" ? "bg-green-100 text-green-800" : overdue(task) ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>{task.status === "CLOSED" ? "Closed" : overdue(task) ? "Overdue" : "Pending"}</span>
              </div>
              {admin && <p className="text-sm font-medium">Staff: {task.staffName}</p>}
              {task.description && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{task.description}</p>}
              {task.assignedByName && <p className="text-xs text-muted-foreground">Assigned by {task.assignedByName}</p>}
              {task.status === "CLOSED" ? (
                <div className="rounded-lg bg-green-50 p-3 text-sm text-green-900">
                  <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" /> Closed{task.closedByName ? " by " + task.closedByName : ""}</p>
                  {task.closedAt && <p className="mt-1">{new Date(task.closedAt).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" })} NPT</p>}
                  {task.completionNote && <p className="mt-2 whitespace-pre-wrap break-words">Note: {task.completionNote}</p>}
                </div>
              ) : !admin && closing === task.id ? (
                <div className="space-y-2 rounded-lg border p-3">
                  <Label htmlFor="completion-note">Completion note (optional)</Label>
                  <Textarea id="completion-note" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you complete?" />
                  <div className="flex flex-wrap gap-2"><Button disabled={close.isPending} onClick={() => close.mutate({ id: task.id, completionNote: note })}>{close.isPending ? "Closing…" : "Confirm Close Task"}</Button><Button variant="outline" disabled={close.isPending} onClick={() => { setClosing(null); setNote(""); }}>Cancel</Button></div>
                </div>
              ) : !admin && <Button type="button" variant="outline" disabled={close.isPending} className="border-green-600 text-green-700" onClick={() => { setClosing(task.id); setNote(""); }}><CheckCircle2 className="mr-2 h-4 w-4" /> Close Task</Button>}
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
}
