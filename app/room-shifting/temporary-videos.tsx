"use client";
import { useEffect, useMemo, useState } from "react";
import { Download, Trash2, UploadCloud, RefreshCw, Video, ShieldCheck } from "lucide-react";
import { privateApi } from "@/http/api/privateApi";
import { useUserRole } from "@/stores/user-store";

type VideoItem={id:string;fileName:string;mimeType:string;size:number;createdAt:string};
const CHUNK=16*1024*1024, MAX=20*1024*1024*1024, STORAGE_KEY="rk_room_shifting_temp_upload_v1";
const bytes=(n:number)=>n>=1024**3?(n/1024**3).toFixed(2)+" GB":n>=1024**2?(n/1024**2).toFixed(1)+" MB":(n/1024).toFixed(0)+" KB";

export default function TemporaryVideos(){
 const [items,setItems]=useState<VideoItem[]>([]),[file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[progress,setProgress]=useState(0),[message,setMessage]=useState(""),[uploadId,setUploadId]=useState("");
 const {isAdmin}=useUserRole();
 const videoBase="https://api.roomkhoj.com/room-shifting/temporary/videos/";
 const refresh=async()=>{try{const r=await privateApi.get("/room-shifting/temporary/videos");const d=r.data?.data??r.data;setItems(Array.isArray(d)?d:[])}catch{setMessage("भिडियो सूची लोड गर्न सकिएन।")}};
 useEffect(()=>{void refresh()},[]);
 const canUpload=useMemo(()=>!!file&&file.size>0&&file.size<=MAX&&file.type.startsWith("video/"),[file]);
 const selectFile=(f:File|null)=>{setFile(f);setProgress(0);setMessage("");setUploadId("")};
 async function upload(){
  if(!file||!canUpload)return;
  setBusy(true);setMessage("Upload सुरु हुँदैछ…");
  try{
   let id="",uploaded:number[]=[];
   const raw=typeof window!=="undefined"?localStorage.getItem(STORAGE_KEY):null;
   if(raw){try{const old=JSON.parse(raw);if(old.fileName===file.name&&old.size===file.size){id=old.uploadId;const s=await privateApi.get("/room-shifting/temporary/uploads/"+id+"/status");const d=s.data?.data??s.data;uploaded=d.uploadedChunks||[];}}catch{localStorage.removeItem(STORAGE_KEY)}}
   if(!id){const r=await privateApi.post("/room-shifting/temporary/uploads",{fileName:file.name,size:file.size,mimeType:file.type});const d=r.data?.data??r.data;id=d.uploadId;localStorage.setItem(STORAGE_KEY,JSON.stringify({uploadId:id,fileName:file.name,size:file.size}));}
   setUploadId(id);
   const total=Math.ceil(file.size/CHUNK);
   for(let i=0;i<total;i++){
    if(uploaded.includes(i)){setProgress(Math.round(((i+1)/total)*100));continue;}
    const part=file.slice(i*CHUNK,Math.min(file.size,(i+1)*CHUNK));
    await privateApi.put("/room-shifting/temporary/uploads/"+id+"/chunks/"+i,part,{headers:{"Content-Type":"application/octet-stream"}});
    setProgress(Math.round(((i+1)/total)*100));
    setMessage("Upload हुँदैछ… "+(i+1)+"/"+total+" chunks");
   }
   await privateApi.post("/room-shifting/temporary/uploads/"+id+"/complete");
   localStorage.removeItem(STORAGE_KEY);setUploadId("");setFile(null);setProgress(100);setMessage("भिडियो सफलतापूर्वक upload भयो।");await refresh();
  }catch(e:any){setMessage(e?.response?.data?.message||"Upload रोकियो। उही फाइल फेरि छानेर Resume गर्न सक्नुहुन्छ।")}
  finally{setBusy(false)}
 }
 async function remove(id:string){if(!window.confirm("यो भिडियो सधैँका लागि delete गर्ने?"))return;try{await privateApi.delete("/room-shifting/admin/temporary/videos/"+id);setItems(old=>old.filter(v=>v.id!==id));setMessage("भिडियो delete भयो।")}catch(e:any){setMessage(e?.response?.data?.message||"Delete गर्न Admin अनुमति आवश्यक छ।")}}
 return <section id="temporary-videos" className="mt-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
  <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900"><Video className="h-5 w-5 text-red-700"/> Temporary</h2><p className="mt-1 text-xs text-slate-500">भिडियो upload, हेर्न र download गर्न सकिन्छ। Original file quality जस्ताको तस्तै राखिन्छ।</p></div><button onClick={()=>void refresh()} className="rounded-lg border p-2 text-slate-600" aria-label="Refresh video list"><RefreshCw className="h-4 w-4"/></button></div>
  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
   <label className="block text-sm font-bold text-slate-700">भिडियो छान्नुहोस् (अधिकतम 20 GB)
    <input type="file" accept="video/*" disabled={busy} onChange={e=>selectFile(e.target.files?.[0]||null)} className="mt-2 block w-full text-sm"/>
   </label>
   {file&&<p className="mt-2 break-all text-xs text-slate-600">{file.name} · {bytes(file.size)}</p>}
   <button disabled={!canUpload||busy} onClick={()=>void upload()} className="mt-3 inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><UploadCloud className="h-4 w-4"/>{busy?"Upload हुँदैछ…":"Upload / Resume"}</button>
   {file&&file.size>MAX&&<p className="mt-2 text-xs text-red-700">२० GB भन्दा ठूलो फाइल upload गर्न मिल्दैन।</p>}
   {file&&!file.type.startsWith("video/")&&<p className="mt-2 text-xs text-red-700">Video file मात्र छान्नुहोस्।</p>}
   {(busy||progress>0)&&<div className="mt-3"><div className="h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-red-700 transition-all" style={{width:progress+"%"}}/></div><p className="mt-1 text-xs text-slate-600">{progress}%</p></div>}
   {message&&<p role="status" className="mt-2 text-xs text-slate-700">{message}</p>}
   <p className="mt-2 text-[11px] text-slate-500">१६ MB chunks मा upload हुन्छ। इन्टरनेट रोकिएमा उही फाइल पुनः छानेर Resume गर्नुहोस्। Login आवश्यक छ।</p>
  </div>
  <div className="mt-5 space-y-4">
   {items.length===0?<p className="py-5 text-center text-sm text-slate-500">अहिलेसम्म भिडियो upload भएको छैन।</p>:items.map(v=><article key={v.id} className="overflow-hidden rounded-xl border border-slate-200">
    <video controls preload="metadata" playsInline className="max-h-[420px] w-full bg-black" src={videoBase+v.id+"/stream"}/>
    <div className="flex flex-wrap items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="break-all text-sm font-bold text-slate-800">{v.fileName}</p><p className="text-xs text-slate-500">{bytes(v.size)} · {new Date(v.createdAt).toLocaleDateString()}</p></div><div className="flex shrink-0 gap-2"><a href={videoBase+v.id+"/download"} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-bold text-slate-700"><Download className="h-3.5 w-3.5"/> Download</a>{isAdmin&&<button onClick={()=>void remove(v.id)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-700"><Trash2 className="h-3.5 w-3.5"/> Delete</button>}</div></div>
   </article>)}
  </div>
  {isAdmin&&<p className="mt-3 flex items-center gap-1 text-[11px] text-slate-500"><ShieldCheck className="h-3.5 w-3.5"/> Admin/Superadmin लाई मात्र delete अनुमति छ।</p>}
 </section>
}
