import test from 'node:test'
import assert from 'node:assert/strict'
import {normalize,request,RateLimit,clock,vector,stale} from '../src/forecast.ts'
const ts=Date.parse('2026-03-29T00:00Z')/1000
const k='wind_speed_10m_gfs_global'
function data(t=ts,timezone='Europe/Berlin'){
  return {timezone,hourly:{time:[t+7200,t], [k]:[7,0]},hourly_units:{[k]:'m/s'}}
}
test('UTC joins, missing instant, zero, invalid units and lengths',()=>{
  const d=data()
  const result=normalize(d,ts*1000)
  assert.deepEqual(result.days[0].slice(1,4).map(h=>h.wind[1]),[0,null,7])
  d.hourly_units[k]='km/h'
  assert.throws(()=>normalize(d,ts*1000))
  d.hourly_units[k]='m/s'
  d.hourly[k].pop()
  assert.throws(()=>normalize(d,ts*1000))
})
test('seven local dates and clock changes',()=>{
  const days=normalize(data(),ts*1000).days
  assert.equal(days.length,7)
  assert.equal(days[0].length,23)
  assert.equal(clock('America/New_York')(ts).date,'2026-03-28')
  const fall=Date.parse('2026-10-25T00:00Z')/1000
  const day=normalize(data(fall),fall*1000).days[0]
  assert.equal(day.length,25)
  assert.equal(day[2].label,day[3].label)
  assert.notEqual(day[2].offset,day[3].offset)
  assert.equal(normalize(data(ts,'?'),ts*1000).zone,'UTC')
})
import {agreement,limits} from '../src/agreement.ts'
const score=(wind,dir,enabled=wind.map((_,i)=>i))=>agreement({wind,dir},enabled)
test('vector spread, angle and speed for the design and filtered models',()=>{
  const a=score([8,7,9],[260,260,290])
  assert.ok(Math.abs(a.vector.delta-2.164695)<1e-6)
  assert.deepEqual([a.vector.level,a.speed.delta,a.direction.delta],[3,2,30])
  assert.equal(score([8,7,9],[260,260,290],[0,1]).vector.delta,0.5)
  assert.equal(score([8,8],[0,180]).vector.delta,8)
  assert.equal(score([8,8],[0,360]).vector.delta,0)
  assert.equal(score([8,8],[0,90]).vector.level,5)
  assert.equal(score([8,8,8],[0,120,240]).direction.delta,120)
  const north=score([8,8],[10,350])
  assert.equal(north.direction.delta,20)
  assert.deepEqual(north.bearings,[350,10])
})
test('missing values and calm use independent samples',()=>{
  const a=score([0,8,9,null],[90,30,null,80])
  assert.deepEqual(a.vector,{count:2,delta:4,level:4})
  assert.deepEqual(a.direction,{count:1,delta:null,level:0})
  assert.equal(a.speed.delta,9)
  assert.equal(score([0,0],[null,null]).vector.level,1)
  assert.equal(score([null,null],[0,1]).speed.level,0)
  assert.equal(score([1],[10]).vector.level,0)
})
test('thresholds are inclusive for every metric',()=>{
  for(const [key,values] of Object.entries(limits)){
    for(const [i,t] of values.entries()){
      const level=x=>key==='direction'?score([8,8],[0,x]).direction.level:
        score([8,8+x*(key==='vector'?2:1)],[30,30])[key].level
      assert.equal(level(t),i+1)
      assert.equal(level(t+0.001),i+2)
    }
  }
})
test('abort delayed response, timeout, rate limit, partial forecast',async t=>{
  const spot={lat:1,lon:2,cell:'sea'}
  const c=new AbortController()
  let release
  const good=()=>Response.json(data(Math.floor(Date.now()/3600000)*3600))
  const f=t.mock.method(globalThis,'fetch',()=>new Promise(r=>{release=r}))
  const pending=request(spot,c.signal)
  c.abort()
  f.mock.mockImplementation(good)
  const b=await request({...spot,lat:3},new AbortController().signal)
  assert.equal(b.days.flat().find(x=>x.wind[1]===7).wind[0],null)
  release(good())
  await assert.rejects(pending,{name:'AbortError'})
  f.mock.mockImplementation(()=>Response.error())
  await assert.rejects(request(spot,c.signal))
  f.mock.mockImplementation(()=>new Response('',{status:429,headers:{'Retry-After':'60'}}))
  await assert.rejects(request(spot,c.signal),RateLimit)
  f.mock.mockImplementation(()=>{throw new DOMException('timeout','TimeoutError')})
  await assert.rejects(request(spot,c.signal),{name:'TimeoutError'})
})
test('bearings and calm',()=>{
  assert.deepEqual([0,90,180,270,359,1].map(x=>vector(1,x,1).angle),[180,270,0,90,179,181])
  assert.deepEqual([7,8,9].map(v=>vector(v,0,9).length*9),[7,8,9])
  assert.equal(vector(1,null,9),null)
  assert.equal(vector(0,0,0),null)
})
test('cache boundary',()=>{
  assert.equal(stale(0,59*60000),false)
  assert.equal(stale(0,60*60000),true)
})

test('wind units preserve gaps, calm and physical speed',async()=>{
 const {convert}=await import('../src/forecast.ts')
 assert.equal(convert(10,'kmh'),36)
 assert.equal(convert(10,'kn').toFixed(2),'19.44')
 assert.equal(convert(1852/3600,'kn'),1)
 assert.equal(convert(0,'kn'),0)
 assert.equal(convert(null,'kmh'),null)
})
