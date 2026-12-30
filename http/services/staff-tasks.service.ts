import { privateApi } from "@/http/api/privateApi";

export type StaffTask = {
  id: string;
  staffProfileId: string;
  taskDate: string;
  startTime: string;
  endTime: string;
  title: string;
  description: string;
  status: "OPEN" | "CLOSED";
  completionNote: string;
  reviewStatus: "NOT_SUBMITTED" | "PENDING" | "APPROVED" | "REJECTED";
  submissionVersion: number;
  reviewedAt: string | null;
  reviewedByName: string | null;
  reviewNote: string;
  reviewHistory: { id: string; eventType: string; version: number; actorName: string | null; note: string; createdAt: string }[];
  closedAt: string | null;
  staffName: string;
  assignedByName: string | null;
  closedByName: string | null;
};

export type StaffTaskProfile = {
  id: string;
  userId: string;
  staffType: "MARKETING" | "RECEPTION";
  name: string;
  active: boolean;
};

export type NewStaffTask = {
  staffProfileId: string;
  taskDate: string;
  startTime: string;
  endTime: string;
  title: string;
  description: string;
};

export const staffTasksService = {
  profiles: async (): Promise<StaffTaskProfile[]> =>
    (await privateApi.get("/staff-tasks/admin/staff")).data,
  listAdmin: async (date: string, staffProfileId?: string, endDate?: string): Promise<StaffTask[]> =>
    (await privateApi.get("/staff-tasks/admin", { params: { date, endDate, staffProfileId: staffProfileId || undefined } })).data,
  listMine: async (date: string, endDate?: string): Promise<StaffTask[]> =>
    (await privateApi.get("/staff-tasks/me", { params: { date, endDate } })).data,
  assign: async (task: NewStaffTask): Promise<{ id: string }> =>
    (await privateApi.post("/staff-tasks/admin", task)).data,
  close: async (id: string, completionNote: string, submissionVersion: number): Promise<unknown> =>
    (await privateApi.post("/staff-tasks/me/" + id + "/close", { completionNote, submissionVersion })).data,
  review: async ({id, ...body}: {id: string; decision: "APPROVED" | "REJECTED"; reviewNote: string; submissionVersion: number}): Promise<unknown> =>
    (await privateApi.post("/staff-tasks/admin/" + id + "/review", body)).data,
};
