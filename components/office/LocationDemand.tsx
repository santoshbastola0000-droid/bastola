"use client";

import { FormEvent, useEffect, useState } from 'react';
import { MapPin, Plus, Search, RefreshCw, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { privateApi } from '@/http/api/privateApi';
import { officeError } from '@/http/services/office.service';
import { PhoneReveal } from './PhoneReveal';
import { NEPALI_MONTHS } from '@/lib/nepali-date.utils';
import { BS_YEARS, bsDate, daysInBsMonth, demandPeriodPrefix, todayBs, type DemandPeriod } from '@/lib/bs-demand-period';

type DemandStatus = 'UNFIXED'|'FIXED'|'CANCELLED'|'NEXT_TIME';
type PaymentMethod = 'UNPAID'|'CASH'|'ONLINE'|'MIXED'|'OTHER';
type Location = {id:string;name:string};
type LocationCount = Location & {pending:number;total:number;fixed:number};
type Draft = {
  name:string;phone:string;formDate:string;roomsShown:string;requirement:string;
  payment:string;paymentMethod:PaymentMethod;status:DemandStatus;fixedPlace:string;notes:string;locationIds:string[];
};
type DemandRecord = Omit<Draft,'roomsShown'|'payment'|'locationIds'> & {id:string;roomsShown:number;payment:string|number;locations:Location[];authorizedName:string;updatedByName:string;version:number};
type Result = {locations:LocationCount[];months:string[];summary:{pending:number;records:number};records:DemandRecord[];total:number};
const EMPTY:Draft = {name:'',phone:'',formDate:'',roomsShown:'0',requirement:'',payment:'0',paymentMethod:'UNPAID',status:'UNFIXED',fixedPlace:'',notes:'',locationIds:[]};
const STATUS_LABEL:Record<DemandStatus,string> = {UNFIXED:'Unfixed',FIXED:'Fixed',CANCELLED:'Cancelled',NEXT_TIME:'Next time'};
const statusColor:Record<DemandStatus,string> = {UNFIXED:'bg-amber-50 text-amber-800',FIXED:'bg-emerald-50 text-emerald-800',CANCELLED:'bg-red-50 text-red-800',NEXT_TIME:'bg-blue-50 text-blue-800'};
const input='w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';
const btn='inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50';
const primary='inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50';
const cell='whitespace-nowrap border-b border-r border-slate-200 px-3 py-2 text-sm align-top';
const money=(n:string|number)=>Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});

export function LocationDemand(){
  const qc=useQueryClient();
  const [today,setToday]=useState(()=>todayBs());
  const [selectedDate,setSelectedDate]=useState(()=>todayBs());
  const [scope,setScope]=useState<DemandPeriod>('daily');
  const [selectedYear,selectedMonth,selectedDay]=selectedDate.split('/').map(Number);
  const period=demandPeriodPrefix(scope,selectedDate);
  useEffect(()=>{const refreshDate=()=>setToday(todayBs());const timer=window.setInterval(refreshDate,30_000);window.addEventListener('focus',refreshDate);return()=>{window.clearInterval(timer);window.removeEventListener('focus',refreshDate);};},[]);
  const [locationId,setLocationId]=useState('');
  const [status,setStatus]=useState('ALL');
  const [searchInput,setSearchInput]=useState('');
  const [q,setQ]=useState('');
  const [page,setPage]=useState(0);
  const [locationSearch,setLocationSearch]=useState('');
  const [locationName,setLocationName]=useState('');
  const [addingLocation,setAddingLocation]=useState(false);
  const [draft,setDraft]=useState<Draft|null>(null);
  const [edit,setEdit]=useState<{id:string;version:number}|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const query=useQuery({
    queryKey:['office-location-demand',period,locationId,status,q,page],
    queryFn:async()=>{const response=await privateApi.get('/office/location-demand',{params:{period,locationId,status,q,page}});
      return (response.data?.data??response.data) as Result;},
    retry:1,
    refetchOnWindowFocus:true,
  });
  const data=query.data;
  const locations=data?.locations??[];
  const cards=locations.filter(l=>l.name.toLowerCase().includes(locationSearch.trim().toLowerCase()));
  const chosen=locations.find(l=>l.id===locationId);
  const refresh=()=>qc.invalidateQueries({queryKey:['office-location-demand']});
  const chooseLocation=(id:string)=>{setLocationId(id);setStatus(id?'PENDING':'ALL');setQ('');setSearchInput('');setPage(0);};
  const update=<K extends keyof Draft,>(key:K,value:Draft[K])=>setDraft(old=>old?{...old,[key]:value}:old);
  const openNew=()=>{setEdit(null);setError('');setNotice('');setDraft({...EMPTY,formDate:scope==='all'?today:selectedDate,locationIds:locationId?[locationId]:[]});};
  const openEdit=(r:DemandRecord)=>{setEdit({id:r.id,version:r.version});setError('');setNotice('');setDraft({
    name:r.name,phone:r.phone,formDate:r.formDate,roomsShown:String(r.roomsShown),requirement:r.requirement,
    payment:String(r.payment),paymentMethod:r.paymentMethod,status:r.status,fixedPlace:r.fixedPlace,notes:r.notes,locationIds:r.locations.map(l=>l.id),
  });};
  async function saveLocation(e:FormEvent){
    e.preventDefault();if(busy)return;setBusy(true);setError('');setNotice('');
    try{
      const response=await privateApi.post('/office/location-demand/locations',{name:locationName});
      const result=(response.data?.data??response.data) as Location;
      setDraft(old=>old?{...old,locationIds:[...new Set([...old.locationIds,result.id])]}:old);
      setLocationName('');setAddingLocation(false);setNotice('Location added');await refresh();
    }catch(e){setError(officeError(e));}finally{setBusy(false);}
  }
  async function saveRecord(e:FormEvent){
    e.preventDefault();if(!draft||busy)return;
    if(!draft.locationIds.length){setError('Select at least one preferred location.');return;}
    setBusy(true);setError('');setNotice('');
    const payload={...draft,roomsShown:Number(draft.roomsShown),payment:Number(draft.payment),...(edit?{version:edit.version}:{})};
    try{
      if(edit)await privateApi.patch('/office/location-demand/records/'+edit.id,payload);
      else await privateApi.post('/office/location-demand/records',payload);
      setNotice(edit?'Record updated. Location counts refreshed.':'Customer record added. Location counts refreshed.');
      setDraft(null);setEdit(null);setPage(0);await refresh();
    }catch(e){setError(officeError(e));}finally{setBusy(false);}
  }
  return <section className="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-3 sm:p-5" aria-label="Location wise demand">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-xl font-bold"><MapPin className="h-5 w-5 text-blue-700"/>Location Wise</h2><p className="mt-1 text-sm text-slate-600">Customer room demand register</p><div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-blue-900"><span className="text-xs font-medium">Today (B.S.)</span><strong className="text-base tabular-nums">{today}</strong></div></div>
      <div className="flex flex-wrap gap-2"><button type="button" className={btn} onClick={()=>void refresh()} disabled={query.isFetching||busy}><RefreshCw className="h-4 w-4"/>Refresh</button><button type="button" className={btn} onClick={()=>{setAddingLocation(v=>!v);setError('');}} disabled={busy}><Plus className="h-4 w-4"/>Add Location</button><button type="button" className={primary} onClick={openNew} disabled={busy||query.isLoading||query.isError}><Plus className="h-4 w-4"/>Add Record</button></div>
    </header>
    {(error||query.isError)&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error||officeError(query.error)}</p>}
    {notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {addingLocation&&<form className="flex flex-wrap items-end gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3" onSubmit={saveLocation}><label className="min-w-[160px] flex-1 text-sm font-medium">New location<input className={input} value={locationName} onChange={e=>setLocationName(e.target.value)} placeholder="e.g. Nadipur" required maxLength={120}/></label><button className={primary} disabled={busy}>Save Location</button><button className={btn} type="button" disabled={busy} onClick={()=>setAddingLocation(false)}>Cancel</button></form>}
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-full space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Demand reporting period">
            {(['daily','monthly','yearly','all'] as const).map(item=><button key={item} type="button" aria-pressed={scope===item} onClick={()=>{setScope(item);setPage(0);}} className={'rounded-lg px-3 py-2 text-sm font-semibold '+(scope===item?'bg-blue-700 text-white':'border border-slate-300 bg-white text-slate-700 hover:bg-blue-50')}>{item==='daily'?'Daily':item==='monthly'?'Monthly':item==='yearly'?'Yearly':'All time'}</button>)}
          </div>
          <button type="button" className={btn} onClick={()=>{setSelectedDate(todayBs());setScope('daily');setPage(0);}}>Today</button>
        </div>
        {scope!=='all'&&<div className="flex flex-wrap items-end gap-2">
          <label className="min-w-24 flex-1 text-xs font-semibold">B.S. year<select className={input} value={selectedYear} onChange={e=>{setSelectedDate(bsDate(Number(e.target.value),selectedMonth,selectedDay));setPage(0);}}>{BS_YEARS.map(y=><option key={y} value={y}>{y}</option>)}</select></label>
          {scope!=='yearly'&&<label className="min-w-32 flex-1 text-xs font-semibold">Month<select className={input} value={selectedMonth} onChange={e=>{setSelectedDate(bsDate(selectedYear,Number(e.target.value),selectedDay));setPage(0);}}>{NEPALI_MONTHS.map(m=><option key={m.month} value={m.month}>{String(m.month).padStart(2,'0')} · {m.name}</option>)}</select></label>}
          {scope==='daily'&&<label className="min-w-20 flex-1 text-xs font-semibold">Day<select className={input} value={selectedDay} onChange={e=>{setSelectedDate(bsDate(selectedYear,selectedMonth,Number(e.target.value)));setPage(0);}}>{Array.from({length:daysInBsMonth(selectedYear,selectedMonth)},(_,i)=>i+1).map(d=><option key={d} value={d}>{String(d).padStart(2,'0')}</option>)}</select></label>}
        </div>}
        <p className="text-sm font-semibold text-slate-700">Showing: <span className="tabular-nums">{period||'All dates'}</span></p>
      </div>
      <label className="min-w-[150px] flex-1 text-sm font-medium">Find location<input className={input} value={locationSearch} onChange={e=>setLocationSearch(e.target.value)} placeholder="Search location…"/></label>
      {data&&<div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-blue-900"><span className="block text-xs">Unique pending customers</span><strong className="text-2xl tabular-nums">{data.summary.pending}</strong><span className="ml-2 text-xs">/ {data.summary.records} records</span></div>}
    </div>
    {query.isLoading?<p role="status" className="py-4 text-sm text-slate-500">Loading locations…</p>:data&&<>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6">
        {cards.map(l=><button type="button" key={l.id} aria-pressed={locationId===l.id} onClick={()=>chooseLocation(locationId===l.id?'':l.id)} title={'View pending customers in '+l.name} className={'flex min-h-28 min-w-0 flex-col items-start justify-between gap-2 rounded-xl border p-3 text-left shadow-sm transition hover:border-blue-500 '+(locationId===l.id?'border-blue-700 bg-blue-700 text-white':'border-slate-200 bg-slate-50 text-slate-900')}><span className="flex items-center gap-1 break-words text-sm font-semibold"><MapPin className="h-3.5 w-3.5 shrink-0"/>{l.name}</span><span className="text-3xl font-bold tabular-nums">{l.pending}</span><span className={'text-xs '+(locationId===l.id?'text-blue-100':'text-slate-500')}>Pending · {l.total} total</span></button>)}
      </div>
      {cards.length===0&&<p className="text-sm text-slate-500">No matching location. Add a new location above.</p>}
      <p className="text-xs text-slate-500">Counts are for the selected period and use unique phone numbers. Unfixed and Next time are pending. A customer may appear in several preferred locations; counts are not added together.</p>
    </>}
    {draft&&<form onSubmit={saveRecord} className="space-y-3 rounded-xl border border-blue-200 bg-slate-50 p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{edit?'Edit customer record':'New customer record'}</h3><button type="button" className={btn} disabled={busy} onClick={()=>{setDraft(null);setEdit(null);setError('');}}>Close</button></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-medium">Customer name<input className={input} required maxLength={180} value={draft.name} onChange={e=>update('name',e.target.value)}/></label>
        <label className="text-sm font-medium">Phone number<input className={input} type="tel" required maxLength={32} value={draft.phone} onChange={e=>update('phone',e.target.value)}/></label>
        <label className="text-sm font-medium">Form filling date (B.S.)<input className={input} required placeholder="2083/01/01" pattern="[0-9]{4}/[0-9]{2}/[0-9]{2}" maxLength={10} value={draft.formDate} onChange={e=>update('formDate',e.target.value)}/></label>
        <label className="text-sm font-medium">Rooms shown<input className={input} type="number" min={0} max={10000} step={1} required value={draft.roomsShown} onChange={e=>update('roomsShown',e.target.value)}/></label>
        <label className="text-sm font-medium">Payment (Rs.)<input className={input} type="number" min={0} max={10000000} step=".01" required value={draft.payment} onChange={e=>{const value=e.target.value;setDraft(old=>old?{...old,payment:value,paymentMethod:Number(value)===0?'UNPAID':old.paymentMethod==='UNPAID'?'CASH':old.paymentMethod}:old);}}/></label>
        <label className="text-sm font-medium">Payment method<select className={input} value={draft.paymentMethod} onChange={e=>update('paymentMethod',e.target.value as PaymentMethod)}>{(['UNPAID','CASH','ONLINE','MIXED','OTHER'] as const).map(m=><option key={m}>{m}</option>)}</select></label>
        <label className="text-sm font-medium">Status<select className={input} value={draft.status} onChange={e=>update('status',e.target.value as DemandStatus)}>{Object.entries(STATUS_LABEL).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label className="text-sm font-medium">Fixed place<input className={input} maxLength={180} required={draft.status==='FIXED'} value={draft.fixedPlace} onChange={e=>update('fixedPlace',e.target.value)}/></label>
        <label className="text-sm font-medium">Room requirement<input className={input} maxLength={500} placeholder="Single / Double / Flat, budget…" value={draft.requirement} onChange={e=>update('requirement',e.target.value)}/></label>
      </div>
      <fieldset className="rounded-lg border border-slate-300 bg-white p-3"><legend className="text-sm font-semibold">Preferred locations ({draft.locationIds.length})</legend><div className="grid max-h-44 gap-2 overflow-auto sm:grid-cols-2 lg:grid-cols-3">{locations.map(l=><label key={l.id} className="flex items-center gap-2 break-words text-sm"><input type="checkbox" checked={draft.locationIds.includes(l.id)} onChange={e=>update('locationIds',e.target.checked?[...draft.locationIds,l.id]:draft.locationIds.filter(id=>id!==l.id))}/>{l.name}</label>)}</div>{!locations.length&&<p className="text-sm">Add a location first.</p>}<button className="mt-2 text-sm font-semibold text-blue-700 underline" type="button" onClick={()=>setAddingLocation(true)}>+ Add another location above</button></fieldset>
      <label className="block text-sm font-medium">Notes<textarea className={input} maxLength={1000} rows={2} value={draft.notes} onChange={e=>update('notes',e.target.value)}/></label>
      <p className="text-xs text-slate-500">Staff name is recorded automatically. Payment here is a register note, not an accounting transaction.</p>
      {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
      <button className={primary} disabled={busy}>{busy?'Saving…':edit?'Save Changes':'Save Record'}</button>
    </form>}
    <div className="flex flex-wrap items-end justify-between gap-2 border-t border-slate-200 pt-4">
      <div><h3 className="font-bold">Customer records {chosen?'· '+chosen.name:''}</h3><p className="text-xs text-slate-500">{data?data.total+' matching records':'Loading records…'}</p></div>
      {locationId&&<button type="button" className={btn} onClick={()=>chooseLocation('')}>All locations</button>}
      <form className="flex min-w-0 flex-1 gap-2 sm:max-w-sm" onSubmit={e=>{e.preventDefault();setQ(searchInput.trim());setPage(0);}}><input aria-label="Search customer records" className={input} value={searchInput} onChange={e=>setSearchInput(e.target.value)} placeholder="Name, phone, location…"/><button className={btn} aria-label="Search"><Search className="h-4 w-4"/></button></form>
      <label className="text-xs font-medium">Filter status<select className={input} value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="ALL">All statuses</option><option value="PENDING">Pending</option>{Object.entries(STATUS_LABEL).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    </div>
    <div className="max-w-full overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full min-w-[1250px] border-collapse text-left">
        <thead className="bg-slate-100 text-xs font-semibold text-slate-700"><tr>{['#','Name','Phone number','Form date (B.S.)','Rooms shown','Requirement','Payment (Rs.)','Places','Status','Fixed place','Authorized name','Notes','Edit'].map(h=><th key={h} scope="col" className="whitespace-nowrap border-b border-r border-slate-200 px-3 py-3">{h}</th>)}</tr></thead>
        <tbody>{data?.records.map((r,i)=><tr key={r.id} className="even:bg-slate-50/70 hover:bg-blue-50/50"><td className={cell+' text-slate-500'}>{page*50+i+1}</td><td className={cell+' font-semibold'}>{r.name}</td><td className={cell}><PhoneReveal phone={r.phone}/></td><td className={cell}>{r.formDate}</td><td className={cell}>{r.roomsShown}</td><td className={cell+' max-w-52 whitespace-normal break-words'}>{r.requirement||'—'}</td><td className={cell}>{money(r.payment)} <span className="block text-xs text-slate-500">{r.paymentMethod}</span></td><td className={cell+' max-w-52 whitespace-normal break-words'}>{r.locations.map(l=>l.name).join(', ')}</td><td className={cell}><span className={'rounded-full px-2 py-1 text-xs font-semibold '+statusColor[r.status]}>{STATUS_LABEL[r.status]}</span></td><td className={cell+' max-w-40 whitespace-normal break-words'}>{r.fixedPlace||'—'}</td><td className={cell}>{r.authorizedName}{r.updatedByName!==r.authorizedName&&<span className="block text-xs text-slate-500">Edited: {r.updatedByName}</span>}</td><td className={cell+' max-w-52 whitespace-normal break-words'}>{r.notes||'—'}</td><td className={cell}><button type="button" className={btn} disabled={busy} onClick={()=>openEdit(r)} aria-label={'Edit '+r.name}><Pencil className="h-3.5 w-3.5"/>Edit</button></td></tr>)}
          {!data?.records.length&&<tr><td colSpan={13} className="py-10 text-center text-sm text-slate-500">{query.isFetching?'Loading records…':query.isError?'Could not load records.':'No records match these filters.'}</td></tr>}
        </tbody>
      </table>
    </div>
    <div className="flex items-center justify-between gap-2"><button className={btn} disabled={page===0||query.isFetching} type="button" onClick={()=>setPage(p=>p-1)}><ChevronLeft className="h-4 w-4"/>Previous</button><span className="text-sm text-slate-500">Page {page+1}</span><button className={btn} disabled={!data||((page+1)*50>=data.total)||query.isFetching} type="button" onClick={()=>setPage(p=>p+1)}>Next<ChevronRight className="h-4 w-4"/></button></div>
  </section>;
}
