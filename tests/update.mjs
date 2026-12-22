import {chromium} from 'playwright-core'
import {preview} from 'vite'
import {readFile,writeFile,cp,mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Exercise an update and rollback on a private copy, never against the published site.
const out=await mkdtemp(join(tmpdir(),'wf-update-'))
await cp('dist',out,{recursive:true})
const html=await readFile(join(out,'index.html'),'utf8')
const sw=await readFile(join(out,'sw.js'),'utf8')
const server=await preview({build:{outDir:out},preview:{host:'127.0.0.1',port:0}})
const browser=await chromium.launch({channel:'msedge',headless:true})
try {
 const page=await browser.newPage({locale:'en'})
 page.setDefaultTimeout(12000)
 await page.goto(server.resolvedUrls.local[0])
 await page.getByLabel('Spot name').fill('Test spot')
 await page.getByText('Open forecast').click()
 await page.getByRole('button',{name:'Favorite',exact:true}).click()
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null)
 for(const title of ['WetFinger TEST','WetFinger']){
   const isTest=title.endsWith('TEST')
   await writeFile(join(out,'index.html'),html.replace('<title>WetFinger','<title>'+title))
   const worker=isTest?sw.replace(/([a-f0-9]{32})/g,s=>s.split('').reverse().join('')):sw
   assert.equal(worker!==sw,isTest)
   await writeFile(join(out,'sw.js'),worker)
   await page.evaluate(async()=>{
     const r=await navigator.serviceWorker.ready
     const changed=new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',()=>resolve(true),{once:true}))
     await r.update()
     return Promise.race([changed,new Promise((_,reject)=>setTimeout(()=>reject(Error('controller not updated')),10000))])
   })
   await page.reload()
   await page.waitForFunction(t=>document.title===t,title)
   await page.locator('button[aria-label="Favorite"][aria-pressed="true"]').waitFor()
   console.log('Shell and favorites OK',title)
 }
}finally{await browser.close();server.httpServer.close()}
