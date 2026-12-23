"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "@/http/api/api";
import { privateApi } from "@/http/api/privateApi";
import { officeError } from "@/http/services/office.service";
import { FileText, Printer, ShieldCheck, Smartphone } from "lucide-react";

type Invoice = { id?:string; invoiceNumber:string; name:string; phone:string; amount:number|string; paymentDate:string; paymentMethod:string; details?:string; status:string; createdAt?:string };
const field = "w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const button = "inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-800 disabled:opacity-50";
function unwrap<T>(response:any):T { const payload=response?.data; return payload&&typeof payload==="object"&&"data" in payload?payload.data:payload; }

export function BillingPortal() {
  const [isAdmin,setIsAdmin]=useState(false);
  const [accessChecked,setAccessChecked]=useState(false);
  const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [amount,setAmount]=useState("1500");
  const [paymentDate,setPaymentDate]=useState(new Date().toISOString().slice(0,10));
  const [paymentMethod,setPaymentMethod]=useState("CASH");
  const [details,setDetails]=useState("");
  const [search,setSearch]=useState("");
  const [invoices,setInvoices]=useState<Invoice[]>([]);
  const [total,setTotal]=useState(0);
  const [otp,setOtp]=useState("");
  const [verificationToken,setVerificationToken]=useState("");
  const [customerInvoices,setCustomerInvoices]=useState<Invoice[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  useEffect(()=>{let alive=true;privateApi.get("/office/access").then(r=>{const a=unwrap<{allowed:boolean;isAdmin:boolean}>(r);if(alive)setIsAdmin(Boolean(a.isAdmin));}).catch(()=>undefined).finally(()=>{if(alive)setAccessChecked(true);});return()=>{alive=false;};},[]);
  async function run(fn:()=>Promise<void>){setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(officeError(e));}finally{setBusy(false);}}
  async function loadInvoices(q=search){const r=unwrap<{invoices:Invoice[];total:number}>(await privateApi.get("/office/billing/admin",{params:{q,page:0}}));setInvoices(r.invoices||[]);setTotal(r.total||0);}
  useEffect(()=>{if(isAdmin)void loadInvoices("").catch(()=>undefined);},[isAdmin]);

  async function saveInvoice(e:FormEvent){e.preventDefault();await run(async()=>{const r=unwrap<Invoice>(await privateApi.post("/office/billing/admin",{name,phone,amount:Number(amount||1500),paymentDate,paymentMethod,details}));setNotice("Bill saved: "+r.invoiceNumber);setName("");setPhone("");setAmount("1500");setDetails("");await loadInvoices("");});}
  async function sendOtp(e:FormEvent){e.preventDefault();await run(async()=>{await api.post("/office/billing/otp",{phone});setNotice("OTP sent to the mobile number. It is valid for 2 minutes.");});}
  async function verifyOtp(e:FormEvent){e.preventDefault();await run(async()=>{const r=unwrap<{verificationToken:string}>(await api.post("/office/billing/verify",{phone,otp}));setVerificationToken(r.verificationToken);const result=unwrap<{invoices:Invoice[]}>(await api.post("/office/billing/invoices",{verificationToken:r.verificationToken}));setCustomerInvoices(result.invoices||[]);setNotice("Mobile number verified.");});}

  if(!accessChecked)return <main className="mx-auto max-w-3xl p-4"><p className="animate-pulse text-slate-500">Loading Billing…</p></main>;
  return <main className="mx-auto max-w-4xl space-y-5 p-3 pb-16 sm:p-6">
    <header className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><FileText className="h-7 w-7"/></span><div><h1 className="text-2xl font-black text-slate-950">RoomKhoj Billing</h1><p className="text-sm text-slate-500">{isAdmin?"Create and manage customer payment bills":"Verify your mobile number to view your bill"}</p></div></header>
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {notice&&<p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {isAdmin?<>
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-blue-700"/><h2 className="text-lg font-bold">Create customer bill</h2></div>
        <form onSubmit={saveInvoice} className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-semibold">Customer name *<input required maxLength={180} className={field} value={name} onChange={e=>setName(e.target.value)} placeholder="Enter full name"/></label>
          <label className="space-y-1 text-sm font-semibold">Mobile number *<input required type="tel" inputMode="numeric" maxLength={16} className={field} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="98XXXXXXXX"/></label>
          <label className="space-y-1 text-sm font-semibold">Payment amount (NPR) *<input required type="number" min="1" max="10000000" step="0.01" className={field} value={amount} onChange={e=>setAmount(e.target.value)}/></label>
          <label className="space-y-1 text-sm font-semibold">Payment date<input required type="date" className={field} value={paymentDate} onChange={e=>setPaymentDate(e.target.value)}/></label>
          <label className="space-y-1 text-sm font-semibold sm:col-span-2">Payment details / location (optional)<textarea maxLength={500} rows={3} className={field} value={details} onChange={e=>setDetails(e.target.value)} placeholder="E.g. Pokhara, Chipledhunga / Room booking / Service details"/></label>
          <label className="space-y-1 text-sm font-semibold sm:col-span-2">Payment method<select className={field} value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="CASH">Cash</option><option value="ESEWA">eSewa</option><option value="KHALTI">Khalti</option><option value="BANK">Bank transfer</option><option value="OTHER">Other</option></select></label>
          <button disabled={busy} className={button+" sm:col-span-2"}>{busy?"Saving…":"Save paid bill"}</button>
        </form>
        <p className="mt-3 text-xs text-slate-500">The amount defaults to रु. 1,500. Saving creates a paid invoice for the customer.</p>
      </section>
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Saved bills <span className="text-sm font-medium text-slate-500">({total})</span></h2><form className="flex gap-2" onSubmit={e=>{e.preventDefault();void run(()=>loadInvoices());}}><input className={field+" min-w-0"} value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, phone or bill no."/><button className={secondary} disabled={busy}>Search</button></form></div>
        {invoices.length===0?<p className="py-5 text-center text-sm text-slate-500">No bills found.</p>:invoices.map(b=><article key={b.id||b.invoiceNumber} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3"><div><p className="font-bold">{b.name}</p><p className="text-xs text-slate-500">{b.phone} · {b.invoiceNumber}</p><p className="text-xs text-slate-500">{new Date(b.paymentDate).toLocaleDateString()} · {b.paymentMethod}</p>{b.details&&<p className="mt-1 max-w-xl text-sm text-slate-700">Details: {b.details}</p>}</div><div className="text-right"><p className="font-black text-slate-950">रु. {Number(b.amount).toLocaleString("en-NP")}</p><span className="text-xs font-bold text-emerald-700">PAID</span></div></article>)}
      </section>
    </>:<section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex items-center gap-2"><Smartphone className="h-5 w-5 text-blue-700"/><h2 className="text-lg font-bold">Find your bill</h2></div>
      <form onSubmit={sendOtp} className="space-y-3"><label className="block space-y-1 text-sm font-semibold">Mobile number used during registration<input required type="tel" inputMode="numeric" maxLength={16} className={field} value={phone} onChange={e=>{setPhone(e.target.value);setVerificationToken("");setCustomerInvoices([]);}} placeholder="98XXXXXXXX"/></label><button className={button} disabled={busy}>Send OTP</button></form>
      <form onSubmit={verifyOtp} className="mt-4 space-y-3 border-t pt-4"><label className="block space-y-1 text-sm font-semibold">6-digit OTP<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} className={field} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="Enter OTP"/></label><button className={secondary} disabled={busy||otp.length!==6}>Verify OTP and view bill</button></form>
      {verificationToken&&<div className="mt-5 space-y-3"><h3 className="font-bold">Your payment bills</h3>{customerInvoices.length===0?<p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No paid bill was found for this mobile number.</p>:customerInvoices.map(b=><article key={b.invoiceNumber} className="rounded-2xl border border-slate-200 p-4"><div id={"invoice-"+b.invoiceNumber} className="space-y-2"><div className="flex items-center justify-between"><h3 className="text-lg font-black">RoomKhoj</h3><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">PAID</span></div><p className="text-xs text-slate-500">PAYMENT RECEIPT</p><div className="border-t border-dashed pt-3"><p className="text-sm text-slate-500">Invoice number</p><p className="font-bold">{b.invoiceNumber}</p></div><div><p className="text-sm text-slate-500">Customer</p><p className="font-semibold">{b.name}</p><p className="text-sm">{b.phone}</p></div>{b.details&&<div><p className="text-sm text-slate-500">Payment details / location</p><p className="font-semibold whitespace-pre-wrap">{b.details}</p></div>}<div className="grid grid-cols-2 gap-3"><div><p className="text-xs text-slate-500">Payment date</p><p className="font-semibold">{new Date(b.paymentDate).toLocaleDateString()}</p></div><div><p className="text-xs text-slate-500">Payment method</p><p className="font-semibold">{b.paymentMethod}</p></div></div><div className="border-t border-dashed pt-3"><p className="text-sm text-slate-500">Amount paid</p><p className="text-2xl font-black">NPR {Number(b.amount).toLocaleString("en-NP")}</p></div><p className="text-center text-xs text-slate-500">Thank you for choosing RoomKhoj.</p></div><button className={secondary+" mt-4 w-full print:hidden"} onClick={()=>window.print()}><Printer className="mr-2 h-4 w-4"/>Print / Save as PDF</button></article>)}</div>}
    </section>}
    <style jsx global>{`@media print { body * { visibility:hidden !important; } [id^="invoice-"], [id^="invoice-"] * { visibility:visible !important; } [id^="invoice-"] { position:relative; margin:0 auto; width:100%; max-width:700px; color:#111827 !important; } button { display:none !important; } }`}</style>
  </main>;
}
