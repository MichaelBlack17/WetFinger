import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { forecastUrl, language, models, type Spot, type Cell } from './api.ts'
import styles from './screen.module.css'

const copy = {
  ru: { title:'Сравнение прогнозов', spot:'Спот', cell:'Ячейка', dahab:'Дахаб · Лагуна', lake:'Плещеево озеро', nearest:'Ближайшая', sea:'Море', wind:'Ветер', air:'Воздух', model:'Модель', unit:'м/с', from:'Откуда', loading:'Загрузка прогноза…', error:'Нет ответа от Open-Meteo', refresh:'Обновить', note:'Тестовая сборка · Этап 1', source:'Данные', lang:'Язык', utc:'Время прогноза' },
  en: { title:'Forecast comparison', spot:'Spot', cell:'Grid cell', dahab:'Dahab · Lagoon', lake:'Lake Pleshcheyevo', nearest:'Nearest', sea:'Sea', wind:'Wind', air:'Air', model:'Model', unit:'m/s', from:'From', loading:'Loading forecast…', error:'Open-Meteo unavailable', refresh:'Refresh', note:'Preview · Stage 1', source:'Data', lang:'Language', utc:'Forecast time' }
}
type Forecast = { hourly: Record<string, (number|null)[]> }
function saved() {
  try { return localStorage.getItem('wf-lang') } catch { return null }
}
function App() {
  const [lang,setLang] = useState(() => language(saved(),navigator.language))
  const [spot,setSpot] = useState<Spot>('dahab')
  const [cell,setCell] = useState<Cell>('nearest')
  const [revision,reload] = useState(0)
  const [result,setResult] = useState<Forecast | 'error' | null>(null)
  const t = copy[lang]
  useEffect(() => {
    document.documentElement.lang = lang
    try { localStorage.setItem('wf-lang',lang) } catch { /* session only */ }
  },[lang])
  useEffect(() => {
    const controller = new AbortController()
    setResult(null)
    fetch(forecastUrl(spot,cell),{signal: AbortSignal.any([controller.signal,AbortSignal.timeout(15000)])})
      .then(async r => {
        if (!r.ok) throw Error()
        const data = await r.json()
        if (!Array.isArray(data.hourly?.time)) throw Error()
        if (!controller.signal.aborted) setResult(data)
      }).catch(() => { if (!controller.signal.aborted) setResult('error') })
    return () => controller.abort()
  },[spot,cell,revision])
  const h = result && result !== 'error' ? result.hourly : null
  const i = h?.time.findIndex(x=>x !== null && x*1000 >= Date.now()) ?? -1
  const fmt = new Intl.NumberFormat(lang,{maximumFractionDigits:1})
  function value(key:string,unit:string) {
    const n = h?.[key]?.[i]
    return n == null ? '—' : fmt.format(n)+unit
  }
  return <main className={styles.page}>
    <header><strong>WetFinger</strong><div aria-label={t.lang} role="group">
      {(['ru','en'] as const).map(x=><button key={x} aria-pressed={lang===x} onClick={()=>setLang(x)}>{x.toUpperCase()}</button>)}
    </div></header>
    <p>{t.note}</p><h1>{t.title}</h1>
    <section>
      <label>{t.spot}<select value={spot} onChange={e=>setSpot(e.target.value as Spot)}><option value="dahab">{t.dahab}</option><option value="lake">{t.lake}</option></select></label>
      <label>{t.cell}<select value={cell} onChange={e=>setCell(e.target.value as Cell)}><option value="nearest">{t.nearest}</option><option value="sea">{t.sea}</option></select></label>
    </section>
    <article aria-live="polite">
      {h && i>=0 ? <>
        <p>{t.utc} · {new Date(h.time[i]! * 1000).toLocaleString(lang,{dateStyle:'short',timeStyle:'short',timeZone:'UTC'})} UTC</p>
        <table><thead><tr>{[t.model,t.wind,t.from,t.air].map(x=><th key={x}>{x}</th>)}</tr></thead>
        <tbody>{models.map((m,k)=><tr key={m}>
          <th scope="row">{['ECMWF','GFS','ICON'][k]}</th>
          <td>{value('wind_speed_10m_'+m,' '+t.unit)}</td>
          <td>{value('wind_direction_10m_'+m,'°')}</td>
          <td>{value('temperature_2m_'+m,' °C')}</td>
        </tr>)}</tbody></table>
      </> : <p>{result?t.error:t.loading}</p>}
    </article>
    <button onClick={()=>reload(revision+1)} disabled={!result}>{t.refresh}</button>
    <footer>{t.source} · <a href="https://open-meteo.com/">Open-Meteo</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></footer>
  </main>
}
createRoot(document.getElementById('root')!).render(<App/>)
