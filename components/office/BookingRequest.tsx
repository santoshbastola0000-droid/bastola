"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, CheckCircle2 } from "lucide-react";
import { privateApi } from "@/http/api/privateApi";
import { useUserStore } from "@/stores/user-store";

export function BookingRequest({roomId,kind}:{roomId:string;kind:"office"|"property"}) {
  const user=useUserStore(s=>s.user);
  const [open,setOpen]=useState(false);
  const [status,setStatus]=useState<"idle"|"busy"|"sent">("idle");
  const [error,setError]=useState("");
  const lock=useRef(false);
  const button="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60";
  if(status==="sent")return <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
    <CheckCircle2 className="mr-2 inline h-4 w-4"/>अनुरोध एडमिनलाई पठाइयो। बुकिङ पुष्टि हुन बाँकी छ।
  </div>;
  if(!user)return <Link href="/auth/login" className={button} onClick={e=>{
    e.stopPropagation();
    sessionStorage.setItem("roomkhoj_post_auth_redirect",(kind==="office"?"/rooms?room=":"/property/")+encodeURIComponent(roomId));
  }}>बुकिङ अनुरोध गर्न लगइन गर्नुहोस्</Link>;
  if(!open)return <button type="button" className={button} onClick={e=>{e.stopPropagation();setOpen(true)}}>
    <CalendarDays className="h-4 w-4"/>बुकिङ अनुरोध गर्नुहोस्
  </button>;
  return <form className="space-y-3 rounded-xl border bg-card p-3 text-sm text-card-foreground" onClick={e=>e.stopPropagation()} onSubmit={async e=>{
    e.preventDefault();e.stopPropagation();
    if(lock.current)return;
    const moveIn=String(new FormData(e.currentTarget).get("moveIn")||"").trim();
    lock.current=true;setStatus("busy");setError("");
    try {
      await privateApi.post("/message/room-admin/rooms/"+encodeURIComponent(roomId)+"/booking",{kind,moveIn,confirmed:true});
      setStatus("sent");
    } catch(err) {
      const code=(err as {response?:{status?:number}}).response?.status;
      setError(code===403?"प्रोफाइलमा नाम र प्रमाणित फोन नम्बर जाँच्नुहोस्।":code===404?"कोठा वा बुकिङ सेवा उपलब्ध छैन।":code===429?"एकछिनपछि फेरि प्रयास गर्नुहोस्।":"अनुरोध पुगेको पुष्टि भएन। फेरि प्रयास गर्नुहोस्।");
      setStatus("idle");lock.current=false;
    }
  }}>
    <h3 className="font-bold">बुकिङ अनुरोध</h3>
    <p>एडमिनलाई तपाईंको नाम ({user.name}), खाताको फोन नम्बर र यो कोठाको विवरण पठाइनेछ। बुकिङको पुष्टि पछि हुन्छ।</p>
    <label className="block">कहिले सर्ने हो? (ऐच्छिक)
      <input name="moveIn" maxLength={60} disabled={status==="busy"} placeholder="जस्तै अर्को हप्ता" className="mt-1 block w-full rounded-lg border bg-background p-2 text-base"/>
    </label>
    {error&&<p role="alert" className="text-red-600">{error}</p>}
    <div className="flex gap-2">
      <button type="button" disabled={status==="busy"} className="shrink-0 rounded-xl border px-3" onClick={()=>{setOpen(false);setError("")}}>रद्द</button>
      <button type="submit" disabled={status==="busy"} className={button}>{status==="busy"?"पठाउँदै…":"एडमिनलाई पठाउनुहोस्"}</button>
    </div>
  </form>;
}
