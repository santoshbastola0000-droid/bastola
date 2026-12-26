"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Hotel, MapPin, BedDouble, Users, CalendarDays, Search, Phone, ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { NavBar } from "@/components/common/navbar";
import { BackButton } from "@/components/common/BackButton";
import { useUserStore } from "@/stores/user-store";
import { hotelService, hotelError, hotelDate, money, type HotelListing, type HotelBooking, type HotelQuery } from "@/http/services/hotel.service";

const field="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-100";
const cta="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50";
const outline="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:border-red-300 hover:text-red-700 disabled:opacity-50";
const statusStyle = { PENDING:"bg-amber-50 text-amber-800", APPROVED:"bg-emerald-50 text-emerald-800", REJECTED:"bg-red-50 text-red-700", CANCELLED:"bg-slate-100 text-slate-600" };
function nextDate(date:string){ const d=new Date(date+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10); }
function nights(a:string,b:string){return Math.round((Date.parse(b)-Date.parse(a))/86400000);}
export function HotelsScreen(){
  const user=useUserStore(s=>s.user);
  const [today]=useState(hotelDate);
  const [filters,setFilters]=useState({q:"",checkIn:today,checkOut:nextDate(today),guests:1});
  const [query,setQuery]=useState<HotelQuery>({...filters,page:1});
  const [list,setList]=useState<HotelListing[]>([]),[hasMore,setHasMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[retry,setRetry]=useState(0);
  const [selected,setSelected]=useState<HotelListing|null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(!selected)return;const node=dialog.current;const previous=document.body.style.overflow;node?.showModal();document.body.style.overflow="hidden";return()=>{node?.close();document.body.style.overflow=previous;};},[selected]);
  const [bookings,setBookings]=useState<HotelBooking[]>([]),[bookingError,setBookingError]=useState(""),[bookingLoading,setBookingLoading]=useState(false),[refresh,setRefresh]=useState(0);
  const [guestName,setGuestName]=useState(""),[guestPhone,setGuestPhone]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
  useEffect(()=>{
    const controller=new AbortController();setLoading(true);setError("");setSelected(null);
    hotelService.list(query,controller.signal).then(r=>{if(!controller.signal.aborted){setList(r.listings);setHasMore(r.hasMore);}}).catch(e=>{if(!controller.signal.aborted){setList([]);setHasMore(false);setError(hotelError(e));}}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return()=>controller.abort();
  },[query,retry]);
  useEffect(()=>{
    let alive=true;setBookings([]);setBookingError("");
    if(!user?.id){setBookingLoading(false);return;}
    setBookingLoading(true);hotelService.mine().then(r=>{if(alive)setBookings(r);}).catch(e=>{if(alive)setBookingError(hotelError(e));}).finally(()=>{if(alive)setBookingLoading(false);});
    return()=>{alive=false;};
  },[user?.id,refresh]);
  function search(e:FormEvent){e.preventDefault();if(filters.checkOut<=filters.checkIn){setError("Checkout must be after check-in.");return;}setNotice("");setQuery({...filters,page:1});}
  function choose(hotel:HotelListing){setSelected(hotel);setGuestName(user?.name||"");setGuestPhone(user?.phone||"");setNotice("");setBookingError("");}
  async function book(e:FormEvent){
    e.preventDefault();if(!selected||!user||busy)return;setBusy(true);setNotice("");setBookingError("");
    try{await hotelService.book({listingId:selected.id,checkIn:query.checkIn,checkOut:query.checkOut,guests:query.guests,guestName,guestPhone});setSelected(null);setNotice("Booking request sent. Check My bookings for approval and the hotel contact.");setRefresh(v=>v+1);}
    catch(e){setBookingError(hotelError(e));}finally{setBusy(false);}
  }
  async function cancel(id:string){if(busy||!window.confirm("Cancel this booking?"))return;setBusy(true);setBookingError("");try{await hotelService.cancel(id);setRefresh(v=>v+1);setRetry(v=>v+1);}catch(e){setBookingError(hotelError(e));}finally{setBusy(false);}}
  return <><NavBar solid/><main className="min-h-screen bg-slate-50 px-3 pb-28 pt-20 text-slate-950 sm:px-6">
    <div className="mx-auto max-w-6xl">
      <div className="mb-3"><BackButton fallback="/rooms"/></div>
      <header className="overflow-hidden rounded-2xl border border-red-100 bg-white px-4 py-6 shadow-sm sm:px-7 sm:py-8">
        <div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-red-600 text-white"><Hotel className="h-6 w-6"/></span><div><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Find your hotel</h1><p className="mt-1 text-sm text-slate-600">होटल खोज्नुहोस्, आफ्नो बसाइ बुक गर्नुहोस्।</p></div></div>
        <form onSubmit={search} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_.7fr_auto] lg:items-end">
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Hotel or location</span><input className={field} value={filters.q} onChange={e=>setFilters({...filters,q:e.target.value})} placeholder="e.g. Pokhara, Lakeside" maxLength={160}/></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Check-in</span><input className={field} type="date" required min={today} value={filters.checkIn} onChange={e=>{const value=e.target.value;setFilters(f=>({...f,checkIn:value,checkOut:value&&f.checkOut<=value?nextDate(value):f.checkOut}));}}/></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Check-out</span><input className={field} type="date" required min={filters.checkIn?nextDate(filters.checkIn):today} value={filters.checkOut} onChange={e=>setFilters({...filters,checkOut:e.target.value})}/></label>
          <label className="space-y-1"><span className="text-xs font-semibold text-slate-600">Guests</span><select className={field} value={filters.guests} onChange={e=>setFilters({...filters,guests:Number(e.target.value)})}>{Array.from({length:30},(_,i)=><option key={i+1} value={i+1}>{i+1} {i===0?"guest":"guests"}</option>)}</select></label>
          <button className={cta}><Search className="h-4 w-4"/>Search hotels</button>
        </form>
      </header>
      {notice&&<p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{notice}</p>}
      <div className="mb-3 mt-6 flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-bold">Available hotels</h2><p className="text-xs text-slate-500">{query.checkIn} – {query.checkOut} · {query.guests} guest(s) · Page {query.page}</p></div>{user&&<a className={outline} href="#my-bookings">My bookings <ArrowRight className="h-4 w-4"/></a>}</div>
      {error?<div role="alert" className="rounded-xl border border-red-100 bg-white p-4 text-sm text-red-700">{error} <button onClick={()=>setRetry(v=>v+1)} className="font-bold underline">Retry</button></div>:loading?<p role="status" className="rounded-xl border bg-white p-6 text-sm text-slate-600">Searching available rooms…</p>:!list.length?<div className="rounded-2xl border border-dashed bg-white p-8 text-center"><Hotel className="mx-auto mb-3 h-8 w-8 text-red-400"/><h3 className="font-bold">No hotels found</h3><p className="mt-1 text-sm text-slate-500">Try another location, date or guest count. Only active hotel listings are shown.</p></div>:<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{list.map(hotel=><article key={hotel.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {hotel.imageUrl?<img src={hotel.imageUrl} alt={hotel.name} loading="lazy" className="aspect-[16/10] w-full bg-slate-100 object-cover" onError={e=>{e.currentTarget.hidden=true;}}/>:<div className="flex aspect-[16/10] items-center justify-center bg-red-50"><Hotel className="h-14 w-14 text-red-300"/></div>}
        <div className="space-y-2 p-3 sm:p-4"><div className="flex items-start justify-between gap-2"><h3 className="line-clamp-2 font-extrabold leading-snug">{hotel.name}</h3><div className="shrink-0 text-right"><p className="font-extrabold text-red-600">{money(hotel.price)}</p><p className="text-[11px] text-slate-500">per night</p></div></div><p className="flex items-center gap-1 text-xs text-slate-600"><MapPin className="h-3.5 w-3.5 shrink-0 text-red-600"/>{hotel.area}, {hotel.city}</p><p className="flex flex-wrap items-center gap-2 text-xs text-slate-600"><span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1"><BedDouble className="h-4 w-4 text-red-600"/>{hotel.roomType}</span><span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1"><Users className="h-4 w-4 text-red-600"/>Up to {hotel.capacity}</span></p>{hotel.description&&<p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{hotel.description}</p>}<button className={cta+" w-full"} onClick={()=>choose(hotel)}>View & request booking <ArrowRight className="h-4 w-4"/></button></div></article>)}</div>}
      {!loading&&!error&&(query.page>1||hasMore)&&<div className="mt-4 flex justify-between"><button className={outline} disabled={query.page<=1} onClick={()=>setQuery(q=>({...q,page:q.page-1}))}><ChevronLeft className="h-4 w-4"/>Previous</button><button className={outline} disabled={!hasMore} onClick={()=>setQuery(q=>({...q,page:q.page+1}))}>Next<ChevronRight className="h-4 w-4"/></button></div>}
      {selected&&<dialog ref={dialog} aria-label="Hotel booking request" onCancel={e=>{e.preventDefault();if(!busy)setSelected(null);}} onClick={e=>{if(e.target===e.currentTarget&&!busy)setSelected(null);}} className="fixed inset-x-0 bottom-0 m-auto max-h-[92dvh] w-[calc(100%-1rem)] max-w-lg overflow-y-auto rounded-2xl bg-white text-slate-950 shadow-2xl backdrop:bg-black/45 sm:inset-0"><div className="p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-red-600">Booking request</p><h2 className="text-xl font-extrabold">{selected.name}</h2><p className="text-sm text-slate-600">{selected.roomType} · {selected.area}, {selected.city}</p></div><button aria-label="Close" autoFocus className={outline} disabled={busy} onClick={()=>setSelected(null)}><X className="h-5 w-5"/></button></div>{selected.description&&<p className="mt-3 whitespace-pre-line text-sm text-slate-600">{selected.description}</p>}
        <div className="mt-4 rounded-xl bg-red-50 p-3 text-sm"><p className="flex gap-2"><CalendarDays className="h-4 w-4 text-red-600"/>{query.checkIn} to {query.checkOut} · {query.guests} guests</p><p className="mt-2 font-bold text-red-700">{money(selected.price*nights(query.checkIn,query.checkOut))} for {nights(query.checkIn,query.checkOut)} night(s)</p><p className="mt-1 text-xs text-slate-600">No online payment. A RoomKhoj admin will confirm availability before revealing the hotel contact.</p></div>
        {!user?<Link href="/auth/login?redirect=%2Fhotels" onClick={()=>sessionStorage.setItem("roomkhoj_post_auth_redirect","/hotels")} className={cta+" mt-4 w-full"}>Log in to request booking</Link>:<form onSubmit={book} className="mt-4 space-y-3"><label className="block space-y-1 text-xs font-semibold">Guest name<input required minLength={2} maxLength={120} className={field} value={guestName} onChange={e=>setGuestName(e.target.value)}/></label><label className="block space-y-1 text-xs font-semibold">Phone number<input type="tel" required minLength={7} maxLength={24} className={field} value={guestPhone} onChange={e=>setGuestPhone(e.target.value)}/></label>{bookingError&&<p role="alert" className="text-sm text-red-700">{bookingError}</p>}<button disabled={busy} className={cta+" w-full"}>{busy?"Sending…":"Send booking request"}</button></form>}
      </div></dialog>}
      {user&&<section id="my-bookings" className="mt-8 scroll-mt-24 rounded-2xl border bg-white p-4 sm:p-5"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">My bookings</h2><button className={outline} onClick={()=>setRefresh(v=>v+1)}>Refresh</button></div>{bookingError&&!selected&&<p role="alert" className="mt-2 text-sm text-red-700">{bookingError}</p>}{bookingLoading?<p className="mt-3 text-sm text-slate-500">Loading bookings…</p>:!bookings.length?<p className="mt-3 text-sm text-slate-500">You have no bookings yet.</p>:<div className="mt-3 divide-y">{bookings.map(b=><div key={b.id} className="flex flex-wrap items-start justify-between gap-3 py-3"><div><h3 className="font-bold">{b.name} · {b.roomType}</h3><p className="text-xs text-slate-600">{b.checkIn} – {b.checkOut} · {money(b.price)} / night</p><span className={"mt-1 inline-block rounded-full px-2 py-1 text-xs font-semibold "+statusStyle[b.status]}>{b.status}</span></div><div className="flex flex-wrap gap-2">{b.status==="APPROVED"&&b.phone&&<a href={"tel:"+b.phone} className={cta}><Phone className="h-4 w-4"/>{b.phone}</a>}{(b.status==="PENDING"||b.status==="APPROVED")&&b.checkIn>=today&&<button disabled={busy} onClick={()=>void cancel(b.id)} className={outline}>Cancel</button>}</div></div>)}</div>}</section>}
    </div></main></>;
}
