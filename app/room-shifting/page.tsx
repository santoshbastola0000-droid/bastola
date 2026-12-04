'use client';
import { useEffect, useState } from 'react';
import { Truck, Calculator } from 'lucide-react';
import { privateApi } from '@/http/api/privateApi';

type Vehicle={id:string;vehicleType:string;photoUrl?:string|null;providerName?:string|null;ratePerKm:number;baseFare:number;description?:string|null};
type Quote={distanceKm:number;ratePerKm:number;baseFare:number;estimatedFare:number};

export default function RoomShiftingPage(){
 const [vehicles,setVehicles]=useState<Vehicle[]>([]);
 const [vehicleId,setVehicleId]=useState('');
 const [pickup,setPickup]=useState('');
 const [drop,setDrop]=useState('');
 const [km,setKm]=useState('');
 const [phone,setPhone]=useState('');
 const [notes,setNotes]=useState('');
 const [quote,setQuote]=useState<Quote|null>(null);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);

 useEffect(()=>{
  let active=true;
  privateApi.get('/room-shifting/vehicles')
   .then(({data})=>{const rows=Array.isArray(data)?data:Array.isArray(data?.data)?data.data:[];if(active){setVehicles(rows);if(rows[0])setVehicleId(rows[0].id)}})
   .catch(()=>{if(active)setMessage('गाडीको विवरण लोड हुन सकेन। पछि फेरि प्रयास गर्नुहोस्।')});
  return()=>{active=false};
 },[]);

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

 async function book(){
  if(!quote||!pickup.trim()||!drop.trim()||!/^\+?[0-9\s-]{7,16}$/.test(phone.trim()))return;
  setBusy(true);
  try{
   await privateApi.post('/room-shifting/bookings',{vehicleId,pickupLocation:pickup.trim(),dropLocation:drop.trim(),distanceKm:Number(km),customerPhone:phone.trim(),notes:notes.trim()});
   setMessage('बुकिङ अनुरोध पठाइयो। RoomKhoj ले तपाईंलाई सम्पर्क गर्नेछ।');
   setQuote(null);setPickup('');setDrop('');setKm('');setPhone('');setNotes('');
  }catch(error:any){setMessage(error?.response?.data?.message||'बुकिङ पठाउन सकिएन। लगइन गरेर फेरि प्रयास गर्नुहोस्।')}
  finally{setBusy(false)}
 }

 return <main className="mx-auto max-w-5xl p-4 pb-24">
  <header className="mb-6 flex items-center gap-3"><span className="rounded-2xl bg-red-50 p-3 text-red-700"><Truck className="h-7 w-7"/></span><div><h1 className="text-2xl font-black">Room Shifting</h1><p className="text-sm text-slate-600">कोठा सार्न गाडी छान्नुहोस् र दूरीअनुसार भाडा हेर्नुहोस्।</p></div></header>
  {message&&<p role="status" className="mb-4 rounded-xl bg-slate-100 p-3 text-sm">{message}</p>}
  {vehicles.length===0?<div className="rounded-2xl border bg-white p-8 text-center text-slate-600">अहिले गाडी सूचीमा छैनन्। पछि फेरि प्रयास गर्नुहोस्।</div>:<div className="grid gap-5 md:grid-cols-2">
   <section className="space-y-3">{vehicles.map(v=><button type="button" key={v.id} onClick={()=>{setVehicleId(v.id);setQuote(null)}} className={'w-full rounded-2xl border p-4 text-left '+(vehicleId===v.id?'border-red-400 bg-red-50':'bg-white')}><div className="flex gap-3">{v.photoUrl?<img src={v.photoUrl} alt={v.vehicleType} className="h-24 w-28 rounded-xl object-cover"/>:<div className="flex h-24 w-28 items-center justify-center rounded-xl bg-slate-100"><Truck/></div>}<div className="min-w-0 flex-1"><b>{v.vehicleType}</b><p className="text-sm text-slate-600">{v.providerName||'RoomKhoj गाडी सेवा'}</p><p className="mt-1 text-sm font-semibold">रु. {Number(v.ratePerKm).toLocaleString()}/KM + रु. {Number(v.baseFare).toLocaleString()} आधार शुल्क</p></div></div></button>)}</section>
   <section className="rounded-2xl border bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-bold">गाडी बुक गर्नुहोस्</h2>
    <label className="mb-1 block text-sm font-semibold">कहाँबाट उठाउने?</label><input required value={pickup} onChange={e=>setPickup(e.target.value)} placeholder="जस्तै: पोखरा, बगर" className="mb-3 w-full rounded-xl border p-3"/>
    <label className="mb-1 block text-sm font-semibold">कहाँ पुर्‍याउने?</label><input required value={drop} onChange={e=>setDrop(e.target.value)} placeholder="जस्तै: पोखरा, लेकसाइड" className="mb-3 w-full rounded-xl border p-3"/>
    <label className="mb-1 block text-sm font-semibold">दूरी (KM)</label><input required type="number" min="0.1" step="0.1" value={km} onChange={e=>{setKm(e.target.value);setQuote(null)}} placeholder="उदाहरण: 8.5" className="mb-3 w-full rounded-xl border p-3"/>
    <label className="mb-1 block text-sm font-semibold">तपाईंको फोन नम्बर</label><input required value={phone} onChange={e=>setPhone(e.target.value)} placeholder="98XXXXXXXX" className="mb-3 w-full rounded-xl border p-3"/>
    <label className="mb-1 block text-sm font-semibold">थप जानकारी (वैकल्पिक)</label><textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="सामान/तला/अन्य जानकारी" className="mb-3 w-full rounded-xl border p-3"/>
    <button type="button" disabled={busy||!vehicleId||!km||Number(km)<=0} onClick={calculate} className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 p-3 font-bold text-white disabled:opacity-50"><Calculator className="h-4 w-4"/>{busy?'कृपया पर्खनुहोस्…':'भाडा हिसाब गर्नुहोस्'}</button>
    {quote&&<div className="mt-4 rounded-xl bg-red-50 p-4"><p className="text-sm text-slate-600">{quote.distanceKm} KM × रु. {quote.ratePerKm} + आधार शुल्क रु. {quote.baseFare}</p><p className="my-1 text-2xl font-black text-red-700">रु. {Number(quote.estimatedFare).toLocaleString()}</p><p className="mb-3 text-xs text-slate-500">यो अनुमानित भाडा हो; अन्तिम रकम चालक/प्रशासनले पुष्टि गर्नेछ।</p><button type="button" disabled={busy||!pickup.trim()||!drop.trim()||!/^\+?[0-9\s-]{7,16}$/.test(phone.trim())} onClick={book} className="w-full rounded-xl bg-red-700 p-3 font-bold text-white disabled:opacity-50">बुकिङ अनुरोध पठाउनुहोस्</button></div>}
   </section>
  </div>}
 </main>
}