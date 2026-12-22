import {chromium,webkit} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'
const server=await preview({preview:{host:'127.0.0.1',port:0}})
const url=process.env.WET_URL||server.resolvedUrls.local[0]
const safari=process.argv.includes('--webkit')
const browser=safari?await webkit.launch():await chromium.launch({channel:'msedge'})
try{
 const page=await browser.newPage({locale:'ru-RU',viewport:{width:360,height:800},hasTouch:true})
 page.setDefaultTimeout(7500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
   window.addEventListener('beforeinstallprompt',e=>{if(e.isTrusted){e.preventDefault();e.stopImmediatePropagation()}})
   window.calls=0
   const mode=sessionStorage.getItem('test-mode')
   if(sessionStorage.getItem('platform')==='Macintosh')Object.defineProperty(navigator,'maxTouchPoints',{value:5})
   if(mode==='ios')Object.defineProperty(navigator,'standalone',{value:true})
   if(mode==='standalone'){
     const original=window.matchMedia.bind(window)
     window.matchMedia=q=>original(q==='(display-mode: standalone)'?'all':q)
   }
   Object.defineProperty(navigator,'userAgent',{value:sessionStorage.getItem('platform')||'Android'})
 })
 const btn=name=>page.getByRole('button',{name,exact:true})
 const tap=name=>btn(name).tap()
 const action='Установить приложение'
 const shot=async label=>{
   if(safari&&process.env.WET_URL){
     await page.locator('.leaflet-tile-loaded').first().waitFor({state:'attached',timeout:5000}).catch(()=>{})
     await page.waitForTimeout(500)
     await page.screenshot({path:'docs/webkit/install-'+label+'.png'})
   }
 }
 const prompt=async outcome=>page.evaluate(outcome=>{
   const e=new Event('beforeinstallprompt',{cancelable:true})
   e.prompt=async()=>{window.calls++}
   e.userChoice=Promise.resolve({outcome})
   return !window.dispatchEvent(e)
 },outcome)
 await page.goto(url)
 await btn(action).waitFor()
 await shot('banner')
 await tap(action)
 await page.getByText(/Установить и создать ярлык/).waitFor()
 await tap('Понятно')
 await page.evaluate(()=>sessionStorage.setItem('platform','iPhone'))
 await page.reload()
 await tap(action)
 await page.getByText(/Редактировать действия/).waitFor()
 await shot('iphone')
 await tap('Понятно')
 await page.evaluate(()=>sessionStorage.setItem('platform','Macintosh'))
 await page.reload()
 await tap(action)
 await page.getByText(/Показать больше/).waitFor()
 await tap('Понятно')
 await tap('Скрыть предложение установки')
 await page.reload()
 await btn('Открыть прогноз').waitFor()
 assert.equal(await btn(action).count(),0)
 await tap('EN')
 await tap('Open forecast')
 await btn('Settings').waitFor()
 assert.equal(await btn('Install app').count(),0)
 assert.ok(await prompt('dismissed'))
 await tap('Settings')
 await tap('Install app')
 assert.equal(await page.evaluate(()=>window.calls),1)
 await tap('Install app')
 await page.getByRole('dialog').waitFor()
 assert.equal(await page.evaluate(()=>window.calls),1)
 await tap('Got it')
 assert.ok(await prompt('accepted'))
 await tap('Install app')
 await btn('Install app').waitFor({state:'detached'})
 assert.equal(await page.evaluate(()=>window.calls),2)
 await page.evaluate(()=>localStorage.removeItem('wf-hideInstall'))
 for(const mode of ['standalone','ios','browser']){
   await page.evaluate(m=>sessionStorage.setItem('test-mode',m),mode)
   await page.reload()
   await btn('Settings').waitFor()
   if(mode==='browser'){
     await btn('Install app').waitFor()
     await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')))
   }
   await btn('Install app').waitFor({state:'detached'})
   await tap('Settings')
   assert.equal(await btn('Install app').count(),0)
 }
 assert.deepEqual(errors,[])
 console.log('Install flow OK',browser.version(),url)
}finally{await browser.close();server.httpServer.close()}
