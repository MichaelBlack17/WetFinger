import {useEffect,useRef,useState} from 'react'
import {Bell,CalendarDays,Backpack,ChevronRight} from 'lucide-react'
import {clock,convert,names,stale,type Unit,type Snapshot} from './forecast.ts'
import {local,save} from './storage.ts'
import {sessions,matches,upcoming,type Session,type Rule,type Gear} from './riding.ts'
import css from './planner.module.css'

type Props={id:string,title:string,data?:Snapshot,visible:number[],online:boolean,busy:boolean,error:boolean,
 refresh:()=>void,ru:boolean,unit:string,scale:Unit,panel:string,show:(v:string)=>void,go:(ts:number)=>void}
function stored<T>(key:string,fallback:T):T{
  try{return JSON.parse(local(key)??'null')??fallback}catch{return fallback}
}
type Alert={lead:number,system:boolean}
const off={lead:0,system:false}

export function Planner({id,title,data,visible,online,busy,error,refresh,ru,unit,scale,panel,show,go}:Props){
 const tr=(r:string,en:string)=>ru?r:en
 const [rule,setRule]=useState<Rule|null>(()=>stored('ride:'+id,null))
 const [gear,setGear]=useState<Gear[]>(()=>stored('gear',[]))
 const [edit,setEdit]=useState<number|null>(null)
 const [alert,setAlert]=useState<Alert>(()=>stored('alert:'+id,off))
 const [editing,setEditing]=useState(!rule)
 const [warn,setWarn]=useState('')
 const [issue,setIssue]=useState(false)
 const levels=ru?['Любая','Высокая','Хорошая','Средняя','Низкая']:['Any','High','Good','Moderate','Low']
 const [storage,setStorage]=useState(false)
 const [time,tick]=useState(Date.now)
 const sent=useRef(local('sent:'+id))
 const lastTry=useRef(0)
 const now=Date.now()/1000
 const windows=rule&&data?sessions(data.days.flat(),visible,rule,now):[]
 const first=windows[0]
 const ready=data&&online&&!busy&&!error&&!stale(data.loaded)
 const due=!!ready&&upcoming(first,alert.lead,now,data.loaded)
 const supported='Notification' in window&&'serviceWorker' in navigator&&typeof Notification.requestPermission==='function'
 const zone=data?.zone??'UTC'
 const localTime=clock(zone)
 const date=(ts:number)=>new Intl.DateTimeFormat(ru?'ru':'en',{timeZone:zone,weekday:'short',day:'numeric',month:'short'}).format(ts*1000)
 const speed=(v:number)=>Number(convert(v,scale)!.toFixed(2))
 const format=(x:number)=>speed(x).toLocaleString(ru?'ru':'en',{maximumFractionDigits:1})
 const label=(w:Session)=>{
   const a=localTime(w.start),b=localTime(w.end)
   return (w.start<=now?tr('Сейчас · ','Now · '):'')+date(w.start)+' · '+a.label+'–'+(a.date!==b.date?date(w.end)+' ':'')+b.label
 }
 const wind=(w:Session)=>format(w.min)+'–'+format(w.max)+' '+unit+' · '+tr('порывы до ','gusts to ')+format(w.peak)+' '+unit
 const ride=tr('Окно катания','Ride window'),kit=tr('Мой комплект','My gear'),alerts=tr('Уведомления о ветре','Wind alerts')
 function persist(key:string,value:unknown){
   const text=JSON.stringify(value)
   save(key,text)
   if(local(key)!==text)setStorage(true)
 }
 function changeAlert(next:Alert){
   setAlert(next);persist('alert:'+id,next);setIssue(false)
 }
 useEffect(()=>{
   function update(){if(document.visibilityState==='visible')tick(Date.now())}
   const timer=setInterval(update,60000)
   document.addEventListener('visibilitychange',update)
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}
 },[])
 useEffect(()=>{
   if(alert.lead&&online&&!busy&&(!data||stale(data.loaded))&&document.visibilityState==='visible'&&time-lastTry.current>=300000){
     lastTry.current=time
     refresh()
   }
 },[time,alert.lead,online,data,busy])
 useEffect(()=>{
   if(!due||!alert.system||!first||document.visibilityState!=='visible')return
   if(!supported||Notification.permission!=='granted'){setIssue(true);return}
   const key=String(first.start)
   if(sent.current===key)return
   sent.current=key
   void navigator.serviceWorker.getRegistration().then(async reg=>{
     if(!reg?.active)throw Error()
     await reg.showNotification('WetFinger · '+title,{body:label(first)+' · '+wind(first),tag:'wetfinger-'+id})
     save('sent:'+id,key)
     setIssue(false)
   }).catch(()=>{sent.current=null;setIssue(true)})
 },[due,alert.system,first?.start,time])
 function navigate(next:string){setWarn('');setEdit(null);show(next)}
 function open(w:Session){go(Math.max(now,w.start))}
 const notice=storage&&<aside>{tr('Настройки доступны только до закрытия страницы.','Settings will only last for this visit.')}</aside>
 if(!panel)return <div className={css.planner}>
   <div className={css.nav}>
    <button onClick={()=>navigate('ride')}><CalendarDays size={16}/>{ride}</button>
    <button onClick={()=>navigate('gear')}><Backpack size={16}/>{kit}</button>
    <button aria-label={alerts} aria-pressed={!!alert.lead} onClick={()=>navigate('alerts')}><Bell size={17}/></button>
   </div>
   {due&&<button className={css.banner} aria-live="polite" onClick={()=>open(first)}><Bell size={17}/><span>{label(first)}<small>{wind(first)}</small></span><ChevronRight size={18}/></button>}
   {notice}
 </div>
 if(!['ride','gear','alerts'].includes(panel))return null
 const item=edit===null?undefined:gear[edit]
 const num=(name:string,text:string,v?:number,max?:number,min=0,step='any')=><label>{text}<input required name={name} type="number" step={step} min={min} max={max} defaultValue={v}/></label>
 const range=(v?:{min:number,max:number}|null)=><div className="pair">
   {num('min',tr('Ветер от','Wind min')+', '+unit,v?speed(v.min):undefined)}
   {num('max',tr('Ветер до','Wind max')+', '+unit,v?speed(v.max):undefined)}
 </div>
 function readRange(f:FormData,old?:{min:number,max:number}|null){
   const read=(k:'min'|'max')=>old&&speed(old[k])===Number(f.get(k))?old[k]:Number(f.get(k))/convert(1,scale)!
   return {min:read('min'),max:read('max')}
 }
 function storeGear(next:Gear[]){setGear(next);persist('gear',next);setEdit(null);setWarn('')}
 const kind=(k:Gear['kind'])=>k==='kite'?tr('Кайт','Kite'):tr('Доска','Board')
 const info=(g:Gear)=>g.name+' · '+g.size+(g.kind==='kite'?tr(' м²',' m²'):tr(' см',' cm'))
 const heading=panel==='ride'?ride:panel==='gear'?kit:alerts
 const rules=rule&&<div className={css.card}>
    <b>{format(rule.min)}–{format(rule.max)} {unit} · {tr('порывы ≤','gusts ≤')} {format(rule.peak)} {unit}</b>
    <small>{rule.from}°–{rule.to}° · ≥ {rule.duration} {tr('ч','h')} · {rule.day?tr('Световой день','Daylight'):tr('Все часы','All hours')}</small>
    {!!rule.level&&<small>{tr('Минимальная согласованность · ','Minimum agreement · ')}{levels[rule.level]}</small>}
    <button onClick={()=>{setEditing(true);navigate('ride')}}>{tr('Изменить условия','Edit conditions')}</button>
 </div>
 const invalid=tr('Проверьте диапазон ветра и максимальный порыв.','Check the wind range and gust limit.')
 return <div className={css.planner}>
   <h1>{heading}</h1>
   <div className={css.nav}>
    {['ride','gear','alerts'].map((k,i)=><button key={k} aria-pressed={panel===k} onClick={()=>navigate(k)}>{[tr('Окна','Windows'),tr('Комплект','Gear'),tr('Уведомления','Alerts')][i]}</button>)}
   </div>
   {notice}
   {panel!=='gear'&&<><h2>{title}</h2><small>{zone} · {visible.map(i=>names[i]).join(' + ')}</small></>}
   {panel==='ride'&&(editing?<form key={scale} onSubmit={e=>{
     e.preventDefault()
     const f=new FormData(e.currentTarget)
     const {min,max}=readRange(f,rule)
     const peak=rule&&speed(rule.peak)===Number(f.get('peak'))?rule.peak:Number(f.get('peak'))/convert(1,scale)!
     if(min>=max||peak<min){setWarn(invalid);return}
     const next={min,max,peak,from:Number(f.get('from')),to:Number(f.get('to')),duration:Number(f.get('duration')),day:f.has('day'),level:Number(f.get('level'))}
     persist('ride:'+id,next);setRule(next);setEditing(false);setWarn('')
   }}>
     {range(rule)}
     <div className="pair">{num('peak',tr('Порывы до','Max gust')+', '+unit,rule?speed(rule.peak):undefined)}
     {num('duration',tr('Минимум часов','Min hours'),rule?.duration??2,24,1,'1')}</div>
     <div className="pair">{num('from',tr('Сектор от, °','Sector from, °'),rule?.from??0,360)}
     {num('to',tr('Сектор до, °','Sector to, °'),rule?.to??360,360)}</div>
     <p>{tr('Откуда дует ветер, по часовой стрелке. 0–360° — все направления, 315–45° — через север.','Wind from, clockwise. 0–360° includes all directions. 315–45° crosses north.')}</p>
     <label>{tr('Минимальная согласованность','Minimum agreement')}<select name="level" defaultValue={rule?.level??0}>
       {levels.map((x,i)=><option key={i} value={i}>{x}</option>)}
     </select></label>
     {visible.length<2&&<small>{tr('При одной модели выберите «Любая».','With one model select “Any”.')}</small>}
     <label className={css.check}><input name="day" type="checkbox" defaultChecked={rule?.day??true}/>{tr('Только светлое время','Daylight only')}</label>
     <button className="primary">{tr('Сохранить и найти окна','Save and find windows')}</button>
     {rule&&<button type="button" onClick={()=>{setEditing(false);setWarn('')}}>{tr('Отмена','Cancel')}</button>}
   </form>:<>
     {rules}
     <h2>{tr('Ближайшие окна','Upcoming windows')}</h2>
     {!ready&&<aside>{busy?tr('Обновляем…','Updating…'):tr('Нет свежего прогноза. Уведомления приостановлены.','No fresh forecast. Alerts paused.')}</aside>}
     {data&&!windows.length&&<p>{tr('Нет подходящего интервала или не хватает данных.','No matching period or insufficient data.')}</p>}
     {windows.map(w=>{
       const list=gear.filter(g=>matches(g,w))
       return <button className={css.session} key={w.start} onClick={()=>open(w)}>
         <b>{label(w)}</b><span>{wind(w)}</span>
         {!!gear.length&&<small>{list.length?list.map(info).join(' · '):tr('Нет совпадений с комплектом','No gear range matches')}</small>}
       </button>
     })}
   </>)}
   {panel==='ride'&&<p>{tr('Условия должны выполняться у всех включённых моделей. Пропуски разрывают окно. Учитывается порыв к концу каждого часа. Совпадение не гарантирует безопасность.','All enabled models must match. Missing data breaks a window. Gusts are checked at the end of each hour. A match does not guarantee safety.')}</p>}
   {panel==='gear'&&<>
     <p>{tr('Задайте собственные диапазоны ветра. В окне отмечаем вещи, диапазон которых покрывает весь прогноз, включая порывы. Это не рекомендация по выбору снаряжения.','Enter your own wind ranges. A match covers the entire window, including gusts. This is not equipment advice.')}</p>
     {gear.map((g,i)=><div key={i} className={css.card}><b>{info(g)}</b><small>{kind(g.kind)} · {format(g.min)}–{format(g.max)} {unit}</small>
       <button onClick={()=>{setEdit(i);setWarn('')}}>{tr('Изменить','Edit')}</button>
       <button onClick={()=>{if(confirm(tr('Удалить ','Delete ')+g.name+'?'))storeGear(gear.filter((_,k)=>k!==i))}}>{tr('Удалить','Delete')}</button>
     </div>)}
     {edit===null?<button className="primary" onClick={()=>setEdit(-1)}>{tr('Добавить снаряжение','Add gear')}</button>:
      <form key={edit} onSubmit={e=>{
       e.preventDefault()
       const f=new FormData(e.currentTarget),{min,max}=readRange(f,item),name=String(f.get('name')).trim()
       if(!name||min>=max){setWarn(tr('Проверьте название и диапазон.','Check name and range.'));return}
       const g:Gear={kind:f.get('kind')==='board'?'board':'kite',name,size:Number(f.get('size')),min,max}
       storeGear(edit<0?[...gear,g]:gear.map((old,i)=>i===edit?g:old))
      }}>
        <label>{tr('Тип','Type')}<select name="kind" defaultValue={item?.kind}><option value="kite">{kind('kite')}</option><option value="board">{kind('board')}</option></select></label>
        <label>{tr('Название','Name')}<input name="name" required maxLength={50} defaultValue={item?.name}/></label>
        {num('size',tr('Размер · кайт в м², доска в см','Size · kite in m², board in cm'),item?.size,1000,0.01)}
        {range(item)}
        <button className="primary">{tr('Сохранить','Save')}</button>
        <button type="button" onClick={()=>{setEdit(null);setWarn('')}}>{tr('Отмена','Cancel')}</button>
      </form>}
   </>}
   {panel==='alerts'&&<>
     <p>{tr('Проверяем ближайшее окно текущего спота при открытии, возврате и каждую минуту на экране. При закрытом приложении уведомлений нет.','Checks the next window for the current spot on opening, on return and every minute while visible. No alerts when the app is closed.')}</p>
     {!rule?<button className="primary" onClick={()=>navigate('ride')}>{tr('Настроить окно','Set up window')}</button>:<>
       {rules}
       <label>{tr('Сообщить в приложении','In-app alert')}<select value={alert.lead} onChange={e=>changeAlert({lead:+e.target.value,system:!!+e.target.value&&alert.system})}>
         <option value={0}>{tr('Выключено','Off')}</option>
         {[1,3,6,12,24,48].map(n=><option key={n} value={n}>{tr('За ','Within ')+n+tr(' ч',' h')}</option>)}
       </select></label>
       {!!alert.lead&&<>
         <p>{!ready?tr('Ожидаем свежий прогноз','Waiting for fresh data'):first?label(first):tr('Нет подходящих окон','No matching windows')}</p>
         <button className="primary" disabled={!supported&&!alert.system} onClick={async()=>{
           if(alert.system){changeAlert({...alert,system:false});return}
           try{
             if(await Notification.requestPermission()==='granted'){changeAlert({...alert,system:true});return}
           }catch{}
           setIssue(true)
         }}>{alert.system?tr('Отключить системные уведомления','Disable system notifications'):tr('Включить системные уведомления','Enable system notifications')}</button>
         {(!supported||issue||Notification.permission==='denied')&&<aside>{tr('Системные уведомления недоступны. Проверьте разрешения. На iPhone запустите приложение с экрана «Домой». Оповещения внутри приложения остаются.','System notifications unavailable. Check permissions. On iPhone open from the Home Screen. In-app alerts remain available.')}</aside>}
       </>}
     </>}
   </>}
   {warn&&<aside role="alert">{warn}</aside>}
   <button className="primary" onClick={()=>navigate('')}>{tr('К прогнозу','Back to forecast')}</button>
 </div>
}
