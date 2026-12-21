import {useEffect,useRef,useState,lazy,Suspense} from 'react'
import {SpotFinder} from './SpotFinder.tsx'
import {createRoot} from 'react-dom/client'
import {Check,Settings,Star,ChevronLeft,ChevronRight,ChevronDown,MapPin,Maximize2,Minimize2,RefreshCw,X,Info} from 'lucide-react'
import {language} from './api.ts'
import {convert,type Unit,clock,colors,finite,names,spread,type Hour,type Spot,type Val} from './forecast.ts'
import {local,save,read,write,useForecast} from './storage.ts'
import SpotMap from './Map.tsx'
const Chart=lazy(()=>import('./Chart.tsx').then(m=>({default:m.Chart})))
import styles from './screen.module.css'

const example:Spot={lat:28.476,lon:34.506,cell:'nearest',name:''}
function coords(s:Spot){return s.lat+', '+s.lon}
function remembered():Spot|null {
  try{return JSON.parse(local('spot')||'null')}catch{return null}
}
function App(){
 const [lang,setLang]=useState(()=>language(local('lang'),navigator.language))
 const ru=lang==='ru'
 const tr=(r:string,en:string)=>ru?r:en
 const [spot,setSpot]=useState(remembered)
 const [draft,setDraft]=useState(spot??example)
 const [finderVersion,resetFinder]=useState(0)
 const [finding,setFinding]=useState(false)
 const [target,setTarget]=useState<{zoom:number}>()
 function edit(next:Spot){
   resetFinder(v=>v+1)
   setFinding(false)
   setDraft(next)
 }
 const [panel,show]=useState(spot?'':'pick')
 const [favorites,fav]=useState<Spot[]>([])
 const [storageError,failed]=useState(false)
 const [table,tab]=useState(local('view')==='table')
 const [big,expand]=useState(false)
 const [focus,highlight]=useState(-1)
 const [visible,setVisible]=useState(()=>{
   const stored=local('models')?.split(',')
   const all=names.map((_,i)=>i)
   const enabled=all.filter(i=>stored?.includes(names[i]))
   return enabled.length?enabled:all
 })
 function toggleModel(i:number){
   const next=visible.includes(i)?visible.filter(x=>x!==i):[...visible,i].sort((a,b)=>a-b)
   if(!next.length)return
   highlight(-1)
   setVisible(next)
   save('models',next.map(x=>names[x]).join(','))
 }
 const selected=(values:Val[])=>visible.map(i=>values[i])
 const [time,select]=useState(()=>Date.now()/1000)
 const mapButton=useRef<HTMLButtonElement>(null)
 const state=useForecast(spot,()=>failed(true))
 const {data}=state
 const days=data?.days??[]
 const now=Date.now()/1000
 const localTime=clock(data?.zone??'UTC')
 const today=localTime(now).date
 const d=Math.max(0,days.findLastIndex(day=>day[0].ts<=time))
 const hours:Hour[]=days[d]??[]
 const idx=Math.max(0,hours.findLastIndex(x=>x.ts<=time))
 const hour=hours[idx]
 const [scale,setScale]=useState<Unit>(()=>local('unit')==='kn'?'kn':local('unit')==='kmh'?'kmh':'ms')
 const unit=scale==='kn'?tr('уз','kn'):scale==='kmh'?tr('км/ч','km/h'):tr('м/с','m/s')
 const speeds=(h:Hour)=>h.wind.map(v=>convert(v,scale))
 const unitPicker=<label>{tr('Скорость ветра','Wind speed')}
 <select aria-label={tr('Скорость ветра','Wind speed')} value={scale} onChange={e=>{setScale(e.target.value as Unit);save('unit',e.target.value)}}>
  <option value="ms">{tr('Метры в секунду · м/с','Metres per second · m/s')}</option>
  <option value="kmh">{tr('Километры в час · км/ч','Kilometres per hour · km/h')}</option>
  <option value="kn">{tr('Узлы · уз','Knots · kn')}</option>
 </select></label>
 const fmt=new Intl.NumberFormat(lang,{maximumFractionDigits:1})
 const val=(v:Val)=>finite(v)?fmt.format(v):'—'
 const range=(values:Val[])=>{
   const a=values.filter(finite)
   return a.length?[...new Set([val(Math.min(...a)),val(Math.max(...a))])].join('–'):'—'
 }
 const stamp=(h:Hour)=>h.label+(hours.filter(x=>x.label===h.label).length>1?' '+h.offset:'')
 const title=(s:Spot)=>['Дахаб · Лагуна','Dahab · Lagoon'].includes(s.name)?tr('Дахаб · Лагуна','Dahab · Lagoon'):['Плещеево озеро','Lake Pleshcheyevo'].includes(s.name)?tr('Плещеево озеро','Lake Pleshcheyevo'):s.name||coords(s)
 const sea=tr('Море','Sea')
 const nearest=tr('Ближайшая','Nearest')
 const settings=tr('Настройки','Settings')
 const choose=tr('Выбрать спот','Choose spot')
 const mapError=tr('Карта недоступна','Map unavailable')
 const wind=tr('Ветер','Wind')
 const temp=tr('Температура','Temperature')
 const agree=tr('Согласованность','Agreement')
 const gap=tr('Разброс','Spread')
 const isFav=favorites.some(s=>spot&&coords(s)===coords(spot))
 const score=hour&&spread(selected(hour.wind))
 function diff(v:Val){
   if(v===null)return tr('Мало данных','Insufficient data')
   const speed=val(convert(v,scale))
   const above=[1,2].some(x=>v>x&&speed===val(convert(x,scale)))
   return (above?'>':'')+speed+' '+unit
 }
 function persist(list:Spot[]){
   fav(list)
   void write('favorites',list).catch(()=>failed(true))
 }
 function open(s:Spot){
   save('spot',JSON.stringify(s))
   setSpot(s);edit(s);show('');expand(false);highlight(-1);select(Date.now()/1000)
   if(favorites.some(f=>coords(f)===coords(s)))persist(favorites.map(f=>coords(f)===coords(s)?s:f))
 }
 useEffect(()=>{read<Spot[]>('favorites').then(list=>fav(list??[])).catch(()=>failed(true))},[])
 useEffect(()=>{document.documentElement.lang=lang;save('lang',lang)},[lang])
 useEffect(()=>{save('view',table?'table':'chart')},[table])
 function dayChange(n:number){
   const next=days[d+n]
   if(next)select((next.find(h=>h.label>=hour.label)??next.at(-1)!).ts)
 }
 const translations=<div className="lang">{(['ru','en'] as const).map(x=><button key={x} aria-pressed={x===lang} onClick={()=>setLang(x)}>{x.toUpperCase()}</button>)}</div>
 const attribution=<footer><a href="https://open-meteo.com/">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></footer>
 const mode=<label>{tr('Ячейка прогноза','Forecast grid cell')}
   <select value={draft.cell} onChange={e=>edit({...draft,cell:e.target.value==='sea'?'sea':'nearest'})}>
     <option value="nearest">{nearest}</option><option value="sea">{sea}</option>
   </select>
 </label>
 const pick=(lat:number,lon:number)=>edit({...draft,lat,lon,name:''})
 const valid=finite(draft.lat)&&finite(draft.lon)&&Math.abs(draft.lat)<=90&&Math.abs(draft.lon)<=180
 const dayLabel=hour&&(hour.date===today?tr('Сегодня','Today'):new Intl.DateTimeFormat(lang,{timeZone:data?.zone,day:'numeric',month:'short',weekday:'short'}).format(hour.ts*1000))
 function legend(field:'wind'|'temp'){
   return <div className="legend">{names.map((name,i)=>visible.includes(i)&&<span key={name}><b style={{color:colors[i]}}>●</b> {name} <strong>{val(field==='wind'?speeds(hour)[i]:hour.temp[i])}</strong></span>)}</div>
 }
 function block(row:Hour[]){
   return <table key={row[0].ts}><thead><tr><th></th>{row.map(h=><th key={h.ts} className={h===hour?'sel':''}><button aria-label={stamp(h)} onClick={()=>select(h.ts)}>{h.label.slice(0,2)}{stamp(h)!==h.label&&<small style={{display:'block',fontSize:8}}>{h.offset.replace('GMT','')}</small>}</button></th>)}</tr></thead>
    <tbody>{names.map((name,i)=>visible.includes(i)&&<tr key={name}><th scope="row"><b style={{color:colors[i]}}>●</b> {name}</th>
      {row.map(h=><td key={h.ts} className={h===hour?'sel':''}><button aria-label={name+' '+stamp(h)+' '+val(speeds(h)[i])} onClick={()=>select(h.ts)}>{val(speeds(h)[i])}</button></td>)}
    </tr>)}</tbody></table>
 }
 return <main className={styles.page}>
  <header><img src={import.meta.env.BASE_URL+'mark.svg'} alt=""/><strong>WetFinger</strong>
    {panel?translations:<button aria-label={settings} onClick={()=>{edit(spot??example);show('settings')}}><Settings/></button>}
    {panel&&spot&&<button aria-label={tr('Закрыть','Close')} onClick={()=>show('')}><X/></button>}
  </header>
  {storageError&&<aside>{tr('Хранилище недоступно. Данные только в памяти.','Storage unavailable. Using memory only.')}</aside>}
  {panel==='pick'?<>
    <h1>{choose}</h1>
    <SpotFinder key={finderVersion+lang} ru={ru} onBusy={setFinding} onPoint={(p,name,zoom)=>{
      setDraft(prev=>({...prev,lat:p.lat,lon:p.lon,name}))
      setTarget({zoom})
    }}/>
    <div className="pickmap"><SpotMap lat={valid?draft.lat:example.lat} lon={valid?draft.lon:example.lon} pick={pick} target={target} error={mapError} label={choose}/></div>
    <div className="presets">
    <button onClick={()=>edit({...example,name:tr('Дахаб · Лагуна','Dahab · Lagoon')})}>{tr('Дахаб · Лагуна','Dahab · Lagoon')}</button>
    <button onClick={()=>edit({lat:56.76,lon:38.8,name:tr('Плещеево озеро','Lake Pleshcheyevo'),cell:'nearest'})}>{tr('Плещеево озеро','Lake Pleshcheyevo')}</button></div>
    <div className="pair">{(['lat','lon'] as const).map((k,i)=><label key={k}>{i?tr('Долгота','Longitude'):tr('Широта','Latitude')}
      <input type="number" step="any" min={i?-180:-90} max={i?180:90} value={finite(draft[k])?draft[k]:''} onChange={e=>edit({...draft,[k]:e.target.valueAsNumber,name:''})}/>
    </label>)}</div>
    {!valid&&<aside>{tr('Проверьте координаты','Check coordinates')}</aside>}
    <label>{tr('Название спота','Spot name')}<input maxLength={60} value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/></label>
    {mode}
    <button className="primary" disabled={!valid||finding} onClick={()=>open({...draft,name:draft.name.trim()})}>{tr('Открыть прогноз','Open forecast')}</button>
    {!!favorites.length&&<h2>{tr('Избранное','Favorites')}</h2>}
    {favorites.map(f=><button className="favorite" key={coords(f)} onClick={()=>open(f)}><Star size={16}/>{title(f)}</button>)}
  </>:panel==='settings'?<>
    <h1>{settings}</h1>{unitPicker}{mode}
    <p>{tr('Для озёр используйте ближайшую ячейку. На море модель может выбрать точку вдали от берега.','Use nearest for lakes. Sea mode may select a distant offshore cell.')}</p>
    <button className="primary" onClick={()=>{if(spot?.cell===draft.cell)show('');else open(draft)}}>{tr('Применить','Apply')}</button>
    <h2>{agree}</h2>
    <p>{tr('Разница максимальной и минимальной скорости. Совпадение прогнозов не гарантирует точность или безопасность. Стрелки указывают, куда дует ветер.','Maximum minus minimum speed. Agreement does not guarantee accuracy or safety. Arrows point downwind.')}</p>
    {['— '+tr('Мало данных','Insufficient data'),'≤ '+diff(1),'> '+val(convert(1,scale))+' – '+diff(2),'> '+diff(2)].map((x,i)=><div key={i}><b className={'level'+i}>●</b> {x}</div>)}
    <h2>{tr('Данные','Data')}</h2>
    <p>{tr('Поиск названий — Open-Meteo / GeoNames. Геолокация запрашивается однократно по кнопке. Координаты передаются Open-Meteo, область карты — OpenStreetMap. Имена, избранное и прогнозы хранятся на устройстве. Очистка данных браузера удалит их.','Place searches use Open-Meteo / GeoNames. Location is requested once on tap. Coordinates go to Open-Meteo and the map area to OpenStreetMap. Names, favorites and forecasts are local. Clearing site data removes them.')}</p>
    <p>ECMWF IFS 0.25° · GFS Global · ICON Global</p>
  </>:spot&&<>
    <div className="spot"><button onClick={()=>{edit(spot);show('pick')}}><MapPin size={20}/><span>{title(spot)}</span><ChevronDown size={18}/></button>
      <button aria-pressed={isFav} aria-label={tr('Избранное','Favorite')} onClick={()=>persist(isFav?favorites.filter(f=>coords(f)!==coords(spot)):[...favorites,spot])}><Star fill={isFav?'#ffd053':'none'}/></button>
    </div>
    {!state.online&&<aside>{tr('Без сети','Offline')}</aside>}
    {data&&hour.date<today&&<aside>{tr('Архивный прогноз','Past forecast')}</aside>}
    {state.error&&<aside>{state.error==='429'?tr('Лимит запросов. Повторите позже','Rate limited. Retry later'):tr('Ошибка загрузки','Could not update')}</aside>}
    {state.busy&&<aside>{tr('Обновляем прогноз…','Updating…')}</aside>}
    {!data&&!state.busy&&<p>{tr('Нет сохранённого прогноза','No saved forecast')}</p>}
    {data&&hour&&<>
    <div className="date"><button aria-label={tr('Предыдущий день','Previous day')} disabled={!d} onClick={()=>dayChange(-1)}><ChevronLeft/></button>
      <strong>{dayLabel}</strong><button aria-label={tr('Следующий день','Next day')} disabled={d>=days.length-1} onClick={()=>dayChange(1)}><ChevronRight/></button></div>
    <div className={big?'map big':'map'}>
      <SpotMap lat={spot.lat} lon={spot.lon} hour={hour} visible={visible} focus={focus} label={title(spot)} error={mapError}/>
      <strong>{stamp(hour)}</strong>
      <button ref={mapButton} aria-label={big?tr('Свернуть','Collapse'):tr('Раскрыть карту','Expand map')} onClick={()=>{expand(!big);highlight(-1);mapButton.current?.focus()}}>{big?<Minimize2/>:<Maximize2/>}</button>
    </div>
    <div className="line"><h2>{agree}</h2><button aria-label={settings+' · '+agree} onClick={()=>{edit(spot);show('settings')}}><Info size={16}/></button>
     <small>{diff(score.delta)} · {score.count}/{visible.length}</small></div>
    <div className="strip">{hours.map(h=><button key={h.ts} aria-label={stamp(h)+' '+diff(spread(selected(h.wind)).delta)} aria-current={h===hour} onClick={()=>select(h.ts)}><i className={'level'+spread(selected(h.wind)).level}/></button>)}</div>
    <div className="ticks">{['00','06','12','18','23'].map(x=><span key={x}>{x}</span>)}</div>
    {!big&&<div className="tabs">{[true,false].map(v=><button key={String(v)} aria-pressed={table===v} onClick={()=>tab(v)}>{v?tr('Таблица','Table'):tr('График','Chart')}</button>)}</div>}
    <div className={styles.filters} role="group" aria-label={tr('Модели прогноза','Forecast models')}>
      {names.map((name,i)=>{
        const enabled=visible.includes(i)
        const last=enabled&&visible.length===1
        return <button key={name} aria-pressed={enabled} disabled={last}
          title={last?tr('Оставьте хотя бы одну модель','Keep at least one model'):name}
          onClick={()=>toggleModel(i)}>
          <span style={{borderColor:colors[i],background:enabled?colors[i]:'transparent'}}>
            {enabled&&<Check size={12} strokeWidth={3.5}/>}
          </span>{name}
        </button>
      })}
    </div>
    {!big&&<>
      {table?<><h2>{wind}, {unit}</h2>{[hours.filter(h=>h.label<'12'),hours.filter(h=>h.label>='12')].flatMap(a=>a.length>12?[a.slice(0,12),a.slice(12)]:[a]).filter(a=>a.length).map(block)}</>:
      (['wind','temp'] as const).map(k=><section key={k}><div className="line"><h2>{k==='wind'?wind+', '+unit:temp+', °C'}</h2>{legend(k)}</div>
       <Suspense fallback={<div className="plot"/>}><Chart visible={visible} scale={scale} hours={hours} index={idx} field={k} label={k==='wind'?wind:temp} onChange={i=>select(hours[i].ts)}/></Suspense></section>)}
    </>}
    <div className="summary">
      <button disabled={!idx} aria-label={tr('Час назад','Previous hour')} onClick={()=>select(hours[idx-1].ts)}><ChevronLeft size={18}/></button>
      <strong>{stamp(hour)}</strong>
      <button disabled={idx===hours.length-1} aria-label={tr('Час вперёд','Next hour')} onClick={()=>select(hours[idx+1].ts)}><ChevronRight size={18}/></button>
      {big?<span>{gap} {diff(score.delta)}</span>:<><span>{range(selected(speeds(hour)))} {unit}</span><span>{range(selected(hour.temp))} °C</span></>}
    </div>
    {big&&<><small>{tr('Направление — откуда дует ветер','Direction — wind from')}</small>
      {names.map((name,i)=>visible.includes(i)&&<button className="model" key={name} aria-pressed={focus===i} onClick={()=>highlight(focus===i?-1:i)}>
        <span><b style={{color:colors[i]}}>●</b> {name}</span><span>{val(speeds(hour)[i])} {unit}</span><span>{hour.wind[i]!=null&&hour.wind[i]!>0&&hour.dir[i]!=null?val(hour.dir[i])+'° '+(ru?['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ']:['N','NE','E','SE','S','SW','W','NW'])[Math.round(hour.dir[i]!/45)%8]:'—'}</span><span>{val(hour.temp[i])} °C</span>
      </button>)}</>}
    <small>{hour.date} · {data.zone} · {spot.cell==='sea'?sea:nearest}</small>
    </>}
    <div className="update"><span>{data&&tr('Загружено ','Loaded ')}{data&&new Date(data.loaded).toLocaleString(lang,{timeZone:data.zone,dateStyle:'short',timeStyle:'short'})}</span>
    <button disabled={state.busy} onClick={state.refresh}><RefreshCw size={14}/>{tr('Обновить','Refresh')}</button></div>
  </>}
  {attribution}
 </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
