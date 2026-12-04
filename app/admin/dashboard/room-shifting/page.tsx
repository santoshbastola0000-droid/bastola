'use client';
import {useCallback,useEffect,useState} from 'react';
import {privateApi} from '@/http/api/privateApi';

type Vehicle={id:string;vehicleType:string;phone:string;providerName?:string;photoUrl?:string;ratePerKm:number;baseFare:number;isActive:boolean};
type Booking={id:string;pickupLocation:string;dropLocation:string;distanceKm:number;estimatedFare:number;customerPhone:string;status:string;createdAt:string};

export default function AdminRoomShiftingPage(){
 const [vehicles,setVehicles]=useState<Vehicle[]>([]);
 const [bookings,setBookings]=useState<Booking[]>([]);
 const [form,setForm]=useState({vehicleType:'',phone:'',providerName:'',ratePerKm:'',baseFare:'0',description:''});
 const [error,setError]=useState('');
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
  Object.entries({...form,ratePerKm:String(Number(form.ratePerKm)),baseFare:String(Number(form.baseFare))}).forEach(([k,v])=>data.append(k,v));
  if(photo)data.append('photo',photo);
  setBusy(true);
  try{
   await privateApi.post('/room-shifting/admin/vehicles',data);
   setForm({vehicleType:'',phone:'',providerName:'',ratePerKm:'',baseFare:'0',description:''});setPhoto(null);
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
  <header><h1 className="text-2xl font-black">Room Shifting Management</h1><p className="text-sm text-slate-600">गाडी, प्रति KM भाडादर र ग्राहक बुकिङ व्यवस्थापन गर्नुहोस्।</p></header>
  {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
  <form onSubmit={save} className="grid gap-3 rounded-2xl border bg-white p-5 md:grid-cols-2"><h2 className="font-bold md:col-span-2">नयाँ गाडी थप्नुहोस्</h2>
   {([['vehicleType','गाडीको प्रकार (Pickup / Mini Truck)'],['providerName','गाडीधनी/सेवा प्रदायक'],['phone','फोन नम्बर'],['ratePerKm','प्रति KM भाडा (रु.)'],['baseFare','आधार शुल्क (रु.)']] as const).map(([key,label])=><label key={key} className="text-sm font-semibold">{label}<input required={['vehicleType','phone','ratePerKm'].includes(key)} type={['ratePerKm','baseFare'].includes(key)?'number':'text'} min={['ratePerKm','baseFare'].includes(key)?'0':undefined} step="0.01" value={(form as any)[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>)}
   <label className="text-sm font-semibold md:col-span-2">गाडीको फोटो अपलोड गर्नुहोस्<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPhoto(e.target.files?.[0]||null)} className="mt-1 block w-full rounded-xl border p-3"/></label>
   <label className="text-sm font-semibold md:col-span-2">विवरण (वैकल्पिक)<textarea value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} className="mt-1 w-full rounded-xl border p-3"/></label>
   <button disabled={busy} className="rounded-xl bg-red-700 p-3 font-bold text-white disabled:opacity-50 md:col-span-2">{busy?'कृपया पर्खनुहोस्…':'गाडी सेभ गर्नुहोस्'}</button>
  </form>
  <section className="rounded-2xl border bg-white p-5"><h2 className="mb-3 font-bold">गाडी सूची</h2><div className="space-y-3">{vehicles.map(v=><div key={v.id} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3"><div><b>{v.vehicleType}</b><p className="text-sm text-slate-600">{v.phone} · रु. {v.ratePerKm}/KM + रु. {v.baseFare}</p></div><button type="button" disabled={busy} onClick={()=>void toggle(v)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-50">{v.isActive?'Disable':'Enable'}</button></div>)}{vehicles.length===0&&<p className="text-sm text-slate-500">अहिलेसम्म गाडी थपिएको छैन।</p>}</div></section>
  <section className="rounded-2xl border bg-white p-5"><h2 className="mb-3 font-bold">बुकिङ अनुरोध</h2><div className="space-y-3">{bookings.map(b=><article key={b.id} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><b>{b.pickupLocation} → {b.dropLocation}</b><b>रु. {Number(b.estimatedFare).toLocaleString()}</b></div><p className="mt-1 text-sm text-slate-600">{b.distanceKm} KM · {b.customerPhone} · {b.status}</p><div className="mt-3 flex flex-wrap gap-2">{['CONFIRMED','COMPLETED','CANCELLED'].map(s=><button type="button" key={s} disabled={busy} onClick={()=>void status(b.id,s)} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50">{s}</button>)}</div></article>)}{bookings.length===0&&<p className="text-sm text-slate-500">अहिलेसम्म बुकिङ आएको छैन।</p>}</div></section>
 </main>
}