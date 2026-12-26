'use client';
import { useEffect, useState } from 'react';
import { Truck, Calculator, MapPin, Phone, Package, Star, Eye, UserRound, Plus, ImagePlus } from 'lucide-react';
import useTokenStore from '@/store';
import { privateApi } from '@/http/api/privateApi';

type Vehicle={id:string;vehicleType:string;vehicleCategory?:string|null;location?:string|null;registrationNumber?:string|null;capacityKg?:number|null;photoUrl?:string|null;providerName?:string|null;ratePerKm:number;baseFare:number;description?:string|null;phoneViewCount?:number;averageRating?:number;reviewCount?:number;loaderTeamSize?:number|null;loaderRatePerHour?:number|null;demo?:boolean};
type Quote={vehicleId:string;distanceKm:number;ratePerKm:number;baseFare:number;estimatedFare:number;durationHours?:number|null;loaderTeamSize?:number|null;loaderRatePerHour?:number|null};
type Review={id:string;reviewerName:string;rating:number;comment:string;createdAt:string};

const isLoader=(v:{vehicleType:string})=>/loader|लोडर/i.test(v.vehicleType);
const hourly=(v:Vehicle)=>isLoader(v)&&Number(v.loaderRatePerHour||0)>0;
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
 const [contactErrorId,setContactErrorId]=useState('');
 const [loadingVehicles,setLoadingVehicles]=useState(true);
 const [vehicles,setVehicles]=useState<Vehicle[]>([]);
 const [vehicleCategory,setVehicleCategory]=useState<'all'|'loader'>('all');
 const [vehicleId,setVehicleId]=useState('');
 const actualVehicles=vehicles.filter(v=>vehicleCategory==='all'||isLoader(v));
 const visibleVehicles=actualVehicles.length||loadingVehicles?actualVehicles:DEMO_VEHICLES.filter(v=>vehicleCategory==='all'||isLoader(v));
 const selectedVehicle=visibleVehicles.find(v=>v.id===vehicleId)||visibleVehicles[0];
 const selectedId=selectedVehicle?.id||'';
 const [showFareForm,setShowFareForm]=useState(false);
 const [showReviews,setShowReviews]=useState(false);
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
 const [vehicleForm,setVehicleForm]=useState({vehicleType:'',vehicleCategory:'Mini truck',location:'',registrationNumber:'',capacityKg:'',providerName:'',phone:'',ratePerKm:'0',baseFare:'0',description:'',loaderTeamSize:'1',loaderRatePerHour:''});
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

 function openPanel(id:string,panel:'fare'|'reviews'){
  const same=selectedId===id;
  setVehicleId(id);setShowFareForm(panel==='fare'&&!(same&&showFareForm));setShowReviews(panel==='reviews'&&!(same&&showReviews));
  if(!same||panel==='fare'){setQuote(null);setKm('');}
 }
 function chooseCategory(category:'all'|'loader'){
  setContactError('');setContactErrorId('');setVehicleCategory(category);setVehicleId('');setQuote(null);setShowFareForm(false);setShowReviews(false);
 }

 async function submitVehicle(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage('');
  try{
   const data=new FormData();
   const listing=addKind==='loader'?{...vehicleForm,vehicleType:'लोडर',vehicleCategory:'',registrationNumber:'',capacityKg:'',ratePerKm:'0',baseFare:loaderPricing==='hourly'?'0':vehicleForm.baseFare,loaderRatePerHour:loaderPricing==='fixed'?'0':vehicleForm.loaderRatePerHour}:{...vehicleForm,loaderTeamSize:'',loaderRatePerHour:''};
   Object.entries(listing).forEach(([key,value])=>data.append(key,value));
   if(vehiclePhoto)data.append('photo',vehiclePhoto);
   await privateApi.post('/room-shifting/vehicles/upload',data);
   setMessage('तपाईंको गाडी विवरण प्राप्त भयो। Admin ले जाँचेर स्वीकृत गरेपछि सूचीमा देखिनेछ।');
   setVehicleForm({vehicleType:'',vehicleCategory:'Mini truck',location:'',registrationNumber:'',capacityKg:'',providerName:'',phone:'',ratePerKm:'0',baseFare:'0',description:'',loaderTeamSize:'1',loaderRatePerHour:''});setVehiclePhoto(null);setShowAddVehicle(false);
  }catch(error:any){setMessage(error?.response?.data?.message||'गाडी थप्न सकिएन। कृपया लगइन गरेर फेरि प्रयास गर्नुहोस्।')}
  finally{setBusy(false)}
 }


 async function revealPhone(id:string){
  setContactErrorId(id);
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

 return <main className="mx-auto max-w-4xl p-3 pb-24 sm:p-5"><div className="overflow-hidden rounded-2xl border border-[#dee6e1] bg-[#f4f7f5] shadow-sm">
  <header className="flex items-center justify-between border-b border-[#dee6e1] bg-white px-4 py-3"><div className="flex items-center gap-2 text-xl font-bold tracking-tight text-[#15231f]"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#116e48] text-white"><Truck className="h-5 w-5"/></span>RoomKhoj.</div><span className="text-xs font-semibold text-[#65736e] sm:text-sm">Room Shifting</span></header>
  <div className="p-3 sm:p-5">
  <div className="mb-4 flex items-center justify-between gap-3"><div><h1 className="text-xl font-bold tracking-tight text-[#15231f] sm:text-2xl">{vehicleCategory==='loader'?'Loaders':'Vehicles'}</h1><p className="mt-1 text-xs text-[#65736e]">{loadingVehicles?'Loading…':actualVehicles.length+' available'}</p></div>
   <button type="button" aria-expanded={showAddVehicle} aria-controls="shifting-listing-form" onClick={()=>{if(!showAddVehicle)setAddKind(vehicleCategory==='loader'?'loader':'vehicle');setShowAddVehicle(v=>!v)}} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#116e48] px-3 py-2 text-sm font-bold text-white"><Plus className="h-4 w-4"/>{showAddVehicle?'Close form':'Add vehicle'}</button>
  </div>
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
  <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1"><button type="button" onClick={()=>chooseCategory('all')} className={'rounded-lg px-2 py-1.5 text-xs font-bold '+(vehicleCategory==='all'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>सबै गाडी</button><button type="button" onClick={()=>chooseCategory('loader')} className={'rounded-lg px-2 py-1.5 text-xs font-bold '+(vehicleCategory==='loader'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>लोडर सूची</button></div>
  {showAddVehicle&&<form id="shifting-listing-form" onSubmit={submitVehicle} className="mb-5 grid gap-3 rounded-2xl border border-[#dee6e1] bg-white p-4 shadow-sm sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="font-bold text-slate-900">आफ्नो सेवा दर्ता गर्नुहोस्</h2><p className="text-xs text-slate-500">लोडर वा अन्य गाडीको विवरण पठाउनुहोस्। Admin ले जाँचेर स्वीकृत गरेपछि सम्बन्धित सूचीमा देखिनेछ।</p></div>
   <div className="grid gap-4 sm:col-span-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
    <label className="min-w-0 text-sm font-semibold">{addKind==='loader'?'Loader photo':'Vehicle photo'} (optional)
     <div className="relative mt-1 grid h-40 place-items-center overflow-hidden rounded-lg border border-dashed border-[#dee6e1] bg-[#f4f7f5] text-[#65736e]">{photoPreview?<img src={photoPreview} alt="Selected photo" className="h-full w-full object-contain"/>:<span className="flex flex-col items-center gap-2 text-xs"><ImagePlus className="h-7 w-7"/>Choose a photo</span>}</div>
     <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setVehiclePhoto(e.target.files?.[0]||null)} className="mt-2 block w-full min-w-0 rounded-lg border p-2 text-xs"/>
    </label>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
   <label className="text-sm font-semibold">सेवाको प्रकार<select value={addKind} onChange={e=>setAddKind(e.target.value as 'vehicle'|'loader')} className="mt-1 w-full rounded-xl border bg-white p-3 font-normal"><option value="vehicle">गाडी</option><option value="loader">लोडर (कामदार)</option></select></label>
   {addKind==='vehicle'&&<label className="text-sm font-semibold">Vehicle name<input required maxLength={120} value={vehicleForm.vehicleType} onChange={e=>setVehicleForm(v=>({...v,vehicleType:e.target.value}))} placeholder="Pickup / Mini Truck" className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>}
   {addKind==='vehicle'&&<>
    <label className="text-sm font-semibold">Vehicle type<select value={vehicleForm.vehicleCategory} onChange={e=>setVehicleForm(v=>({...v,vehicleCategory:e.target.value}))} className="mt-1 w-full rounded-lg border bg-white p-3 font-normal">{['Mini truck','Pickup','Van','Truck','Other'].map(type=><option key={type}>{type}</option>)}</select></label>
    <label className="text-sm font-semibold">Vehicle number (optional)<input maxLength={60} value={vehicleForm.registrationNumber} onChange={e=>setVehicleForm(v=>({...v,registrationNumber:e.target.value}))} className="mt-1 w-full rounded-lg border p-3 font-normal"/></label>
    <label className="text-sm font-semibold">Capacity (kg)<input type="number" min="1" max="100000" step="1" value={vehicleForm.capacityKg} onChange={e=>setVehicleForm(v=>({...v,capacityKg:e.target.value}))} className="mt-1 w-full rounded-lg border p-3 font-normal"/></label>
   </>}
   <label className="text-sm font-semibold">Location<input maxLength={160} value={vehicleForm.location} onChange={e=>setVehicleForm(v=>({...v,location:e.target.value}))} placeholder="Pokhara" className="mt-1 w-full rounded-lg border p-3 font-normal"/></label>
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
      </div></div>
   <label className="text-sm font-semibold sm:col-span-2">आफ्नो भनाइ (वैकल्पिक)<textarea rows={4} maxLength={3000} value={vehicleForm.description} onChange={e=>setVehicleForm(v=>({...v,description:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder={addKind==='loader'?'जस्तै: हामी २ जना छौं, सामान चढाउँछौं र झार्छौं।':'गाडीको क्षमता र आफ्नो भनाइ'}/></label>
   <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="flex-1 rounded-xl bg-[#116e48] p-3 font-bold text-white disabled:opacity-50">{busy?'पठाउँदै…':'Save vehicle'}</button><button type="button" onClick={()=>setShowAddVehicle(false)} className="rounded-xl border px-4 py-3 text-sm">बन्द</button></div>
  </form>}
  {loadingVehicles&&<p className="text-sm text-[#65736e]">Loading vehicles…</p>}
    {!loadingVehicles&&actualVehicles.length===0&&<p className="mb-3 text-xs text-[#65736e]">अहिले वास्तविक सेवा सूचीमा छैन। तल नमुना विवरण छन्।</p>}
    <section className="space-y-3" aria-label="Vehicle listings">
     {visibleVehicles.map(v=><article key={v.id} className="overflow-hidden rounded-xl border border-[#dee6e1] bg-white text-[#15231f]">
      <div className="grid grid-cols-[40%_minmax(0,1fr)] sm:grid-cols-[43%_minmax(0,1fr)]">
       <div className="relative grid min-h-[210px] place-items-center overflow-hidden bg-[#f4f6f5] sm:min-h-[235px]">
        {v.photoUrl?<img src={v.photoUrl} alt={v.vehicleType} className="absolute inset-0 h-full w-full object-contain" loading="lazy"/>:<div className="flex flex-col items-center gap-2 text-[#8b9890]">{isLoader(v)?<UserRound className="h-10 w-10"/>:<Truck className="h-10 w-10"/>}<span className="text-xs">No photo</span></div>}
        <span className={'absolute left-2 top-2 flex items-center gap-1.5 rounded-md bg-white px-2 py-1 text-[10px] font-semibold shadow-sm sm:text-xs '+(v.demo?'text-amber-700':'text-[#126a45]')}><span className={'h-2 w-2 rounded-full '+(v.demo?'bg-amber-500':'bg-[#21975f]')}/>{v.demo?'Demo':'Available'}</span>
       </div>
       <div className="min-w-0 p-3 sm:p-4">
        <p className="text-[10px] font-bold uppercase tracking-wide text-[#126a45] sm:text-xs">{isLoader(v)?'Loader':v.vehicleCategory||'Vehicle'}</p>
        <h2 className="mt-1 break-words text-base font-bold tracking-tight sm:text-xl">{v.vehicleType}</h2>
        {v.location&&<p className="mt-1 flex items-center gap-1 break-words text-xs text-[#65736e]"><MapPin className="h-3.5 w-3.5 shrink-0"/>{v.location}</p>}
        <div className="my-3 grid grid-cols-2 gap-2 text-xs">
         {isLoader(v)?<div><span className="block text-[10px] text-[#65736e]">Team size</span><strong>{v.loaderTeamSize?v.loaderTeamSize+' people':'On request'}</strong></div>:<>
          <div><span className="block text-[10px] text-[#65736e]">Capacity</span><strong>{v.capacityKg?v.capacityKg+' kg':'On request'}</strong></div>
          <div><span className="block text-[10px] text-[#65736e]">Vehicle no.</span><strong className="break-words">{v.registrationNumber||'On request'}</strong></div></>}
         <div><span className="block text-[10px] text-[#65736e]">{isLoader(v)?'Provider':'Driver / provider'}</span><strong className="break-words">{v.providerName||'On request'}</strong></div>
         {!isLoader(v)&&Number(v.ratePerKm)>0&&<div><span className="block text-[10px] text-[#65736e]">Rate / KM</span><strong>Rs. {Number(v.ratePerKm).toLocaleString('en-IN')}</strong></div>}
        </div>
        {v.description&&<p className="mb-3 whitespace-pre-wrap break-words text-xs leading-relaxed text-[#65736e]">{v.description}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#dee6e1] pt-3">
         <div className="min-w-0"><p className="text-[10px] text-[#65736e]">{hourly(v)?'Per hour / team':Number(v.baseFare)>0?'Starting from':'Rate / KM'}</p><p className="break-words text-base font-bold tracking-tight text-[#126a45] sm:text-lg">Rs. {Number(hourly(v)?v.loaderRatePerHour:(Number(v.baseFare)>0?v.baseFare:v.ratePerKm)).toLocaleString('en-IN')}</p></div>
         {!v.demo&&(token&&revealToken===token&&phoneDetails[v.id]?<a href={'tel:'+phoneDetails[v.id]} className="inline-flex min-h-10 max-w-full items-center gap-1 rounded-lg bg-[#e7f5ec] px-2 py-2 text-xs font-semibold text-[#126a45]"><Phone className="h-3.5 w-3.5 shrink-0"/><span className="break-all">{phoneDetails[v.id]}</span></a>:<button type="button" disabled={!!phoneBusy} onClick={()=>revealPhone(v.id)} className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-[#e7f5ec] px-2 py-2 text-xs font-semibold text-[#126a45] disabled:opacity-50"><Phone className="h-3.5 w-3.5"/>{phoneBusy===v.id?'Opening…':'Show number'}</button>)}
        </div>
        {contactError&&contactErrorId===v.id&&<p role="alert" className="mt-2 text-xs text-red-700">{contactError}</p>}
       </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-[#dee6e1] px-3 py-3 sm:px-4">
       <button type="button" aria-expanded={selectedId===v.id&&showFareForm} onClick={()=>openPanel(v.id,'fare')} className="min-h-10 rounded-lg bg-[#116e48] px-3 text-xs font-semibold text-white">{selectedId===v.id&&showFareForm?'Close':v.demo?'Estimate fare':'Fare & booking'}</button>
       {!v.demo&&<button type="button" aria-expanded={selectedId===v.id&&showReviews} onClick={()=>openPanel(v.id,'reviews')} className="min-h-10 rounded-lg border border-[#dee6e1] px-3 text-xs font-semibold"><Star className="mr-1 inline h-3.5 w-3.5 text-amber-500"/>{Number(v.averageRating||0).toFixed(1)} ({v.reviewCount||0})</button>}
       {!v.demo&&<span className="ml-auto text-xs text-[#65736e]"><Eye className="mr-1 inline h-3.5 w-3.5"/>{v.phoneViewCount||0} views</span>}
      </div>
      {v.demo&&selectedId===v.id&&showFareForm&&<div className="border-t bg-slate-50 p-4 sm:p-5">
      <h3 className="font-bold">अनुमानित भाडा</h3>
      {isLoader(v)?(hourly(v)&&<label className="my-3 flex items-center gap-3 text-sm">कामको समय (घण्टा)<input className="w-28 rounded-lg border p-2" type="number" min="0.01" max="168" step="0.01" value={demoHours} onChange={e=>setDemoHours(e.target.value)}/></label>):<label className="my-3 flex items-center gap-3 text-sm">दूरी (KM)<input className="w-28 rounded-lg border p-2" type="number" min="0.01" max="2000" step="0.01" value={demoKm} onChange={e=>setDemoKm(e.target.value)}/></label>}
      <p className="text-2xl font-bold text-red-700">{isLoader(v)?(hourly(v)?(Number(demoHours)>0&&Number(demoHours)<=168?'रु. '+(Number(v.loaderRatePerHour)*Number(demoHours)).toLocaleString('en-US',{maximumFractionDigits:2}):'सही समय राख्नुहोस्'):'रु. '+Number(v.baseFare).toLocaleString()):(Number(demoKm)>0&&Number(demoKm)<=2000?'रु. '+(Number(v.baseFare)+Number(v.ratePerKm)*Number(demoKm)).toLocaleString('en-US',{maximumFractionDigits:2}):'सही दूरी राख्नुहोस्')}</p>
      <p className="mt-2 text-sm text-slate-500">यो डेमो हो। फोन र वास्तविक बुकिङ उपलब्ध छैन।</p>
     </div>}
     {!v.demo&&selectedId===v.id&&showFareForm&&<div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      <h3 className="mb-1 flex items-center gap-2 font-bold text-slate-900"><MapPin className="h-4 w-4 text-[#126a45]"/> तपाईंको यात्रा विवरण</h3>
      <p className="mb-4 text-xs text-slate-500">तलका विवरण भरेपछि यही गाडीको अनुमानित भाडा देखिनेछ।</p>
      <div className="grid gap-3 sm:grid-cols-2">
       <label className="block text-sm font-semibold text-slate-700">कहाँबाट उठाउने?
        <input required maxLength={255} value={pickup} onChange={e=>setPickup(e.target.value)} placeholder="जस्तै: पोखरा, बगर" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal outline-none focus:border-[#126a45]"/>
       </label>
       <label className="block text-sm font-semibold text-slate-700">कहाँ पुर्‍याउने?
        <input required maxLength={255} value={drop} onChange={e=>setDrop(e.target.value)} placeholder="जस्तै: पोखरा, लेकसाइड" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal outline-none focus:border-[#126a45]"/>
       </label>
       {(!isLoader(v)||hourly(v))&&<label className="block text-sm font-semibold text-slate-700">{isLoader(v)?'कामको समय (घण्टा)':'दूरी (KM)'}
        <input required type="number" min="0.01" max={isLoader(v)?168:2000} step="0.01" value={km} onChange={e=>{setKm(e.target.value);setQuote(null)}} placeholder={isLoader(v)?'उदाहरण: 2':'उदाहरण: 8.5'} className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal"/>
       </label>}
       <label className="block text-sm font-semibold text-slate-700">तपाईंको फोन नम्बर
        <span className="relative mt-1.5 block"><Phone className="absolute left-3 top-3.5 h-4 w-4 text-slate-400"/><input required maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full rounded-xl border border-slate-300 bg-white p-3 pl-10 font-normal outline-none focus:border-[#126a45]"/></span>
       </label>
       <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">सामान तथा थप जानकारी (वैकल्पिक)
        <span className="relative mt-1.5 block"><Package className="absolute left-3 top-3.5 h-4 w-4 text-slate-400"/><textarea maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="जस्तै: १ वटा बेड, २ वटा दराज, तेस्रो तला आदि" className="min-h-20 w-full rounded-xl border border-slate-300 bg-white p-3 pl-10 font-normal outline-none focus:border-[#126a45]"/></span>
       </label>
      </div>
      <button type="button" disabled={busy||((!isLoader(v)||hourly(v))&&(!km||Number(km)<=0))} onClick={calculate} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 p-3 font-bold text-white disabled:opacity-50"><Calculator className="h-4 w-4"/>{busy?'कृपया पर्खनुहोस्…':'अनुमानित भाडा हिसाब गर्नुहोस्'}</button>
      {quote&&quote.vehicleId===v.id&&(isLoader(v)?(!hourly(v)||Number(quote.durationHours)===Number(km)):Number(quote.distanceKm)===Number(km))&&<div className="mt-4 rounded-xl border border-[#dee6e1] bg-white p-4">
       <h4 className="mb-3 font-bold text-slate-900">तपाईंले छानेको विवरण</h4>
       <div className="grid gap-2 text-sm sm:grid-cols-2">
        <p className="text-slate-600">गाडी <b className="block text-slate-900">{v.vehicleType}</b></p>
        <p className="text-slate-600">रुट <b className="block text-slate-900">{pickup} → {drop}</b></p>
        <p className="text-slate-600">{isLoader(v)?'कामदार / समय':'दूरी'} <b className="block text-slate-900">{isLoader(v)?(v.loaderTeamSize?v.loaderTeamSize+' जना':'समूह')+(hourly(v)?' · '+quote.durationHours+' घण्टा':' · निश्चित') : quote.distanceKm+' KM'}</b></p>
        <p className="text-slate-600">सामान/थप जानकारी <b className="block whitespace-pre-wrap text-slate-900">{notes.trim()||'उल्लेख गरिएको छैन'}</b></p>
       </div>
       <div className="mt-4 rounded-xl bg-[#e7f5ec] p-4"><p className="text-sm text-slate-600">{isLoader(v)?(hourly(v)?quote.durationHours+' घण्टा × रु. '+quote.loaderRatePerHour:'समूहको निश्चित भाडा'):quote.distanceKm+' KM × रु. '+quote.ratePerKm+' + आधार शुल्क रु. '+quote.baseFare}</p><p className="my-1 text-2xl font-black text-red-700">अनुमानित भाडा: रु. {Number(quote.estimatedFare).toLocaleString()}</p><p className="mb-3 text-xs text-slate-500">यो अनुमानित भाडा हो। अन्तिम रकम चालक/प्रशासनले पुष्टि गर्नेछ।</p>{!validPhone&&<p className="mb-2 text-sm text-red-700">बुकिङका लागि ७ देखि १५ अंकको फोन नम्बर राख्नुहोस्।</p>}<button type="button" disabled={busy||!pickup.trim()||!drop.trim()||!validPhone} onClick={book} className="w-full rounded-xl bg-[#116e48] p-3 font-bold text-white disabled:opacity-50">बुकिङ अनुरोध पठाउनुहोस्</button></div>
      </div>}
     </div>}

     {!v.demo&&selectedId===v.id&&showReviews&&<div className="border-t border-slate-100 px-4 py-4 sm:px-5">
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
  </div></div>
 </main>
}
