"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Headset, X } from "lucide-react";

const Inbox = dynamic(
  () => import("@/components/office/RoomAdminInbox").then(module => module.RoomAdminInbox),
  { loading: () => <div className="flex h-full items-center justify-center p-6 text-sm text-slate-500">Loading chats…</div> },
);

// Mounted only inside the authenticated admin layout. The API also checks roles.
export function AdminAgentChatbox() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
    if (!open && dialog.current?.open) dialog.current.close();
  }, [open]);

  return <>
    <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}
      className="fixed bottom-6 right-4 z-50 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary md:right-6">
      <Headset aria-hidden="true" className="h-5 w-5"/>Agent
    </button>
    <dialog ref={dialog} aria-labelledby="admin-agent-title" onClose={() => setOpen(false)}
      className="fixed inset-0 m-auto h-[100dvh] max-h-[100dvh] w-full max-w-none overflow-hidden border-0 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-black/40 sm:h-[86dvh] sm:max-h-[86dvh] sm:w-[calc(100%_-_2rem)] sm:max-w-6xl sm:rounded-2xl sm:border">
      <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center justify-between border-b bg-white px-4 py-2.5">
        <div className="flex items-center gap-2"><Headset className="h-5 w-5 text-primary" aria-hidden="true"/><h2 id="admin-agent-title" className="font-bold">RoomKhoj Agent</h2></div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close Agent chatbox" className="rounded-full p-2 hover:bg-slate-100"><X className="h-5 w-5"/></button>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">{open && <Inbox messengerMode/>}</div>
      </div>
    </dialog>
  </>;
}

