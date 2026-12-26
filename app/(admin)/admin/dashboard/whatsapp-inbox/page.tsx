"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, MessageSquare, RefreshCw, Search, ChevronLeft, ChevronRight, X } from "lucide-react";
import { privateApi } from "@/http/api/privateApi";
type InboxMessage={message_id:string;sender_id:string;sender_name:string|null;kind:string;text:string|null;media_id:string|null;media_type:string|null;filename:string|null;sent_at:string;received_at:string};
type InboxResponse={configured:boolean;messages:InboxMessage[];hasMore:boolean};
const time=(value:string)=>new Date(value).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kathmandu"});
function filename(m:InboxMessage){
  if(m.filename)return m.filename.replace(/[\\/:*?"<>|]/g,"_");
  const ext:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","video/mp4":"mp4","audio/ogg":"ogg","audio/mpeg":"mp3","application/pdf":"pdf"};
  return "whatsapp-"+m.media_id+"."+(ext[m.media_type||""]||"bin");
}
export default function WhatsAppInboxPage(){
  const [data,setData]=useState<InboxResponse|null>(null);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const [search,setSearch]=useState("");
  const [q,setQ]=useState("");
  const [sender,setSender]=useState("");
  const [page,setPage]=useState(0);
  const [updated,setUpdated]=useState("");
  const [mediaBusy,setMediaBusy]=useState("");
  const [mediaError,setMediaError]=useState("");
  const active=useRef<AbortController|null>(null);
  const refresh=useCallback(async()=>{
    if(active.current)return;
    const controller=new AbortController();active.current=controller;
    try{
      const r=await privateApi.get<InboxResponse>("/admin/whatsapp-inbox/messages",{params:{page,q,sender},signal:controller.signal});
      if(!controller.signal.aborted){setData(r.data);setError("");setUpdated(new Date().toISOString());}
    }catch(e:unknown){if(!controller.signal.aborted){const status=(e as {response?:{status?:number}})?.response?.status;setError(status===403?"You do not have access to this inbox.":"Inbox could not be loaded. Check API deployment and configuration.");}}
    finally{if(active.current===controller){active.current=null;setLoading(false);}}
  },[page,q,sender]);
  useEffect(()=>{
    setLoading(true);setError("");setData(null);void refresh();
    const timer=window.setInterval(()=>{if(document.visibilityState==="visible"&&page===0)void refresh();},15000);
    return()=>{window.clearInterval(timer);active.current?.abort();active.current=null;};
  },[refresh,page]);
  async function download(m:InboxMessage){
    if(!m.media_id||mediaBusy)return;setMediaBusy(m.media_id);setMediaError("");
    try{
      const r=await privateApi.get<Blob>("/admin/whatsapp-inbox/media/"+encodeURIComponent(m.media_id),{responseType:"blob",timeout:90000});
      const url=URL.createObjectURL(r.data);const a=document.createElement("a");a.href=url;a.download=filename(m);document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch{setMediaError("Attachment could not be downloaded. It may have expired or the WhatsApp token is not configured.");}
    finally{setMediaBusy("");}
  }
  return <main className="mx-auto max-w-7xl space-y-5 p-4 md:p-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-100 p-3 text-emerald-700"><MessageSquare size={25}/></div><div><h1 className="text-2xl font-bold">WhatsApp Inbox</h1><p className="text-sm text-slate-500">RoomKhoj मा प्राप्त WhatsApp Business मेसेजहरू</p></div></div>
      <button type="button" className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm" disabled={loading} onClick={()=>void refresh()}><RefreshCw size={16}/>Refresh</button>
    </header>
    {data&&!data.configured&&<div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">WhatsApp Cloud API connection बाँकी छ। VPS मा Meta configuration राखेर webhook verify गर्नुहोस्।</div>}
    {error&&<div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {mediaError&&<div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{mediaError}</div>}
    <section className="overflow-hidden rounded-2xl border bg-white text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <form className="flex flex-1 items-center gap-2" onSubmit={e=>{e.preventDefault();setQ(search.trim());setPage(0);}}>
          <Search className="shrink-0 text-slate-400" size={18}/><input className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" aria-label="Search WhatsApp messages" placeholder="नाम, नम्बर वा मेसेज खोज्नुहोस्" value={search} onChange={e=>setSearch(e.target.value)}/><button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-sm text-white">Search</button>
          {q&&<button type="button" aria-label="Clear search" className="p-2" onClick={()=>{setQ("");setSearch("");setPage(0);}}><X size={18}/></button>}
        </form>
        {sender&&<button type="button" className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" onClick={()=>{setSender("");setPage(0);}}>Selected chat <X size={15}/></button>}
      </div>
      <div className="flex items-center justify-between border-b bg-slate-50 px-4 py-2 text-xs text-slate-600"><span>{page===0?"Latest messages":"Older messages"} · 50 / page</span><span>{updated?"Updated "+time(updated):"Waiting"}</span></div>
      {loading&&<p role="status" className="p-8 text-center text-slate-500">Loading messages…</p>}
      {!loading&&!error&&data?.messages.length===0&&<p className="p-10 text-center text-slate-500">कुनै मेसेज फेला परेन।</p>}
      {!loading&&data?.messages.map(m=><article className="grid gap-3 border-b p-4 last:border-b-0 sm:grid-cols-[220px_1fr_150px]" key={m.message_id}>
        <button type="button" title="Show this conversation" className="flex min-w-0 items-start gap-2 text-left" onClick={()=>{setSender(m.sender_id);setPage(0);}}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-800">{(m.sender_name||m.sender_id||"?").slice(0,1).toUpperCase()}</span><span className="min-w-0"><span className="block break-all text-sm font-semibold">{m.sender_name||"WhatsApp user"}</span><span className="break-all text-xs text-slate-500">{m.sender_id}</span></span>
        </button>
        <div className="min-w-0"><span className="text-xs font-medium uppercase tracking-wide text-slate-400">{m.kind}</span>{m.text&&<p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.text}</p>}
        {!m.text&&!m.media_id&&<p className="text-sm text-slate-500">Message received ({m.kind})</p>}
        {!!m.media_id&&<button type="button" onClick={()=>void download(m)} disabled={!!mediaBusy} className="mt-2 inline-flex max-w-full items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900"><Download size={16}/>{mediaBusy===m.media_id?"Downloading…":m.filename||("Download "+m.kind)}</button>}</div>
        <time dateTime={m.sent_at} className="text-xs text-slate-500">{time(m.sent_at)}</time>
      </article>)}
      <footer className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm"><button className="flex items-center gap-1 rounded-md border px-3 py-2 disabled:opacity-40" disabled={page===0||loading} onClick={()=>setPage(p=>p-1)}><ChevronLeft size={16}/>Newer</button><span>Page {page+1}</span><button className="flex items-center gap-1 rounded-md border px-3 py-2 disabled:opacity-40" disabled={!data?.hasMore||loading} onClick={()=>setPage(p=>p+1)}>Older<ChevronRight size={16}/></button></footer>
    </section>
  </main>;
}
