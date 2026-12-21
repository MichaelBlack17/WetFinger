import {chromium,webkit} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'

const server=await preview({preview:{host:'127.0.0.1',port:0}})
const url=process.env.WET_URL||server.resolvedUrls.local[0]
const safari=process.argv.includes('--webkit')
const browser=safari?await webkit.launch():await chromium.launch({channel:'msedge'})
try{
 const ctx=await browser.newContext({locale:'ru-RU',viewport:{width:360,height:800},permissions:['geolocation'],geolocation:{latitude:28.48888,longitude:34.52,accuracy:11}})
 const page=await ctx.newPage()
 const requests=[]
 page.on('request',req=>{if(req.url().includes('open-meteo.com/'))requests.push(req.url())})
 page.setDefaultTimeout(15000)
 await page.goto(url)
 const click=name=>page.getByRole('button',{name,exact:true}).click()
 const values=()=>page.locator('input[type=number]').evaluateAll(els=>els.map(e=>Number(e.value)))
 const field=page.getByRole('search').getByRole('textbox')
 const search=async q=>{await field.fill(q);await field.press('Enter')}
 await click('Моё местоположение')
 await page.getByText(/±11/).waitFor()
 assert.deepEqual(await values(),[28.48888,34.52])
 await search('https://yandex.ru/maps/?ll=20,30&pt=34.55%2C28.45')
 assert.deepEqual(await values(),[28.45,34.55])
 await search('https://www.google.com/maps/place/X/@1,2,6z/data=!3d28.56!4d34.65')
 assert.deepEqual(await values(),[28.56,34.65])
 await search('https://maps.app.goo.gl/example')
 await page.getByText(/В ссылке нет координат/).waitFor()
 assert.deepEqual(await values(),[28.56,34.65])
 await search('28,49; 34,55')
 assert.deepEqual(await values(),[28.49,34.55])
 assert.equal(requests.length,0)
 await search('Дахаб')
 await page.getByRole('search').locator('..').getByRole('button',{name:/Дахаб.*Египет/}).first().click()
 const [lat,lon]=await values()
 assert.ok(lat>28&&lat<29&&lon>34&&lon<35)
 await click('EN')
 await search('Dahab')
 await page.getByRole('button',{name:/Dahab.*Egypt/}).first().click()
 assert.ok(requests.every(x=>x.startsWith('https://geocoding-api.open-meteo.com/')))
 assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 await page.evaluate(()=>{
   Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(_,err)=>err({code:1})}})
 })
 await click('My location')
 await page.getByText(/Allow location/).waitFor()
 await page.evaluate(()=>{navigator.geolocation.getCurrentPosition=fn=>window.late=fn})
 await click('My location')
 await search('45, 50')
 await page.evaluate(()=>window.late({coords:{latitude:1,longitude:2,accuracy:5}}))
 assert.deepEqual(await values(),[45,50])
 console.log('GPS fixture, denied, stale callback, links, coordinates, live RU/EN geocoding OK',browser.version(),url)
}finally{await browser.close();server.httpServer.close()}
