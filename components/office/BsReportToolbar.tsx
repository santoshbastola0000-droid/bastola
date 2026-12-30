"use client";

import { useEffect, useRef } from 'react';
import { NEPALI_MONTHS } from '@/lib/nepali-date.utils';
import { BS_YEARS, bsDate, daysInBsMonth, demandPeriodPrefix, type DemandPeriod } from '@/lib/bs-demand-period';

const PERIODS: {value:DemandPeriod;label:string}[] = [
  {value:'daily',label:'Daily'},
  {value:'monthly',label:'Monthly'},
  {value:'yearly',label:'Yearly'},
  {value:'all',label:'All time'},
];
const selectClass='h-8 min-w-0 rounded-md border border-slate-300 bg-white px-1.5 text-xs font-semibold text-slate-800';
const pad=(value:number)=>String(value).padStart(2,'0');

export function BsReportToolbar({scope,selectedDate,today,allowAll=false,onChange}:{
  scope:DemandPeriod;
  selectedDate:string;
  today:string;
  allowAll?:boolean;
  onChange:(scope:DemandPeriod,date:string)=>void;
}){
  const [year,month,day]=selectedDate.split('/').map(Number);
  const activeMonth=useRef<HTMLButtonElement>(null);
  const monthRow=useRef<HTMLDivElement>(null);
  // Keep the selected month visible on narrow displays, without scrolling the page.
  useEffect(()=>{
    if(scope==='monthly'&&monthRow.current&&activeMonth.current){
      const row=monthRow.current, tab=activeMonth.current;
      const left=tab.getBoundingClientRect().left-row.getBoundingClientRect().left+row.scrollLeft;
      if(left<row.scrollLeft||left+tab.offsetWidth>row.scrollLeft+row.clientWidth){
        row.scrollLeft=Math.max(0,left-(row.clientWidth-tab.offsetWidth)/2);
      }
    }
  },[scope,month]);
  const changeDate=(y:number,m:number,d:number)=>onChange(scope,bsDate(y,m,d));
  return <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-800">
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
      <div role="group" aria-label="Reporting period" className="inline-flex shrink-0 gap-0.5 rounded-md border border-slate-200 bg-white p-0.5">
        {PERIODS.filter(p=>allowAll||p.value!=='all').map(p=><button type="button" key={p.value} aria-pressed={scope===p.value} onClick={()=>onChange(p.value,selectedDate)} className={'h-7 rounded px-2 text-xs font-semibold whitespace-nowrap '+(scope===p.value?'bg-blue-700 text-white':'text-slate-600 hover:bg-blue-50')}>{p.label}</button>)}
      </div>
      {scope!=='all'&&<div className="flex shrink-0 items-center gap-1" role="group" aria-label="B.S. date selection">
        <select aria-label="B.S. year" className={selectClass+' w-[4.6rem]'} value={year} onChange={e=>changeDate(Number(e.target.value),month,day)}>{BS_YEARS.map(y=><option key={y} value={y}>{y}</option>)}</select>
        {scope==='daily'&&<>
          <span aria-hidden="true" className="text-xs text-slate-400">/</span>
          <select aria-label="B.S. month" className={selectClass+' w-14'} value={month} onChange={e=>changeDate(year,Number(e.target.value),day)}>{NEPALI_MONTHS.map(m=><option key={m.month} value={m.month}>{pad(m.month)}</option>)}</select>
          <span aria-hidden="true" className="text-xs text-slate-400">/</span>
          <select aria-label="B.S. day" className={selectClass+' w-14'} value={day} onChange={e=>changeDate(year,month,Number(e.target.value))}>{Array.from({length:daysInBsMonth(year,month)},(_,i)=>i+1).map(d=><option key={d} value={d}>{pad(d)}</option>)}</select>
        </>}
      </div>}
      <span className="whitespace-nowrap text-xs font-semibold tabular-nums" aria-live="polite">Showing: {demandPeriodPrefix(scope,selectedDate)||'All dates'}</span>
      <button type="button" title="Show today's records" className="ml-auto whitespace-nowrap rounded border border-blue-200 bg-blue-50 px-2 py-1.5 text-xs font-semibold text-blue-900 tabular-nums hover:bg-blue-100" onClick={()=>onChange('daily',today)}>Today: {today}</button>
    </div>
    {scope==='monthly'&&<div ref={monthRow} role="group" aria-label="B.S. months" className="mt-1.5 flex min-w-0 gap-1 overflow-x-auto border-t border-slate-200 pt-1.5">
      {NEPALI_MONTHS.map(m=><button key={m.month} ref={month===m.month?activeMonth:null} type="button" title={m.name} aria-pressed={month===m.month} onClick={()=>changeDate(year,m.month,day)} className={'h-7 shrink-0 whitespace-nowrap rounded-md border px-2 text-xs font-medium '+(month===m.month?'border-blue-700 bg-blue-700 text-white':'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50')}>{m.english}</button>)}
    </div>}
  </div>;
}
