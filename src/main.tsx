import {useAppInfo} from './Updates.tsx'
import {Install} from './Install.tsx'
import {Planner} from './Planner.tsx'
import {useEffect,useRef,useState,lazy,Suspense} from 'react'
import {SpotFinder} from './SpotFinder.tsx'
import {createRoot} from 'react-dom/client'
import {Check,Settings,Star,ChevronLeft,ChevronRight,ChevronDown,MapPin,Maximize2,Minimize2,RefreshCw,X,Info} from 'lucide-react'
import {language} from './api.ts'
import {convert,type Unit,clock,colors,finite,names,type Hour,type Spot,type Val} from './forecast.ts'
import {local,save,read,write,useForecast} from './storage.ts'
import {agreement,limits,type Metric} from './agreement.ts'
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
 const appInfo=useAppInfo(ru)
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
 const [gusts,setGusts]=useState(local('gusts')==='true')
 const gustLabel=tr('Порывы','Gusts')
 const speeds=(h:Hour,peak=false)=>(peak?h.gust??[null,null,null]:h.wind).map(v=>convert(v,scale))
 const series=gusts?hours.map(h=>({...h,wind:h.gust??[null,null,null]})):hours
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
 const [expanded,setExpanded]=useState(false)
 const helpTitle=tr('Что такое согласованность?','What is forecast agreement?')
 const modelTitle=tr('Модели и точность прогноза','Models and forecast accuracy')
 const modelHelp=<>
   <p>{tr('WetFinger сравнивает три глобальные модели. Ветер прогнозируется на высоте 10 м, температура воздуха — на высоте 2 м. Для порывов выберите отдельный режим графика.','WetFinger compares three global models. Wind is forecast at 10 m above the surface and air temperature at 2 m. Use the separate gust view to display gusts.')}</p>
   {[
     ['ECMWF IFS 0.25°','ecmwf-api',tr('Европейский центр среднесрочных прогнозов погоды. В WetFinger используется сетка около 25 км. Исходные значения идут с шагом в три часа, между ними показаны расчётные значения.','European Centre for Medium-Range Weather Forecasts. WetFinger uses the roughly 25 km grid. Values between the three-hourly data points are interpolated.')],
     ['GFS Global','gfs-api',tr('Модель NOAA, США. Шаг сетки для приземного ветра около 13 км. Сравните с другими моделями, когда начнётся усиление ветра и как долго оно продлится.','NOAA, United States. The near-surface wind grid is about 13 km. Compare when stronger winds start and how long they last across models.')],
     ['ICON Global','dwd-api',tr('Модель метеослужбы Германии DWD. Шаг сетки около 11 км. Даже на такой сетке узкая бухта и открытая вода могут попасть в одну ячейку.','German Weather Service (DWD). Grid spacing is about 11 km. Even at this spacing, a sheltered bay and open water can share a grid cell.')]
   ].map(([label,url,description],i)=><section key={url}>
     <h2><span style={{color:colors[i]}}>●</span> {label}</h2>
     <p>{description} <a href={'https://open-meteo.com/en/docs/'+url} target="_blank" rel="noopener noreferrer">{tr('Источник','Source')} ↗</a></p>
   </section>)}
   <h2>{tr('Какая модель точнее?','Which model is more accurate?')}</h2>
   <p>{tr('Шаг сетки — расстояние между точками данных. Более мелкая сетка не гарантирует меньшую ошибку. У берега ветер зависит от рельефа и бриза. Чем дальше срок прогноза, тем больше обычно неопределённость.','Grid spacing is the distance between data points. A finer grid does not guarantee smaller errors. Terrain and sea breezes affect coastal winds. Uncertainty generally increases with lead time.')}</p>
   <p>{tr('Точность проверяют по наблюдениям. Например, сравните прогнозы за сутки до старта с замерами на споте в тот же час. Повторите в разные дни. Если обещали 9 м/с, а измерили 6 м/с, ошибка по скорости — 3 м/с. Направление проверяйте отдельно.','Check forecasts against observations. Compare forecasts made 24 hours ahead with readings at the spot for the forecast hour. Repeat over several days. A forecast of 9 m/s and a reading of 6 m/s give an absolute speed error of 3 m/s. Check direction separately.')}</p>
   <p>{tr('WetFinger не сверяет прогнозы с местной станцией. Согласованность показывает близость моделей друг к другу, а точность — к реальному ветру.','WetFinger does not verify forecasts against a local station. Agreement measures how close the models are to each other. Accuracy measures how close they are to the observed wind.')}</p>
 </>
 const levels=ru?['Мало данных','Высокая','Хорошая','Средняя','Низкая','Очень низкая']:['Insufficient data','High','Good','Moderate','Low','Very low']
 const labels={vector:tr('Векторы','Vectors'),speed:tr('Скорость','Speed'),direction:tr('Направление','Direction')}
 const scores=hours.map(h=>agreement(h,visible))
 const score=scores[idx]
 function amount(metric:Metric,x:number){
   return metric==='direction'?val(x)+'°':val(convert(x,scale))+' '+unit
 }
 function diff(metric:Metric,x:Val){
   if(x===null)return '—'
   const shown=amount(metric,x)
   return (limits[metric].some(t=>x>t&&shown===amount(metric,t))?'>':'')+shown
 }
 const help=<>
   <p>{tr('Согласованность показывает, насколько похожи прогнозы ветра в одном месте на один и тот же час. Чем ближе стрелки по длине и углу, тем выше согласованность.','Agreement compares wind forecasts for the same place and hour. Arrows with similar lengths and directions indicate closer agreement.')}</p>
   <h2>{tr('Как читать полосу','Reading the strip')}</h2>
   <p>{tr('Каждое деление — один час. Для общей полосы вычисляем средний вектор ветра и среднеквадратичное отклонение от него. При одинаковой скорости встречные ветры дадут большой разброс.','Each segment covers one hour. The main strip uses the root mean square distance from the mean wind vector. Opposing winds at the same speed can have a large spread.')}</p>
   <p>{tr('Раскройте «Разброс по моделям». Для скорости сравниваем максимум и минимум. Для направления берём наибольший угол между парами стрелок по короткой дуге. Между 350° и 10° всего 20°.','Expand “Model spread”. Speed spread is the highest minus the lowest speed. Direction spread is the largest shortest angle between any two arrows. From 350° to 10° the gap is just 20°.')}</p>
   <h2>{tr('Пример','Example')}</h2>
   <p>{tr('При скоростях','For speeds of')} {[8,7,9].map(v=>val(convert(v,scale))).join(' / ')} {unit} {tr('и направлениях 260°, 260° и 290° векторное отклонение равно','and directions of 260°, 260° and 290°, vector spread is')} {amount('vector',2.164695)}. {labels.speed} · {amount('speed',2)}. {labels.direction} · 30°.</p>
   <h2>{tr('Шкала WetFinger','WetFinger scale')}</h2>
   <p>{tr('Верхние границы включены. Цвет определяется до округления.','Upper bounds are inclusive. Colors use unrounded values.')}</p>
   <div className={styles.scale}>
     <span>{tr('Уровень','Level')}</span>{Object.values(labels).map(x=><span key={x}>{x}</span>)}
     {levels.slice(1).map((label,i)=><div key={label}>
       <strong className={'level'+(i+1)}>{label}</strong>
       {(['vector','speed','direction'] as const).map(m=><span key={m}>{i===4?'>':'≤'} {amount(m,limits[m][Math.min(i,3)])}</span>)}
     </div>)}
   </div>
   <h2>{tr('Что значит 2/3?','What does 2/3 mean?')}</h2>
   <p>{tr('Из трёх включённых моделей у двух есть данные для вектора. При штиле учитываем нулевой вектор без направления. Если для отдельной полосы доступно меньше двух значений, она серая.','Two of three enabled models have usable vectors. Calm counts as a zero vector without a direction. A strip is gray when fewer than two values are available for that measure.')}</p>
   <p>{tr('Даже полное совпадение прогнозов не гарантирует точность. Проверяйте условия на месте.','Even perfect agreement does not guarantee accuracy. Check local conditions.')}</p>
 </>
 const isFav=favorites.some(s=>spot&&coords(s)===coords(spot))
 function strip(metric:Metric){
   return <div className="strip" data-metric={metric}>{hours.map((h,i)=>{
     const {delta,level}=scores[i][metric]
     const text=[stamp(h),labels[metric],levels[level],diff(metric,delta)].join(' · ')
     return <button key={h.ts} title={text} aria-label={text} aria-current={h===hour} onClick={()=>select(h.ts)}><i className={'level'+level}/></button>
   })}</div>
 }
 const ticks=<div className="ticks">{hours.map((h,i)=>{
   const marked=i===idx||Math.abs(i-idx)>1&&(i===0||i===hours.length-1||['06','12','18'].includes(h.label.slice(0,2)))
   return <span key={h.ts} aria-current={i===idx}>{marked?h.label.slice(0,2):''}</span>
 })}</div>
 function bearingRange(){
   const a=score.bearings
   if(a.length<2)return ''
   const first=a[0],last=a[a.length-1]
   if(first===last)return val(first)+'°'
   if((last-first+360)%360>180)return a.map(x=>val(x)+'°').join(' · ')
   return val(first)+'–'+val(last)+'°'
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
   return <div className="legend">{names.map((name,i)=>visible.includes(i)&&<span key={name}><b style={{color:colors[i]}}>●</b> {name} <strong>{val(field==='wind'?speeds(hour,gusts)[i]:hour.temp[i])}</strong></span>)}</div>
 }
 function block(row:Hour[]){
   return <table key={row[0].ts}><thead><tr><th></th>{row.map(h=><th key={h.ts} className={h===hour?'sel':''}><button aria-label={stamp(h)} onClick={()=>select(h.ts)}>{h.label.slice(0,2)}{stamp(h)!==h.label&&<small style={{display:'block',fontSize:8}}>{h.offset.replace('GMT','')}</small>}</button></th>)}</tr></thead>
    <tbody>{names.map((name,i)=>visible.includes(i)&&<tr key={name}><th scope="row"><b style={{color:colors[i]}}>●</b> {name}</th>
      {row.map(h=><td key={h.ts} className={h===hour?'sel':''}><button aria-label={name+' '+stamp(h)+' '+val(speeds(h,gusts)[i])} onClick={()=>select(h.ts)}>{val(speeds(h,gusts)[i])}</button></td>)}
    </tr>)}</tbody></table>
 }
 return <main className={styles.page}>
  <header><img src={import.meta.env.BASE_URL+'mark.svg'} alt=""/><strong>WetFinger</strong>
    {panel?translations:<button aria-label={settings} onClick={()=>{edit(spot??example);show('settings')}}><Settings/></button>}
    {panel&&spot&&<button aria-label={tr('Закрыть','Close')} onClick={()=>show('')}><X/></button>}
  </header>
  {appInfo.ui}
  <Install ru={ru} panel={panel}/>
  {storageError&&<aside>{tr('Хранилище недоступно. Данные только в памяти.','Storage unavailable. Using memory only.')}</aside>}
  {spot&&<Planner key={coords(spot)} id={coords(spot)} title={title(spot)} data={data} visible={visible} online={state.online} busy={state.busy} error={!!state.error}
    refresh={state.refresh} ru={ru} unit={unit} scale={scale} panel={panel} show={show} go={ts=>{select(ts);show('');expand(false)}}/>}
  {['ride','gear','alerts'].includes(panel)?null:panel==='pick'?<>
    <h1>{choose}</h1>
    <SpotFinder key={finderVersion+lang} ru={ru} onBusy={setFinding} onPoint={(p,name,zoom)=>{
      setDraft(prev=>({...prev,lat:p.lat,lon:p.lon,name}))
      setTarget({zoom})
    }}/>
    <div className="pickmap"><SpotMap lat={valid?draft.lat:example.lat} lon={valid?draft.lon:example.lon} pick={pick} target={target} error={mapError} label={choose}/></div>
    <div className="pair">{(['lat','lon'] as const).map((k,i)=><label key={k}>{i?tr('Долгота','Longitude'):tr('Широта','Latitude')}
      <input type="number" step="any" min={i?-180:-90} max={i?180:90} value={finite(draft[k])?draft[k]:''} onChange={e=>edit({...draft,[k]:e.target.valueAsNumber,name:''})}/>
    </label>)}</div>
    {!valid&&<aside>{tr('Проверьте координаты','Check coordinates')}</aside>}
    <label>{tr('Название спота','Spot name')}<input maxLength={60} value={draft.name} onChange={e=>edit({...draft,name:e.target.value})}/></label>
    {mode}
    <button className="primary" disabled={!valid||finding} onClick={()=>open({...draft,name:draft.name.trim()})}>{tr('Открыть прогноз','Open forecast')}</button>
    {!!favorites.length&&<h2>{tr('Избранное','Favorites')}</h2>}
    {favorites.map(f=><button className="favorite" key={coords(f)} onClick={()=>open(f)}><Star size={16}/>{title(f)}</button>)}
  </>:panel==='agreement'||panel==='models'?<>
    <h1>{panel==='models'?modelTitle:helpTitle}</h1>
    {panel==='models'?modelHelp:help}
    <button className="primary" onClick={()=>show('')}>{tr('Понятно','Got it')}</button>
  </>:panel==='settings'?<>
    <h1>{settings}</h1>{unitPicker}{mode}
    <p>{tr('Для озёр используйте ближайшую ячейку. На море модель может выбрать точку вдали от берега.','Use nearest for lakes. Sea mode may select a distant offshore cell.')}</p>
    <button className="primary" onClick={()=>{if(spot?.cell===draft.cell)show('');else open(draft)}}>{tr('Применить','Apply')}</button>
    {appInfo.button}
    <details className={styles.guide}><summary>{modelTitle}</summary>{modelHelp}</details>
    <details className={styles.guide}><summary>{helpTitle}</summary>{help}</details>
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
    <div className="line"><h2>{agree}</h2><button aria-label={helpTitle} onClick={()=>show('agreement')}><Info size={18}/></button>
     <small><strong className={'level'+score.vector.level}>{levels[score.vector.level]}</strong> · {score.vector.count}/{visible.length}</small></div>
    {strip('vector')}{ticks}
    <button className={styles.disclose} aria-expanded={expanded} aria-controls="spread-details" onClick={()=>setExpanded(!expanded)}>
      {tr('Разброс по моделям','Model spread')}<ChevronDown size={18}/>
    </button>
    <div hidden={!expanded} id="spread-details" className={styles.breakdown}>
      {expanded&&<>
        <div><b>{labels.speed}</b><small>{score.speed.count>=2&&range(selected(speeds(hour)))+' '+unit}</small><strong>{diff('speed',score.speed.delta)}</strong></div>
        {strip('speed')}
        <div><b>{labels.direction}</b><small>{bearingRange()}</small><strong>{diff('direction',score.direction.delta)}</strong></div>
        {strip('direction')}{ticks}
      </>}
    </div>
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
      <button aria-label={modelTitle} onClick={()=>show('models')}><Info size={18}/></button>
    </div>
    {!big&&<>
      <div className={styles.mode}>{[wind,gustLabel].map((name,i)=><button key={name} aria-pressed={gusts===!!i} onClick={()=>{setGusts(!!i);save('gusts',String(!!i))}}>{name}</button>)}
        <small>{gusts?tr('Макс. за предыдущий час','Previous hour max'):tr('Порывы','Gusts')+' '+range(selected(speeds(hour,true)))+' '+unit}</small>
      </div>
      {table?<><h2>{gusts?gustLabel:wind}, {unit}</h2>{[hours.filter(h=>h.label<'12'),hours.filter(h=>h.label>='12')].flatMap(a=>a.length>12?[a.slice(0,12),a.slice(12)]:[a]).filter(a=>a.length).map(block)}</>:
      (['wind','temp'] as const).map(k=><section key={k}><div className="line"><h2>{k==='wind'?(gusts?gustLabel:wind)+', '+unit:temp+', °C'}</h2>{legend(k)}</div>
       <Suspense fallback={<div className="plot"/>}><Chart visible={visible} scale={scale} hours={k==='wind'?series:hours} index={idx} field={k} label={k==='wind'?(gusts?gustLabel:wind):temp} onChange={i=>select(hours[i].ts)}/></Suspense></section>)}
    </>}
    <div className="summary">
      <button disabled={!idx} aria-label={tr('Час назад','Previous hour')} onClick={()=>select(hours[idx-1].ts)}><ChevronLeft size={18}/></button>
      <strong>{stamp(hour)}</strong>
      <button disabled={idx===hours.length-1} aria-label={tr('Час вперёд','Next hour')} onClick={()=>select(hours[idx+1].ts)}><ChevronRight size={18}/></button>
      {big?<span>{labels.vector} · {diff('vector',score.vector.delta)}</span>:<><span>{gusts?gustLabel+' ':''}{range(selected(speeds(hour,gusts)))} {unit}</span><span>{range(selected(hour.temp))} °C</span></>}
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
