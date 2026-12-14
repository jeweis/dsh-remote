import { test } from 'node:test'
import assert from 'node:assert/strict'
import { errorInfo } from '../lib/errors.js'
import { validateSettings } from '../lib/settings.js'

test('management error contract preserves field locations, translates system failures, and uses a safe fallback code', () => {
  assert.deepEqual(errorInfo(Object.assign(new Error('listen EADDRINUSE: details'), { code: 'EADDRINUSE' })), { error:'listen EADDRINUSE: details', errorCode:'portInUse', field:'port' })
  assert.equal(errorInfo(Object.assign(new Error('no file'), { code:'ENOENT',field:'keyFile' })).field,'keyFile')
  assert.equal(errorInfo(new Error('unknown internal error')).errorCode,'actionFailed')
  assert.equal(errorInfo('Security storage unavailable; reload after repair').errorCode,'storageFault')
  const base={enabled:false,host:'127.0.0.1',port:3443,transport:'http',allowInsecureLAN:true,origin:'http://127.0.0.1:3443'}
  for(const [change,field,code] of [[{origin:'bad'},'primary','invalidOrigin'],[{additionalOrigins:['http://127.0.0.1/path']},'additional0','invalidOrigin'],[{origin:'https://remote.example.test'},'primary','needHTTP']]) {
    assert.throws(()=>validateSettings({...base,...change}),error=>error.field===field&&error.errorCode===code)
  }
})
