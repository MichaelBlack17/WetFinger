import {chromium,webkit} from 'playwright-core'
import {preview} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fields,models,spots} from '../src/api.ts'

const server=await preview({preview:{host:'127.0.0.1',port:0}})
const live=process.argv.includes('--live')
const url=process.env.WET_URL||server.resolvedUrls.local[0]
const safari=process.argv.includes('--webkit')
const browser=safari?await webkit.launch():await chromium.launch({channel:'msedge',headless:true})
const directory=live?'docs/live':safari?'docs/webkit':'docs/screens'
await mkdir(directory,{recursive:true})
console.log(browser.version(),url)
const errors=[]
const samples=[]
try{
const ctx=await browser.newContext({locale:'ru-RU',timezoneId:'America/New_York',viewport:{width:360,height:800},hasTouch:true})
const page=await ctx.newPage()
page.setDefaultTimeout(7500)
page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
const btn=name=>page.getByRole('button',{name,exact:true})
const click=async name=>btn(name).click()
const shot=async label=>{if(process.argv.includes("--no-screenshots"))return;await page.waitForTimeout(300);await page.screenshot({path:directory+'/'+label+'.png',fullPage:true})}
let hits=0
function fixture(){
 const start=Math.floor(Date.now()/86400000)*86400
 const time=Array.from({length:168},(_,i)=>start+i*3600)
 const hourly={time},hourly_units={}
 models.forEach((m,k)=>fields.forEach((f,j)=>{
   const key=f+'_'+m
   hourly_units[key]=['m/s','°','°C','m/s',''][j]
   hourly[key]=time.map((_,i)=>j===4?+(i%24>=6&&i%24<19):j===3?13+k:j===1?[260,260,290][k]:i===5&&k===1?null:
     j===0?(i===0?12.5:[8,7,9][k]+Math.round(3*Math.sin((i-14)*Math.PI/12))):[25,24,25][k]+Math.round(2*Math.sin((i-14)*Math.PI/12)))
 }))
 return {timezone:'UTC',hourly,hourly_units}
}
if(!live){
 await page.exposeFunction('countForecast',()=>{hits++})
 await page.addInitScript(sample=>{
   const original=window.fetch.bind(window)
   window.fetch=async (url,options)=>{
     if(!String(url).startsWith('https://api.open-meteo.com/'))return original(url,options)
     if(window.breakNetwork)throw Error('offline test')
     await window.countForecast()
     return Response.json(sample)
   }
 },fixture())
 await page.route('https://tile.openstreetmap.org/**',r=>r.abort())
}
await page.goto(url)
await page.getByText('Выбрать спот',{exact:true}).waitFor()
await click('Скрыть предложение установки')
await page.locator('.pickmap .tiles').click({position:{x:120,y:100}})
assert.notEqual(await page.locator('input[type=number]').first().inputValue(),'28.476')
await page.locator('input[type=number]').first().fill('99')
assert.ok(await btn('Открыть прогноз').isDisabled())
await click('EN')
assert.equal(await page.getByRole('button',{name:/Dahab|Pleshcheyevo/}).count(),0)
async function enterSpot(key){
 const fields=page.locator('input[type=number]')
 const [lat,lon]=spots[key]
 await fields.nth(0).fill(String(lat))
 await fields.nth(1).fill(String(lon))
 await page.locator('input[maxlength="60"]').fill(key==='dahab'?'Dahab · Lagoon':'Lake Pleshcheyevo')
}
await enterSpot('dahab')
const select=async(spot,cell)=>{
 await page.locator('select').selectOption(cell)
 const request=live?page.waitForResponse(r=>r.url().includes('api.open-meteo.com'),{timeout:20000}):null
 await click('Open forecast')
 if(live){
   const r=await request
   assert.equal(r.status(),200)
   const q=new URL(r.url()).searchParams
   const point=[+q.get('latitude'),+q.get('longitude')]
   assert.equal(q.get('cell_selection'),cell)
   assert.deepEqual(point,spots[spot])
   assert.equal(q.get('models'),models.join(','))
   assert.ok(!q.has('apikey'))
   const {latitude,longitude,timezone,hourly,hourly_units}=await r.json()
   const time=hourly.time
   const sample={spot,cell,point,grid:[latitude,longitude],timezone,hours:time.length,first:time[0],last:time.at(-1),series:{}}
   for(const model of models)for(const field of fields){
     const key=field+'_'+model,v=hourly[key]
     assert.equal(v?.length,time.length)
     assert.ok(v.some(Number.isFinite))
     sample.series[key]={unit:hourly_units[key],missing:v.filter(x=>x==null).length,firstThree:v.slice(0,3)}
   }
   samples.push(sample)
   console.log(spot,cell,sample.grid,timezone,time.length)
   await btn('Chart').waitFor()
   await click('Table')
   await click('14:00')
   const cells=await page.locator('td.sel').allTextContents()
   const date=await page.locator('main>small').innerText()
   const index=time.findIndex(t=>new Date(t*1000).toLocaleString('sv-SE',{timeZone:timezone}).startsWith(date.slice(0,10)+' 14:'))
   assert.ok(index>=0)
   sample.at14=models.map(m=>hourly['wind_speed_10m_'+m][index])
   assert.deepEqual(cells,sample.at14.map(v=>v==null?'—':new Intl.NumberFormat('en',{maximumFractionDigits:1}).format(v)))
   sample.displayed=cells
   sample.date=date
   await page.locator('.leaflet-control-attribution').waitFor()
   assert.equal(await page.locator('.arrows').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)')
   await page.locator('.leaflet-tile-loaded').first().waitFor()
   await shot(spot+'-'+cell)
   return
 }
 await btn('Chart').waitFor()
}
await select('dahab','nearest')
if(live){
 for (const [spot,cell] of [['dahab','sea'],['lake','nearest'],['lake','sea']]){
  await page.locator('.spot button').first().click()
  if(spot==='lake')await enterSpot('lake')
  await select(spot,cell)
 }
 await writeFile('docs/samples.json',JSON.stringify(samples,null,2)+'\n')
 await click('Chart');await shot('chart')
 await click('Expand map');await shot('map')
}else{
 if(!safari)await page.locator('.tileError').waitFor()
 await click('Favorite')
 await click('Favorite')
 assert.equal(await btn('Favorite').getAttribute('aria-pressed'),'false')
 await click('Favorite')
 await click('Table');await click('14:00')
 await click('Gusts')
 assert.deepEqual(await page.locator('td.sel').allTextContents(),['13','14','15'])
 await click('Chart')
 await page.getByRole('slider',{name:'Gusts'}).waitFor()
 assert.match(await page.locator('.legend').first().innerText(),/15/)
 await click('Table')
 await click('Wind')
 await click('Model spread')
 const metric=m=>page.locator('[data-metric="'+m+'"]')
 assert.equal(await page.locator('.strip button').count(),72)
 assert.match(await page.locator('#spread-details').innerText(),/260–290°/)
 assert.match(await metric('speed').locator('[aria-current=true]').getAttribute('aria-label'),/2 m\/s/)
 assert.match(await metric('direction').locator('[aria-current=true]').getAttribute('aria-label'),/30°/)
 await metric('direction').locator('button').nth(15).click()
 assert.equal(await page.locator('.strip [aria-current=true][aria-label^="15:00"]').count(),3)
 await metric('speed').locator('button').nth(14).click()
 assert.equal(await page.locator('td.sel').first().innerText(),'8')
 await click('ICON')
 assert.equal(await metric('vector').locator('[aria-current=true] i').getAttribute('class'),'level1')
 await click('ICON')
 await click('Model spread')
 await page.locator('.spot button').first().click()
 assert.equal(await page.locator('.favorite').count(),1)
 await click('Dahab · Lagoon')
 await click('14:00')
 await click('What is forecast agreement?')
 await page.getByText(/Opposing winds/).waitFor()
 await click('RU')
 await page.getByText(/встречные ветры/).waitFor()
 await shot('agreement-help')
 await click('EN')
 await click('Got it')
 await click('Models and forecast accuracy')
 await page.getByText('Which model is more accurate?').waitFor()
 assert.equal(await page.locator('section a').count(),3)
 await click('RU')
 await page.getByText('Какая модель точнее?').waitFor()
 await shot('models-help')
 await click('EN')
 await click('Got it')
 assert.equal(await page.locator('.strip [aria-current=true] i').getAttribute('class'),'level3')
 assert.deepEqual(await page.locator('td.sel').allTextContents(),['8','7','9'])
 assert.match(await page.locator('.summary').innerText(),/7–9/)
 assert.match(await page.locator('.summary').innerText(),/24–25/)
 assert.ok((await page.locator('table').first().innerText()).includes('—'))
 assert.equal(await page.locator('.strip [aria-current=true] i').getAttribute('class'),'level3')
 await click('GFS')
 assert.deepEqual(await page.locator('td.sel').allTextContents(),['8','9'])
 assert.equal(await page.locator('tbody tr').count(),4)
 assert.equal(await page.locator('.arrows path').count(),2)
 assert.match(await page.locator('.summary').innerText(),/8–9/)
 assert.equal(await page.locator('.strip [aria-current=true] i').getAttribute('class'),'level3')
 await click('Chart')
 await page.getByRole('slider').first().waitFor()
 const lines=color=>page.locator('.plot path[stroke="'+color+'"]')
 await lines('#40e5c4').first().waitFor({state:'attached'})
 assert.equal(await lines('#579aff').count(),0)
 assert.equal(await page.locator('.legend span').count(),4)
 await click('GFS')
 await lines('#579aff').first().waitFor({state:'attached'})
 assert.equal(await lines('#579aff').count(),2)
 await click('GFS')
 await lines('#579aff').first().waitFor({state:'detached'})
 await click('Expand map')
 await page.locator('.model').first().click()
 await click('ECMWF')
 assert.equal(await page.locator('.model').count(),1)
 assert.equal(await page.locator('.arrows path').getAttribute('fill'),'#40e5c4')
 assert.ok(await btn('ICON').isDisabled())
 assert.equal(await page.locator('.strip .level0').count(),24)
 await click('Collapse')
 await click('Table')
 assert.deepEqual(await page.locator('td.sel').allTextContents(),['9'])
 await click('GFS')
 await click('ECMWF')
 assert.deepEqual(await page.locator('td.sel').allTextContents(),['8','7','9'])
 await page.locator('.strip button').nth(15).click()
 assert.equal(await page.locator('.summary strong').innerText(),'15:00')
 await click('Previous hour')
 await click('Expand map')
 await page.locator('.model').first().click()
 assert.equal(await page.locator('.arrows path').count(),1)
 await page.locator('.model').first().click()
 await click('Collapse')
 assert.equal(await btn('Expand map').evaluate(el=>el===document.activeElement),true)
 await click('Chart')
 await page.getByRole('slider').first().waitFor()
 for(const chart of await page.getByRole('slider').all()){
    const box=await chart.boundingBox()
    for(const [x,time] of [[1,'00:00'],[box.width-1,'23:00']]){
      await chart.click({position:{x,y:45}})
      assert.deepEqual(await page.getByRole('slider').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-valuetext'))),[time,time])
    }
 }
 for(let i=0;i<6;i++)await click('Next day')
 assert.ok(await btn('Next day').isDisabled())
 for(let i=0;i<6;i++)await click('Previous day')
 assert.ok(await btn('Previous day').isDisabled())
 assert.equal(hits,1)
 await click('Table');await click('14:00')
 for(const [unit,expected] of [['kmh','28.8'],['kn','15.6']]){
   await click('Settings')
   await page.getByLabel('Wind speed').selectOption(unit)
   await click('Apply')
   assert.equal(await page.locator('td.sel').first().innerText(),expected)
   assert.equal(await page.locator('.strip [aria-current=true] i').getAttribute('class'),'level3')
   await click('Chart')
   await page.getByRole('slider').first().waitFor()
   assert.ok((await page.locator('section').first().innerText()).includes(expected))
   await click('Expand map')
   assert.ok((await page.locator('.model').first().innerText()).includes(expected))
   await click('Collapse'); await click('Table')
 }
 assert.equal(hits,1)
 const previous=await page.locator('.update span').innerText()
 await page.evaluate(()=>window.breakNetwork=true)
 await click('Refresh')
 await page.getByText('Could not update').waitFor()
 assert.equal(await page.locator('.update span').innerText(),previous)
 await page.evaluate(()=>window.breakNetwork=false)
 await click('Table');await click('14:00')
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 await click('ICON')
 await page.reload()
 await btn('Table').waitFor()
 assert.equal(await btn('ICON').getAttribute('aria-pressed'),'false')
 await click('ICON')
 assert.equal(await btn('Favorite').getAttribute('aria-pressed'),'true')
 assert.equal(await btn('Table').getAttribute('aria-pressed'),'true')
 await click('Settings')
 assert.equal(await page.getByLabel('Wind speed').inputValue(),'kn')
 await page.getByLabel('Wind speed').selectOption('ms')
 await click('RU');await click('Применить')
 await click('14:00')
 await click('Порывы')
 await shot('gusts')
 await click('Ветер')
 await click('Мой комплект')
 await click('Добавить снаряжение')
 const fill=async values=>{for(const [k,v] of Object.entries(values))await page.locator('form [name='+k+']').fill(String(v))}
 await fill({name:'Test kite',size:10,min:1,max:19})
 await click('Сохранить')
 await page.getByText(/Test kite/).waitFor()
 await shot('gear')
 await click('Окна')
 await fill({min:1,max:18,peak:19})
 await click('Сохранить и найти окна')
 await page.getByRole('button',{name:/Test kite/}).first().waitFor()
 await shot('ride')
 await click('Уведомления')
 await page.getByLabel('Сообщить в приложении').selectOption('48')
 await shot('alerts')
 if(!safari){
   await page.evaluate(()=>{
     window.deliveries=0
     Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'denied',requestPermission:async()=>window.Notification.permission}})
     ServiceWorkerRegistration.prototype.showNotification=async function(_,opts){
       if(!opts.body.includes('порывы'))throw Error('missing gusts')
       window.deliveries++
     }
   })
   await click('Включить системные уведомления')
   await page.getByText(/Системные уведомления недоступны/).waitFor()
   await page.evaluate(()=>window.Notification.permission='granted')
   await click('Включить системные уведомления')
   await page.waitForFunction(()=>window.deliveries===1)
   await click('Отключить системные уведомления')
   await click('Включить системные уведомления')
   await btn('Отключить системные уведомления').waitFor()
   assert.equal(await page.evaluate(()=>window.deliveries),1)
   await click('Отключить системные уведомления')
 }
 await click('К прогнозу')
 await page.locator('[aria-live=polite]').first().waitFor()
 await page.reload()
 await click('Окно катания')
 await page.getByRole('button',{name:/Test kite/}).first().click()
 await click('Уведомления о ветре')
 assert.equal(await page.getByLabel('Сообщить в приложении').inputValue(),'48')
 await page.getByLabel('Сообщить в приложении').selectOption('0')
 await click('К прогнозу')
 await click('14:00')
 for (const width of [360,390,430]){
   await page.setViewportSize({width,height:844})
   for(const [view,action] of [['table','Таблица'],['chart','График'],['map','Раскрыть карту']]){
     await click(action)
     if(view==='chart')await page.waitForFunction(()=>document.querySelectorAll('.plot svg text').length>10)
     assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
     await shot(view+width)
     if(view==='chart'){
       await click('Разброс по моделям')
       assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
       await shot('spread'+width)
       await click('Разброс по моделям')
     }
   }
   await click('Свернуть')
 }
 await page.evaluate(()=>document.querySelector('main').style.fontSize='24px')
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await page.evaluate(async()=>{
    const db=await new Promise(resolve=>{const r=indexedDB.open('wetfinger');r.onsuccess=()=>resolve(r.result)})
    const tx=db.transaction('local','readwrite')
    const cur=tx.objectStore('local').openCursor()
    cur.onsuccess=()=>{
      const c=cur.result
      if(!c)return
      if(c.value.days){
        const snap=c.value
        snap.loaded-=10*86400000
        for(const hour of snap.days.flat()){
          hour.ts-=10*86400
          hour.date=new Date(hour.ts*1000).toISOString().slice(0,10)
        }
        c.update(snap)
      }
      c.continue()
    }
    await new Promise(resolve=>tx.oncomplete=resolve)
    db.close()
 })
 await ctx.setOffline(true)
 await page.reload()
 await page.getByText('Архивный прогноз').waitFor()
 await page.getByText('Без сети').waitFor()
 assert.equal(await page.getByText('Сегодня').count(),0)
 await click('Таблица')
 await click('14:00')
 assert.equal(await page.locator('td.sel').count(),3)
 await page.locator('.spot button').first().click()
 await enterSpot('lake');await click('Открыть прогноз')
 await page.getByText('Нет сохранённого прогноза').waitFor()
 assert.equal(await page.locator('table').count(),0)
 await ctx.setOffline(false)
 await btn('Таблица').waitFor()
 await page.locator('.spot button').first().click()
 await page.locator('select').selectOption('sea')
 await ctx.setOffline(true)
 await click('Открыть прогноз')
 await page.getByText('Нет сохранённого прогноза').waitFor()
 await ctx.setOffline(false)
 await btn('Таблица').waitFor()
 const keys=await page.evaluate(async()=>Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).map(x=>x.url))))
 assert.ok(keys.flat().length>0&&!keys.flat().some(x=>/openstreetmap|open-meteo/.test(x)))
 await page.addInitScript(()=>{Object.defineProperty(window,'indexedDB',{get(){throw new Error('test')}})})
 await page.reload()
 await page.getByText(/Хранилище недоступно/).waitFor()
 await btn('Таблица').waitFor()
 console.log('RU/EN, favorites, table, charts, map, 360/390/430, offline OK')
}
assert.deepEqual(errors,[])
}finally{
 await browser.close()
 server.httpServer.close()
}
