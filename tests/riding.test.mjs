import test from 'node:test'
import assert from 'node:assert/strict'
import {sessions,inSector,matches,upcoming} from '../src/riding.ts'
import {normalize} from '../src/forecast.ts'
const rule={min:5,max:12,peak:15,from:315,to:45,day:true,duration:2}
const sample=()=>Array.from({length:6},(_,i)=>({ts:3600*i,wind:[7,9],gust:[12,15],dir:[350,20],daylight:[1,1]}))
test('agreement filter needs comparable vectors and honors the selected level',()=>{
 const a=sample()
 assert.equal(sessions(a,[0],{...rule,level:3},0).length,0)
 assert.equal(sessions(a,[0,1],{...rule,level:1},0).length,0)
 assert.equal(sessions(a,[0,1],{...rule,level:3},0).length,1)
})
test('normalizes gusts, missing values and daylight',()=>{
 const t=Date.parse('2026-03-29T00:00Z')/1000
 const hourly={time:[t],wind_speed_10m_gfs_global:[8],wind_gusts_10m_gfs_global:[12],is_day_gfs_global:[1]}
 const hourly_units={wind_speed_10m_gfs_global:'m/s',wind_gusts_10m_gfs_global:'m/s',is_day_gfs_global:''}
 const h=normalize({hourly,hourly_units},t*1000).days[0][0]
 assert.deepEqual(h.gust,[null,12,null])
 assert.equal(h.daylight[1],1)
})
test('continuous hours, north sector, gust at interval end and missing data',()=>{
 const a=sample()
 assert.ok(inSector(360,315,45)&&inSector(0,315,45)&&!inSector(180,315,45))
 a[0].gust[0]=50
 a[3].gust[1]=null
 assert.deepEqual(sessions(a,[0,1],rule,0).map(w=>[w.start,w.end]),[[0,7200],[10800,18000]])
 assert.deepEqual(sessions(a,[0],rule,0),[{start:0,end:18000,min:7,max:7,peak:12}])
 a[3].gust[1]=16
 assert.equal(sessions(a,[0,1],rule,1).length,1)
 a[4].daylight[0]=0
 assert.equal(sessions(a,[0,1],rule,1).length,0)
 assert.equal(sessions(a,[0,1],{...rule,day:false},1).length,1)
})
test('stale or disabled alerts, lead time and gear covering peaks',()=>{
 const w={start:7200,end:14400,min:6,max:10,peak:15}
 assert.equal(upcoming(w,0,1,0),false)
 assert.equal(upcoming(w,1,1,0),false)
 assert.equal(upcoming(w,2,1,0),true)
 assert.equal(upcoming(w,2,3600,0),false)
 assert.ok(matches({min:6,max:15},w))
 assert.ok(!matches({min:6,max:14},w))
})
