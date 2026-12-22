import {useEffect,useRef,useState} from 'react'
import {Download,RefreshCw,History,Info,X} from 'lucide-react'
import releases from './releases.json'
import {local,save} from './storage.ts'
import css from './updates.module.css'

type Release=typeof releases[number]
type Status='idle'|'checking'|'downloading'|'current'|'offline'|'failed'|'restarting'|'unsupported'
const current=releases[0]
const supported=import.meta.env.PROD&&'serviceWorker' in navigator

function useUpdates(){
 const [status,setStatus]=useState<Status>(supported?'idle':'unsupported')
 const [last,setLast]=useState(()=>Number(local('checkedAt')))
 const [candidate,ready]=useState<ServiceWorker>()
 const [notes,setNotes]=useState<Release>()
 const [deferred,defer]=useState<ServiceWorker>()
 const check=useRef(()=>{})
 const restarting=useRef(false)
 const timeout=useRef<number|undefined>(undefined)
 useEffect(()=>{
   if(!supported)return
   const sw=navigator.serviceWorker
   let registration:ServiceWorkerRegistration|undefined
   let controller=sw.controller
   let offered:ServiceWorker|null=null
   let checking=false,closed=false,lastAttempt=0
   const tracked=new WeakSet<ServiceWorker>()
   function offer(worker:ServiceWorker){
     if(closed||offered===worker)return
     offered=worker
     setNotes(undefined)
     ready(worker)
     worker.postMessage({type:'WF_RELEASE'})
   }
   function message(e:MessageEvent){
     if(e.source===offered&&e.data?.type==='WF_RELEASE')setNotes(e.data.release)
   }
   function changed(){
     if(restarting.current){location.reload();return}
     if(controller&&sw.controller&&controller!==sw.controller)offer(sw.controller)
     controller=sw.controller
   }
   function completed(){
     if(closed)return
     const ts=Date.now()
     setLast(ts);save('checkedAt',String(ts));setStatus('current')
   }
   function track(){
     const worker=registration?.installing
     if(!worker||tracked.has(worker))return
     tracked.add(worker)
     if(registration?.active)setStatus('downloading')
     const state=()=>{
       if(closed)return
       if(worker.state==='installed'){
         if(registration?.active&&registration.active!==worker)offer(worker)
         completed()
       }
       if(worker.state==='redundant'&&!registration?.waiting)setStatus('failed')
       if(['redundant','installed','activated'].includes(worker.state))worker.removeEventListener('statechange',state)
     }
     worker.addEventListener('statechange',state)
     state()
   }
   async function run(){
     if(checking||restarting.current||registration?.installing)return
     checking=true;lastAttempt=Date.now()
     setStatus('checking')
     try{
       if(!registration){
         registration=await sw.getRegistration()
         if(!registration&&navigator.onLine){
           registration=await sw.register(import.meta.env.BASE_URL+'sw.js',{scope:import.meta.env.BASE_URL,updateViaCache:'none'})
         }
         if(closed)return
         registration?.addEventListener('updatefound',track)
       }
       if(registration?.waiting)offer(registration.waiting)
       if(!navigator.onLine){setStatus('offline');return}
       if(!registration)throw Error()
       if(!registration.installing)await registration.update()
       if(closed)return
       track()
       if(registration.waiting)offer(registration.waiting)
       if(!registration.installing)completed()
     }catch{if(!closed)setStatus(navigator.onLine?'failed':'offline')}
     finally{checking=false}
   }
   function resume(){
     if(document.visibilityState==='visible'&&Date.now()-lastAttempt>=300000)void run()
   }
   function hourly(){if(document.visibilityState==='visible')void run()}
   check.current=run
   sw.addEventListener('message',message)
   sw.addEventListener('controllerchange',changed)
   document.addEventListener('visibilitychange',resume)
   window.addEventListener('online',hourly)
   const timer=setInterval(hourly,3600000)
   void run()
   return ()=>{
     closed=true
     clearInterval(timer);clearTimeout(timeout.current)
     registration?.removeEventListener('updatefound',track)
     sw.removeEventListener('message',message)
     sw.removeEventListener('controllerchange',changed)
     window.removeEventListener('online',hourly)
     document.removeEventListener('visibilitychange',resume)
   }
 },[])
 function restart(){
   if(!candidate||restarting.current)return
   if(candidate.state==='activated'||candidate===navigator.serviceWorker.controller){location.reload();return}
   restarting.current=true
   setStatus('restarting')
   timeout.current=window.setTimeout(()=>{restarting.current=false;setStatus('failed')},12000)
   candidate.postMessage({type:'SKIP_WAITING'})
 }
 return {status,last,candidate,notes,check:()=>check.current(),restart,deferred,defer}
}

export function useAppInfo(ru:boolean){
 const {status,last,candidate,notes,check,restart,deferred,defer}=useUpdates()
 const tr=(r:string,en:string)=>ru?r:en
 const lang=ru?'ru':'en'
 const dialog=useRef<HTMLDialogElement>(null)
 const [history,showHistory]=useState(false)
 const about=tr('О приложении','About WetFinger')
 const changes=tr('История изменений','Release history')
 const open=(list:boolean)=>{
   showHistory(list)
   dialog.current?.showModal()
   if(dialog.current)dialog.current.scrollTop=0
 }
 const text={
   idle:'',checking:tr('Проверяем…','Checking…'),downloading:tr('Загружаем обновление…','Downloading update…'),
   offline:tr('Нет сети. Повторите проверку позже.','Offline. Try checking again later.'),
   failed:tr('Обновление не удалось. Повторите попытку.','Update failed. Please try again.'),
   unsupported:tr('Проверка недоступна в этом браузере.','Update checks are unavailable in this browser.'),
   current:tr('У вас актуальная версия','You’re up to date'),restarting:tr('Перезапускаем…','Restarting…')
 }
 const busy=['checking','downloading','restarting'].includes(status)
 const update=(banner:boolean)=><div className={css.update}>
   <strong><Download size={17}/>{tr('Обновление готово','Update ready')} {notes?.version}</strong>
   <div className={css.actions}>
     {banner&&<button onClick={()=>open(true)}>{tr('Что нового','What’s new')}</button>}
     {banner&&<button disabled={busy} onClick={()=>defer(candidate)}>{tr('Позже','Later')}</button>}
     <button className={css.primary} disabled={busy} onClick={restart}>{tr('Перезапустить','Restart')}</button>
   </div>
   {['failed','restarting'].includes(status)&&<small>{text[status]}</small>}
 </div>
 return {
   button:<button className="primary" onClick={()=>open(false)}><Info size={17}/>{about} · {current.version}</button>,
   ui:<div className={css.root}>
     {candidate&&candidate!==deferred&&update(true)}
     <dialog className={css.dialog} ref={dialog} aria-labelledby="about-title">
       <div className={css.heading}>
         <h2 id="about-title">{history?changes:about}</h2>
         <button aria-label={tr('Закрыть','Close')} onClick={()=>dialog.current?.close()}><X size={20}/></button>
       </div>
       {candidate&&update(false)}
       {history?<><button className={css.link} onClick={()=>open(false)}>{tr('К сведениям о приложении','Back to app details')}</button>
         {[...(notes&&notes.version!==current.version?[notes]:[]),...releases.filter(r=>!notes||r.version!==notes.version||r===current)].map(r=>
           <article key={r.version}><strong>{r.version}</strong> {r===current&&<small>{tr('Текущая','Current')}</small>}<p>{r[lang]}</p></article>)}
       </>:<>
         <h3>WetFinger · {current.version}</h3>
         <p>{tr('Последняя успешная проверка','Last successful check')}<br/>{last?new Date(last).toLocaleString(lang,{dateStyle:'medium',timeStyle:'short'}):'—'}</p>
         {(!candidate||['checking','downloading','offline'].includes(status))&&<small role="status">{text[status]}</small>}
         <button className="primary" disabled={busy||!supported} onClick={check}><RefreshCw size={16}/>{tr('Проверить обновления','Check for updates')}</button>
         <button className="primary" onClick={()=>open(true)}><History size={17}/>{changes}</button>
         <p>{tr('Обновления скачиваются автоматически. Перезапустите WetFinger, когда будете готовы, или закройте все его окна и откройте снова.','Updates download automatically. Restart when ready or close all WetFinger windows and open the app again.')}</p>
         <a href="https://github.com/MichaelBlack17/WetFinger" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
       </>}
     </dialog>
   </div>
 }
}
