import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,restore} from '../src/profile.js'

test('first-time visitors and invalid saved language default to English; explicit choices persist',()=>{
  assert.equal(defaults().lang,'en')
  assert.equal(restore(null).lang,'en')
  assert.equal(restore({}).lang,'en')
  assert.equal(restore({lang:'invalid'}).lang,'en')
  assert.equal(restore({lang:'zh'}).lang,'zh')
  assert.equal(restore({lang:'en'}).lang,'en')
})
