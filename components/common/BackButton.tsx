"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageProvider";

type HistoryMarker={path:string;canBack:boolean};
const key="__roomkhojBack";
let last:{path:string;length:number;canBack:boolean}|undefined;

function safeInternal(url:string){
  try { const u=new URL(url,window.location.origin);return u.origin===window.location.origin&&!/^\/(auth|account-banned)(\/|$)/.test(u.pathname); } catch {return false;}
}
function currentMarker():HistoryMarker|undefined{
  return window.history.state?.[key] as HistoryMarker|undefined;
}
function browserPrevious():boolean|undefined{
  // The Navigation API exposes same-origin history entries on supported browsers.
  const navigation=(window as unknown as {navigation?:{currentEntry?:{index:number};entries:()=>Array<{index:number;url?:string}>}}).navigation;
  if(!navigation?.currentEntry)return undefined;
  const index=navigation.currentEntry.index;
  const previous=navigation.entries().find(entry=>entry.index===index-1);
  return Boolean(previous?.url&&safeInternal(previous.url));
}
export function BackHistoryTracker(){
  const path=usePathname();
  useEffect(()=>{
    if(!path)return;
    const length=window.history.length, marker=currentMarker(), native=browserPrevious();
    let canBack=false;
    if(native!==undefined)canBack=native;
    else if(marker?.path===path)canBack=marker.canBack;
    else if(last&&last.path!==path&&length>last.length)canBack=safeInternal(last.path);
    else if(last&&last.path!==path&&length===last.length)canBack=last.canBack;
    else if(!last&&length>1&&document.referrer)canBack=safeInternal(document.referrer);
    if(length<=1)canBack=false;
    last={path,length,canBack};
    try{window.history.replaceState({...window.history.state,[key]:{path,canBack}},"");}catch{/* Navigation fallback still works. */}
  },[path]);
  return null;
}
export function useRoomKhojBack(fallback="/rooms"){
  const router=useRouter(),path=usePathname();
  return function goBack(){
    const native=browserPrevious(), marker=currentMarker();
    const internal=native??(marker?.path===path?marker.canBack:last?.path===path?last.canBack:false);
    if(window.history.length>1&&internal){router.back();return;}
    router.replace(fallback===path?"/":fallback);
  };
}
export function BackButton({fallback="/rooms",className="",iconOnly=false,label}: {fallback?:string;className?:string;iconOnly?:boolean;label?:string}){
 const {language}=useLanguage(),goBack=useRoomKhojBack(fallback);
 const title=label||(language==="ne"?"पछाडि":"Back");
  return <button type="button" title={title} aria-label={title} onClick={goBack} className={"inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-100 bg-white px-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 "+className}><ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true"/>{!iconOnly&&<span>{title}</span>}</button>;
}
