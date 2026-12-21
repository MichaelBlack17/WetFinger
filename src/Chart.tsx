import {useEffect,useRef} from 'react'
import {init,use,type ECharts} from 'echarts/core'
import {LineChart,ScatterChart} from 'echarts/charts'
import {GridComponent} from 'echarts/components'
import {SVGRenderer} from 'echarts/renderers'
import {convert,type Unit,colors,names,type Hour} from './forecast.ts'
use([LineChart,ScatterChart,GridComponent,SVGRenderer])
export function Chart({hours,index,onChange,field,label,scale,visible}:{visible:number[],scale:Unit,hours:Hour[],index:number,onChange:(i:number)=>void,field:'wind'|'temp',label:string}){
  const el=useRef<HTMLDivElement>(null)
  const chart=useRef<ECharts|null>(null)
  useEffect(()=>{
    const c=chart.current=init(el.current!,undefined,{renderer:'svg'})
    const ro=new ResizeObserver(()=>c.resize())
    ro.observe(el.current!)
    return ()=>{ro.disconnect();c.dispose()}
  },[])
  useEffect(()=>{
    chart.current!.setOption({
      animation:false, grid:{top:10,left:32,right:16,bottom:23},
      xAxis:{type:'category',boundaryGap:false,data:hours.map(h=>h.label.slice(0,2)),
        axisTick:{show:false},axisLine:{show:false},axisLabel:{color:'#cfdeeb',interval:2}},
      yAxis:{type:'value',scale:true,splitNumber:4,axisLabel:{color:'#cfdeeb',fontSize:11},splitLine:{lineStyle:{color:'#304b60'}}},
      series:visible.map(i=>({name:names[i],type:'line',silent:true,showSymbol:false,connectNulls:false,
        data:hours.map(h=>field==='wind'?convert(h.wind[i],scale):h.temp[i]),lineStyle:{width:2.6,color:colors[i]}}))
    },{notMerge:true})
  },[hours,field,scale,visible])
  useEffect(()=>{
    chart.current?.setOption({series:[
      ...visible.map(i=>({name:names[i]})),
      ...visible.map(i=>({
        type:'scatter',name:names[i]+'@',silent:true,symbolSize:9,z:5,
        itemStyle:{color:colors[i],opacity:1,borderWidth:1,borderColor:'#fff'},
        data:hours[index][field][i]===null?[]:[[index,field==='wind'?convert(hours[index].wind[i],scale):hours[index].temp[i]]]
      }))
    ]})
  },[hours,field,index,scale,visible])
  const move=(e:React.PointerEvent<HTMLDivElement>)=>{
    const rect=e.currentTarget.getBoundingClientRect()
    const pos=(e.clientX-rect.x-32)/(rect.width-48)
    onChange(Math.max(0,Math.min(hours.length-1,Math.round(pos*(hours.length-1)))))
  }
  return <div className="plot" role="slider" aria-label={label} tabIndex={0} aria-valuenow={index} aria-valuemax={hours.length-1}
    aria-valuetext={hours[index].label}
    onKeyDown={e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft')onChange(Math.max(0,Math.min(hours.length-1,index+(e.key==='ArrowRight'?1:-1))))}}
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e)}}
    onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(e)}}>
    <div ref={el} style={{height:'100%'}}/>
    <div className="cursor"><i style={{left:index/(hours.length-1)*100+'%'}}/></div>
  </div>
}
