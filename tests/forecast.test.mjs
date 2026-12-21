import test from 'node:test'
import assert from 'node:assert/strict'
import {normalize,spread,request,RateLimit,clock,vector,stale} from '../src/forecast.ts'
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
test('agreement only uses speed',()=>{
  assert.deepEqual([0,1,1.01,2,2.01].map(x=>spread([8,8+x,null]).level),[1,1,2,2,3])
  assert.equal(spread([]).level,0)
  assert.equal(spread([null,1,null]).delta,null)
  assert.equal(spread([7,null,9]).count,2)
  assert.equal(spread([8,7,9]).delta,2)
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
