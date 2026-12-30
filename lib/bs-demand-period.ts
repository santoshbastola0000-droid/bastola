import NepaliDate,{dateConfigMap} from 'nepali-date-converter';

export type DemandPeriod = 'daily'|'monthly'|'yearly'|'all';
const MONTH_KEYS = ['Baisakh','Jestha','Asar','Shrawan','Bhadra','Aswin','Kartik','Mangsir','Poush','Magh','Falgun','Chaitra'] as const;
export const BS_YEARS = Object.keys(dateConfigMap).map(Number).sort((a,b)=>b-a);
const pad=(n:number)=>String(n).padStart(2,'0');

/** Nepal's current calendar day, even if the browser is in another timezone. */
export function todayBs(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kathmandu',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const part=(name:string)=>Number(parts.find(p=>p.type===name)?.value);
  const localCivilDate = new Date(part('year'),part('month')-1,part('day'),12);
  return new NepaliDate(localCivilDate).format('YYYY/MM/DD','en');
}
export function daysInBsMonth(year:number,month:number):number {
  const key=MONTH_KEYS[month-1];
  return key&&dateConfigMap[String(year)]?.[key] || 0;
}
export function bsDate(year:number,month:number,day:number):string {
  const max=daysInBsMonth(year,month);
  if(!max)throw new Error('Unsupported B.S. calendar year or month');
  return String(year)+'/'+pad(month)+'/'+pad(Math.max(1,Math.min(max,day)));
}
export function demandPeriodPrefix(scope:DemandPeriod,date:string):string {
  return scope==='daily'?date:scope==='monthly'?date.slice(0,7):scope==='yearly'?date.slice(0,4):'';
}

export function adToBs(date:string):string {
  const [year,month,day]=date.split('-').map(Number);
  return new NepaliDate(new Date(year,month-1,day,12)).format('YYYY/MM/DD','en');
}
export function bsToAd(date:string):string {
  const [year,month,day]=date.split('/').map(Number);
  const ad=new NepaliDate(year,month-1,day).getAD();
  return String(ad.year)+'-'+pad(ad.month+1)+'-'+pad(ad.date);
}
export function bsTaskRange(scope:Exclude<DemandPeriod,'all'>,date:string):{start:string;end:string} {
  const [year,month]=date.split('/').map(Number);
  if(scope==='daily')return {start:bsToAd(date),end:bsToAd(date)};
  const startMonth=scope==='yearly'?1:month;
  const endMonth=scope==='yearly'?12:month;
  return {start:bsToAd(bsDate(year,startMonth,1)),end:bsToAd(bsDate(year,endMonth,daysInBsMonth(year,endMonth)))};
}
