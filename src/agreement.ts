import {finite,type Hour,type Val} from './forecast.ts'

export const limits={
  vector:[0.5,1.5,2.5,4],
  speed:[0.5,1,2,3],
  direction:[15,30,45,90]
}
export type Metric=keyof typeof limits
function measure(metric:Metric,count:number,value:number){
  // Ignore floating point noise at thresholds, before display rounding.
  const delta=count<2?null:Number(value.toFixed(10))
  const level=delta===null?0:1+limits[metric].filter(x=>delta>x).length
  return {delta,count,level}
}

export function agreement(hour:Pick<Hour,'wind'|'dir'>,visible:number[]){
  const speeds:number[]=[],angles:number[]=[],vectors:{x:number,y:number}[]=[]
  for(const i of visible){
    const speed=hour.wind[i],from=hour.dir[i]
    if(!finite(speed))continue
    speeds.push(speed)
    if(speed===0){
      vectors.push({x:0,y:0})
    }else if(finite(from)){
      angles.push(from%360)
      const rad=from*Math.PI/180
      vectors.push({x:-speed*Math.sin(rad),y:-speed*Math.cos(rad)})
    }
  }
  const n=vectors.length
  const mx=vectors.reduce((sum,v)=>sum+v.x,0)/(n||1)
  const my=vectors.reduce((sum,v)=>sum+v.y,0)/(n||1)
  const variance=vectors.reduce((sum,v)=>sum+(v.x-mx)**2+(v.y-my)**2,0)/(n||1)
  let maxAngle=0
  for(const a of angles)for(const b of angles){
    const distance=Math.abs(a-b)
    maxAngle=Math.max(maxAngle,Math.min(distance,360-distance))
  }
  // Start after the largest empty arc so 350° and 10° bracket north.
  angles.sort((a,b)=>a-b)
  let start=0,largest=-1
  angles.forEach((angle,i)=>{
    const gap=(angles[i+1]??angles[0]+360)-angle
    if(gap>largest){largest=gap;start=(i+1)%angles.length}
  })
  const bearings=angles.slice(start).concat(angles.slice(0,start))
  return {
    vector:measure('vector',n,Math.sqrt(variance)),
    speed:measure('speed',speeds.length,speeds.length?Math.max(...speeds)-Math.min(...speeds):0),
    direction:measure('direction',angles.length,maxAngle),
    bearings
  }
}
