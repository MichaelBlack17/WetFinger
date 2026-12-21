export type Point = {lat:number; lon:number}
export type Place = Point & {name:string; region:string}
export type Input =
  | {kind:'point'|'center'; point:Point}
  | {kind:'place'; text:string}
  | {kind:'link'; url:string}
  | {kind:'invalid'|'unsupported'}

const decimal = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/

export function point(lat:number, lon:number):Point|null {
  return Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat)<=90 && Math.abs(lon)<=180 ? {lat,lon} : null
}

// Plain coordinates are latitude first. Yandex map parameters are longitude first.
function pair(value:string, reverse=false):Point|null {
  const clean=value.trim().replace(/−/g,'-').replace(/°/g,'').trim()
  const parts=/[;\s]/.test(clean) && !/,\s+/.test(clean)
    ? clean.split(/\s*;\s*|\s+/).map(x=>x.replace(',','.'))
    : clean.split(/\s*,\s*/)
  if(parts.length!==2 || !parts.every(x=>decimal.test(x)))return null
  const [a,b]=parts.map(Number)
  return reverse?point(b,a):point(a,b)
}

function dms(text:string):Point|null {
  const match=text.match(/^(\d{1,2})°\s*(\d{1,2})['′]\s*(\d+(?:[.,]\d+)?)["″]\s*([NS])[,\s]+(\d{1,3})°\s*(\d{1,2})['′]\s*(\d+(?:[.,]\d+)?)["″]\s*([EW])$/i)
  if(!match)return null
  function degrees(i:number){
    const min=Number(match![i+1]),sec=Number(match![i+2].replace(',','.'))
    if(min>=60||sec>=60)return NaN
    return (Number(match![i])+min/60+sec/3600)*(/[SW]/i.test(match![i+3])?-1:1)
  }
  return point(degrees(1),degrees(5))
}

function parsed(p:Point|null,center=false):Input {
  return p?{kind:center?'center':'point',point:p}:{kind:'invalid'}
}

export function parseInput(input:string):Input {
  const s=input.trim()
  const direct=pair(s)??dms(s)
  if(direct)return parsed(direct)
  if(!s||/^[\d\s°.,;−+\-]+$/.test(s)||/^\d+°/.test(s))return {kind:'invalid'}
  const isLink=/^(?:[a-z][\w+.-]*:|(?:[\w-]+\.)+[a-z]{2,}\/)/i.test(s)
  if(!isLink)return {kind:'place',text:s}
  try {
    const url=new URL(/^https?:\/\//i.test(s)?s:'https://'+s)
    if(url.username||url.password||url.port||!/^https?:$/.test(url.protocol))return {kind:'unsupported'}
    const host=url.hostname.replace(/^www\./,'')
    const yandex=/^(?:maps\.)?yandex\.(ru|com|by|kz|uz|com\.tr)$/.test(host)
    const google=/^(?:maps\.)?google\.(com|ru|de|fr|es|it|co\.uk|com\.tr|com\.eg|com\.au|ca|nl|pl|in|co\.in|co\.jp|gr|pt|ae|kz|by)$/.test(host)
    const short=host==='maps.app.goo.gl'||(host==='goo.gl'&&url.pathname.startsWith('/maps/'))||
      (host==='ya.ru'&&url.pathname.startsWith('/maps/'))
    if(google&&!host.startsWith('maps.')&&!/^\/maps(?:\/|$)/.test(url.pathname))return {kind:'unsupported'}
    if(!short&&!google&&!yandex)return {kind:'unsupported'}
    url.protocol='https:'
    const link:Input={kind:'link',url:url.href}
    if(short)return link
    const params=url.searchParams
    const path=decodeURIComponent(url.pathname)
    if(yandex){
      for(const field of ['whatshere[point]','pt','point']){
        const v=params.get(field)
        if(v)return parsed(pair(v.split('~')[0].split(',').slice(0,2).join(','),true))
      }
      if(params.has('ll'))return parsed(pair(params.get('ll')!,true),true)
      return link
    }
    const pin=(path+' '+(params.get('data')??'')).match(/!3d([+-]?[\d.]+)!4d([+-]?[\d.]+)/)
    if(pin)return parsed(point(Number(pin[1]),Number(pin[2])))
    for(const field of ['query','q','destination','daddr']){
      const v=params.get(field)
      if(!v)continue
      const value=v.replace(/^loc:/,'').trim()
      const p=pair(value)??dms(value)
      if(p)return parsed(p)
      if(/^[+\d.\-]+\s*,/.test(value))return {kind:'invalid'}
    }
    const place=path.match(/\/(?:place|search)\/([^/]+)/)?.[1]?.replaceAll('+',' ')
    if(place){
      const p=pair(place)??dms(place)
      if(p)return parsed(p)
    }
    const center=path.match(/@([+-]?[\d.]+),([+-]?[\d.]+)/)
    if(center)return parsed(point(Number(center[1]),Number(center[2])),true)
    const ll=params.get('center')??params.get('ll')
    return ll?parsed(pair(ll),true):link
  }catch{return {kind:'unsupported'}}
}

export async function searchPlaces(text:string,lang:string,signal:AbortSignal):Promise<Place[]> {
  const query=new URLSearchParams({name:text,language:lang,count:'6',format:'json'})
  const response=await fetch('https://geocoding-api.open-meteo.com/v1/search?'+query,{signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])})
  if(!response.ok)throw Error('search')
  const {results=[]}=await response.json()
  const list:Place[]=[]
  for(const item of results){
    const coords=point(item.latitude,item.longitude)
    if(coords&&typeof item.name==='string'){
      const region=[...new Set([item.admin1,item.country].filter(Boolean))].join(', ')
      list.push({...coords,name:item.name,region})
    }
  }
  return list
}
