import test from 'node:test'
import assert from 'node:assert/strict'
import {parseInput} from '../src/location.ts'

test('decimal coordinates, decimal commas, DMS, negative and zero',()=>{
  for(const s of ['28.5, 34.25','28.5,34.25','28.5 34.25','28,5; 34,25','28,5 34,25','28°30′0″N 34°15′0″E']){
    assert.deepEqual(parseInput(s),{kind:'point',point:{lat:28.5,lon:34.25}},s)
  }
  assert.deepEqual(parseInput('0,-72.9').point,{lat:0,lon:-72.9})
  assert.deepEqual(parseInput('10°00′0″S 20°00′0″W').point,{lat:-10,lon:-20})
  for(const s of ['91,5','20,-181','10°65′0″N 12°0′0″E','1,2,3'])assert.equal(parseInput(s).kind,'invalid')
})
test('actual marker wins over viewport, longitude first on Yandex only',()=>{
  for(const s of [
    'https://yandex.ru/maps/?pt=34.25%2C28.5,pm2rdm&ll=10,20',
    'https://yandex.com/maps/?ll=1,2&whatshere%5Bpoint%5D=34.25%2C28.5',
    'https://maps.google.com/?q=28.5,34.25',
    'https://www.google.com/maps/search/?api=1&query=28.5%2C34.25',
    'https://www.google.ru/maps/place/Dahab/@30,32,8z/data=!4m6!3d28.5!4d34.25',
    'google.com/maps/place/28.5,34.25/@30,32,8z'
  ])assert.deepEqual(parseInput(s),{kind:'point',point:{lat:28.5,lon:34.25}},s)
  for(const s of ['https://yandex.ru/maps/?ll=34.25,28.5','https://google.com/maps/@28.5,34.25,8z']){
    assert.deepEqual(parseInput(s),{kind:'center',point:{lat:28.5,lon:34.25}})
  }
})
test('short links never treated as coordinates, malicious links rejected',()=>{
 for(const s of ['https://maps.app.goo.gl/example','https://yandex.ru/maps/-/example'])assert.equal(parseInput(s).kind,'link')
 for(const s of ['https://fakegoogle.com/maps?q=1,2','https://yandex.ru@evil.org/maps','javascript:alert(1)'])assert.equal(parseInput(s).kind,'unsupported')
 assert.equal(parseInput('Дахаб').kind,'place')
})
