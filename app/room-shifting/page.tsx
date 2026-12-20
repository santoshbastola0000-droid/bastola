'use client';
import { useEffect, useState } from 'react';
import { Truck, Calculator, MapPin, Route, Phone, Package, CheckCircle2, Star, Eye } from 'lucide-react';
import { privateApi } from '@/http/api/privateApi';
import TemporaryVideos from './temporary-videos';

type Vehicle={id:string;vehicleType:string;photoUrl?:string|null;providerName?:string|null;ratePerKm:number;baseFare:number;description?:string|null;phoneViewCount?:number;averageRating?:number;reviewCount?:number};
type Quote={vehicleId:string;distanceKm:number;ratePerKm:number;baseFare:number;estimatedFare:number};
type Review={id:string;reviewerName:string;rating:number;comment:string;createdAt:string};

export default function RoomShiftingPage(){
 const [activeSection,setActiveSection]=useState<'vehicles'|'temporary'>('vehicles');
 const [vehicles,setVehicles]=useState<Vehicle[]>([]);
 const [vehicleCategory,setVehicleCategory]=useState<'all'|'loader'>('all');
 const [vehicleId,setVehicleId]=useState('');
 const [showFareForm,setShowFareForm]=useState(false);
 const [phoneDetails,setPhoneDetails]=useState<Record<string,string>>({});
 const [reviews,setReviews]=useState<Record<string,Review[]>>({});
 const [reviewDrafts,setReviewDrafts]=useState<Record<string,{rating:number;comment:string}>>({});
 const [reviewBusy,setReviewBusy]=useState('');
 const [pickup,setPickup]=useState('');
 const [drop,setDrop]=useState('');
 const [demoKm,setDemoKm]=useState('5');
 const [km,setKm]=useState('');
 const [phone,setPhone]=useState('');
 const [notes,setNotes]=useState('');
 const [quote,setQuote]=useState<Quote|null>(null);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [showAddVehicle,setShowAddVehicle]=useState(false);
 const [vehicleForm,setVehicleForm]=useState({vehicleType:'',providerName:'',phone:'',ratePerKm:'',baseFare:'0',description:''});
 const [vehiclePhoto,setVehiclePhoto]=useState<File|null>(null);

 useEffect(()=>{
  let active=true;
  privateApi.get('/room-shifting/vehicles')
   .then(({data})=>{const rows=Array.isArray(data)?data:Array.isArray(data?.data)?data.data:[];if(active){setVehicles(rows);if(rows[0])setVehicleId(rows[0].id);rows.forEach((v:Vehicle)=>privateApi.get('/room-shifting/vehicles/'+v.id+'/reviews').then(({data})=>{const list=Array.isArray(data)?data:Array.isArray(data?.data)?data.data:[];if(active)setReviews(old=>({...old,[v.id]:list}))}).catch(()=>{}))}})
   .catch(()=>{if(active)setMessage('गाडीको विवरण लोड हुन सकेन। पछि फेरि प्रयास गर्नुहोस्।')});
  return()=>{active=false};
 },[]);

 async function submitVehicle(e:React.FormEvent){
  e.preventDefault();setBusy(true);setMessage('');
  try{
   const data=new FormData();
   Object.entries(vehicleForm).forEach(([key,value])=>data.append(key,value));
   if(vehiclePhoto)data.append('photo',vehiclePhoto);
   await privateApi.post('/room-shifting/vehicles/upload',data);
   setMessage('तपाईंको गाडी विवरण प्राप्त भयो। Admin ले जाँचेर स्वीकृत गरेपछि सूचीमा देखिनेछ।');
   setVehicleForm({vehicleType:'',providerName:'',phone:'',ratePerKm:'',baseFare:'0',description:''});setVehiclePhoto(null);setShowAddVehicle(false);
  }catch(error:any){setMessage(error?.response?.data?.message||'गाडी थप्न सकिएन। कृपया लगइन गरेर फेरि प्रयास गर्नुहोस्।')}
  finally{setBusy(false)}
 }


 async function revealPhone(id:string){
  try{const response=await privateApi.post('/room-shifting/vehicles/'+id+'/phone');const data=response.data?.data??response.data;setPhoneDetails(old=>({...old,[id]:data.phone}));setVehicles(old=>old.map(v=>v.id===id?{...v,phoneViewCount:data.phoneViewCount}:v));}
  catch(error:any){setMessage(error?.response?.data?.message||'फोन नम्बर देखाउन सकिएन।')}
 }
 async function loadReviews(id:string){
  try{const response=await privateApi.get('/room-shifting/vehicles/'+id+'/reviews');const data=response.data?.data??response.data;setReviews(old=>({...old,[id]:Array.isArray(data)?data:[]}));}
  catch{}
 }
 async function submitReview(id:string){
  const draft=reviewDrafts[id]||{rating:5,comment:''};if(!draft.comment.trim())return;
  setReviewBusy(id);
  try{const response=await privateApi.post('/room-shifting/vehicles/'+id+'/reviews',draft);const item=response.data?.data??response.data;setReviews(old=>({...old,[id]:[item,...(old[id]||[])]}));setReviewDrafts(old=>({...old,[id]:{rating:5,comment:''}}));}
  catch(error:any){setMessage(error?.response?.data?.message||'समीक्षा पठाउन सकिएन। लगइन गरेर प्रयास गर्नुहोस्।')}
  finally{setReviewBusy('')}
 }

 async function calculate(){
  if(!vehicleId||!km||Number(km)<=0)return;
  setBusy(true);
  try{
   const {data}=await privateApi.get('/room-shifting/quote',{params:{vehicleId,distanceKm:Number(km)}});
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
  if(!quote||!pickup.trim()||!drop.trim()||!validPhone)return;
  setBusy(true);
  try{
   await privateApi.post('/room-shifting/bookings',{vehicleId,estimatedFare:quote.estimatedFare,pickupLocation:pickup.trim(),dropLocation:drop.trim(),distanceKm:Number(km),customerPhone:phone.trim(),notes:notes.trim()});
   void refreshHistory();
   setMessage('बुकिङ अनुरोध पठाइयो। RoomKhoj ले तपाईंलाई सम्पर्क गर्नेछ।');
   setQuote(null);setPickup('');setDrop('');setKm('');setPhone('');setNotes('');
  }catch(error:any){setMessage(error?.response?.data?.message||'बुकिङ पठाउन सकिएन। लगइन गरेर फेरि प्रयास गर्नुहोस्।')}
  finally{setBusy(false)}
 }

 return <main className="mx-auto max-w-4xl p-4 pb-24">
  <header className="mb-6 flex items-center gap-3"><span className="rounded-2xl bg-red-50 p-3 text-red-700"><Truck className="h-7 w-7"/></span><div><h1 className="text-2xl font-black text-slate-900">Room Shifting</h1><p className="text-sm text-slate-600">गाडी छान्नुहोस्, यात्रा विवरण राख्नुहोस् र अनुमानित भाडा हेर्नुहोस्।</p></div></header>
  <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
   <button type="button" onClick={()=>setActiveSection('vehicles')} className={'rounded-lg px-3 py-2 text-sm font-bold '+(activeSection==='vehicles'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>गाडी सूची</button>
   <button type="button" onClick={()=>setActiveSection('temporary')} className={'rounded-lg px-3 py-2 text-sm font-bold '+(activeSection==='temporary'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>Temporary</button>
  </div>
  {activeSection==='vehicles'&&<>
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
  <div className="mb-4 flex justify-end"><button type="button" onClick={()=>setShowAddVehicle(v=>!v)} className="rounded-full border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-red-700 shadow-sm hover:bg-red-50">＋ {vehicleCategory==='loader'?'लोडर थप्नुहोस्':'आफ्नो गाडी थप्नुहोस्'}</button></div>
  <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1"><button type="button" onClick={()=>setVehicleCategory('all')} className={'rounded-lg px-2 py-1.5 text-xs font-bold '+(vehicleCategory==='all'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>सबै गाडी</button><button type="button" onClick={()=>setVehicleCategory('loader')} className={'rounded-lg px-2 py-1.5 text-xs font-bold '+(vehicleCategory==='loader'?'bg-white text-red-700 shadow-sm':'text-slate-600')}>लोडर सूची</button></div>
  {showAddVehicle&&<form onSubmit={submitVehicle} className="mb-5 grid gap-3 rounded-2xl border border-red-100 bg-white p-4 shadow-sm sm:grid-cols-2"><div className="sm:col-span-2"><h2 className="font-bold text-slate-900">आफ्नो गाडी दर्ता गर्नुहोस्</h2><p className="text-xs text-slate-500">लोडर वा अन्य गाडीको विवरण पठाउनुहोस्। Admin ले जाँचेर स्वीकृत गरेपछि सम्बन्धित सूचीमा देखिनेछ।</p></div>
   <label className="text-sm font-semibold">गाडीको प्रकार<input required maxLength={120} value={vehicleForm.vehicleType} onChange={e=>setVehicleForm(v=>({...v,vehicleType:e.target.value}))} placeholder="Loader / लोडर / Pickup / Mini Truck" className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold">गाडीधनी/सेवा प्रदायक<input value={vehicleForm.providerName} onChange={e=>setVehicleForm(v=>({...v,providerName:e.target.value}))} placeholder="नाम" className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold">फोन नम्बर<input required value={vehicleForm.phone} onChange={e=>setVehicleForm(v=>({...v,phone:e.target.value}))} placeholder="98XXXXXXXX" className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold">प्रति KM भाडा (निश्चित भाडा भए ० राखेर आधार शुल्क भर्नुहोस्)<input required type="number" min="0" step="0.01" value={vehicleForm.ratePerKm} onChange={e=>setVehicleForm(v=>({...v,ratePerKm:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold">आधार शुल्क (रु.)<input type="number" min="0" step="0.01" value={vehicleForm.baseFare} onChange={e=>setVehicleForm(v=>({...v,baseFare:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold sm:col-span-2">गाडीको फोटो<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setVehiclePhoto(e.target.files?.[0]||null)} className="mt-1 block w-full rounded-xl border p-3 font-normal"/></label>
   <label className="text-sm font-semibold sm:col-span-2">थप विवरण (वैकल्पिक)<textarea value={vehicleForm.description} onChange={e=>setVehicleForm(v=>({...v,description:e.target.value}))} className="mt-1 w-full rounded-xl border p-3 font-normal" placeholder="क्षमता, सामान बोक्ने विवरण आदि"/></label>
   <div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="flex-1 rounded-xl bg-red-700 p-3 font-bold text-white disabled:opacity-50">{busy?'पठाउँदै…':'गाडी विवरण पठाउनुहोस्'}</button><button type="button" onClick={()=>setShowAddVehicle(false)} className="rounded-xl border px-4 py-3 text-sm">बन्द</button></div>
  </form>}
  {vehicles.filter(v=>vehicleCategory==='all'||/loader|लोडर/i.test(v.vehicleType)).length===0?<div className="rounded-2xl border bg-white p-8 text-center text-slate-600">{vehicleCategory==='loader'?'अहिले लोडर सूचीमा छैन। लोडरधनीले “आफ्नो गाडी थप्नुहोस्” बाट विवरण राख्न सक्नुहुन्छ।':'अहिले गाडी सूचीमा छैनन्। पछि फेरि प्रयास गर्नुहोस्।'}</div>:<div className="space-y-4">
   {vehicles.filter(v=>vehicleCategory==='all'||/loader|लोडर/i.test(v.vehicleType)).map(v=>{
    const selected=vehicleId===v.id;
    return <article key={v.id} className={'overflow-hidden rounded-xl border bg-white shadow-sm transition '+(selected?'border-red-300 ring-1 ring-red-100':'border-slate-200 hover:border-slate-300')}>
     <button type="button" onClick={()=>{setVehicleId(v.id);setShowFareForm(false);setQuote(null)}} aria-pressed={selected} className="block w-full text-left">
      <div className="grid grid-cols-[116px_minmax(0,1fr)] gap-4 p-3 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-5 sm:p-5">
       <div className="relative h-32 overflow-hidden rounded-xl bg-slate-100 sm:h-40">
        {v.photoUrl?<img src={v.photoUrl} alt={v.vehicleType+' गाडी'} className="h-full w-full object-cover"/>:<div className="flex h-full w-full items-center justify-center text-slate-400"><Truck className="h-10 w-10"/></div>}
       </div>
       <div className="min-w-0 py-1">
        <div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">{v.vehicleType}</h2>{selected&&<span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-700">छानिएको</span>}</div>
        <p className="mb-3 text-sm text-slate-600">{v.providerName||'RoomKhoj गाडी सेवा'}</p>
        <div className="space-y-2 text-sm">
         <p className="flex items-center gap-2 text-slate-700"><Truck className="h-4 w-4 shrink-0 text-slate-400"/> <span>गाडी: <b>{v.vehicleType}</b></span></p>
         <p className="flex items-center gap-2 text-slate-700"><Route className="h-4 w-4 shrink-0 text-slate-400"/> <span>प्रति KM: <b>रु. {Number(v.ratePerKm).toLocaleString()}</b></span></p>
         <p className="flex items-center gap-2 text-slate-700"><CheckCircle2 className="h-4 w-4 shrink-0 text-slate-400"/> <span>आधार शुल्क: <b>रु. {Number(v.baseFare).toLocaleString()}</b></span></p>
        </div>
        {v.description&&<p className="mt-3 border-t border-slate-100 pt-2 text-sm leading-6 text-slate-600">{v.description}</p>}
       </div>
      </div>
     </button>
     <div className="flex flex-wrap gap-2 border-t border-slate-100 px-3 py-3"><button type="button" onClick={()=>{setVehicleId(v.id);setShowFareForm(open=>selected?!open:true);setQuote(null)}} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white hover:bg-red-800">{selected&&showFareForm?'फारम बन्द गर्नुहोस्':'भाडा हेर्नुहोस्'}</button>{phoneDetails[v.id]?<a href={'tel:'+phoneDetails[v.id]} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"><Phone className="mr-1 h-3.5 w-3.5"/>{phoneDetails[v.id]}</a>:<button type="button" onClick={()=>revealPhone(v.id)} className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"><Phone className="mr-1 h-3.5 w-3.5"/>फोन नम्बर</button>}</div>
     {selected&&showFareForm&&<div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      <h3 className="mb-1 flex items-center gap-2 font-bold text-slate-900"><MapPin className="h-4 w-4 text-red-600"/> तपाईंको यात्रा विवरण</h3>
      <p className="mb-4 text-xs text-slate-500">तलका विवरण भरेपछि यही गाडीको अनुमानित भाडा देखिनेछ।</p>
      <div className="grid gap-3 sm:grid-cols-2">
       <label className="block text-sm font-semibold text-slate-700">कहाँबाट उठाउने?
        <input required maxLength={255} value={pickup} onChange={e=>setPickup(e.target.value)} placeholder="जस्तै: पोखरा, बगर" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal outline-none focus:border-red-400"/>
       </label>
       <label className="block text-sm font-semibold text-slate-700">कहाँ पुर्‍याउने?
        <input required maxLength={255} value={drop} onChange={e=>setDrop(e.target.value)} placeholder="जस्तै: पोखरा, लेकसाइड" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal outline-none focus:border-red-400"/>
       </label>
       <label className="block text-sm font-semibold text-slate-700">दूरी (KM)
        <input required type="number" min="0.01" max="2000" step="0.01" value={km} onChange={e=>{setKm(e.target.value);setQuote(null)}} placeholder="उदाहरण: 8.5" className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 font-normal outline-none focus:border-red-400"/>
       </label>
       <label className="block text-sm font-semibold text-slate-700">तपाईंको फोन नम्बर
        <span className="relative mt-1.5 block"><Phone className="absolute left-3 top-3.5 h-4 w-4 text-slate-400"/><input required maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full rounded-xl border border-slate-300 bg-white p-3 pl-10 font-normal outline-none focus:border-red-400"/></span>
       </label>
       <label className="block text-sm font-semibold text-slate-700 sm:col-span-2">सामान तथा थप जानकारी (वैकल्पिक)
        <span className="relative mt-1.5 block"><Package className="absolute left-3 top-3.5 h-4 w-4 text-slate-400"/><textarea maxLength={2000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="जस्तै: १ वटा बेड, २ वटा दराज, तेस्रो तला आदि" className="min-h-20 w-full rounded-xl border border-slate-300 bg-white p-3 pl-10 font-normal outline-none focus:border-red-400"/></span>
       </label>
      </div>
      <button type="button" disabled={busy||!km||Number(km)<=0} onClick={calculate} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 p-3 font-bold text-white disabled:opacity-50"><Calculator className="h-4 w-4"/>{busy?'कृपया पर्खनुहोस्…':'अनुमानित भाडा हिसाब गर्नुहोस्'}</button>
      {quote&&quote.vehicleId===v.id&&Number(quote.distanceKm)===Number(km)&&<div className="mt-4 rounded-xl border border-red-100 bg-white p-4">
       <h4 className="mb-3 font-bold text-slate-900">तपाईंले छानेको विवरण</h4>
       <div className="grid gap-2 text-sm sm:grid-cols-2">
        <p className="text-slate-600">गाडी <b className="block text-slate-900">{v.vehicleType}</b></p>
        <p className="text-slate-600">रुट <b className="block text-slate-900">{pickup} → {drop}</b></p>
        <p className="text-slate-600">दूरी <b className="block text-slate-900">{quote.distanceKm} KM</b></p>
        <p className="text-slate-600">सामान/थप जानकारी <b className="block whitespace-pre-wrap text-slate-900">{notes.trim()||'उल्लेख गरिएको छैन'}</b></p>
       </div>
       <div className="mt-4 rounded-xl bg-red-50 p-4"><p className="text-sm text-slate-600">{quote.distanceKm} KM × रु. {quote.ratePerKm} + आधार शुल्क रु. {quote.baseFare}</p><p className="my-1 text-2xl font-black text-red-700">अनुमानित भाडा: रु. {Number(quote.estimatedFare).toLocaleString()}</p><p className="mb-3 text-xs text-slate-500">यो अनुमानित भाडा हो। अन्तिम रकम चालक/प्रशासनले पुष्टि गर्नेछ।</p>{!validPhone&&<p className="mb-2 text-sm text-red-700">बुकिङका लागि ७ देखि १५ अंकको फोन नम्बर राख्नुहोस्।</p>}<button type="button" disabled={busy||!pickup.trim()||!drop.trim()||!validPhone} onClick={book} className="w-full rounded-xl bg-red-700 p-3 font-bold text-white disabled:opacity-50">बुकिङ अनुरोध पठाउनुहोस्</button></div>
      </div>}
     </div>}

     <div className="border-t border-slate-100 px-4 py-4 sm:px-5">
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
     </div>
    </article>
   })}
  </div>}
  <section className="mt-6 rounded-2xl border bg-slate-50 p-4">
   <h2 className="font-bold">डेमो गाडी · भाडा तुलना</h2>
   <p className="text-sm text-slate-600">यी नमुना दर हुन्। डेमो गाडीमा फोन वा बुकिङ गर्न मिल्दैन।</p>
   <label className="my-3 flex items-center gap-3 text-sm">दूरी (KM)
    <input className="w-28 rounded-lg border p-2" type="number" min="0.01" max="2000" step="0.01" value={demoKm} onChange={e=>setDemoKm(e.target.value)}/>
   </label>
   <div className="grid gap-3 sm:grid-cols-2">
    {[
      {name:'मिनी पिकअप',base:500,rate:60},
      {name:'बोलेरो पिकअप',base:750,rate:80},
      {name:'मिनी ट्रक',base:1200,rate:100},
      {name:'लोडर',base:1500,rate:0}
    ].filter(v=>vehicleCategory==='all'||v.name==='लोडर').map(v=>
     <article key={v.name} className="rounded-xl border bg-white p-4">
      <h3 className="flex items-center gap-2 font-bold"><Truck className="h-5 w-5 text-red-700"/>{v.name}<span className="text-xs text-amber-800">डेमो</span></h3>
      <p className="my-2 text-sm">रु. {v.base} {v.rate?'+ रु. '+v.rate+' प्रति KM':'निश्चित भाडा'}</p>
      <strong className="text-red-700">{Number(demoKm)>0&&Number(demoKm)<=2000?'रु. '+(v.base+v.rate*Number(demoKm)).toLocaleString('en-US',{maximumFractionDigits:2}):'सही दूरी राख्नुहोस्'}</strong>
     </article>)}
   </div>
  </section>
  </>}
  {activeSection==='temporary'&&<TemporaryVideos />}
 </main>
}
