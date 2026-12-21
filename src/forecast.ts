import {fields, models, forecastUrl, type Cell} from './api.ts'
export type Spot = {lat:number; lon:number; name:string; cell:Cell}
export type Val = number|null
export type Hour = {ts:number; date:string; label:string; offset:string; wind:Val[]; dir:Val[]; temp:Val[]}
export type Snapshot = {zone:string; loaded:number; days:Hour[][]}
export const names=['ECMWF','GFS','ICON']
export const colors=['#ff575c','#579aff','#40e5c4']
export const key=(s:Spot)=>['v1',...models,s.lat,s.lon,s.cell].join(':')
export const finite=(v:unknown):v is number=>typeof v==='number' && Number.isFinite(v)
export function clock(zone:string) {
  const format=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'})
  return (ts:number)=>{
    const p=Object.fromEntries(format.formatToParts(ts*1000).map(x=>[x.type,x.value]))
    return {date:[p.year,p.month,p.day].join('-'),label:p.hour+':'+p.minute,offset:p.timeZoneName}
  }
}
export function normalize(data:any,now=Date.now()):Snapshot{
  let zone=typeof data?.timezone==='string'?data.timezone:'UTC'
  try {clock(zone)} catch {zone='UTC'}
  const local=clock(zone)
  const h=data?.hourly, times:unknown[]=h?.time
  if(!Array.isArray(times)||!times.length||!times.every(finite))throw Error('time')
  const lookup=new Map(times.map((t,i)=>[t,i]))
  const units=['m/s','°','°C']
  const rows=fields.map((field,j)=>models.map(m=>{
    const k=field+'_'+m, a=h[k]
    return Array.isArray(a)&&a.length===times.length&&data.hourly_units?.[k]===units[j]?a:[]
  }))
  const today=local(now/1000).date
  const days=new Map<string,Hour[]>()
  const origin=Math.min(...times)
  if(Math.abs(origin-now/1000)>10*86400) throw Error('date')
  // Fill missing instants on an absolute axis, including both occurrences of a repeated hour.
  const start=origin+Math.floor((now/1000-origin)/3600)*3600-26*3600
  for(let n=0;n<230;n++){
    const ts=start+n*3600, stamp=local(ts)
    if(stamp.date<today)continue
    if(!days.has(stamp.date)){
      if(days.size===7)break
      days.set(stamp.date,[])
    }
    const idx=lookup.get(ts)??-1
    const [wind,dir,temp]=rows.map((row,j)=>row.map(a=>{
      const v=a[idx]
      return finite(v)&&(j===2||v>=0)&&(j!==1||v<=360)?v:null
    }))
    days.get(stamp.date)!.push({ts,...stamp,wind,dir,temp})
  }
  const result=[...days.values()]
  if(!result.flat().some(x=>x.wind.some(finite)||x.temp.some(finite))) throw Error('empty')
  return {zone,loaded:now,days:result}
}
export function spread(values:Val[]){
  const valid=values.filter(finite)
  const delta=valid.length<2?null:Number((Math.max(...valid)-Math.min(...valid)).toFixed(8))
  return {delta,count:valid.length,level:delta===null?0:delta<=1?1:delta<=2?2:3}
}
export function vector(speed:Val,from:Val,max:number){
  return !speed||from===null||max<=0?null:{angle:(from+180)%360,length:speed/max}
}
export function stale(loaded:number,now=Date.now()){return now-loaded>=3600000}
export class RateLimit extends Error {
  retry:number
  constructor(value:string|null){
    super('429')
    const seconds=Number(value)
    this.retry=Date.now()+Math.max(1000,seconds>0?seconds*1000:Date.parse(value??'')-Date.now()||60000)
  }
}
export async function request(spot:Spot,signal:AbortSignal){
  const res=await fetch(forecastUrl([spot.lat,spot.lon],spot.cell),{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])})
  if(res.status===429)throw new RateLimit(res.headers.get('Retry-After'))
  if(!res.ok)throw Error(String(res.status))
  const value=normalize(await res.json())
  signal.throwIfAborted()
  return value
}

export type Unit = 'ms'|'kmh'|'kn'
export function convert(value:Val,unit:Unit):Val {
  if(value===null)return null
  return value*(unit==='kn'?3600/1852:unit==='kmh'?3.6:1)
}
