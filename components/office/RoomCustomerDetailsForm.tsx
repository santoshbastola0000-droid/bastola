"use client";
import { useEffect, useState } from 'react';
import { useUserStore } from '@/stores/user-store';
import { officeError, officeService, type MyRoomChatForm, type RoomCustomerRequirements } from '@/http/services/office.service';

const profileAddress = (user:any) => {
 const location = user?.location;
 if (typeof location === 'string') return location;
 return [location?.address, location?.city].filter(Boolean).join(', ');
};
const profileCity = (user:any) => {
 const location = user?.location;
 return String(location?.city || 'Pokhara');
};
const blank = (user:any) => ({
 name:String(user?.name||''),phone:String(user?.phone||user?.phoneNumber||''),
 location:profileCity(user),details:'',city:profileCity(user),area:'',roomType:'ANY',people:'1',
 minRent:'0',maxRent:'',monthlyIncome:'',salaryArrival:'',rentalDueDate:'',
 rentalEndsOn:'',moveInDate:'',movingRequired:'YES',shiftingVehicle:'NONE',
 currentAddress:profileAddress(user),currentRoomRent:'',vehicle:'NONE',
 facilities:[] as string[],occupancy:'ANY',livingArrangement:'ANY',hasPets:'NO',petDetails:''
});
export function RoomCustomerDetailsForm({onClose,adminMode=false,onSaved}:{onClose:()=>void;adminMode?:boolean;onSaved?:()=>void}) {
 const user=useUserStore(s=>s.user);
 const [form,setForm]=useState<any>(()=>blank(user));
 const [existing,setExisting]=useState<MyRoomChatForm|null>(null);
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 useEffect(()=>{if(adminMode){setLoading(false);return;}let active=true;officeService.myLatestRoomChatForm().then(({form:f})=>{if(!active||!f)return;setExisting(f);setForm({
 ...blank(user),name:f.name||user?.name||'',phone:f.phone||user?.phone||user?.phoneNumber||'',location:f.location||profileCity(user),details:f.details||'',
 city:f.requirements?.city||profileCity(user),area:f.requirements?.area||'',roomType:f.requirements?.roomType||'ANY',
 people:String(f.requirements?.people||1),minRent:String(f.requirements?.minRent??0),maxRent:String(f.requirements?.maxRent||''),
 monthlyIncome:String(f.requirements?.monthlyIncome??''),salaryArrival:f.requirements?.salaryArrival||'',
 rentalDueDate:f.requirements?.rentalDueDate||'',rentalEndsOn:f.requirements?.rentalEndsOn||'',
 moveInDate:f.requirements?.moveInDate||'',movingRequired:f.requirements?.movingRequired===false?'NO':'YES',
 shiftingVehicle:f.requirements?.shiftingVehicle||'NONE',currentAddress:f.requirements?.currentAddress||profileAddress(user),
 currentRoomRent:String(f.requirements?.currentRoomRent??''),vehicle:f.requirements?.vehicle||'NONE',
 facilities:f.requirements?.facilities||[],occupancy:f.requirements?.occupancy||'ANY',livingArrangement:f.requirements?.livingArrangement||'ANY',hasPets:f.requirements?.hasPets?'YES':'NO',petDetails:f.requirements?.petDetails||''
 });}).catch(e=>{if(active)setError(officeError(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[user]);
 const set=(key:string,value:any)=>setForm((old:any)=>({...old,[key]:value}));
 const field='mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900';
 async function submit(e:React.FormEvent){e.preventDefault();if(saving)return;setSaving(true);setError('');setSaved(false);
  try{
   const requirements:RoomCustomerRequirements|null=(form.city.trim()&&form.maxRent.trim()&&Number(form.maxRent)>0)?{
    city:form.city.trim(),area:form.area.trim(),roomType:form.roomType,people:Number(form.people),
    minRent:Number(form.minRent||0),maxRent:Number(form.maxRent),facilities:form.facilities,
    occupancy:form.occupancy,vehicle:form.vehicle,vehicleCount:1,parkingRequired:form.facilities.includes('PARKING'),
    rentalEndsOn:form.rentalEndsOn,moveInDate:form.moveInDate,rentalDueDate:form.rentalDueDate,
    monthlyIncome:form.monthlyIncome===''?null:Number(form.monthlyIncome),salaryArrival:form.salaryArrival,
    movingRequired:form.movingRequired==='YES',shiftingVehicle:form.shiftingVehicle,
    currentAddress:form.currentAddress,currentRoomRent:form.currentRoomRent===''?null:Number(form.currentRoomRent),
    livingArrangement:form.livingArrangement,hasPets:form.hasPets==='YES',petDetails:form.petDetails.trim()
   }:null;
   const payload={service:'ROOM' as const,name:form.name.trim(),phone:form.phone.trim(),location:form.location.trim(),details:form.details.trim(),requirements};
   if(!payload.name||!payload.phone)throw new Error('कृपया नाम र फोन नम्बर भर्नुहोस्।');
   if(adminMode){await officeService.saveClient({clientName:payload.name,clientPhone:payload.phone,notes:payload.details,...(requirements?{requirements}:{})});onSaved?.();}
   else if(existing)await officeService.updateRoomChatForm(existing.id,payload);
   else await officeService.submitRoomChatForm({...payload,requestKey:crypto.randomUUID()});
   setSaved(true);setTimeout(()=>onClose(),900);
  }catch(e){setError(officeError(e));}finally{setSaving(false);}
 }
 return <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/55 px-0 pb-4 pt-[4vh] sm:px-4 sm:pt-[5vh]" role="dialog" aria-modal="true" aria-labelledby="room-customer-form-title">
  <form onSubmit={submit} className="max-h-[88dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-t-2xl bg-white p-4 text-slate-900 shadow-2xl sm:rounded-2xl sm:p-6">
   <div className="flex items-start justify-between gap-3"><div><h2 id="room-customer-form-title" className="text-lg font-bold">आफ्नो विवरण भर्नुहोस्</h2><p className="mt-1 text-xs text-slate-500">{adminMode?'Admin बाट ग्राहकको विवरण भरेर Saved Clients मा सुरक्षित गर्नुहोस्।':'तपाईंको विवरण सुरक्षित रूपमा तपाईंको खातासँग जोडिन्छ र Reception को Saved Clients मा देखिन्छ।'}</p></div><button type="button" onClick={onClose} className="rounded-lg border px-3 py-1.5 text-sm">बन्द</button></div>
   {loading?<p className="py-4 text-sm">पहिलेका विवरण खोज्दै…</p>:<>
    <section className="space-y-3"><h3 className="font-semibold">१. व्यक्तिगत तथा सम्पर्क विवरण</h3><p className="text-[11px] text-slate-500">{adminMode?'ग्राहकले दिएको विवरण भर्नुहोस्।':'तपाईंको प्रोफाइलमा भएको नाम, फोन र ठेगाना यहाँ स्वतः भरिन्छ। आवश्यक परे सच्याउन सक्नुहुन्छ।'}</p><div className="grid gap-3 sm:grid-cols-2">
     <label className="text-xs font-medium">पूरा नाम<input required maxLength={180} className={field} value={form.name} onChange={e=>set('name',e.target.value)}/></label>
     <label className="text-xs font-medium">फोन नम्बर<input required maxLength={30} className={field} value={form.phone} onChange={e=>set('phone',e.target.value)}/></label>
     <label className="text-xs font-medium sm:col-span-2">हाल बसिरहेको ठेगाना<input maxLength={200} className={field} value={form.currentAddress} onChange={e=>set('currentAddress',e.target.value)} placeholder="टोल/एरिया, सहर"/></label>
     <label className="text-xs font-medium">हालको कोठा भाडा (रु.)<input type="number" min="0" className={field} value={form.currentRoomRent} onChange={e=>set('currentRoomRent',e.target.value)}/></label>
    </div></section>
    <section className="space-y-3 border-t pt-3"><h3 className="font-semibold">२. आम्दानी तथा भाडा विवरण</h3><div className="grid gap-3 sm:grid-cols-2">
     <label className="text-xs font-medium">मासिक तलब/आम्दानी (रु.)<input type="number" min="0" className={field} value={form.monthlyIncome} onChange={e=>set('monthlyIncome',e.target.value)} placeholder="ऐच्छिक"/></label>
     <label className="text-xs font-medium">तलब आउने समय<input maxLength={60} className={field} value={form.salaryArrival} onChange={e=>set('salaryArrival',e.target.value)} placeholder="जस्तै: हरेक महिनाको ५ गते"/></label>
     <label className="text-xs font-medium">हरेक महिना भाडा तिर्ने मिति<input maxLength={60} className={field} value={form.rentalDueDate} onChange={e=>set('rentalDueDate',e.target.value)} placeholder="जस्तै: १ गते / ५ गते"/></label>
     <label className="text-xs font-medium">हालको कोठा छोड्ने/भाडा सकिने मिति<input type="date" className={field} value={form.rentalEndsOn} onChange={e=>set('rentalEndsOn',e.target.value)}/></label>
    </div></section>
    <section className="space-y-3 border-t pt-3"><h3 className="font-semibold">३. चाहिएको कोठाको विवरण</h3><div className="grid gap-3 sm:grid-cols-2">
     <label className="text-xs font-medium">सहर<input required maxLength={100} className={field} value={form.city} onChange={e=>set('city',e.target.value)}/></label>
     <label className="text-xs font-medium">मनपर्ने एरिया<input maxLength={100} className={field} value={form.area} onChange={e=>set('area',e.target.value)}/></label>
     <label className="text-xs font-medium">कोठाको प्रकार<select className={field} value={form.roomType} onChange={e=>set('roomType',e.target.value)}><option value="ANY">जुनसुकै</option><option value="SINGLE">Single room</option><option value="FLAT">Flat</option><option value="HOSTEL">Hostel</option></select></label>
     <label className="text-xs font-medium">बस्ने मानिस<input type="number" min="1" max="100" className={field} value={form.people} onChange={e=>set('people',e.target.value)}/></label>
     <label className="text-xs font-medium">न्यूनतम बजेट (रु.)<input type="number" min="0" className={field} value={form.minRent} onChange={e=>set('minRent',e.target.value)}/></label>
     <label className="text-xs font-medium">अधिकतम बजेट (रु.)<input type="number" min="1" className={field} value={form.maxRent} onChange={e=>set('maxRent',e.target.value)}/></label>
     <label className="text-xs font-medium">कोठामा सर्न चाहेको मिति<input type="date" className={field} value={form.moveInDate} onChange={e=>set('moveInDate',e.target.value)}/></label>
     <label className="text-xs font-medium">सामान सार्नुपर्ने हो?<select className={field} value={form.movingRequired} onChange={e=>set('movingRequired',e.target.value)}><option value="YES">हो</option><option value="NO">होइन</option></select></label>
     <label className="text-xs font-medium">गाडी/लोडर चाहिन्छ?<select className={field} value={form.shiftingVehicle} onChange={e=>set('shiftingVehicle',e.target.value)}><option value="NONE">चाहिँदैन</option><option value="LOADER">लोडर</option><option value="PICKUP">पिकअप</option><option value="TRUCK">ट्रक</option><option value="VAN">भ्यान</option></select></label>
     <label className="text-xs font-medium">हालको सवारी साधन<select className={field} value={form.vehicle} onChange={e=>set('vehicle',e.target.value)}><option value="NONE">छैन</option><option value="BIKE">बाइक</option><option value="CAR">कार</option><option value="BOTH">दुवै</option></select></label>
     <label className="text-xs font-medium">कोठामा को बस्नुहुन्छ?<select className={field} value={form.livingArrangement} onChange={e=>set('livingArrangement',e.target.value)}><option value="ANY">जुनसुकै / खुला</option><option value="MALE_ONLY">केटा मात्र</option><option value="FEMALE_ONLY">केटी मात्र</option><option value="COUPLE">श्रीमान्–श्रीमती / Couple</option><option value="FAMILY">परिवार</option><option value="MIXED">केटा–केटी दुवै / साथीहरू</option></select></label>
     <label className="text-xs font-medium">घरपालुवा जनावर छन्?<select className={field} value={form.hasPets} onChange={e=>set('hasPets',e.target.value)}><option value="NO">छैन</option><option value="YES">छन्</option></select></label>
     {form.hasPets==='YES'&&<label className="text-xs font-medium sm:col-span-2">कुन जनावर र कति वटा?<input maxLength={200} className={field} value={form.petDetails} onChange={e=>set('petDetails',e.target.value)} placeholder="जस्तै: एउटा कुकुर / दुईवटा बिरालो"/></label>}
     <div className="sm:col-span-2"><p className="mb-2 text-xs font-semibold">कोठामा चाहिने सुविधा छान्नुहोस्</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[{v:'WIFI',t:'Wi-Fi'},{v:'PARKING',t:'Parking'},{v:'PRIVATE_BATHROOM',t:'अट्याच बाथरुम'},{v:'KITCHEN',t:'भान्सा'},{v:'WATER',t:'पानी सुविधा'},{v:'FURNISHED',t:'फर्निचर भएको'},{v:'PETS_ALLOWED',t:'Pets अनुमति भएको'}].map(x=><label key={x.v} className="flex items-center gap-2 rounded-lg border p-2 text-xs"><input type="checkbox" checked={form.facilities.includes(x.v)} onChange={e=>set('facilities',e.target.checked?[...form.facilities,x.v]:form.facilities.filter((v:string)=>v!==x.v))}/>{x.t}</label>)}</div></div>
    </div></section>
    <label className="block border-t pt-3 text-xs font-medium">थप आवश्यकता/जानकारी<textarea maxLength={3000} rows={3} className={field} value={form.details} onChange={e=>set('details',e.target.value)} placeholder="कोठा, परिवार, सामान वा अन्य आवश्यकताबारे लेख्नुहोस्…"/></label>
    <p className="rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">गोपनीयता: तलब, फोन र ठेगाना सार्वजनिक हुँदैन। कोठा मिलाउन आवश्यक अधिकृत Reception कर्मचारीले मात्र हेर्न सक्छन्।</p>
   </>}
   {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}{saved&&<p role="status" className="text-sm font-semibold text-emerald-700">{adminMode?'ग्राहकको विवरण Saved Clients मा सुरक्षित भयो।':'विवरण सुरक्षित भयो। Reception को Saved Clients मा पठाइयो।'}</p>}
   <div className="flex justify-end gap-2 border-t pt-3"><button type="button" onClick={onClose} className="rounded-lg border px-4 py-2 text-sm">रद्द</button><button disabled={loading||saving} className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">{saving?'सुरक्षित गर्दै…':existing&&!adminMode?'विवरण अपडेट गर्नुहोस्':'विवरण सुरक्षित गर्नुहोस्'}</button></div>
  </form>
 </div>;
}
