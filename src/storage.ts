import {openDB} from 'idb'
import {useEffect,useState} from 'react'
import {key,request,stale,RateLimit,type Spot,type Snapshot} from './forecast.ts'

const db=()=>openDB('wetfinger',1,{upgrade(d){d.createObjectStore('local')}})
export async function read<T>(id:string):Promise<T|undefined>{
  const d=await db()
  try{return await d.get('local',id)}finally{d.close()}
}
export async function write(id:string,value:unknown){
  const d=await db()
  try{await d.put('local',value,id)}finally{d.close()}
}
export function local(id:string){
  try{return localStorage.getItem('wf-'+id)}catch{return null}
}
export function save(id:string,v:string){
  try{localStorage.setItem('wf-'+id,v)}catch{ /* settings remain in memory */ }
}
const memory=new Map<string,Snapshot>()
let pause=0
type State={id:string,data?:Snapshot,busy:boolean,error?:string}
export function useForecast(spot:Spot|null,onFail:()=>void){
  const [state,set]=useState<State>({id:'',busy:false})
  const [tick,run]=useState(0)
  const [manual,manualFor]=useState('')
  const [online,network]=useState(navigator.onLine)
  const id=spot?key(spot):''
  useEffect(()=>{
    function reconnect(){network(navigator.onLine)}
    window.addEventListener('online',reconnect)
    window.addEventListener('offline',reconnect)
    return ()=>{window.removeEventListener('online',reconnect);window.removeEventListener('offline',reconnect)}
  },[])
  useEffect(()=>{
    if(!spot)return
    const c=new AbortController()
    const active=()=>!c.signal.aborted
    const refresh=async()=>{
      let data=memory.get(id)
      if(!data)try{data=await read<Snapshot>(id)}catch{onFail()}
      if(!active())return
      if(!online||(manual!==id&&data&&!stale(data.loaded)&&data.days[0]?.[0]?.gust)){
        set({id,data,busy:false})
        return
      }
      manualFor('')
      set({id,data,busy:true})
      try{
        if(Date.now()<pause)throw new RateLimit(String((pause-Date.now())/1000))
        const fresh=await request(spot,c.signal)
        if(!active())return
        memory.set(id,fresh)
        set({id,data:fresh,busy:false})
        try{await write(id,fresh)}catch{onFail()}
      }catch(e){
        if(!active())return
        if(e instanceof RateLimit)pause=e.retry
        set({id,data,busy:false,error:e instanceof RateLimit?'429':'network'})
      }
    }
    void refresh()
    return ()=>c.abort()
  },[id,online,tick])
  return {...(state.id===id?state:{id,busy:true}),online,refresh:()=>{manualFor(id);run(v=>v+1)}}
}
