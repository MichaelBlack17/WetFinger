import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { models, fields, spots } from '../src/api.ts'

const server = await preview({preview:{host:'127.0.0.1',port:4173}})
let browser
try {
  browser = await chromium.launch({channel:'msedge',headless:true})
  const page = await browser.newPage({locale:'ru-RU',viewport:{width:360,height:800}})
  page.on('pageerror',console.error)
  page.on('requestfailed',r=>console.log(r.failure(),r.url()))
  const live = process.argv.includes('--live')
  if (!live) await page.route('https://api.open-meteo.com/**',r=>r.fulfill({status:503}))
  const next = ()=>page.waitForResponse(r=>r.url().startsWith('https://api.open-meteo.com/'),{timeout:20000})
  const initial = next()
  await page.goto(process.env.WET_URL || server.resolvedUrls.local[0])
  await initial
  await page.getByText('Сравнение прогнозов').waitFor()
  await page.getByRole('button',{name:'EN',exact:true}).click()
  const refreshed = next()
  await page.reload()
  const first = await refreshed
  await page.getByText('Forecast comparison').waitFor()
  assert.equal(await page.locator('html').getAttribute('lang'),'en')
  assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth))
  console.log('RU -> EN, reload, 360px OK')
  if (live) {
    await page.locator('main > button:enabled').waitFor()
    const samples=[]
    for (const [spot,cell] of [['dahab','nearest'],['dahab','sea'],['lake','sea'],['lake','nearest']]) {
      const changes = spot==='lake' && cell==='sea' ? 0 : 1
      const response = samples.length ? (await Promise.all([next(),page.locator('select').nth(changes).selectOption(changes?cell:spot)]))[0] : first
      if(!response.ok()) throw Error(response.status()+' '+(await response.text()).slice(0,200))
      const q = new URL(response.url()).searchParams
      const point = [Number(q.get('latitude')),Number(q.get('longitude'))]
      assert.deepEqual(point,spots[spot])
      assert.equal(q.get('cell_selection'),cell)
      assert.equal(q.get('models'),models.join(','))
      assert.ok(!q.has('apikey'))
      const {latitude,longitude,timezone,hourly,hourly_units} = await response.json()
      const time=hourly.time
      const sample={spot,cell,point,grid:[latitude,longitude],timezone,hours:time.length,first:time[0],last:time.at(-1),series:{}}
      for (const model of models) for (const field of fields) {
        const key=field+'_'+model
        const values=hourly[key]
        assert.equal(values?.length,time.length,key+' '+Object.keys(hourly))
        assert.ok(values.some(Number.isFinite),key)
        sample.series[key]={unit:hourly_units[key],missing:values.filter(x=>x==null).length,firstThree:values.slice(0,3)}
      }
      console.log(spot,cell,sample.grid,timezone,time.length)
      samples.push(sample)
      await page.locator('tbody tr').first().waitFor()
    }
    await mkdir('docs',{recursive:true})
    await writeFile('docs/samples.json',JSON.stringify(samples,null,2)+'\n')
  }
} finally {
  await browser?.close()
  server.httpServer.close()
}
