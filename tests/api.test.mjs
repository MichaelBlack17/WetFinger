import test from 'node:test'
import assert from 'node:assert/strict'
import { forecastUrl, language } from '../src/api.ts'

test('language preference overrides browser', () => {
  assert.equal(language('en','ru-RU'),'en')
  assert.equal(language(null,'ru'),'ru')
  assert.equal(language(null,'de'),'en')
})
test('explicit global models, unchanged marker across grid modes', () => {
  for (const [spot,lat,lon] of [['dahab','28.476','34.506'],['lake','56.76','38.8']]) {
    for (const mode of ['sea','nearest']) {
      const q = new URL(forecastUrl(spot,mode)).searchParams
      assert.equal(q.get('models'),'ecmwf_ifs025,gfs_global,icon_global')
      assert.equal(q.get('cell_selection'),mode)
      assert.equal(q.get('latitude'),lat)
      assert.equal(q.get('longitude'),lon)
      assert.equal(q.has('apikey'),false)
    }
  }
})
