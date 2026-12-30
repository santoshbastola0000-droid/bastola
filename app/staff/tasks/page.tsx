"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import DailyStaffTasks from "@/components/staff/DailyStaffTasks";
import { useUserRole } from "@/stores/user-store";

export default function MyStaffTasksPage() {
  const { user, isLoaded } = useUserRole();
  if (!isLoaded) return <main className="mx-auto max-w-4xl p-4">Loading…</main>;
  if (!user) return <main className="mx-auto max-w-4xl p-4"><Link className="underline" href="/auth/login?redirect=%2Fstaff%2Ftasks">Log in to view your daily tasks</Link></main>;
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4 md:p-8">
      <Link href="/staff/tracking" className="inline-flex items-center gap-2 text-sm font-semibold"><ArrowLeft className="h-4 w-4" /> Back to Staff Tracking</Link>
      <DailyStaffTasks key={user.id} admin={false} />
    </main>
  );
}
