'use client';
import { useEffect, useState } from 'react';
import { Truck, Calculator, MapPin, Route, Phone, Package, CheckCircle2, Star, Eye, Users, UserRound, Plus } from 'lucide-react';
import useTokenStore from '@/store';
import { privateApi } from '@/http/api/privateApi';

type Vehicle={id:string;vehicleType:string;photoUrl?:string|null;providerName?:string|null;ratePerKm:number;baseFare:number;description?:string|null;phoneViewCount?:number;averageRating?:number;reviewCount?:number;loaderTeamSize?:number|null;loaderRatePerHour?:number|null;demo?:boolean};
type Quote={vehicleId:string;distanceKm:number;ratePerKm:number;baseFare:number;estimatedFare:number;durationHours?:number|null;loaderTeamSize?:number|null;loaderRatePerHour?:number|null};
type Review={id:string;reviewerName:string;rating:number;comment:string;createdAt:string};

const isLoader=(v:{vehicleType:string})=>/loader|लोडर/i.test(v.vehicleType);
const hourly=(v:Vehicle)=>isLoader(v)&&Number(v.loaderRatePerHour||0)>0;
function priceLabel(v:Vehicle){
 if(isLoader(v))return hourly(v)?'रु. '+Number(v.loaderRatePerHour).toLocaleString()+'/घण्टा (समूह)':Number(v.baseFare)>0?'रु. '+Number(v.baseFare).toLocaleString()+' निश्चित':'सम्पर्क गर्नुहोस्';
 return Number(v.ratePerKm)>0?'रु. '+Number(v.ratePerKm).toLocaleString()+'/KM':'रु. '+Number(v.baseFare).toLocaleString()+' निश्चित';
}
const DEMO_VEHICLES:Vehicle[]=[
 {id:'demo-mini-pickup',vehicleType:'मिनी पिकअप',baseFare:500,ratePerKm:60,description:'सानो कोठाको सामानका लागि नमुना गाडी।',demo:true},
 {id:'demo-bolero',vehicleType:'बोलेरो पिकअप',baseFare:750,ratePerKm:80,description:'मध्यम आकारको सामान सार्न नमुना गाडी।',demo:true},
 {id:'demo-mini-truck',vehicleType:'मिनी ट्रक',baseFare:1200,ratePerKm:100,description:'ठूला फर्निचर र बढी सामानका लागि नमुना गाडी।',demo:true},
 {id:'demo-loader',vehicleType:'लोडर',baseFare:0,ratePerKm:0,loaderTeamSize:2,loaderRatePerHour:600,description:'२ जना कामदारको समूह। एक घण्टाका लागि समूहको जम्मा रु. ६००। सामान चढाउने, झार्ने र कोठासम्म पुर्‍याउने कामको नमुना सेवा।',demo:true}
];

export default function RoomShiftingPage(){
 const token=useTokenStore(s=>s.token);
 const [phoneBusy,setPhoneBusy]=useState('');
 const [contactError,setContactError]=useState('');
 const [loadingVehicles,setLoadingVehicles]=useState(true);
 const [vehicles,setVehicles]=useState<Vehicle[]>([]);
 const [vehicleCategory,setVehicleCategory]=useState<'all'|'loader'>('all');
 const [vehicleId,setVehicleId]=useState('');
 const visibleVehicles=[...vehicles,...DEMO_VEHICLES].filter(v=>vehicleCategory==='all'||/loader|लोडर/i.test(v.vehicleType));
 const selectedVehicle=visibleVehicles.find(v=>v.id===vehicleId)||visibleVehicles[0];
 const selectedId=selectedVehicle?.id||'';
 const [showFareForm,setShowFareForm]=useState(false);
 const [phoneDetails,setPhoneDetails]=useState<Record<string,string>>({});
 const [revealToken,setRevealToken]=useState<string|null>(null);
 useEffect(()=>{setPhoneDetails({});setRevealToken(null)},[token]);
 const [reviews,setReviews]=useState<Record<string,Review[]>>({});
 const [reviewDrafts,setReviewDrafts]=useState<Record<string,{rating:number;comment:string}>>({});
 const [reviewBusy,setReviewBusy]=useState('');
 const [pickup,setPickup]=useState('');
 const [drop,setDrop]=useState('');
 const [demoKm,setDemoKm]=useState('5');
 const [demoHours,setDemoHours]=useState('1');
 const [km,setKm]=useState('');
 const [phone,setPhone]=useState('');
 const [notes,setNotes]=useState('');
 const [quote,setQuote]=useState<Quote|null>(null);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [showAddVehicle,setShowAddVehicle]=useState(false);
 const [addKind,setAddKind]=useState<'vehicle'|'loader'>('vehicle');
 const [loaderPricing,setLoaderPricing]=useState<'hourly'|'fixed'>('hourly');
 const [vehicleForm,setVehicleForm]=useState({vehicleType:'',providerName:'',phone:'',ratePerKm:'',baseFare:'0',description:'',loaderTeamSize:'1',loaderRatePerHour:''});
 const [vehiclePhoto,setVehiclePhoto]=useState<File|null>(null);
 const [photoPreview,setPhotoPreview]=useState('');
 useEffect(()=>{
  if(!vehiclePhoto){setPhotoPreview('');return}
  const url=URL.createObjectURL(vehiclePhoto);
  setPhotoPreview(url);
  return()=>URL.revokeObjectURL(url);
 },[vehiclePhoto]);

 useEffect(()=>{
  let active=true;
  privateApi.get('/room-shifting/vehicles')
   .then(({data})=>{const rows=Array.isArray(data)?data:Array.isArray(data?.data)?data.data:[];if(active)setVehicles(rows)})
   .catch(()=>{if(active)setMessage('गाडीको विवरण लोड हुन सकेन। पछि फेरि प्रयास गर्नुहोस्।')})
   .finally(()=>{if(active)setLoadingVehicles(false)});
  return()=>{active=false};
 },[]);
 useEffect(()=>{
  if(!selectedId||selectedVehicle?.demo)return;
  let active=true;
  privateApi.get('/room-shifting/vehicles/'+selectedId+'/reviews').then(({data})=>{
    const rows=data?.data??data;
    if(active)setReviews(old=>({...old,[selectedId]:Array.isArray(rows)?rows:[]}));
  }).catch(()=>{});
  return()=>{active=false};
 },[selectedId,selectedVehicle?.demo]);

 function chooseVehicle(id:string){
  setContactError('');setVehicleId(id);setShowFareForm(false);setQuote(null);setKm('');
  if(typeof window!=='undefined' && window.matchMedia('(max-width: 767px)').matches){
    requestAnimationFrame(()=>document.getElementById('shifting-detail')?.scrollIntoView({behavior:'smooth',block:'start'}));
  }
 }
 function chooseCategory(category:'all'|'loader'){
  setContactError('');setVehicleCategory(category);setVehicleId('');setQuote(null);setShowFareForm(false);
 }

 async function submitVehicle(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage('');
  try{
   const data=new FormData();
   const listing=addKind==='loader'?{...vehicleForm,vehicleType:'लोडर',ratePerKm:'0',baseFare:loaderPricing==='hourly'?'0':vehicleForm.baseFare,loaderRatePerHour:loaderPricing==='fixed'?'0':vehicleForm.loaderRatePerHour}:{...vehicleForm,loaderTeamSize:'',loaderRatePerHour:''};
   Object.entries(listing).forEach(([key,value])=>data.append(key,value));
   if(vehiclePhoto)data.append('photo',vehiclePhoto);
   await privateApi.post('/room-shifting/vehicles/upload',data);
   setMessage('तपाईंको गाडी विवरण प्राप्त भयो। Admin ले जाँचेर स्वीकृत गरेपछि सूचीमा देखिनेछ।');
   setVehicleForm({vehicleType:'',providerName:'',phone:'',ratePerKm:'',baseFare:'0',description:'',loaderTeamSize:'1',loaderRatePerHour:''});setVehiclePhoto(null);setShowAddVehicle(false);
  }catch(error:any){setMessage(error?.response?.data?.message||'गाडी थप्न सकिएन। कृपया लगइन गरेर फेरि प्रयास गर्नुहोस्।')}
  finally{setBusy(false)}
 }


 async function revealPhone(id:string){
  if(!token){setContactError('फोन नम्बर हेर्न पहिले लगइन गर्नुहोस्।');return}
  setPhoneBusy(id);setContactError('');
  try{
   const response=await privateApi.post('/room-shifting/vehicles/'+id+'/phone/reveal');
   const data=response.data?.data??response.data;
   if(useTokenStore.getState().token!==token)return;
   if(typeof data?.phone!=='string'||!data.phone)throw new Error('Invalid response');
   setRevealToken(token);
   setPhoneDetails(old=>({...old,[id]:data.phone}));
   setVehicles(old=>old.map(v=>v.id===id?{...v,phoneViewCount:data.phoneViewCount}:v));
  }catch(error:any){setContactError(error?.response?.status===401?'फोन नम्बर हेर्न पहिले लगइन गर्नुहोस्।':'फोन नम्बर देखाउन सकिएन। फेरि प्रयास गर्नुहोस्।')}
  finally{setPhoneBusy('')}
 }
 async function submitReview(id:string){
  const draft=reviewDrafts[id]||{rating:5,comment:''};if(!draft.comment.trim())return;
  setReviewBusy(id);
  try{const response=await privateApi.post('/room-shifting/vehicles/'+id+'/reviews',draft);const item=response.data?.data??response.data;setReviews(old=>({...old,[id]:[item,...(old[id]||[])]}));setReviewDrafts(old=>({...old,[id]:{rating:5,comment:''}}));}
  catch(error:any){setMessage(error?.response?.data?.message||'समीक्षा पठाउन सकिएन। लगइन गरेर प्रयास गर्नुहोस्।')}
  finally{setReviewBusy('')}
 }

 async function calculate(){
  if(!selectedVehicle||selectedVehicle.demo||((!isLoader(selectedVehicle)||hourly(selectedVehicle))&&(!km||Number(km)<=0)))return;
  setBusy(true);
  try{
   const {data}=await privateApi.get('/room-shifting/quote',{params:{vehicleId:selectedId,...(isLoader(selectedVehicle)?{durationHours:hourly(selectedVehicle)?Number(km):undefined}:{distanceKm:Number(km)})}});
   const result=data?.data??data;
   if(!result?.estimatedFare)throw new Error('भाडा हिसाब गर्न सकिएन।');
   setQuote(result);setMessage('');
  }catch(error:any){setMessage(error?.response?.data?.message||error?.message||'भाडा हिसाब गर्न सकिएन।')}
  finally{setBusy(false)}
 }

 const validPhone=/^\+?\d{7,15}$/.test(phone.replace(/[\s-]/g,''));
 const [history,setHistory]=useState<Array<{id:string;pickupLocation:string;dropLocation:string;status:string;estimatedFare:number;createdAt:string}>|null>(null);
 const [loadingHistory,setLoadingHistory]=useState(false);
 async function refreshHistory(){
  setLoadingHistory(true);
  setHistory(null);
  try{
   const {data}=await privateApi.get('/room-shifting/bookings/mine');
   const rows=data?.data??data;
   if(!Array.isArray(rows))throw new Error();
   setHistory(rows);
  }catch{setMessage('बुकिङ हेर्न सकिएन। लगइन जाँचेर फेरि प्रयास गर्नुहोस्।')}
  finally{setLoadingHistory(false)}
 }
 async function book(){
  if(!quote||quote.vehicleId!==selectedId||selectedVehicle?.demo||!pickup.trim()||!drop.trim()||!validPhone)return;
  setBusy(true);
  try{
   await privateApi.post('/room-shifting/bookings',{vehicleId:selectedId,estimatedFare:quote.estimatedFare,pickupLocation:pickup.trim(),dropLocation:drop.trim(),distanceKm:isLoader(selectedVehicle!)?0:Number(km),durationHours:selectedVehicle&&hourly(selectedVehicle)?Number(km):undefined,customerPhone:phone.trim(),notes:notes.trim()});
   void refreshHistory();
   setMessage('बुकिङ अनुरोध पठाइयो। RoomKhoj ले तपाईंलाई सम्पर्क गर्नेछ।');
   setQuote(null);setPickup('');setDrop('');setKm('');setPhone('');setNotes('');
  }catch(error:any){setMessage(error?.response?.data?.message||'बुकिङ पठाउन सकिएन। लगइन गरेर फेरि प्रयास गर्नुहोस्।')}
  finally{setBusy(false)}
 }

 return <main className="mx-auto max-w-7xl p-4 pb-24">
  <header className="mb-6 flex items-center gap-3"><span className="rounded-2xl bg-red-50 p-3 text-red-700"><Truck className="h-7 w-7"/></span><div><h1 className="text-2xl font-black text-slate-900">Room Shifting</h1><p className="text-sm text-slate-600">गाडी छान्नुहोस्, यात्रा विवरण राख्नुहोस् र अनुमानित भाडा हेर्नुहोस्।</p></div></header>
  <section className="mb-4 rounded-xl border bg-white p-3">
   <button type="button" className="font-bold text-red-700" disabled={loadingHistory||busy} onClick={refreshHistory}>{loadingHistory?'खोज्दै…':history?'बुकिङ अद्यावधिक गर्नुहोस्':'मेरो बुकिङ हेर्नुहोस्'}</button>
   {history&&<button className="float-right" onClick={()=>setHistory(null)}>बन्द गर्नुहोस्</button>}
   {history?.length===0&&<p>अझै बुकिङ छैन।</p>}
   {history?.map(b=><article key={b.id} className="mt-3 border-t pt-2 text-sm">
    <b>{b.pickupLocation} → {b.dropLocation}</b>
    <p>{new Date(b.createdAt).toLocaleString()} · रु. {Number(b.estimatedFare).toLocaleString()} · {b.status}</p>
   </article>)}
  </section>
  {message&&<p role="status" className="mb-4 rounded-xl bg-slate-100 p-3 text-sm">{message}</p>}
  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
   <p className="text-sm text-slate-500">गाडी र लोडर खोज्नुहोस्</p>
   <button type="button" aria-expanded={showAddVehicle} aria-controls="shifting-listing-form" onClick={()=>{if(!showAddVehicle)setAddKind(vehicleCategory==='loader'?'loader':'vehicle');setShowAddVehicle(v=>!v)}} className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-bold text-red-700 shadow-sm hover:bg-red-50"><Plus className="h-4 w-4"/>{showAddVehicle?'फारम बन्द गर्नुहोस्':'आफ्नो गाडी / लोडर थप्नुहोस्'}<span className="text-xs font-normal text-slate-500">(वैकल्पिक)</span></button>
  </div>
  <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1"><button type="button" onClick={()=>chooseCategory('all')} className={'rounded-lg px-2 py-1.5 text-xs font-bold '+(vehicleCategory==='all'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>सबै गाडी</button><button type="button" onClick={()=>chooseCategory('loader')} className={'rounded-lg px-2 py-1.5 text-xs font-bold '+(vehicleCategory==='loader'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>लोडर सूची</button></div>
  {showAddVehicle&&<form id="shifting-listing-form" onSubmit={submitVehicle} className="mb-5 grid gap-3 rounded-2xl border border-red-100 bg-white p-4 shadow-sm sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="font-bold text-slate-900">आफ्नो सेवा दर्ता गर्नुहोस्</h2><p className="text-xs text-slate-500">लोडर वा अन्य गाडीको विवरण पठाउनुहोस्। Admin ले जाँचेर स्वीकृत गरेपछि सम्बन्धित सूचीमा देखिनेछ।</p></div>
   <label className="text-sm font-semibold">सेवाको प्रकार<select value={addKind} onChange={e=>setAddKind(e.target.value as 'vehicle'|'loader')} className="mt-1 w-full rounded-xl border bg-white p-3 font-normal"><option value="vehicle">गाडी</option><option value="loader">लोडर (कामदार)</option></select></label>
   {addKind==='vehicle'&&<label className="text-sm font-semibold">गाडीको प्रकार<input required maxLength={120} value={vehicleForm.vehicleType} onChange={e=>setVehicleForm(v=>({...v,vehicleType:e.target.value}))} placeholder="Pickup / Mini Truck" className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>}
   <label className="text-sm font-semibold">{addKind==='loader'?'लोडर / समूह प्रमुखको नाम':'गाडीधनी/सेवा प्रदायक'}<input value={vehicleForm.providerName} onChange={e=>setVehicleForm(v=>({...v,providerName:e.target.value}))} placeholder="नाम" className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold">फोन नम्बर<input required value={vehicleForm.phone} onChange={e=>setVehicleForm(v=>({...v,phone:e.target.value}))} placeholder="98XXXXXXXX" className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   {addKind==='vehicle'?<>
   <label className="text-sm font-semibold">प्रति KM भाडा (रु.)<input required type="number" min="0" step="0.01" value={vehicleForm.ratePerKm} onChange={e=>setVehicleForm(v=>({...v,ratePerKm:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold">आधार शुल्क (रु.)<input type="number" min="0" step="0.01" value={vehicleForm.baseFare} onChange={e=>setVehicleForm(v=>({...v,baseFare:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   </>:<>
   <label className="text-sm font-semibold">कामदारको संख्या<input required type="number" min="1" max="100" step="1" value={vehicleForm.loaderTeamSize} onChange={e=>setVehicleForm(v=>({...v,loaderTeamSize:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold">सेवा दर<select value={loaderPricing} onChange={e=>setLoaderPricing(e.target.value as 'hourly'|'fixed')} className="mt-1 w-full rounded-xl border bg-white p-3 font-normal"><option value="hourly">समूहको प्रति घण्टा दर</option><option value="fixed">समूहको निश्चित रकम</option></select></label>
   <label className="text-sm font-semibold">{loaderPricing==='hourly'?'प्रति घण्टा जम्मा रकम (रु.)':'जम्मा निश्चित रकम (रु.)'}<input required type="number" min="0.01" step="0.01" value={loaderPricing==='hourly'?vehicleForm.loaderRatePerHour:vehicleForm.baseFare} onChange={e=>setVehicleForm(v=>({...v,[loaderPricing==='hourly'?'loaderRatePerHour':'baseFare']:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   </>}
   <label className="text-sm font-semibold sm:col-span-2">{addKind==='loader'?'लोडर / समूह प्रमुखको फोटो':'गाडीको फोटो'} (वैकल्पिक)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setVehiclePhoto(e.target.files?.[0]||null)} className="mt-1 block w-full rounded-xl border p-3 font-normal"/>{photoPreview&&<img src={photoPreview} alt="छानिएको फोटो" className="mt-3 h-28 w-28 rounded-xl border object-cover"/>}</label>
   <label className="text-sm font-semibold sm:col-span-2">आफ्नो भनाइ (वैकल्पिक)<textarea rows={4} maxLength={3000} value={vehicleForm.description} onChange={e=>setVehicleForm(v=>({...v,description:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder={addKind==='loader'?'जस्तै: हामी २ जना छौं, सामान चढाउँछौं र झार्छौं।':'गाडीको क्षमता र आफ्नो भनाइ'}/></label>
   <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="flex-1 rounded-xl bg-red-700 p-3 font-bold text-white disabled:opacity-50">{busy?'पठाउँदै…':'गाडी विवरण पठाउनुहोस्'}</button><button type="button" onClick={()=>setShowAddVehicle(false)} className="rounded-xl border px-4 py-3 text-sm">बन्द</button></div>
  </form>}
  <div className="grid items-start gap-4 md:grid-cols-[minmax(260px,0.9fr)_minmax(0,1.65fr)] lg:gap-6">
   <aside className="space-y-3" aria-label="गाडी सूची">
    <div className="flex items-center justify-between"><h2 className="font-bold text-slate-900">गाडी सूची</h2><span className="text-xs text-slate-500">{visibleVehicles.length} गाडी</span></div>
    {loadingVehicles&&<p className="text-sm text-slate-500">गाडी लोड हुँदैछ…</p>}
    {!loadingVehicles&&vehicles.length===0&&<p className="rounded-lg border bg-white p-3 text-sm text-slate-500">वास्तविक गाडी उपलब्ध भए यहाँ देखिन्छन्।</p>}
    {visibleVehicles.map(v=><article key={v.id}>
      <button type="button" aria-pressed={selectedId===v.id} onClick={()=>chooseVehicle(v.id)} className={'flex w-full items-start gap-3 rounded-xl border bg-white p-3 text-left shadow-sm transition '+(selectedId===v.id?'border-red-500 ring-1 ring-red-200':'border-slate-200 hover:border-slate-400')}>
       <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">{v.photoUrl?<img src={v.photoUrl} alt={v.vehicleType} className="h-full w-full object-cover"/>:isLoader(v)?<UserRound className="h-9 w-9"/>:<Truck className="h-9 w-9"/>}</div>
       <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-900">{v.vehicleType}</h3>{v.demo&&<span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">डेमो</span>}</div>
        <p className="truncate text-xs text-slate-500">{v.providerName||(v.demo?'नमुना दर':'RoomKhoj गाडी सेवा')}</p>
        <p className="mt-1 text-sm font-bold text-red-700">{priceLabel(v)}</p>
        {isLoader(v)&&v.loaderTeamSize&&<p className="mt-1 text-xs font-medium text-slate-600">{v.loaderTeamSize} जना कामदार</p>}
        {!v.demo&&<p className="mt-1 text-xs text-slate-500"><Star className="mr-1 inline h-3 w-3 fill-amber-400 text-amber-400"/>{Number(v.averageRating||0).toFixed(1)} · {v.reviewCount||0} समीक्षा</p>}
       </div>
       <span className="self-center text-slate-400" aria-hidden="true">›</span>
      </button>
    </article>)}
   </aside>
   <section id="shifting-detail" className="min-w-0 scroll-mt-24" aria-label="छानिएको गाडीको विवरण">
    <h2 className="mb-3 font-bold text-slate-900">{selectedVehicle&&isLoader(selectedVehicle)?'लोडरको विवरण':'गाडीको विवरण'}</h2>
    {selectedVehicle&&[selectedVehicle].map(v=><article key={v.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
     <div>
      <div className="grid grid-cols-[116px_minmax(0,1fr)] gap-4 p-3 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-5 sm:p-5">
       <div className="relative h-32 overflow-hidden rounded-xl bg-slate-100 sm:h-40">
        {v.photoUrl?<img src={v.photoUrl} alt={isLoader(v)?'लोडर सेवाप्रदायकको फोटो':v.vehicleType+' गाडी'} className="h-full w-full object-cover"/>:<div className="flex h-full w-full items-center justify-center text-slate-400">{isLoader(v)?<UserRound className="h-14 w-14"/>:<Truck className="h-10 w-10"/>}</div>}
       </div>
       <div className="min-w-0 py-1">
        <div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">{v.vehicleType}</h2>{v.demo&&<span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800">डेमो</span>}</div>
        <p className="mb-3 text-sm text-slate-600">{v.providerName||(v.demo?'नमुना सेवा':isLoader(v)?'लोडर सेवा':'RoomKhoj गाडी सेवा')}</p>
        <div className="space-y-2 text-sm">
         {isLoader(v)?<>
          <p className="flex items-center gap-2 text-slate-700"><Users className="h-4 w-4 text-slate-400"/> <b>{v.loaderTeamSize? v.loaderTeamSize+' जना कामदार':'कामदार संख्या पुष्टि गर्नुहोस्'}</b></p>
          <p className="text-lg font-bold text-red-700">{priceLabel(v)}</p>
          <p className="text-xs text-slate-500">समूहको जम्मा रकम</p>
         </>:<>
          <p className="flex items-center gap-2 text-slate-700"><Route className="h-4 w-4 text-slate-400"/> प्रति KM <b>रु. {Number(v.ratePerKm).toLocaleString()}</b></p>
          <p className="flex items-center gap-2 text-slate-700"><CheckCircle2 className="h-4 w-4 text-slate-400"/> आधार शुल्क <b>रु. {Number(v.baseFare).toLocaleString()}</b></p>
         </>}
        </div>
       </div>
      </div>
      <div className="mx-4 mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:mx-5">
       <h3 className="mb-2 font-bold text-slate-900">{v.demo?'सेवाको नमुना विवरण':'सेवा प्रदायकको भनाइ'}</h3>
       <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">{v.description||'सेवा प्रदायकले विवरण थप्नुभएको छैन।'}</p>
      </div>
     </div>
     {v.demo?<div className="border-t bg-slate-50 p-4 sm:p-5">
      <h3 className="font-bold">अनुमानित भाडा</h3>
      {isLoader(v)?(hourly(v)&&<label className="my-3 flex items-center gap-3 text-sm">कामको समय (घण्टा)<input className="w-28 rounded-lg border p-2" type="number" min="0.01" max="168" step="0.01" value={demoHours} onChange={e=>setDemoHours(e.target.value)}/></label>):<label className="my-3 flex items-center gap-3 text-sm">दूरी (KM)<input className="w-28 rounded-lg border p-2" type="number" min="0.01" max="2000" step="0.01" value={demoKm} onChange={e=>setDemoKm(e.target.value)}/></label>}
      <p className="text-2xl font-bold text-red-700">{isLoader(v)?(hourly(v)?(Number(demoHours)>0&&Number(demoHours)<=168?'रु. '+(Number(v.loaderRatePerHour)*Number(demoHours)).toLocaleString('en-US',{maximumFractionDigits:2}):'सही समय राख्नुहोस्'):'रु. '+Number(v.baseFare).toLocaleString()):(Number(demoKm)>0&&Number(demoKm)<=2000?'रु. '+(Number(v.baseFare)+Number(v.ratePerKm)*Number(demoKm)).toLocaleString('en-US',{maximumFractionDigits:2}):'सही दूरी राख्नुहोस्')}</p>
      <p className="mt-2 text-sm text-slate-500">यो डेमो हो। फोन र वास्तविक बुकिङ उपलब्ध छैन।</p>
     </div>:<div className="flex flex-wrap gap-2 border-t border-slate-100 p-4">
      <button type="button" onClick={()=>{setShowFareForm(open=>!open);setQuote(null)}} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-red-700 px-3 py-2 text-sm font-bold text-white">{showFareForm?'फारम बन्द गर्नुहोस्':'भाडा र बुकिङ'}</button>
      {token&&revealToken===token&&phoneDetails[v.id]?<a href={'tel:'+phoneDetails[v.id]} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white"><Phone className="mr-2 h-4 w-4"/>{phoneDetails[v.id]}</a>:<button type="button" disabled={!!phoneBusy} onClick={()=>revealPhone(v.id)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-800 disabled:opacity-50"><Phone className="mr-2 h-4 w-4"/>{phoneBusy===v.id?'खोल्दै…':'फोन नम्बर हेर्नुहोस्'}</button>}
      {contactError&&<p role="alert" className="basis-full text-sm text-red-700">{contactError}</p>}{!token&&!contactError&&<p className="basis-full text-xs text-slate-500">फोन हेर्न लगइन आवश्यक छ।</p>}
      <p className="basis-full text-xs text-slate-500">फोन नम्बर हेरेको रेकर्ड Admin मा सुरक्षित हुन्छ।</p>
     </div>}
     {!v.demo&&showFareForm&&<div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      <h3 className="mb-1 flex items-center gap-2 font-bold text-slate-900"><MapPin className="h-4 w-4 text-red-600"/> तपाईंको यात्रा विवरण</h3>
      <p className="mb-4 text-xs text-slate-500">तलका विवरण भरेपछि यही गाडीको अनुमानित भाडा देखिनेछ।</p>
      <div className="grid gap-3 sm:grid-cols-2">
       <label className="block text-sm font-semibold text-slate-700">कहाँबाट उठाउने?
        <input required maxLength={255} value={pickup} onChange={e=>setPickup(e.target.value)} placeholder="जस्तै: पोखरा, बगर" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal outline-none focus:border-red-400"/>
       </label>
       <label className="block text-sm font-semibold text-slate-700">कहाँ पुर्‍याउने?
        <input required maxLength={255} value={drop} onChange={e=>setDrop(e.target.value)} placeholder="जस्तै: पोखरा, लेकसाइड" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal outline-none focus:border-red-400"/>
       </label>
       {(!isLoader(v)||hourly(v))&&<label className="block text-sm font-semibold text-slate-700">{isLoader(v)?'कामको समय (घण्टा)':'दूरी (KM)'}
        <input required type="number" min="0.01" max={isLoader(v)?168:2000} step="0.01" value={km} onChange={e=>{setKm(e.target.value);setQuote(null)}} placeholder={isLoader(v)?'उदाहरण: 2':'उदाहरण: 8.5'} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"/>
       </label>}
       <label className="block text-sm font-semibold text-slate-700">तपाईंको फोन नम्बर
        <span className="relative mt-1.5 block"><Phone className="absolute left-3 top-3.5 h-4 w-4 text-slate-400"/><input required maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full rounded-xl border border-slate-300 bg-white p-3 pl-10 font-normal outline-none focus:border-red-400"/></span>
       </label>
       <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">सामान तथा थप जानकारी (वैकल्पिक)
        <span className="relative mt-1.5 block"><Package className="absolute left-3 top-3.5 h-4 w-4 text-slate-400"/><textarea maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="जस्तै: १ वटा बेड, २ वटा दराज, तेस्रो तला आदि" className="min-h-20 w-full rounded-xl border border-slate-300 bg-white p-3 pl-10 font-normal outline-none focus:border-red-400"/></span>
       </label>
      </div>
      <button type="button" disabled={busy||((!isLoader(v)||hourly(v))&&(!km||Number(km)<=0))} onClick={calculate} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 p-3 font-bold text-white disabled:opacity-50"><Calculator className="h-4 w-4"/>{busy?'कृपया पर्खनुहोस्…':'अनुमानित भाडा हिसाब गर्नुहोस्'}</button>
      {quote&&quote.vehicleId===v.id&&(isLoader(v)?(!hourly(v)||Number(quote.durationHours)===Number(km)):Number(quote.distanceKm)===Number(km))&&<div className="mt-4 rounded-xl border border-red-100 bg-white p-4">
       <h4 className="mb-3 font-bold text-slate-900">तपाईंले छानेको विवरण</h4>
       <div className="grid gap-2 text-sm sm:grid-cols-2">
        <p className="text-slate-600">गाडी <b className="block text-slate-900">{v.vehicleType}</b></p>
        <p className="text-slate-600">रुट <b className="block text-slate-900">{pickup} → {drop}</b></p>
        <p className="text-slate-600">{isLoader(v)?'कामदार / समय':'दूरी'} <b className="block text-slate-900">{isLoader(v)?(v.loaderTeamSize?v.loaderTeamSize+' जना':'समूह')+(hourly(v)?' · '+quote.durationHours+' घण्टा':' · निश्चित') : quote.distanceKm+' KM'}</b></p>
        <p className="text-slate-600">सामान/थप जानकारी <b className="block whitespace-pre-wrap text-slate-900">{notes.trim()||'उल्लेख गरिएको छैन'}</b></p>
       </div>
       <div className="mt-4 rounded-xl bg-red-50 p-4"><p className="text-sm text-slate-600">{isLoader(v)?(hourly(v)?quote.durationHours+' घण्टा × रु. '+quote.loaderRatePerHour:'समूहको निश्चित भाडा'):quote.distanceKm+' KM × रु. '+quote.ratePerKm+' + आधार शुल्क रु. '+quote.baseFare}</p><p className="my-1 text-2xl font-black text-red-700">अनुमानित भाडा: रु. {Number(quote.estimatedFare).toLocaleString()}</p><p className="mb-3 text-xs text-slate-500">यो अनुमानित भाडा हो। अन्तिम रकम चालक/प्रशासनले पुष्टि गर्नेछ।</p>{!validPhone&&<p className="mb-2 text-sm text-red-700">बुकिङका लागि ७ देखि १५ अंकको फोन नम्बर राख्नुहोस्।</p>}<button type="button" disabled={busy||!pickup.trim()||!drop.trim()||!validPhone} onClick={book} className="w-full rounded-xl bg-red-700 p-3 font-bold text-white disabled:opacity-50">बुकिङ अनुरोध पठाउनुहोस्</button></div>
      </div>}
     </div>}

     {!v.demo&&<div className="border-t border-slate-100 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
       <div className="flex items-center gap-2 text-sm text-slate-600"><Eye className="h-4 w-4"/>{v.phoneViewCount||0} पटक फोन नम्बर हेरियो <span className="ml-2"><Star className="mr-1 inline h-4 w-4 fill-amber-400 text-amber-400"/>{Number(v.averageRating||0).toFixed(1)} ({v.reviewCount||0} समीक्षा)</span></div>
       
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-[130px_minmax(0,1fr)_auto] sm:items-end">
       <div className="text-xs font-semibold text-slate-600">रेटिङ दिनुहोस्
        <div className="mt-2 flex items-center gap-1" role="group" aria-label="१ देखि ५ स्टार रेटिङ">{[1,2,3,4,5].map(star=><button key={star} type="button" onClick={()=>setReviewDrafts(old=>({...old,[v.id]:{rating:star,comment:old[v.id]?.comment||''}}))} aria-label={star+' स्टार'} aria-pressed={(reviewDrafts[v.id]?.rating||5)===star} className="rounded p-0.5 focus:outline-none focus:ring-2 focus:ring-amber-400"><Star className={'h-7 w-7 '+(star<=(reviewDrafts[v.id]?.rating||5)?'fill-amber-400 text-amber-400':'text-slate-300')}/></button>)}</div>
       </div>
       <label className="text-xs font-semibold text-slate-600">समीक्षा<input maxLength={1000} value={reviewDrafts[v.id]?.comment||''} onChange={e=>setReviewDrafts(old=>({...old,[v.id]:{rating:old[v.id]?.rating||5,comment:e.target.value}}))} placeholder="आफ्नो अनुभव लेख्नुहोस्" className="mt-1 w-full rounded-lg border bg-white p-2.5 text-sm font-normal"/></label>
       <button type="button" disabled={reviewBusy===v.id||!(reviewDrafts[v.id]?.comment||'').trim()} onClick={()=>submitReview(v.id)} className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-40">{reviewBusy===v.id?'पठाउँदै…':'समीक्षा पठाउनुहोस्'}</button>
      </div>
      <p className="mt-3 text-xs font-bold text-slate-700">प्रयोगकर्ताहरूको समीक्षा ({(reviews[v.id]||[]).length})</p>
      {(reviews[v.id]||[]).map(r=><div key={r.id} className="mt-2 rounded-lg border border-slate-100 p-3"><div className="flex justify-between text-sm"><b>{r.reviewerName||'RoomKhoj प्रयोगकर्ता'}</b><span className="text-amber-500">{'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}</span></div><p className="mt-1 text-sm text-slate-600">{r.comment}</p></div>)}
     </div>}
    </article>)}
   </section>
  </div>
 </main>
}
