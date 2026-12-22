import {finite,type Hour} from './forecast.ts'
import {agreement} from './agreement.ts'

export type Range={min:number,max:number}
export type Rule=Range & {peak:number,from:number,to:number,duration:number,day:boolean,level:number}
export type Gear=Range & {kind:'kite'|'board',name:string,size:number}
export type Session=Range & {start:number,end:number,peak:number}
export function inSector(angle:number,from:number,to:number){
  if(from===0&&to===360)return true
  return (angle-from+360)%360<=(to-from+360)%360
}
export function matches(item:Gear,w:Session){
  return item.min<=w.min&&item.max>=Math.max(w.max,w.peak)
}
export function sessions(hours:Hour[],visible:number[],rule:Rule,now:number){
  const windows:Session[]=[]
  if(!visible.length)return windows
  for(let i=0;i<hours.length-1;i++){
    const h=hours[i],next=hours[i+1]
    if(next.ts-h.ts!==3600)continue
    let min=Infinity,max=0,peak=0
    const ok=visible.every(k=>{
      const v=h.wind[k],dir=h.dir[k],g=next.gust?.[k]
      if(!finite(v)||!finite(g)||v<rule.min-1e-9||v>rule.max+1e-9||g>rule.peak+1e-9)return false
      if(rule.day&&(h.daylight?.[k]!==1||next.daylight?.[k]!==1))return false
      if((rule.from!==0||rule.to!==360)&&(!v||!finite(dir)||!inSector(dir,rule.from,rule.to)))return false
      min=Math.min(min,v);max=Math.max(max,v);peak=Math.max(peak,g)
      return true
    })
    if(!ok)continue
    if(rule.level){
      const vector=agreement(h,visible).vector
      if(!vector.level||vector.count!==visible.length||vector.level>rule.level)continue
    }
    const last=windows.at(-1)
    if(last&&last.end===h.ts){
      last.end=next.ts
      last.min=Math.min(last.min,min)
      last.max=Math.max(last.max,max)
      last.peak=Math.max(last.peak,peak)
    }else windows.push({start:h.ts,end:next.ts,min,max,peak})
  }
  return windows.filter(w=>w.end-Math.max(w.start,now)>=rule.duration*3600)
}
export function upcoming(w:Session|undefined,lead:number,now:number,loaded:number){
  return !!w&&lead>0&&now>=loaded/1000&&now-loaded/1000<3600&&w.end>now&&w.start<=now+lead*3600
}
