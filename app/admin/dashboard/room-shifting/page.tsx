'use client';
import {useCallback,useEffect,useState} from 'react';
import {privateApi} from '@/http/api/privateApi';
import {Plus,Truck,UserRound,MapPin} from 'lucide-react';

type Vehicle={id:string;vehicleType:string;vehicleCategory?:string|null;location?:string|null;registrationNumber?:string|null;capacityKg?:number|null;phone:string;providerName?:string;photoUrl?:string;ratePerKm:number;baseFare:number;loaderTeamSize?:number|null;loaderRatePerHour?:number|null;description?:string;phoneViewCount:number;createdAt:string;updatedAt:string;isActive:boolean};
type PhoneView={id:string;vehicleId:string;vehicleType:string;userId:string;userName:string|null;userPhone:string|null;createdAt:string};
type Booking={id:string;vehicleId:string;notes?:string;pickupLocation:string;dropLocation:string;distanceKm:number;durationHours?:number|null;loaderTeamSize?:number|null;loaderRatePerHour?:number|null;estimatedFare:number;customerPhone:string;status:string;createdAt:string};

const isLoader=(v:{vehicleType:string})=>/loader|लोडर/i.test(v.vehicleType);
export default function AdminRoomShiftingPage(){
 const [phoneViews,setPhoneViews]=useState<PhoneView[]>([]);
 const [viewPage,setViewPage]=useState(1);
 const [viewVehicle,setViewVehicle]=useState('');
 const [viewMore,setViewMore]=useState(false);
 const [viewLoading,setViewLoading]=useState(true);
 const [viewError,setViewError]=useState('');
 const [viewRefresh,setViewRefresh]=useState(0);
 useEffect(()=>{
  let active=true;
  setViewLoading(true);setViewError('');setPhoneViews([]);setViewMore(false);
  privateApi.get('/room-shifting/admin/phone-views',{params:{page:viewPage,vehicleId:viewVehicle||undefined}})
   .then(({data})=>{const result=data?.data??data;if(!Array.isArray(result?.items))throw new Error('Invalid response');if(active){setPhoneViews(result.items);setViewMore(Boolean(result.hasMore))}})
   .catch(()=>{if(active)setViewError('फोन क्लिक रेकर्ड लोड भएन। फेरि प्रयास गर्नुहोस्।')})
   .finally(()=>{if(active)setViewLoading(false)});
  return()=>{active=false};
 },[viewPage,viewVehicle,viewRefresh]);
 const [vehicles,setVehicles]=useState<Vehicle[]>([]);
 const [bookings,setBookings]=useState<Booking[]>([]);
 const [form,setForm]=useState({vehicleType:'',vehicleCategory:'',location:'',registrationNumber:'',capacityKg:'',phone:'',providerName:'',ratePerKm:'0',baseFare:'0',description:'',loaderTeamSize:'1',loaderRatePerHour:''});
 const [error,setError]=useState('');
 const [editing,setEditing]=useState('');
 const [showEditor,setShowEditor]=useState(false);
 const [loaderPricing,setLoaderPricing]=useState<'hourly'|'fixed'>('hourly');
 function edit(v?:Vehicle){
  setShowEditor(true);setEditing(v?.id||'');
  setPhoto(null);
  setLoaderPricing(v&&isLoader(v)&&!Number(v.loaderRatePerHour||0)?'fixed':'hourly');
  setForm(v?{vehicleType:v.vehicleType,vehicleCategory:v.vehicleCategory||'',location:v.location||'',registrationNumber:v.registrationNumber||'',capacityKg:String(v.capacityKg||''),phone:v.phone,providerName:v.providerName||'',description:v.description||'',ratePerKm:String(v.ratePerKm),baseFare:String(v.baseFare),loaderTeamSize:String(v.loaderTeamSize||1),loaderRatePerHour:String(v.loaderRatePerHour||'')}:{vehicleType:'',vehicleCategory:'',location:'',registrationNumber:'',capacityKg:'',phone:'',providerName:'',ratePerKm:'0',baseFare:'0',description:'',loaderTeamSize:'1',loaderRatePerHour:''});
  requestAnimationFrame(()=>document.getElementById('vehicle-editor')?.scrollIntoView({behavior:'smooth'}));
 }
 const [photo,setPhoto]=useState<File|null>(null);
 const [busy,setBusy]=useState(false);

 const load=useCallback(async()=>{
  try{
   const [v,b]=await Promise.all([privateApi.get('/room-shifting/admin/vehicles'),privateApi.get('/room-shifting/admin/bookings')]);
   const vehicleRows=v.data?.data??v.data;const bookingRows=b.data?.data??b.data;
   setVehicles(Array.isArray(vehicleRows)?vehicleRows:[]);setBookings(Array.isArray(bookingRows)?bookingRows:[]);
   setError('');
  }catch(e:any){setError(e?.response?.data?.message||'Admin डेटा लोड भएन। Admin लगइन/अनुमति जाँच्नुहोस्।')}
 },[]);
 useEffect(()=>{void load()},[load]);

 async function save(e:React.FormEvent){
  e.preventDefault();setError('');
  const data=new FormData();
  const values=isLoader(form)?{...form,ratePerKm:'0',baseFare:loaderPricing==='hourly'?'0':form.baseFare,loaderRatePerHour:loaderPricing==='fixed'?'0':form.loaderRatePerHour}:{...form,ratePerKm:String(Number(form.ratePerKm)),baseFare:String(Number(form.baseFare))};
  Object.entries(values).forEach(([k,v])=>data.append(k,v));
  if(photo)data.append('photo',photo);
  setBusy(true);
  try{
   if(editing) await privateApi.patch('/room-shifting/admin/vehicles/'+editing,photo?data:values);
   else await privateApi.post('/room-shifting/admin/vehicles',data);
   setEditing('');document.querySelector<HTMLFormElement>('#vehicle-editor')?.reset();
   setForm({vehicleType:'',vehicleCategory:'',location:'',registrationNumber:'',capacityKg:'',phone:'',providerName:'',ratePerKm:'0',baseFare:'0',description:'',loaderTeamSize:'1',loaderRatePerHour:''});setPhoto(null);setShowEditor(false);
   await load();
  }catch(e:any){setError(e?.response?.data?.message||'गाडी सेभ भएन। विवरण र Admin अनुमति जाँच्नुहोस्।')}
  finally{setBusy(false)}
 }
 async function status(id:string,nextStatus:string){
  setBusy(true);setError('');
  try{await privateApi.patch('/room-shifting/admin/bookings/'+id,{status:nextStatus});await load()}
  catch(e:any){setError(e?.response?.data?.message||'बुकिङ स्थिति परिवर्तन भएन।')}
  finally{setBusy(false)}
 }
 async function toggle(v:Vehicle){
  setBusy(true);setError('');
  try{await privateApi.patch('/room-shifting/admin/vehicles/'+v.id,{isActive:!v.isActive});await load()}
  catch(e:any){setError(e?.response?.data?.message||'गाडीको स्थिति परिवर्तन भएन।')}
  finally{setBusy(false)}
 }

 return <main className="mx-auto max-w-6xl space-y-6 p-4 pb-24">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Room Shifting</h1><p className="text-sm text-slate-600">Vehicles · {vehicles.length}</p></div><button type="button" onClick={()=>edit()} className="flex min-h-11 items-center gap-2 rounded-lg bg-[#116e48] px-4 text-sm font-bold text-white"><Plus className="h-4 w-4"/>Add vehicle</button></header>
  {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
  {showEditor&&<form id="vehicle-editor" onSubmit={save} className="grid gap-3 rounded-2xl border bg-white p-5 md:grid-cols-2"><h2 className="font-bold md:col-span-2">{editing?'विवरण सच्याउनुहोस्':'नयाँ गाडी / लोडर थप्नुहोस्'}</h2>
   <p className="text-sm md:col-span-2">निश्चित भाडाका लागि प्रति KM मा ० र आधार शुल्कमा पूरा रकम राख्नुहोस्। नयाँ गाडी सूचीमा देखाउन Enable गर्नुहोस्।</p>
   <button type="button" disabled={busy} onClick={()=>setShowEditor(false)} className="rounded-lg border p-2">Cancel</button>
   <label className="text-sm font-semibold">सेवाको प्रकार<select className="mt-1 w-full rounded-xl border p-3" value={isLoader(form)?'loader':'vehicle'} onChange={e=>{setForm(f=>({...f,vehicleType:e.target.value==='loader'?'लोडर':'',ratePerKm:'',baseFare:'0',loaderRatePerHour:'',loaderTeamSize:'1'}));setLoaderPricing('hourly')}}><option value="vehicle">गाडी</option><option value="loader">लोडर (कामदार)</option></select></label>
   {(!isLoader(form))&&<label className="text-sm font-semibold">गाडीको प्रकार<input required value={form.vehicleType} onChange={e=>setForm(f=>({...f,vehicleType:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>}
   {!isLoader(form)&&<>
    <label className="text-sm font-semibold">Vehicle type<input maxLength={120} value={form.vehicleCategory} onChange={e=>setForm(f=>({...f,vehicleCategory:e.target.value}))} placeholder="Mini truck / Pickup" className="mt-1 w-full rounded-xl border p-3"/></label>
    <label className="text-sm font-semibold">Vehicle number<input maxLength={60} value={form.registrationNumber} onChange={e=>setForm(f=>({...f,registrationNumber:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>
    <label className="text-sm font-semibold">Capacity (kg)<input type="number" min="1" max="100000" step="1" value={form.capacityKg} onChange={e=>setForm(f=>({...f,capacityKg:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>
   </>}
   <label className="text-sm font-semibold">Location<input maxLength={160} value={form.location} onChange={e=>setForm(f=>({...f,location:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>
   {([['providerName','सेवा प्रदायक वा समूह प्रमुखको नाम'],['phone','फोन नम्बर']] as const).map(([key,label])=><label key={key} className="text-sm font-semibold">{label}<input required={key==='phone'} value={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>)}
   {isLoader(form)?<>
    <label className="text-sm font-semibold">कामदार संख्या<input required type="number" min="1" max="100" step="1" value={form.loaderTeamSize} onChange={e=>setForm(f=>({...f,loaderTeamSize:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>
    <label className="text-sm font-semibold">भाडाको प्रकार<select value={loaderPricing} onChange={e=>setLoaderPricing(e.target.value as 'hourly'|'fixed')} className="mt-1 w-full rounded-xl border p-3"><option value="hourly">समूहको प्रति घण्टा</option><option value="fixed">समूहको निश्चित रकम</option></select></label>
    <label className="text-sm font-semibold">समूहको जम्मा रकम (रु.)<input required type="number" min="0.01" step="0.01" value={loaderPricing==='hourly'?form.loaderRatePerHour:form.baseFare} onChange={e=>setForm(f=>({...f,[loaderPricing==='hourly'?'loaderRatePerHour':'baseFare']:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>
   </>:([['ratePerKm','प्रति KM भाडा (रु.)'],['baseFare','आधार शुल्क (रु.)']] as const).map(([key,label])=><label key={key} className="text-sm font-semibold">{label}<input required={key==='ratePerKm'} type="number" min="0" step="0.01" value={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>)}
   <label className="text-sm font-semibold md:col-span-2">{isLoader(form)?'लोडर / समूह प्रमुखको फोटो':'गाडीको फोटो'} (वैकल्पिक)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)} className="mt-1 block w-full rounded-xl border p-3"/></label>
   <label className="text-sm font-semibold md:col-span-2">सेवा प्रदायकको आफ्नो भनाइ (वैकल्पिक)<textarea rows={4} maxLength={3000} value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>
   <button disabled={busy} className="rounded-xl bg-[#116e48] p-3 font-bold text-white disabled:opacity-50 md:col-span-2">{busy?'कृपया पर्खनुहोस्…':'गाडी सेभ गर्नुहोस्'}</button>
  </form>}
  <section className="space-y-3 rounded-xl border border-[#dee6e1] bg-[#f4f7f5] p-3 sm:p-5"><h2 className="font-bold text-[#15231f]">Vehicles</h2>
   {vehicles.map(v=><article key={v.id} className="grid grid-cols-[40%_minmax(0,1fr)] overflow-hidden rounded-xl border border-[#dee6e1] bg-white sm:grid-cols-[43%_minmax(0,1fr)]">
    <div className="relative grid min-h-[210px] place-items-center bg-[#f4f6f5] text-slate-400">{v.photoUrl?<img src={v.photoUrl} alt={v.vehicleType} className="absolute inset-0 h-full w-full object-contain"/>:isLoader(v)?<UserRound className="h-10 w-10"/>:<Truck className="h-10 w-10"/>}<span className={'absolute left-2 top-2 rounded bg-white px-2 py-1 text-xs font-semibold '+(v.isActive?'text-[#126a45]':'text-amber-700')}>{v.isActive?'Available':'Pending / Disabled'}</span></div>
    <div className="min-w-0 p-3 sm:p-4">
     <p className="text-xs font-semibold uppercase text-[#126a45]">{isLoader(v)?'Loader':v.vehicleCategory||'Vehicle'}</p><h3 className="mt-1 break-words text-lg font-bold">{v.vehicleType}</h3>
     {v.location&&<p className="mt-1 flex items-center gap-1 text-xs text-[#65736e]"><MapPin className="h-3.5 w-3.5"/>{v.location}</p>}
     <div className="my-3 grid grid-cols-2 gap-2 text-xs">
      {!isLoader(v)&&<><div><span className="block text-[#65736e]">Capacity</span><b>{v.capacityKg?v.capacityKg+' kg':'—'}</b></div><div><span className="block text-[#65736e]">Vehicle no.</span><b className="break-words">{v.registrationNumber||'—'}</b></div></>}
      <div><span className="block text-[#65736e]">Provider</span><b className="break-words">{v.providerName||'—'}</b></div><div><span className="block text-[#65736e]">Phone (admin)</span><b className="break-all">{v.phone}</b></div>
     </div>
     {v.description&&<p className="mb-2 whitespace-pre-wrap break-words text-xs text-[#65736e]">{v.description}</p>}
     <p className="text-sm font-bold text-[#126a45]">{isLoader(v)?(v.loaderTeamSize?v.loaderTeamSize+' जना · ':'')+(Number(v.loaderRatePerHour)>0?'रु. '+v.loaderRatePerHour+'/घण्टा':'रु. '+v.baseFare+' निश्चित'):'रु. '+v.baseFare+' + '+v.ratePerKm+'/KM'}</p>
     <p className="mt-1 text-xs text-[#65736e]">{v.phoneViewCount||0} phone views</p>
     <p className="mt-1 text-xs text-[#65736e]">दर्ता {new Date(v.createdAt).toLocaleString()} · संशोधन {new Date(v.updatedAt).toLocaleString()}</p>
     <div className="mt-3 flex flex-wrap gap-2 border-t border-[#dee6e1] pt-3"><button type="button" className="min-h-10 rounded-lg border px-3 text-xs font-bold" disabled={busy} onClick={()=>edit(v)}>Edit</button><button type="button" disabled={busy} onClick={()=>void toggle(v)} className={'min-h-10 rounded-lg px-3 text-xs font-bold disabled:opacity-50 '+(v.isActive?'border':'bg-[#116e48] text-white')}>{v.isActive?'Disable':'Enable'}</button></div>
    </div></article>)}
   {vehicles.length===0&&<p className="text-sm text-slate-500">अहिलेसम्म गाडी थपिएको छैन।</p>}
  </section>
  <section className="rounded-2xl border bg-white p-5">
   <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <div><h2 className="font-bold">फोन नम्बर क्लिक रेकर्ड</h2><p className="text-xs text-slate-500">फोन नम्बर खोल्ने प्रत्येक सफल अनुरोध र त्यसको लगइन प्रयोगकर्ता।</p></div>
    <button type="button" className="rounded-lg border px-3 py-2 text-sm" disabled={viewLoading} onClick={()=>setViewRefresh(n=>n+1)}>अद्यावधिक</button>
   </div>
   <label className="mb-3 block text-sm">गाडी अनुसार हेर्नुहोस्
    <select className="mt-1 block w-full max-w-xs rounded-lg border bg-white p-2" value={viewVehicle} onChange={e=>{setViewVehicle(e.target.value);setViewPage(1)}}>
     <option value="">सबै गाडी</option>{vehicles.map(v=><option key={v.id} value={v.id}>{v.vehicleType} · {v.providerName||v.id.slice(0,8)}</option>)}
    </select>
   </label>
   {viewError&&<p role="alert" className="text-sm text-red-700">{viewError}</p>}
   {viewLoading?<p className="text-sm text-slate-500">रेकर्ड लोड हुँदैछ…</p>:!viewError&&<div className="overflow-x-auto">
    <table className="w-full min-w-[700px] border-collapse text-left text-sm">
     <thead className="bg-slate-50 text-slate-600"><tr><th className="p-3">मिति र समय</th><th className="p-3">गाडी</th><th className="p-3">प्रयोगकर्ता</th><th className="p-3">User ID</th><th className="p-3">प्रयोगकर्ताको फोन</th></tr></thead>
     <tbody>{phoneViews.map(v=><tr key={v.id} className="border-b"><td className="p-3 whitespace-nowrap">{new Date(v.createdAt).toLocaleString('en-GB',{timeZone:'Asia/Kathmandu'})}</td><td className="p-3">{v.vehicleType}<p className="text-xs text-slate-500">{v.vehicleId}</p></td><td className="p-3 font-medium">{v.userName||'हटाइएको प्रयोगकर्ता'}</td><td className="p-3 break-all text-xs">{v.userId}</td><td className="p-3">{v.userPhone||'—'}</td></tr>)}</tbody>
    </table>
    {phoneViews.length===0&&<p className="p-3 text-sm text-slate-500">यो पृष्ठमा कुनै रेकर्ड छैन।</p>}
   </div>}
   <div className="mt-3 flex items-center justify-end gap-3 text-sm">
    <button type="button" disabled={viewLoading||viewPage===1} onClick={()=>setViewPage(n=>n-1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">अघिल्लो</button>
    <span>पृष्ठ {viewPage}</span><button type="button" disabled={viewLoading||!viewMore} onClick={()=>setViewPage(n=>n+1)} className="rounded-lg border px-3 py-2 disabled:opacity-40">अर्को</button>
   </div>
   <p className="mt-2 text-xs text-slate-500">पुराना फोन क्लिकको जम्मा संख्या गाडी सूचीमा छ। नयाँ रेकर्डमा व्यक्तिगत विवरण उपलब्ध हुन्छ।</p>
  </section>
  <section className="rounded-2xl border bg-white p-5"><h2 className="mb-3 font-bold">बुकिङ अनुरोध</h2><div className="space-y-3">{bookings.map(b=><article key={b.id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><b>{b.pickupLocation} → {b.dropLocation}</b><b>रु. {Number(b.estimatedFare).toLocaleString()}</b></div><p className="mt-1 text-sm text-slate-600">{Number(b.distanceKm)===0?(b.loaderTeamSize?b.loaderTeamSize+' जना · ':'लोडर · ')+(Number(b.durationHours)>0?b.durationHours+' घण्टा':'निश्चित शुल्क'):b.distanceKm+' KM'} · {b.customerPhone} · {b.status}</p>
   <p>{vehicles.find(v=>v.id===b.vehicleId)?.vehicleType||b.vehicleId} · {new Date(b.createdAt).toLocaleString()}</p>
   {b.notes&&<p className="whitespace-pre-wrap break-words">{b.notes}</p>}<div className="mt-3 flex flex-wrap gap-2">{['CONFIRMED','COMPLETED','CANCELLED'].map(s=><button type="button" key={s} disabled={busy} onClick={()=>void status(b.id,s)} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50">{s}</button>)}</div></article>)}{bookings.length===0&&<p className="text-sm text-slate-500">अहिलेसम्म बुकिङ आएको छैन।</p>}</div></section>
 </main>
}