import {chromium,webkit} from 'playwright-core'
import {preview} from 'vite'
import {readFile,writeFile,cp,mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import releases from '../src/releases.json' with {type:'json'}

// Only swap files in a private preview, never on the published site.
const out=await mkdtemp(join(tmpdir(),'wf-update-'))
await cp('dist',out,{recursive:true})
const html=await readFile(join(out,'index.html'),'utf8')
const sw=await readFile(join(out,'sw.js'),'utf8')
const entry=html.match(/assets\/index-[\w-]+\.js/)[0]
const js=await readFile(join(out,entry),'utf8')
const chart=sw.match(/assets\/Chart-[\w-]+\.js/)[0]
const chartJs=await readFile(join(out,chart),'utf8')
const version=releases[0].version
const next='1.0.0-test.42'
const server=await preview({build:{outDir:out},preview:{host:'127.0.0.1',port:0}})
const safari=process.argv.includes('--webkit')
const browser=safari?await webkit.launch():await chromium.launch({channel:'msedge',headless:true})
try {
 const context=await browser.newContext({locale:'en',viewport:{width:390,height:844}})
 const page=await context.newPage()
 page.setDefaultTimeout(15000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const btn=name=>page.getByRole('button',{name,exact:true})
 const click=name=>btn(name).click()
 const about=async v=>{await click('Settings');await click('About WetFinger · '+v)}
 const dialog=page.getByRole('dialog')
 const close=async()=>{await dialog.getByRole('button',{name:'Close',exact:true}).click();await dialog.waitFor({state:'hidden'})}
 await page.goto(server.resolvedUrls.local[0])
 await click('Dismiss install banner')
 await page.getByLabel('Spot name').fill('Test spot')
 await click('Open forecast')
 await click('Favorite')
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 await about(version)
 await click('Check for updates')
 await page.getByText('You’re up to date').waitFor()
 const last=await page.evaluate(()=>localStorage.getItem('wf-checkedAt'))
 assert.ok(Number(last)>0)
 await page.context().setOffline(true)
 await click('Check for updates')
 await page.getByText(/Offline. Try checking/).waitFor()
 assert.equal(await page.evaluate(()=>localStorage.getItem('wf-checkedAt')),last)
 await click('Release history')
 await dialog.getByText('1.0.0-rc.1',{exact:true}).waitFor()
 await close()
 await click('RU')
 await click('О приложении · '+version)
 await dialog.getByText('История изменений').waitFor()
 if(safari)await page.screenshot({path:'docs/webkit/about.png'})
 await click('История изменений')
 await dialog.getByText('Текущая').waitFor()
 if(safari)await page.screenshot({path:'docs/webkit/changes.png'})
 await dialog.getByRole('button',{name:'Закрыть'}).click()
 await click('EN')
 await click('Close')
 await btn('Settings').waitFor()
 for(const target of [next,version]){
   const forward=target===next
   const asset='assets/index-test.js'
   const updated=html.replace(entry,asset).replace('<title>WetFinger','<title>WetFinger TEST')
   const nextChart='assets/Chart-test.js'
   if(forward){
     await writeFile(join(out,asset),js.replaceAll(version,next).replaceAll(chart.slice(7),nextChart.slice(7)))
     await writeFile(join(out,nextChart),chartJs.replaceAll(entry.slice(7),asset.slice(7)))
   }
   await writeFile(join(out,'index.html'),forward?updated:html)
   const worker=sw.replace(entry,asset).replace(chart,nextChart).replaceAll(version,next).replace(/([a-f0-9]{32})/g,s=>s.split('').reverse().join(''))
   assert.notEqual(worker,sw)
   await writeFile(join(out,'sw.js'),forward?worker:sw)
   if(forward){
     await page.context().setOffline(false)
   }else{
     await about(next)
     await click('Check for updates')
     await close()
     await click('Close')
   }
   await page.getByText('Update ready '+target,{exact:true}).first().waitFor()
   assert.equal(await page.title(),forward?'WetFinger':'WetFinger TEST')
   await click('What’s new')
   await dialog.getByText(target,{exact:true}).waitFor()
   await close()
   await click('Later')
   await btn('Later').waitFor({state:'detached'})
   assert.equal(await page.title(),forward?'WetFinger':'WetFinger TEST')
   await about(forward?version:next)
   const other=forward?await page.context().newPage():null
   if(other){
     await other.goto(server.resolvedUrls.local[0])
     await other.getByRole('button',{name:'Later'}).waitFor()
     await other.evaluate(()=>window.unsaved='preserve')
     await page.bringToFront()
   }
   await page.context().setOffline(true)
   await dialog.getByRole('button',{name:'Restart'}).click()
   const title=forward?'WetFinger TEST':'WetFinger'
   await page.waitForFunction(t=>document.title===t,title)
   await page.locator('button[aria-label="Favorite"][aria-pressed="true"]').waitFor()
   if(other){
     assert.equal(await other.evaluate(()=>window.unsaved),'preserve')
     assert.equal(await other.title(),'WetFinger')
     await other.close()
   }
   await about(target)
   await close()
   await click('Close')
   await btn('Settings').waitFor()
   if(forward){
     await page.context().setOffline(false)
     await about(target)
     await page.getByText('You’re up to date').waitFor()
     await close();await click('Close');await btn('Settings').waitFor()
   }
   console.log('Offline restart and favorites OK',title)
 }
 assert.deepEqual(errors,[])
}catch(e){const page=browser.contexts()[0]?.pages()[0];console.log(page?.url(),(await page?.locator('body').innerText({timeout:1500}))?.slice(0,350));throw e
}finally{await browser.close();server.httpServer.close()}
