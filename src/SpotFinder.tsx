import {useEffect,useRef,useState} from 'react'
import {LocateFixed,MapPin,Search,X} from 'lucide-react'
import {parseInput,point,searchPlaces,type Place,type Point} from './location.ts'
import styles from './finder.module.css'

type Props={
  ru:boolean
  onPoint:(p:Point,name:string,zoom:number)=>void
  onBusy:(value:boolean)=>void
}
export function SpotFinder({ru,onPoint,onBusy}:Props){
  const tr=(r:string,en:string)=>ru?r:en
  const [query,setQuery]=useState('')
  const [results,setResults]=useState<Place[]>([])
  const [message,setMessage]=useState('')
  const [link,setLink]=useState('')
  const [busy,setBusy]=useState<'gps'|'search'|null>(null)
  const pending=useRef<AbortController|null>(null)
  const timer=useRef<number|undefined>(undefined)
  const finder=useRef<HTMLElement>(null)
  const [active,setActive]=useState(-1)
  const input=useRef<HTMLInputElement>(null)
  const label=tr('Название, координаты или ссылка','Place, coordinates or link')
  useEffect(()=>()=>{
    clearTimeout(timer.current)
    pending.current?.abort()
    onBusy(false)
  },[onBusy])
  useEffect(()=>{
    function dismiss(e:Event){
      if(finder.current?.contains(e.target as Node))return
      if(timer.current!==undefined||busy==='search'||results.length)reset()
    }
    document.addEventListener('pointerdown',dismiss)
    document.addEventListener('focusin',dismiss)
    return ()=>{
      document.removeEventListener('pointerdown',dismiss)
      document.removeEventListener('focusin',dismiss)
    }
  },[busy,results])
  function finish(){
    setBusy(null)
    onBusy(false)
  }
  function reset(){
    clearTimeout(timer.current)
    timer.current=undefined
    pending.current?.abort()
    setActive(-1)
    setResults([])
    setLink('')
    setMessage('')
    finish()
  }
  function start(action:'gps'|'search'){
    reset()
    pending.current=new AbortController()
    setBusy(action)
    onBusy(true)
    return pending.current.signal
  }
  function choose(p:Point,name='',zoom=14){
    reset()
    setQuery('')
    input.current?.blur()
    onPoint(p,name,zoom)
  }
  function locate(){
    setQuery('')
    const signal=start('gps')
    const unavailable=tr('Местоположение недоступно. Проверьте геолокацию устройства.','Location unavailable. Check your device settings.')
    function fail(code:number){
      if(signal.aborted)return
      finish()
      setMessage(code===1?tr('Разрешите доступ к геопозиции в настройках сайта или выберите точку вручную.','Allow location in site settings or choose a point manually.'):
        code===3?tr('Время ожидания истекло. Попробуйте ещё раз.','Location timed out. Try again.'):unavailable)
    }
    try{
      if(!navigator.geolocation){fail(2);return}
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(signal.aborted)return
        const p=point(coords.latitude,coords.longitude)
        if(!p){fail(2);return}
        choose({lat:+p.lat.toFixed(6),lon:+p.lon.toFixed(6)},'',16)
        setMessage(tr('Точность устройства','Device accuracy')+' ±'+Math.ceil(coords.accuracy)+tr(' м',' m'))
      },err=>fail(err.code),{enableHighAccuracy:true,timeout:15000,maximumAge:0})
    }catch{fail(2)}
  }
  function change(value:string){
    reset()
    setQuery(value)
    const parsed=parseInput(value)
    if(parsed.kind==='place'&&parsed.text.length>=3&&/\p{L}/u.test(parsed.text)&&!/[/:@°]/.test(parsed.text)){
      timer.current=window.setTimeout(()=>void lookup(parsed.text),350)
    }
  }
  function selectPlace(p:Place){choose(p,p.name.slice(0,60),12)}
  function submit(){
    if(results[active])return selectPlace(results[active])
    reset()
    const parsed=parseInput(query)
    if(parsed.kind==='point'||parsed.kind==='center'){
      choose(parsed.point)
      if(parsed.kind==='center')setMessage(tr('В ссылке только центр карты. Уточните точку касанием.','Map center only. Tap the map to refine the point.'))
      return
    }
    if(parsed.kind==='link'){
      setLink(parsed.url)
      setMessage(tr('В ссылке нет координат. Откройте её и скопируйте координаты метки или полный адрес из браузера.','No coordinates in this link. Open it and copy the pin coordinates or the full browser URL.'))
      return
    }
    if(parsed.kind!=='place'||parsed.text.length<2){
      setMessage(parsed.kind==='unsupported'?tr('Используйте ссылку Яндекс Карт или Google Maps.','Use a Yandex Maps or Google Maps link.'):tr('Проверьте название или координаты. Пример: 28.476, 34.506','Check the name or coordinates. Example: 28.476, 34.506'))
      return
    }
    void lookup(parsed.text)
  }
  async function lookup(text:string){
    const signal=start('search')
    try{
      const list=await searchPlaces(text,ru?'ru':'en',signal)
      if(signal.aborted)return
      setResults(list)
      if(!list.length)setMessage(tr('Совпадений нет. Попробуйте ближайший город или координаты.','No matches. Try a nearby town or coordinates.'))
    }catch{
      if(!signal.aborted)setMessage(tr('Поиск недоступен. Проверьте сеть или введите координаты.','Search unavailable. Check your connection or enter coordinates.'))
    }finally{if(!signal.aborted)finish()}
  }
  return <section ref={finder} className={styles.finder}>
    <div className={styles.box}>
    <form role="search" onSubmit={e=>{e.preventDefault();submit()}}>
      <input ref={input} aria-label={label} placeholder={label} value={query} enterKeyHint="search" autoComplete="off" maxLength={8192}
        role="combobox" aria-autocomplete="list" aria-expanded={!!results.length}
        aria-controls={results.length?'places':undefined} aria-activedescendant={active>=0?'place-'+active:undefined}
        onChange={e=>change(e.target.value)}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing)return
          if(e.key==='Escape'){e.preventDefault();reset();return}
          if(!results.length||!['ArrowDown','ArrowUp'].includes(e.key))return
          e.preventDefault()
          const next=e.key==='ArrowDown'?(active+1)%results.length:active<=0?results.length-1:active-1
          setActive(next)
          document.getElementById('place-'+next)?.scrollIntoView({block:'nearest'})
        }}/>
      {query&&<button type="button" aria-label={tr('Очистить','Clear')} onClick={()=>{reset();setQuery('');input.current?.focus()}}><X size={17}/></button>}
      <button type="submit" disabled={!query.trim()||!!busy} aria-label={tr('Найти','Search')}><Search size={20}/></button>
    </form>
    {results.length>0&&<div className={styles.list}>
      <div id="places" role="listbox" aria-label={tr('Места','Places')}>
        {results.map((p,i)=><button key={i} id={'place-'+i} role="option" aria-selected={active===i} tabIndex={-1}
          onClick={()=>selectPlace(p)}><MapPin size={17}/><span>{p.name}<small>{p.region} · {p.lat.toFixed(4)}, {p.lon.toFixed(4)}</small></span></button>)}
      </div>
      <small>Open-Meteo · GeoNames</small>
    </div>}
    </div>
    <button className={styles.locate} onClick={busy?reset:locate}><LocateFixed size={18}/>{busy?tr('Отменить','Cancel'):tr('Моё местоположение','My location')}</button>
    <div role="status">{busy==='gps'?tr('Определяем координаты…','Locating…'):busy==='search'?tr('Ищем…','Searching…'):message}</div>
    {link&&<a href={link} target="_blank" rel="noopener noreferrer">{tr('Открыть в картах ↗','Open in maps ↗')}</a>}
  </section>
}
