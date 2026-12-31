"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Armchair, FolderCheck, FolderClosed, Plus, Search, Users, Video, LayoutGrid, History, ClipboardList, FileText, ShieldCheck, UserRoundSearch, Share2, Phone, MapPin, CalendarDays } from 'lucide-react';
import { officeService, officeError, OfficeRoom, OfficeHistory, OfficeStaff, OfficeRequest, OfficeForm, OfficeOwnerSummary, ClientInput, MatchedRoom, ReceptionClient } from '@/http/services/office.service';
import { OfficeVideo } from './OfficeVideo';
import { OfficeVideoDownloadButton } from './OfficeVideoDownloadButton';
import { PhoneReveal } from './PhoneReveal';
import { AdminContactKey } from './RoomAvailability';
import { RoomDetails, RoomDetailsEditor } from './RoomDetails';
import { ReceptionHistory } from './ReceptionHistory';
import { AddClientHistory } from './AddClientHistory';
import { ClientSidebar } from './ClientSidebar';
import { SavedClients, RoomMatchedClients } from './SavedClients';
import { OwnerContacts } from './OwnerContacts';
import { UrgentMembers } from './UrgentMembers';
import { MatchingClients } from './MatchingClients';
import { RentalSummary } from './RentalSummary';
import { RentedRoomArchive } from './RentedRoomArchive';
import { TenantForm } from './TenantForm';
import { RoomAdminInbox } from './RoomAdminInbox';
import { RequestMessages } from './RequestMessages';
import { ChatFormsInbox } from './ChatFormsInbox';
import { LocationDemand } from './LocationDemand';
import DailyStaffTasks from '@/components/staff/DailyStaffTasks';
import { ClientRequirements } from './ClientRequirements';
import { blankMatch, MatchingFields } from './MatchingFields';

const field = 'w-full rounded-lg border border-slate-200 bg-white p-3 text-slate-900';
const button = 'rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-blue-700';
const secondary = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:bg-slate-50 disabled:opacity-50';
const blankRoom = { code: '',title: '',location: '',details: '',ownerName: '',ownerPhone: '',tiktokUrl: '',price: '' };
const receptionQuestions = [
  ['Water / Electricity','Water / Electricity'],
  ['Wi-Fi','Wi-Fi'],
  ['Parking','Parking'],
  ['Suitable tenants','कस्तो प्रकारका मान्छे बस्न मिल्छ?'],
  ['Not suitable tenants','कस्तो मान्छे बस्न मिल्दैन?'],
  ['Neighbors / surroundings','वरिपरि कस्ता मान्छे बस्छन्?'],
  ['Additional questions','थप विवरण'],
] as const;
function readReceptionDetails(raw: string, key: string) {
  if (key === 'Other details') return raw.split('\n').filter(line => !receptionQuestions.some(([prefix]) => line.startsWith(prefix + ': '))).join('\n').trim();
  return raw.split('\n').find(line => line.startsWith(key + ': '))?.slice(key.length + 2) || '';
}
function writeReceptionDetails(raw: string, key: string, value: string) {
  const values = Object.fromEntries(receptionQuestions.map(([prefix]) => [prefix, readReceptionDetails(raw,prefix)]));
  const other = readReceptionDetails(raw,'Other details');
  if (key === 'Other details') return [...receptionQuestions.map(([prefix]) => values[prefix] ? prefix + ': ' + values[prefix] : ''),value].filter(Boolean).join('\n');
  values[key] = value;
  return [...receptionQuestions.map(([prefix]) => values[prefix] ? prefix + ': ' + values[prefix] : ''),other].filter(Boolean).join('\n');
}

const blankClient: ClientInput = { clientName: '',clientPhone: '',recordId: '',notes: '' };

export function OfficeDashboard({ addRoomOnOpen = false }: { addRoomOnOpen?: boolean } = {}) {
  const params = useSearchParams();
  const openedSharedForm = useRef(false);
  const [addRoomLink,setAddRoomLink] = useState('');
  const [access,setAccess] = useState<{ allowed: boolean; isAdmin: boolean; fullAccess: boolean } | null>(null);
  const [accessFailed,setAccessFailed] = useState(false);
  const [accessAttempt,setAccessAttempt] = useState(0);
  const [serviceUnavailable,setServiceUnavailable] = useState(false);
  const [tenantRoom,setTenantRoom]=useState<OfficeRoom|null>(null);
  const [tenantSource,setTenantSource]=useState<ClientInput|undefined>();
  const [chatFormsOpen,setChatFormsOpen] = useState(false);
  const [chat,setChat]=useState<string|null>(null);
  const [visitAt,setVisitAt]=useState('');
  const [tab,setTab] = useState('rooms');
  const [folder,setFolder] = useState<'AVAILABLE'|'RENTED'|'EXPIRED'|'ALL'>('ALL');
  const [query,setQuery] = useState(params.get('q') || '');
  const [search,setSearch] = useState(params.get('q') || '');
  const [rooms,setRooms] = useState<OfficeRoom[]>([]);
  const [total,setTotal] = useState(0);
  const [owners,setOwners] = useState<OfficeOwnerSummary[]>([]);
  const [counts,setCounts] = useState<{ status: string; total: number }[]>([]);
  const [page,setPage] = useState(0);
  const [historyRevision,setHistoryRevision] = useState(0);
  const [previewRoomId,setPreviewRoomId] = useState<string|null>(null);
  const [clientHistoryRoomId,setClientHistoryRoomId] = useState<string|null>(null);
  const [showNewClient,setShowNewClient] = useState(false);
  const [showSavedClients,setShowSavedClients] = useState(false);
  const [clientMatches,setClientMatches] = useState<MatchedRoom[]|null>(null);
  const [matchError,setMatchError] = useState("");
  const [matchingNow,setMatchingNow] = useState(false);
  const drawerTouchStart = useRef<{x:number;y:number}|null>(null);
  const [locationFilter,setLocationFilter] = useState('');
  const [typeFilter,setTypeFilter] = useState('');
  const [priceFilter,setPriceFilter] = useState('');
  const [openRoomHistory,setOpenRoomHistory] = useState<string | null>(null);
  const [historyRoom,setHistoryRoom] = useState<string | undefined>();
  const [requests,setRequests] = useState<OfficeRequest[]>([]);
  const [requestTotal,setRequestTotal] = useState(0);
  const [requestSearch,setRequestSearch]=useState('');
  const [requestPage,setRequestPage] = useState(0);
  const [staff,setStaff] = useState<OfficeStaff[]>([]);
  const [staffSearch,setStaffSearch] = useState('');
  const [editing,setEditing] = useState<OfficeRoom | null>(null);
  const [showEditor,setShowEditor] = useState(false);
  const [movingRoom,setMovingRoom] = useState<{code:string;phase:'moving'|'done'} | null>(null);
  const [draft,setDraft] = useState(blankRoom);
  const [matchDraft,setMatchDraft] = useState(blankMatch);
  const [exactAddress,setExactAddress] = useState('');
  const [latitude,setLatitude] = useState('');
  const [longitude,setLongitude] = useState('');
  const [matchingRevision,setMatchingRevision] = useState(0);
  const [video,setVideo] = useState<File | null>(null);
  const [laterVideo,setLaterVideo] = useState<File | null>(null);
  const [videoRoom,setVideoRoom] = useState<OfficeRoom | null>(null);
  const [roomVideos,setRoomVideos] = useState<{id:string;createdAt:string}[]>([]);
  const [progress,setProgress] = useState(0);
  const [selected,setSelected] = useState<OfficeRoom | null>(null);
  const [client,setClient] = useState<ClientInput>(blankClient);
  const [forms,setForms] = useState<OfficeForm[]>([]);
  const [share,setShare] = useState<{ url: string; shareId: string; expiresAt: string } | null>(null);
  const [shareClient,setShareClient] = useState<ClientInput | null>(null);
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');

  useEffect(() => { let alive=true; setAccessFailed(false); setServiceUnavailable(false); officeService.access().then(a => { if (alive) setAccess(a); }).catch(e => { if (alive) { setError(officeError(e)); setServiceUnavailable(e?.response?.status===404 || e?.response?.status>=500 || !e?.response); setAccessFailed(true); if (addRoomOnOpen && e?.response?.status===401) window.location.assign('/auth/login?redirect='+encodeURIComponent('/office/add-room')); } }); return () => { alive=false; }; },[accessAttempt,addRoomOnOpen]);
  useEffect(() => { const q=params.get('q') || ''; setQuery(q); setSearch(q); setPage(0);  setHistoryRoom(undefined); setTab(['history','requests','search','requirements','location-demand','daily-task'].includes(params.get('tab') || '') ? params.get('tab')! : q ? 'search' : 'rooms'); },[params]);

  const reloadRooms = useCallback(async () => {
    if (addRoomOnOpen) return;
    const result = await officeService.rooms(search,tab==='search'?'ALL':folder,page); setRooms(result.rooms); setTotal(result.total); setCounts(result.counts); setOwners(result.owners || []);
  },[search,folder,page,tab,addRoomOnOpen]);
  useEffect(() => {
    if (!access?.allowed || addRoomOnOpen) return;
    let alive=true;
    setLoading(true); setError('');
    const load = async () => {
      try {
        if (tab==='rooms') { const r=await officeService.rooms(search,folder,page); if (alive) { setRooms(r.rooms); setTotal(r.total); setCounts(r.counts); setOwners(r.owners || []); } }
        if (tab==='search') { const r=await officeService.rooms(search,'ALL',page); if (alive) { setRooms(r.rooms); setTotal(r.total); setCounts(r.counts); setOwners(r.owners || []); } }
        if (tab==='requests') { const r=await officeService.requests(requestPage,requestSearch); if (alive) { setRequests(r.requests); setRequestTotal(r.total); } }
        if (tab==='staff' && access.isAdmin) { const r=await officeService.staff(staffSearch); if (alive) setStaff(r); }
      } catch (e) { if (alive) setError(officeError(e)); }
      finally { if (alive) setLoading(false); }
    };
    void load(); return () => { alive=false; };
  },[access,tab,search,folder,page,historyRoom,requestPage,requestSearch,staffSearch,addRoomOnOpen]);

  useEffect(() => {
    if (addRoomOnOpen || !access?.allowed || (tab !== 'rooms' && tab !== 'search')) return;
    const timer = window.setInterval(() => { void reloadRooms().catch(() => undefined); }, 60_000);
    return () => window.clearInterval(timer);
  }, [access?.allowed, tab, reloadRooms, addRoomOnOpen]);

  async function action(fn: () => Promise<void>) { setBusy(true); setError(''); setNotice(''); try { await fn(); } catch(e) { setError(officeError(e)); } finally { setBusy(false); } }
  function openEditor(room?: OfficeRoom) {
    setEditing(room || null); setDraft(room ? { ...blankRoom,...room,price:room.price == null || Number(room.price) === 0 ? '' : String(room.price) } : blankRoom);
    setMatchDraft({...blankMatch,...room?.matchProfile,capacity:room?.matchProfile?.capacity?String(room.matchProfile.capacity):''});
    setExactAddress(room?.matchProfile?.exactAddress || '');
    setLatitude(room?.matchProfile?.latitude == null ? '' : String(room.matchProfile.latitude));
    setLongitude(room?.matchProfile?.longitude == null ? '' : String(room.matchProfile.longitude));
    setVideo(null); setShowEditor(true); setProgress(0);
  }
  useEffect(() => {
    if (!addRoomOnOpen || !access?.allowed || openedSharedForm.current) return;
    openedSharedForm.current = true;
    openEditor();
  }, [addRoomOnOpen, access?.allowed]);

  async function shareAddRoomLink() {
    const url = window.location.origin + '/office/add-room';
    setAddRoomLink(url);
    if (navigator.share) {
      try {
        await navigator.share({ title: 'RoomKhoj · Add Room', text: 'Login with your authorized staff account to add a room.', url });
        return;
      } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Add Room link copied. Staff must log in with Office access.');
    } catch {
      setNotice('Copy the Add Room link below and send it to staff.');
    }
  }

  async function saveRoom(e: FormEvent) {
    e.preventDefault();
    await action(async () => {
      const matchProfile={city:matchDraft.city,area:matchDraft.area,roomType:matchDraft.roomType,capacity:matchDraft.capacity.trim()===''?undefined:Number(matchDraft.capacity),facilities:matchDraft.facilities,occupancy:matchDraft.occupancy,parkingVehicles:matchDraft.parkingVehicles,exactAddress,latitude:latitude.trim()===''?null:Number(latitude),longitude:longitude.trim()===''?null:Number(longitude)};
      if (editing) await officeService.update(editing.id,{...draft,matchProfile});
      else {
        if (video && video.size>150*1024*1024) throw new Error('Video must be 150 MB or smaller');
        const data=new FormData(); Object.entries(draft).forEach(([k,v]) => { if (k !== 'code') data.append(k,v); }); if (video) data.append('video',video); data.append('matchProfile',JSON.stringify(matchProfile));
        const saved = await officeService.create(data,setProgress);
        setShowEditor(false); setMatchingRevision(value=>value+1); await reloadRooms(); setNotice(`Room saved. Code: ${saved.code}.${video ? ' Available-room reel published as RoomKhoj.' : ''}`);
        return;
      }
      setShowEditor(false); setMatchingRevision(value=>value+1); await reloadRooms(); setNotice('Room saved.');
    });
  }
  function openClient(room: OfficeRoom, existing?: ClientInput) { setSelected(room); setClient(existing || blankClient); setForms([]); setShare(null); setShareClient(null); setVisitAt(''); setError(''); }
  async function clientAction(kind: 'share'|'VISIT_PENDING'|'VISITED'|'MOVED_IN') {
    if (!selected) return;
    if (kind==='MOVED_IN') {setTenantRoom(selected);setTenantSource(client);setSelected(null);return;}
    await action(async () => {
      if (kind==='share') {
        const s=await officeService.share(selected.id,client);
        setShare({ url: `${window.location.origin}/office/room/${s.token}`,shareId:s.shareId,expiresAt:s.expiresAt }); setShareClient({ ...client });
        setNotice('Link prepared. Open WhatsApp, send it, then confirm “Mark as sent”.');
      } else { await officeService.visit(selected.id,client,kind,undefined,visitAt?new Date(visitAt).toISOString():undefined); setHistoryRevision(value=>value+1); setMatchingRevision(value=>value+1); if(tab==='rooms'||tab==='search') await reloadRooms(); setNotice('Client visit recorded.'); }
    });
  }
  function historyFor(room: OfficeRoom) { setOpenRoomHistory(current => current===room.id ? null : room.id); }
  async function saveOutcome(entry: OfficeHistory, outcome: 'MOVED_IN'|'NOT_MOVED_IN', notes: string) {
    setBusy(true);setError('');setNotice('');
    try {
      await officeService.visit(entry.roomId,{clientName:entry.clientName,clientPhone:entry.clientPhone,recordId:entry.recordId,notes},outcome);
      setHistoryRevision(value=>value+1);setMatchingRevision(value=>value+1);
      setNotice(outcome==='MOVED_IN'?'Room fixed to '+entry.clientName+'.':'Client outcome saved.');
      if(tab==='rooms'||tab==='search') {
        try {await reloadRooms();}
        catch {setNotice('Outcome saved. Room list could not refresh; reload the page.');}
      }
    } catch(error) {setError(officeError(error));throw error;}
    finally {setBusy(false);}
  }
  const fullReception = Boolean(access?.fullAccess || access?.isAdmin);
  const roomEditor = (showEditor && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Room details entry form"><form onSubmit={saveRoom} className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6"><div className="flex justify-between"><h2 className="text-xl font-bold">{editing?'Edit all saved room details':'Add room'}</h2><button type="button" disabled={busy} onClick={()=>setShowEditor(false)}>Close ✕</button></div>{error&&<p role="alert" className="text-red-700">{error}</p>}<div className="grid grid-cols-1 gap-3">{[['code','Room code (automatic)'],['title','Room title (optional)'],['location','Location (optional)'],['price','Monthly rent (NPR, optional)'],['ownerName','Owner name (optional)'],['ownerPhone','Owner phone (add or change later)'],['tiktokUrl','TikTok URL (optional)']].map(([key,label])=><label key={key} className="space-y-1 text-sm">{label}<input className={field} readOnly={key==='code'} placeholder={key==='code'?'Assigned automatically when saved':key==='price'?'Leave blank if unknown':key==='ownerPhone'?'Add owner phone now or later':undefined}  type={key==='price'?'number':key==='ownerPhone'?'tel':'text'} min={key==='price'?0:undefined} step={key==='price'?'0.01':undefined} value={draft[key as keyof typeof draft]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}</div><p className="text-xs text-slate-500">All fields below are optional. Room code is generated automatically; add missing information later.</p><MatchingFields value={matchDraft} onChange={setMatchDraft}/><fieldset className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3"><legend className="px-1 text-sm font-semibold">Exact room location (optional)</legend><label className="block text-sm">Exact address / landmark<input className={field} maxLength={300} value={exactAddress} onChange={e=>setExactAddress(e.target.value)} placeholder="Street, building, landmark, house number"/></label><div className="grid grid-cols-2 gap-3"><label className="text-sm">Latitude<input className={field} type="number" step="any" min={-90} max={90} value={latitude} onChange={e=>setLatitude(e.target.value)} placeholder="28.2096"/></label><label className="text-sm">Longitude<input className={field} type="number" step="any" min={-180} max={180} value={longitude} onChange={e=>setLongitude(e.target.value)} placeholder="83.9856"/></label></div><div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={()=>{if(!navigator.geolocation){setError('GPS unavailable in this browser');return;}navigator.geolocation.getCurrentPosition(p=>{setLatitude(String(p.coords.latitude));setLongitude(String(p.coords.longitude));setError('');},()=>setError('Location permission denied or unavailable'));}}>📍 Use current GPS</button>{latitude&&longitude&&<a className={secondary} href={'https://www.google.com/maps?q='+encodeURIComponent(latitude+','+longitude)} target="_blank" rel="noopener noreferrer">Preview on map ↗</a>}</div><p className="text-xs text-slate-500">GPS works best when you are at the room. You can also paste coordinates from Google Maps.</p></fieldset><fieldset className="space-y-3 rounded-xl border border-slate-200 p-3"><legend className="px-1 font-semibold">Room questions & other details</legend>{receptionQuestions.map(([key,label])=><label key={key} className="block space-y-1 text-sm">{label}<textarea className={field} rows={2} maxLength={1000} value={readReceptionDetails(draft.details,key)} onChange={e=>setDraft({...draft,details:writeReceptionDetails(draft.details,key,e.target.value)})}/></label>)}<label className="block space-y-1 text-sm">Other details<textarea className={field} rows={3} maxLength={5000} value={readReceptionDetails(draft.details,'Other details')} onChange={e=>setDraft({...draft,details:writeReceptionDetails(draft.details,'Other details',e.target.value)})}/></label></fieldset>{!editing&&<label className="block space-y-2 text-sm">Room video (optional · MP4 / MOV, max 150 MB)<input className={field} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" onChange={e=>setVideo(e.target.files?.[0]||null)}/><span className="block text-slate-500">Use a browser-compatible MP4 for reliable playback. Available-room reels are posted from the official RoomKhoj account, not your personal account.</span></label>}<button className={button} disabled={busy}>{busy?`Saving… ${progress>0?progress+'%':''}`:'Save room'}</button></form></div>);

  if (!access) return <div className="rounded-2xl border bg-white p-8"><Armchair className="mb-4 h-10 w-10 text-emerald-600"/><h1 className="mb-3 text-2xl font-bold">Office / Reception</h1>{accessFailed ? <div role="alert" className="space-y-4"><p>{serviceUnavailable ? 'Reception is temporarily unavailable. Please try again in a moment.' : error}</p><button className={button} onClick={()=>setAccessAttempt(value=>value+1)}>Try again</button>{!serviceUnavailable && <Link href={addRoomOnOpen?"/auth/login?redirect=%2Foffice%2Fadd-room":"/auth/login"} className="ml-4 underline">Log in</Link>}</div> : <p>Checking Office access…</p>}</div>;
  if (!access.allowed) return <div className="rounded-xl border bg-white p-8"><h1 className="text-2xl font-bold">Office / Reception</h1><p className="mt-3">Ask an admin to grant your account Office access. To view a room, open the link reception shared with you.</p><Link className="mt-4 inline-block underline" href="/user/dashboard/office">View my shared rooms</Link></div>;

  if (addRoomOnOpen) return <section className="mx-auto max-w-2xl space-y-4 text-slate-900" aria-label="Staff room entry">
    <h1 className="text-2xl font-bold">Add Room</h1>
    <p className="text-sm text-slate-600">Enter a new room using your authorized staff account.</p>
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">{notice}</p>}
    {!showEditor&&<button type="button" className={button} onClick={()=>openEditor()}>Open Add Room Form</button>}
    {roomEditor}
  </section>;

  return <div className="grid items-start gap-4 text-slate-900"><div className="space-y-4">
    <div className="flex items-center gap-3"><Armchair className="h-7 w-7 text-blue-600"/><div><h1 className="text-2xl font-bold">Reception</h1><p className="text-sm text-slate-500">Manage rooms, clients and visits</p></div></div>
    <nav aria-label="Reception actions" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      <button type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold shadow-sm hover:bg-blue-50" onClick={()=>{setTab("requirements");setNotice("");}}><UserRoundSearch className="h-4 w-4 shrink-0"/>Client Requirements</button>
      <button type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-semibold text-rose-700 shadow-sm hover:bg-rose-100" onClick={()=>{setTab("urgent");setNotice("");}}><span className="text-lg">🚨</span>Urgent</button>
      <button type="button" aria-pressed={showSavedClients} className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-xs font-semibold shadow-sm ${showSavedClients?'border-blue-600 bg-blue-600 text-white':'border-slate-200 bg-white hover:bg-blue-50'}`} onClick={()=>setShowSavedClients(v=>!v)}><Users className="h-4 w-4 shrink-0"/>Saved Clients</button>
      <button type="button" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold shadow-sm hover:bg-blue-50" onClick={() => openEditor()}><Video className="h-4 w-4 shrink-0"/>Add room video</button>
      {fullReception && (<button type="button" aria-pressed={tab==='owner-contacts'} className={tab==='owner-contacts'?'flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-600 bg-blue-600 px-2 py-2 text-xs font-semibold text-white shadow-sm':'flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold shadow-sm hover:bg-blue-50'} onClick={()=>{setTab('owner-contacts');setNotice('');}}><Phone className="h-4 w-4 shrink-0"/>Owner Contact Details</button>)}
      <button type="button" className={secondary} onClick={()=>void shareAddRoomLink()}><Share2 className="mr-2 inline h-4 w-4"/>Share Add Room Link</button>
      {([
        ['rooms','Rooms',LayoutGrid],['rented-archive','Rented History',History],['search','Reception search',Search],['history','Client & owner history',History],['requests','Room requests',ClipboardList],['requirements','Client Requirements',FileText],['daily-task','Daily Task',CalendarDays],
        ...(fullReception ? [['location-demand','Location Wise',MapPin] as const, ['admin-inquiries','Room chatbox',ClipboardList] as const] : []),
        ...(access.isAdmin ? [['staff','Staff access',ShieldCheck] as const] : []),
      ] as const).map(([id,label,Icon])=><button type="button" key={id} aria-pressed={tab===id} className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2 py-2 text-xs font-semibold shadow-sm ${tab===id?'border-blue-600 bg-blue-600 text-white':'border-slate-200 bg-white hover:bg-blue-50'}`} onClick={() => { setTab(id); setNotice(''); if(id==='daily-task') setShowSavedClients(false); }}><Icon className="h-4 w-4 shrink-0"/><span>{label}</span></button>)}
    </nav>
    {addRoomLink&&<div className="rounded-xl border bg-white p-3"><label className="block text-sm font-semibold">Staff Add Room link<input readOnly className={field} value={addRoomLink} onFocus={e=>e.target.select()}/></label><p className="mt-1 text-xs text-slate-500">This link grants no permission. An authorized staff login is required.</p></div>}
    {showSavedClients&&<SavedClients revision={matchingRevision}/>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}{notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-800">{notice}</p>}
    {tab==='location-demand' && fullReception && <LocationDemand/>}
    {tab==='daily-task' && <DailyStaffTasks admin={access.isAdmin}/> }
    {tab==='urgent' && <UrgentMembers revision={matchingRevision} onChanged={()=>setMatchingRevision(v=>v+1)}/>}
    {tab==='rented-archive' && <RentedRoomArchive/>}
    {tab==='owner-contacts' && fullReception && <OwnerContacts/>}
    {(tab==='rooms'||tab==='history'||tab==='search') && <form className="flex gap-2" onSubmit={e => { e.preventDefault(); setSearch(query); setPage(0);  setHistoryRoom(undefined); setTab(query.trim() ? 'search' : 'rooms'); }}><input className={field} aria-label="Search Reception only" placeholder="Search by room code, location, price, or owner…" value={query} onChange={e => setQuery(e.target.value)} /><button className={button} aria-label="Search Reception"><Search className="mr-2 inline h-5 w-5"/>Search</button></form>}
    {tab==='search' && !loading && owners.length>0 && <section className="space-y-3" aria-label="Reception owner summaries"><h2 className="text-lg font-semibold">Owner details & related rooms</h2>{owners.map(owner=><article key={owner.ownerKey} className="space-y-3 rounded-xl border bg-white p-4"><div><h3 className="font-semibold">{owner.ownerNames.join(' / ') || 'Owner name not recorded'}</h3>{fullReception&&<PhoneReveal phone={owner.ownerPhone} label="Owner phone"/>}</div><p className="text-sm">📍 {owner.locations.join(' · ')}</p><div className="flex flex-wrap gap-3 text-sm"><span className="rounded-lg bg-slate-100 px-3 py-2">{owner.totalRooms} related rooms</span><span className="rounded-lg bg-emerald-50 px-3 py-2">{owner.availableRooms} available</span><span className="rounded-lg bg-amber-50 px-3 py-2">{owner.rentedRooms} rented</span><span className="rounded-lg bg-slate-100 px-3 py-2">{owner.totalClients} clients</span><span className="rounded-lg bg-slate-100 px-3 py-2">{owner.sentClients} sent</span><span className="rounded-lg bg-slate-100 px-3 py-2">{owner.visitedClients} visited</span><span className="rounded-lg bg-slate-100 px-3 py-2">{owner.movedInClients} moved in recorded</span></div><button className={secondary} onClick={()=>{setQuery(owner.ownerPhone);setSearch(owner.ownerPhone);setPage(0);setHistoryRoom(undefined);}}>View all rooms & clients for this owner</button></article>)}</section>}
    {(tab==='rooms'||tab==='search') && <>
      {tab==='search' && <div className="rounded-xl bg-primary/5 p-4"><h2 className="font-semibold">Matching rooms ({total})</h2><p className="text-sm text-slate-600">Reception records only. Owner details and room totals, followed by matching videos and everyone sent, visited or moved in. Open a numbered client row below to view details here.</p></div>}{tab==='rooms' && <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm"><div className="flex flex-wrap gap-2">{(['ALL','AVAILABLE','EXPIRED','RENTED'] as const).map(status => <button key={status} onClick={() => { setFolder(status); setPage(0); setLocationFilter(''); setTypeFilter(''); setPriceFilter(''); setPreviewRoomId(null); }} className={`rounded-lg border px-3 py-2 text-xs font-semibold sm:text-sm ${folder===status?'border-blue-600 bg-blue-600 text-white':'border-slate-200 bg-white text-slate-700'}`}>{status==='ALL'?'All':status==='AVAILABLE'?'🟢 Available':status==='EXPIRED'?'🟠 Available but expire':'🔴 Rented'} <span className="ml-1 opacity-80">{status==='ALL'?counts.reduce((sum,c)=>sum+c.total,0):counts.find(c=>c.status===status)?.total||0}</span></button>)}</div>{folder==='AVAILABLE' && <button type="button" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 sm:w-auto" onClick={()=>openEditor()}><Plus className="h-4 w-4"/>Add Room</button>}<div className="flex flex-wrap gap-2"><select aria-label="Location filter" className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-2 text-xs sm:text-sm" value={locationFilter} onChange={e=>setLocationFilter(e.target.value)}><option value="">Location</option>{[...new Set(rooms.map(r=>r.location))].filter(Boolean).map(loc=><option key={loc} value={loc}>{loc}</option>)}</select><select aria-label="Room type filter" className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-2 text-xs sm:text-sm" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="">Room Type</option>{[...new Set(rooms.map(r=>r.title))].filter(Boolean).map(type=><option key={type} value={type}>{type}</option>)}</select><select aria-label="Price filter" className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-2 text-xs sm:text-sm" value={priceFilter} onChange={e=>setPriceFilter(e.target.value)}><option value="">Price</option><option value="10000">Under Rs 10,000</option><option value="20000">Under Rs 20,000</option><option value="30000">Under Rs 30,000</option></select></div></div>}
      {loading ? <p>Loading rooms…</p> : rooms.filter(room=>(!locationFilter||room.location===locationFilter)&&(!typeFilter||room.title===typeFilter)&&(!priceFilter||Number(room.price)<=Number(priceFilter))).length===0 ? <div className="rounded-xl border border-dashed p-10 text-center">No matching room videos. Add a video or change your search.</div> : <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">{rooms.filter(room=>(!locationFilter||room.location===locationFilter)&&(!typeFilter||room.title===typeFilter)&&(!priceFilter||Number(room.price)<=Number(priceFilter))).map(room => <article key={room.id} role="button" tabIndex={0} aria-label={`Open details for ${room.code}`} onClick={e=>{if(!(e.target as HTMLElement).closest("button, video"))setPreviewRoomId(room.id);}} onKeyDown={e=>{if(e.target===e.currentTarget&&(e.key==="Enter"||e.key===" ")){e.preventDefault();setPreviewRoomId(room.id);}}} className="w-full cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-200 hover:shadow-md"><div className="relative"><OfficeVideo roomId={room.id}/><span className={`pointer-events-none absolute left-2 top-2 rounded-lg px-2 py-1 text-[10px] font-bold text-white ${room.status==='AVAILABLE'?'bg-emerald-500':'bg-rose-500'}`}>{room.status==='AVAILABLE'?(room.availabilityExpired?'Available but expire':'Available'):'Rented'}</span><span className="pointer-events-none absolute right-2 top-2 max-w-[60%] break-all rounded-lg bg-slate-950/80 px-2 py-1 text-xs font-bold text-white">{room.code}</span></div><div className="w-full px-3 py-2.5 text-left hover:bg-slate-50 sm:px-4 sm:py-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-950">{room.title}</p><p className="mt-0.5 truncate text-xs text-slate-500">📍 {room.location} · 🛏 {room.matchProfile?.roomType||"Room"}</p><p className="mt-1 text-sm font-bold text-blue-600">Rs. {Number(room.price).toLocaleString("en-US")}/mo</p>{room.status==="RENTED"&&<p className="mt-1 truncate text-xs font-semibold text-rose-700">Fixed to: {room.currentRental?.clientName || "Tenant details pending"}</p>}</div><span className="shrink-0 rounded-lg bg-blue-50 px-2 py-1 text-center text-[10px] font-semibold text-slate-600">Rented <strong className="ml-1 text-sm text-slate-900">{room.rentalCount??0}</strong></span></div></div><div className="flex gap-2 px-3 pb-2.5 sm:px-4 sm:pb-3"><button className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50" onClick={e=>{e.stopPropagation();setPreviewRoomId(room.id);}}>Details</button>{folder==='AVAILABLE' && room.status==='AVAILABLE' && !room.availabilityExpired && <button type="button" disabled={busy} className="min-w-0 flex-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100" onClick={e=>{e.stopPropagation();void action(async()=>{await officeService.status(room.id,'NEEDS_CONFIRMATION');setMovingRoom({code:room.code,phase:'moving'});await reloadRooms();setMovingRoom({code:room.code,phase:'done'});window.setTimeout(()=>setMovingRoom(null),1800);setNotice('Room moved to Available but expire.');});}}>Confirm required</button>}{room.availabilityExpired && <button disabled={busy} className="min-w-0 flex-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 py-1.5 text-xs font-semibold text-emerald-800" onClick={e=>{e.stopPropagation();void action(async()=>{await officeService.status(room.id,'AVAILABLE');await reloadRooms();setNotice('Availability confirmed for another 3 days.');});}}>Confirm Available</button>}<button disabled={busy} className={`min-w-0 flex-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-white ${room.status==='RENTED'?'bg-rose-500 hover:bg-rose-600':'bg-emerald-500 hover:bg-emerald-600'}`} onClick={e=>{e.stopPropagation();room.status==='RENTED'?void action(async()=>{await officeService.status(room.id,'AVAILABLE');await reloadRooms();}):(setTenantRoom(room),setTenantSource(undefined));}}>{room.status==='RENTED'?'Available':'Mark Rented'}</button></div><div className="grid grid-cols-3 gap-1.5 px-3 pb-2.5 sm:px-4 sm:pb-3">{folder==='AVAILABLE' && room.status==='AVAILABLE' && <button type="button" className="inline-flex min-w-0 items-center justify-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-2 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100" onClick={e=>{e.stopPropagation();setClientHistoryRoomId(room.id);setPreviewRoomId(room.id);}}><History className="h-3.5 w-3.5 shrink-0" />Client History</button>}<button type="button" className="min-w-0 rounded-lg border border-blue-200 bg-blue-50 px-1.5 py-2 text-[11px] font-semibold text-blue-800" onClick={e=>{e.stopPropagation();setVideoRoom(room);setLaterVideo(null);setRoomVideos([]);setProgress(0);void officeService.roomVideos(room.id).then(setRoomVideos).catch(()=>setNotice('Could not load room videos'));}}>+ Add Another Video</button><OfficeVideoDownloadButton roomId={room.id}/></div><RoomMatchedClients roomId={room.id} revision={matchingRevision}/></article>)}</div>}{videoRoom&&<div role="dialog" aria-modal="true" aria-label="Upload room video" className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3"><form className="w-full max-w-md space-y-4 rounded-xl bg-white p-5" onSubmit={e=>{e.preventDefault();if(!laterVideo){setVideoRoom(null);setNotice('No video selected. Nothing was uploaded.');return;}void action(async()=>{const data=new FormData();data.append('video',laterVideo);await officeService.uploadVideo(videoRoom.id,data,setProgress);setLaterVideo(null);setRoomVideos(await officeService.roomVideos(videoRoom.id));await reloadRooms();setNotice('Another room video added successfully.');});}}><div className="flex justify-between gap-2"><h2 className="font-bold">Add video · {videoRoom.code}</h2><button type="button" onClick={()=>setVideoRoom(null)} disabled={busy}>Close ✕</button></div><p className="text-sm text-slate-600">Video is optional. Each upload adds another video without deleting earlier videos.</p><p className="text-sm font-semibold">Saved videos: {roomVideos.length}</p><div className="max-h-28 space-y-1 overflow-y-auto">{roomVideos.map((item,index)=><p key={item.id} className="rounded bg-slate-100 px-2 py-1 text-xs">Video {index+1} · {new Date(item.createdAt).toLocaleDateString()}</p>)}</div><input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" onChange={e=>setLaterVideo(e.target.files?.[0]||null)} className={field}/><button className={button} disabled={busy}>{busy?`Uploading… ${progress}%`:laterVideo?'Save video':'Close without uploading'}</button>{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}</form></div>}{previewRoomId&&rooms.some(room=>room.id===previewRoomId)&&<div className="fixed inset-0 z-40 flex justify-end bg-slate-950/40" onClick={()=>{setPreviewRoomId(null);setClientHistoryRoomId(null);}}><aside role="dialog" aria-modal="true" aria-label="Room details" onTouchStart={e=>{drawerTouchStart.current={x:e.touches[0].clientX,y:e.touches[0].clientY};}} onTouchEnd={e=>{const start=drawerTouchStart.current;drawerTouchStart.current=null;if(!start)return;const dx=e.changedTouches[0].clientX-start.x;const dy=e.changedTouches[0].clientY-start.y;if(dx>100&&Math.abs(dx)>Math.abs(dy)*1.4)setPreviewRoomId(null);}} onClick={e=>e.stopPropagation()} className="h-full w-[min(86vw,360px)] overflow-y-auto rounded-l-2xl border-l border-slate-200 bg-white shadow-2xl sm:w-[min(80vw,380px)] lg:w-[420px]"><div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white p-3"><h2 className="font-bold text-slate-900">{clientHistoryRoomId?'Client History':'Room details'}</h2><button className="rounded-lg px-3 py-2 text-xl text-slate-700 hover:bg-slate-100" aria-label="Close room details" onClick={()=>setPreviewRoomId(null)}>×</button></div>{rooms.filter(room=>room.id===previewRoomId).map(room=>clientHistoryRoomId===room.id?<div key={room.id} className="space-y-3 p-3"><AddClientHistory roomId={room.id} canFix={room.status==='AVAILABLE'} onFix={client=>{setTenantRoom(room);setTenantSource(client);}} onSaved={()=>setHistoryRevision(n=>n+1)}/><ReceptionHistory roomId={room.id} revision={historyRevision} busy={busy} onSend={openClient} onOutcome={saveOutcome}/></div>:<div key={room.id} className="space-y-3 p-3"><div className="relative"><OfficeVideo roomId={room.id}/><span className={`absolute left-2 top-2 rounded-lg px-2 py-1 text-xs font-bold text-white ${room.status==='AVAILABLE'?'bg-emerald-500':'bg-rose-500'}`}>{room.status==='AVAILABLE'?(room.availabilityExpired?'Available but expire':'Available'):'Rented'}</span></div><div className="flex justify-between gap-3"><div><h3 className="font-bold">{room.title}</h3><p className="text-sm text-slate-500">📍 {room.location}</p><p className="font-bold text-blue-600">Rs. {Number(room.price).toLocaleString()} / month</p></div><div className="rounded-lg bg-blue-50 px-3 py-2 text-center text-xs">Times rented<strong className="block text-2xl">{room.rentalCount||0}</strong></div></div><details open><summary className="cursor-pointer rounded-lg border bg-white p-3 font-semibold">Room Details</summary><RoomDetails room={room} isAdmin={Boolean(fullReception)} onEdit={fullReception?()=>openEditor(room):undefined}/>{fullReception && <RoomDetailsEditor room={room} onSaved={async()=>{await reloadRooms();setNotice('Room details saved.');}} />}</details><details><summary className="cursor-pointer rounded-lg border bg-white p-3 font-semibold">Current Tenant & Rental History</summary><RentalSummary room={room} revision={matchingRevision} onRecordTenant={()=>{setTenantRoom(room);setTenantSource(undefined);}}/></details><details><summary className="cursor-pointer rounded-lg border bg-white p-3 font-semibold">Matching Clients · Saved client names</summary><MatchingClients room={room} revision={matchingRevision} onSend={openClient} onEdit={()=>openEditor(room)}/></details><details open={clientHistoryRoomId===room.id}><summary className="cursor-pointer rounded-lg border border-slate-200 bg-white p-3 font-semibold">Client History</summary><div className="space-y-2 p-2"><AddClientHistory roomId={room.id} canFix={room.status==='AVAILABLE'} onFix={client=>{setTenantRoom(room);setTenantSource(client);}} onSaved={()=>setHistoryRevision(n=>n+1)}/><ReceptionHistory roomId={room.id} revision={historyRevision} busy={busy} onSend={openClient} onOutcome={saveOutcome}/></div></details><details open={Boolean(fullReception)}><summary className="cursor-pointer rounded-lg border bg-white p-3 font-semibold">Owner Information</summary><div className="space-y-3 p-3"><p><span className="font-semibold">Owner name: </span>{room.ownerName||"Not recorded"}</p>{fullReception&&<><PhoneReveal phone={room.ownerPhone} label="Owner phone"/><AdminContactKey roomId={room.id}/><div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"><p className="font-semibold">Exact location (authorized reception)</p><p className="mt-1 whitespace-pre-wrap">{room.matchProfile?.exactAddress||"Not entered"}</p><p className="mt-1 text-xs text-slate-600">Latitude: {room.matchProfile?.latitude??"Not entered"} · Longitude: {room.matchProfile?.longitude??"Not entered"}</p>{room.matchProfile?.latitude!=null&&room.matchProfile?.longitude!=null&&<a className="mt-2 inline-block font-semibold text-blue-700 underline" href={"https://www.google.com/maps?q="+encodeURIComponent(room.matchProfile.latitude+","+room.matchProfile.longitude)} target="_blank" rel="noopener noreferrer">📍 Open exact location in Google Maps ↗</a>}</div></>}</div></details><details><summary className="cursor-pointer rounded-lg border bg-white p-3 font-semibold">Notes</summary><p className="whitespace-pre-wrap p-3 text-sm">{room.details||"No notes"}</p></details><div className="flex flex-wrap gap-2"><button className={button} onClick={()=>room.status==='RENTED'?(setTenantRoom(room),setTenantSource(undefined)):openClient(room)}>{room.status==='RENTED'?'Record tenant':'Share / send client'}</button><button className={secondary} onClick={()=>openEditor(room)}>Edit rent / owner phone / details</button><button className={secondary} disabled={busy} onClick={()=>{if(room.status==='AVAILABLE'){setTenantRoom(room);setTenantSource(undefined);}else if(window.confirm('Mark available and close current tenancy?'))void action(async()=>{await officeService.status(room.id,'AVAILABLE');await reloadRooms();});}}>Mark {room.status==='AVAILABLE'?'Rented':'Available'}</button><button className={secondary} disabled={busy} onClick={()=>{if(window.confirm('Disable all shared links?'))void action(async()=>{await officeService.revoke(room.id);setNotice('Links revoked.');});}}>Revoke links</button></div></div>)}</aside></div>}
      <Pagination page={page} total={total} size={24} change={setPage}/>
    </>}
    {(tab==='history'||tab==='search') && <ReceptionHistory key={`${tab}:${search}:${historyRoom || ''}`} query={search} roomId={historyRoom} revision={historyRevision} busy={busy} onSend={openClient} onOutcome={saveOutcome}/>}
    <details className="rounded-xl border bg-white p-3" onToggle={e=>setChatFormsOpen(e.currentTarget.open)}><summary className="cursor-pointer font-semibold">Chat forms · room & service requirements</summary>{chatFormsOpen&&<ChatFormsInbox/>}</details>
    {tab==='requests' && <><h2 className="font-semibold">Incoming room requests ({requestTotal})</h2>{requestSearch&&<p className="text-sm">Filtered client: {requestSearch} <button className="underline" onClick={()=>{setRequestSearch('');setRequestPage(0);}}>Show all requests</button></p>}{loading?<p>Loading requests…</p>:requests.length===0?<p>No room requests yet.</p>:requests.map(r => <article key={r.id} className="space-y-3 rounded-xl border bg-white p-4"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{r.clientName}</span><PhoneReveal phone={r.clientPhone} label="Client phone"/></div><p>{r.code} · {r.title} · {r.location}</p><p className="whitespace-pre-wrap text-sm">{r.message}</p><p className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleString()}</p><label className="flex items-center gap-3">Request status<select disabled={busy} className="rounded-lg border p-2" value={r.status} onChange={e => { const s=e.target.value; void action(async()=> { await officeService.requestStatus(r.id,s); setRequests(prev=>prev.map(x=>x.id===r.id?{...x,status:s}:x)); }); }}>{['NEW','PENDING','CONTACTED','VISIT_SCHEDULED','VISITED','CONFIRMED','CANCELLED','CLOSED'].map(s=><option key={s}>{s}</option>)}</select></label><p className="text-sm">Service charge: {r.serviceCharge==null?'Not configured':`Rs ${r.serviceCharge}`} · Payment: {r.paymentStatus||'UNPAID'}</p><button className={secondary} onClick={()=>setChat(r.id)}>Booking messages</button><button className={secondary} onClick={() => { setQuery(r.clientPhone); setSearch(r.clientPhone); setHistoryRoom(undefined);  setTab('history'); }}>View client rooms & videos</button></article>)}<Pagination page={requestPage} total={requestTotal} size={50} change={setRequestPage}/></>}
    {tab==='requirements'&&<ClientRequirements revision={matchingRevision} onSaved={()=>setMatchingRevision(v=>v+1)} onHistory={phone=>{setQuery(phone);setSearch(phone);setHistoryRoom(undefined);setTab('history');}} onRequests={phone=>{setRequestSearch(phone);setRequestPage(0);setTab('requests');}}/>}
    {tab==='admin-inquiries' && fullReception && <RoomAdminInbox/>}
    {tab==='staff' && access.isAdmin && <div className="space-y-4 rounded-xl border bg-white p-5"><h2 className="text-xl font-semibold">Assign reception access</h2><p className="text-sm text-slate-500">Full Reception Access includes room editing, owner contacts, client records and room support chats. Only admins can grant or revoke access.</p><input className={field} placeholder="Search staff by name, phone or email" aria-label="Find staff" value={staffSearch} onChange={e=>setStaffSearch(e.target.value)}/>{loading?<p>Loading…</p>:staff.length===0?<p>Search for an existing user account to grant access.</p>:staff.map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-semibold">{s.name}</p><p className="text-sm text-slate-500">{s.email}</p><PhoneReveal phone={s.phoneNumber} label="Staff phone"/></div><div className="space-y-2"><p className="text-xs font-semibold">{s.officeFullAccess?'Full access':s.officeAccess?'Limited access':'No access'}</p><div className="flex flex-wrap gap-2">{!s.officeFullAccess&&<button className={button} disabled={busy} onClick={()=>void action(async()=>{if(!window.confirm('Grant full reception access including owner contact details and room support chats?'))return;await officeService.grant(s.id,true,true);setStaff(await officeService.staff(staffSearch));setNotice('Full Reception Access granted.');})}>{s.officeAccess?'Upgrade to full':'Grant Full Reception Access'}</button>}{s.officeAccess&&<button className={secondary} disabled={busy} onClick={()=>void action(async()=>{await officeService.grant(s.id,false,false);setStaff(await officeService.staff(staffSearch));setNotice('Reception access revoked.');})}>Revoke access</button>}</div></div></div>)}</div>}

    {roomEditor}
    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Share room with client"><div className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6"><div className="flex justify-between"><h2 className="text-xl font-bold">{selected.code} · Client / current tenant</h2><button disabled={busy} onClick={()=>setSelected(null)}>Close ✕</button></div>{error&&<p role="alert" className="text-red-700">{error}</p>}{notice&&<p role="status" className="text-emerald-700">{notice}</p>}<label className="block text-sm">Client name *<input required className={field} value={client.clientName} onChange={e=>{setClient({...client,clientName:e.target.value});setShare(null);}}/></label><label className="block text-sm">Client phone *<input required className={field} type="tel" value={client.clientPhone} onChange={e=>{setClient({...client,clientPhone:e.target.value,clientId:undefined,recordId:''});setForms([]);setShare(null);}}/></label><button disabled={busy||!client.clientPhone} className={secondary} onClick={()=>void action(async()=>{setForms(await officeService.forms(client.clientPhone));})}>Find client forms</button><label className="block text-sm">Link client form (optional)<select className={field} value={client.recordId} onChange={e=>setClient({...client,recordId:e.target.value})}><option value="">No linked form</option>{forms.map(f=><option key={f.id} value={f.id}>{f.name} · {f.status}</option>)}</select></label><label className="block text-sm">Visit date/time (optional)<input type="datetime-local" className={field} value={visitAt} onChange={e=>setVisitAt(e.target.value)}/></label><label className="block text-sm">Visit / reception notes<textarea className={field} rows={3} value={client.notes} onChange={e=>setClient({...client,notes:e.target.value})}/></label><div className="flex flex-wrap gap-2"><button disabled={busy||selected.status==='RENTED'||!client.clientName||!client.clientPhone} className={button} onClick={()=>void clientAction('share')}>Create private share link</button><button disabled={busy||!client.clientName||!client.clientPhone} className={secondary} onClick={()=>void clientAction('VISIT_PENDING')}>Mark visit pending</button><button disabled={busy||!client.clientName||!client.clientPhone} className={secondary} onClick={()=>void clientAction('VISITED')}>Record client visit</button><button disabled={busy||!client.clientName||!client.clientPhone} className={secondary} onClick={()=>void clientAction('MOVED_IN')}>Record moved-in client</button></div>{share&&shareClient&&<div className="space-y-3 rounded-xl bg-emerald-50 p-4"><p className="text-sm">Expires {new Date(share.expiresAt).toLocaleDateString()}. Anyone with this link can view this room. It never exposes client history.</p><input readOnly className={field} value={share.url} aria-label="Private room link"/><div className="flex flex-wrap gap-2"><button className={secondary} onClick={()=>void action(async()=>{await navigator.clipboard.writeText(share.url);setNotice('Link copied.');})}>Copy link</button><a className={button} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${whatsappPhone(shareClient.clientPhone)}?text=${encodeURIComponent(`${selected.code} · ${selected.title}\n${selected.location}\n${share.url}`)}`}>Open WhatsApp ↗</a><button disabled={busy} className={secondary} onClick={()=>void action(async()=>{await officeService.visit(selected.id,shareClient,'SENT',share.shareId);setNotice('Recorded as sent to this client.');setShare(null);})}>Mark as sent</button></div></div>}</div></div>}
    {showNewClient&&<div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50" onClick={()=>setShowNewClient(false)}><section role="dialog" aria-modal="true" aria-label="Add New Client Details" className="h-full w-full max-w-lg overflow-y-auto bg-slate-50 p-3 shadow-2xl" onClick={e=>e.stopPropagation()}><div className="sticky top-0 z-10 mb-3 flex items-center justify-between rounded-lg border bg-white p-3"><h2 className="font-bold">Add New Client Details</h2><button className={secondary} onClick={()=>setShowNewClient(false)}>Close ×</button></div>{clientMatches===null?<ClientSidebar revision={matchingRevision} onSaved={async(client?:ReceptionClient)=>{setMatchingRevision(v=>v+1);if(!client)return;setMatchingNow(true);setMatchError("");try{const result=await officeService.matchingRooms("",client.id);setClientMatches(result.rooms);}catch(e){setMatchError(officeError(e));}finally{setMatchingNow(false);}}}/>:<div className="space-y-3"><button className={secondary} onClick={()=>setClientMatches(null)}>← Add another client</button><h3 className="text-lg font-bold">Matching rooms ({clientMatches.length})</h3>{clientMatches.length===0&&<p>No matching rooms found for these requirements.</p>}{clientMatches.map(room=><article key={room.id} className="space-y-2 rounded-xl border bg-white p-3"><h4 className="font-bold">{room.title} · {room.code}</h4><p className="text-sm">{room.location} · Rs. {Number(room.price).toLocaleString("en-US")}/month</p><p className="text-sm font-semibold text-blue-700">Match score: {room.score ?? "—"}</p><p className="text-xs font-semibold text-emerald-700">Matched</p>{room.reasons?.length?room.reasons.map((reason,i)=><p key={i} className="text-xs text-emerald-700">✓ {reason}</p>):<p className="text-xs">No match reasons supplied</p>}<p className="text-xs font-semibold text-amber-700">Not matched</p>{room.mismatches?.length?room.mismatches.map((reason,i)=><p key={i} className="text-xs text-amber-700">! {reason}</p>):<p className="text-xs text-slate-500">No differences reported</p>}<button className={secondary} onClick={()=>{setShowNewClient(false);setPreviewRoomId(room.id);setTab("rooms");}}>View room details</button></article>)}</div>}{matchingNow&&<p role="status">Finding matching rooms…</p>}{matchError&&<p role="alert" className="text-red-700">{matchError}</p>}</section></div>}
    {movingRoom&&<div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 top-20 z-[70] mx-auto max-w-sm rounded-2xl border border-amber-200 bg-white/95 p-4 text-center shadow-2xl backdrop-blur-sm"><div className="flex items-center justify-center gap-3 text-sm font-bold text-slate-800"><span className={movingRoom.phase==='moving'?'inline-block animate-bounce rounded-lg bg-emerald-100 px-3 py-2 text-emerald-800':'rounded-lg bg-slate-100 px-3 py-2 text-slate-500'}>Available</span><span className="animate-pulse text-2xl text-amber-600">→</span><span className={movingRoom.phase==='done'?'rounded-lg bg-amber-100 px-3 py-2 text-amber-900 ring-2 ring-amber-300':'rounded-lg bg-amber-50 px-3 py-2 text-amber-700'}>Available but expire</span></div><p className="mt-2 text-xs font-medium text-slate-600">{movingRoom.code} {movingRoom.phase==='done'?'moved successfully':'moving to confirmation required…'}</p></div>}
    {tenantRoom&&<TenantForm key={tenantRoom.id} room={tenantRoom} source={tenantSource} onClose={()=>setTenantRoom(null)} onSaved={async()=>{setMatchingRevision(v=>v+1);setHistoryRevision(v=>v+1);if(tab==='rooms'||tab==='search')await reloadRooms();setNotice('Tenant saved. Room marked rented.');}}/>}
    {chat&&<RequestMessages key={chat} requestId={chat} onClose={()=>setChat(null)}/>}
  </div></div>;
}

function Pagination({ page,total,size,change }: { page: number; total: number; size: number; change: (page: number)=>void }) { return <div className="flex items-center justify-between gap-3 text-sm"><span>{total} results · Page {page+1}</span><div className="flex gap-2"><button className={secondary} disabled={page===0} onClick={()=>change(page-1)}>Previous</button><button className={secondary} disabled={(page+1)*size>=total} onClick={()=>change(page+1)}>Next</button></div></div>; }
function whatsappPhone(phone: string) { const d=phone.replace(/\D/g,'').replace(/^00/,''); return d.length===10?'977'+d:d; }


