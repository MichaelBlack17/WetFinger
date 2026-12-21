import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {useEffect,useRef,useState} from 'react'
import {colors,finite,vector,type Hour} from './forecast.ts'

type Props={visible?:number[];target?:{zoom:number};lat:number;lon:number;hour?:Hour;focus?:number;pick?:(lat:number,lon:number)=>void;error:string;label:string}
export default function SpotMap({visible,target,lat,lon,hour,focus=-1,pick,error,label}:Props){
  const el=useRef<HTMLDivElement>(null)
  const map=useRef<L.Map|null>(null)
  const callback=useRef(pick)
  callback.current=pick
  const [failed,set]=useState(false)
  const [radius,size]=useState(60)
  useEffect(()=>{
    const box=el.current!
    const interactive=!!callback.current
    const m=map.current=L.map(box,{zoomControl:interactive,scrollWheelZoom:interactive,dragging:interactive,touchZoom:interactive,doubleClickZoom:interactive,keyboard:interactive,boxZoom:false}).setView([lat,lon],interactive?5:12)
    m.attributionControl.setPrefix(false)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'})
      .on('tileerror',()=>set(true)).on('tileload',()=>set(false)).addTo(m)
    m.on('click',e=>{
      const p=e.latlng.wrap()
      callback.current?.(+p.lat.toFixed(5),+p.lng.toFixed(5))
    })
    const observer=new ResizeObserver(()=>{
      m.invalidateSize()
      size(Math.min(box.clientWidth,box.clientHeight)/2-12)
    })
    observer.observe(box)
    return ()=>{observer.disconnect();m.remove();map.current=null}
  },[])
  useEffect(()=>{
    if(target&&pick)map.current?.setView([lat,lon],target.zoom,{animate:false})
  },[target])
  useEffect(()=>{map.current?.panTo([lat,lon],{animate:false})},[lat,lon])
  // A marker on the picking map stays anchored while the user pans.
  useEffect(()=>{
    if(!callback.current)return
    const point=L.circleMarker([lat,lon],{radius:7,color:'white',fillColor:'#e31331',fillOpacity:1}).addTo(map.current!)
    return ()=>{point.remove()}
  },[lat,lon])
  const max=Math.max(0,...(hour?.wind.filter((_,i)=>!visible||visible.includes(i)).filter(finite)??[]))
  return <>
    <div ref={el} className="tiles" aria-label={label}/>
    {failed&&<span className="tileError">{error} · {lat}, {lon}</span>}
    {!pick&&<svg className="arrows" aria-hidden="true">
      {hour?.wind.map((v,i)=>{
        if(visible&&!visible.includes(i))return null
        const arrow=vector(v,hour.dir[i],max)
        if(!arrow||(focus!==-1&&focus!==i))return null
        const l=arrow.length*radius, w=Math.min(l*0.4,11)
        return <g key={i} style={{transformOrigin:'center',transform:'rotate('+arrow.angle+'deg)'}}>
          <svg x="50%" y="50%" overflow="visible">
            <path d={`M-2 0V${w-l}H${-w/2}L0 ${-l}L${w/2} ${w-l}H2V0Z`} fill={colors[i]} stroke="white" strokeWidth=".8"/>
          </svg>
        </g>
      })}
      <circle cx="50%" cy="50%" r="6" stroke="white" strokeWidth="2" fill="#061529"/>
    </svg>}
  </>
}
