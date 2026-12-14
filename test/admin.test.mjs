import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { freePort } from './helpers.mjs'
import { Security } from '../lib/security.js'
import { apply, upstreamCredential } from '../index.js'

async function fixture(t, settings) {
  const home = await mkdtemp(join(tmpdir(), 'dsh-remote-admin-')); t.after(() => rm(home, { recursive: true, force: true }))
  if (settings) { const security = await new Security(join(home, 'dsh-remote/test/security.json')).load(); if (settings.enabled) await security.setPassword('legacy-migration-test-password'); await security.configure(settings) }
  let route, rejection; const effects = []
  const ctx = {
    profileContext: { home, name: 'test' },
    webServer: { getOrigin: () => 'http://127.0.0.1:3080', register(value) { route = value; return () => {} } },
    connection: { requestRejection: () => rejection },
    effect(fn) { effects.push(fn()) }, logger: { warn() {} },
  }
  await apply(ctx)
  const request = async ({ method = 'GET', body, address = '127.0.0.1', type = 'application/json' } = {}) => {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))])
    req.method = method; req.socket = { remoteAddress: address }; req.headers = { 'content-type': type }
    const res = { writeHead(status, headers) { this.status = status; this.headers = headers }, end(data) { this.body = JSON.parse(data) } }
    await route.handler(req, res); return res
  }
  return { request, reject: value => { rejection = value }, dispose: () => effects[0]() }
}
test('provider admission keeps remote owners separate from native management', async t => {
  const home = await mkdtemp(join(tmpdir(), 'dsh-remote-provider-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const effects = []
  const owner = { id: 'local', principal: { kind: 'owner' }, signal: new AbortController().signal }
  const remote = { ...owner, id: 'remote', dispose() {} }
  let provider, route, ready
  const ctx = {
    profileContext: { home, name: 'test' }, effect(fn) { effects.push(fn()) },
    inject(keys, fn) { ready = fn(ctx) },
    connection: { createPeer: () => remote, authentication: { register(p) { provider = p } } },
    webServer: { getOrigin: () => 'http://127.0.0.1:3080', register(r) { route = r; return () => {} } },
  }
  await apply(ctx); await ready
  t.after(async () => { for (const dispose of effects.reverse()) await dispose() })
  assert.equal(route.auth, 'required')
  assert.equal(provider.authenticate({ headers: new Headers({ cookie: 'dsh-remote-hop=invalid', host: '127.0.0.1:3080' }) }), undefined)
  for (const [peer, expected] of [[undefined, 403], [remote, 403], [{ ...owner, principal: { kind: 'guest' } }, 403], [owner, 200]]) {
    const res = { writeHead(status) { this.status = status }, end() {} }
    await route.handler({ method: 'GET', socket: { remoteAddress: '127.0.0.1' } }, res, peer)
    assert.equal(res.status, expected)
  }
})
test('management requires native authentication and loopback; lifecycle cleanup rejects requests', async t => {
  const f = await fixture(t)
  for (const code of [401, 403]) { f.reject(code); assert.equal((await f.request()).status, code) }
  f.reject(undefined)
  assert.equal((await f.request({ address: '192.0.2.1' })).status, 403)
  assert.equal((await f.request()).status, 200)
  assert.equal((await f.request({ address: '::ffff:127.0.0.1' })).status, 200)
  assert.equal((await f.request({ method: 'DELETE' })).status, 405)
  assert.equal((await f.request({ method: 'POST', body: '{}', type: 'text/plain' })).status, 415)
  assert.equal((await f.request({ method: 'POST', body: '{' })).status, 400)
  assert.equal((await f.request({ method: 'POST', body: [] })).status, 400)
  assert.equal((await f.request({ method: 'POST', body: { action: 'unknown' } })).status, 400)
  assert.equal((await f.request({ method: 'POST', body: { action: 'block', ip: '192.0.2.1', reason: 'Admin test' } })).status, 200)
  assert.equal((await f.request()).body.blacklist[0].reason, 'Admin test')
  assert.equal((await f.request({ method: 'POST', body: { action: 'unblock', ip: '192.0.2.1' } })).body.blacklist.length, 0)
  await f.dispose()
  assert.equal((await f.request()).status, 503)
})
test('upstream credential exchange stays in-process and excludes cookie attributes', () => {
  const connection = {
    authenticatedUrl: base => base + '/?token=test-only',
    authorizeIndex(req, res) { assert.equal(req.headers.host, '127.0.0.1:3080'); assert.equal(req.url, '/?token=test-only'); res.writeHead(303, { 'set-cookie': 'native=test-only; HttpOnly; SameSite=Strict' }); res.end() },
  }
  assert.equal(upstreamCredential(connection, 'http://127.0.0.1:3080'), 'native=test-only')
  assert.throws(() => upstreamCredential({ ...connection, authorizeIndex() {} }, 'http://127.0.0.1:3080'))
})


test('invalid legacy LAN settings cannot block saving a valid reverse-proxy replacement', async t => {
  const f = await fixture(t, { enabled: false, transport: 'http', allowInsecureLAN: false, host: '192.168.0.157', port: 3443, origin: 'http://192.168.0.157:3443', certFile: '', keyFile: '' })
  const saved = await f.request({ method: 'POST', body: { action: 'configure', settings: { enabled: false, deployment: 'reverse-proxy', transport: 'http', host: '192.168.0.157', port: 3443, origin: 'https://remote.example.test:1443', trustedProxyIPs: ['192.168.0.157'] } } })
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  assert.equal(saved.body.settings.deployment, 'reverse-proxy')
  assert.equal(saved.body.settings.allowInsecureLAN, false)
  assert.equal(saved.body.settings.origin, 'https://remote.example.test:1443')
  await f.dispose()
})


test('LAN validation returns separate actionable error codes and fields without altering saved configuration', async t => {
  const f = await fixture(t)
  const settings = { enabled: false, transport: 'http', host: '192.168.0.157', port: 3443, origin: 'http://192.168.0.157:3443' }
  const missingAck = await f.request({ method: 'POST', body: { action: 'configure', settings } })
  assert.equal(missingAck.status, 400)
  assert.equal(missingAck.body.errorCode, 'ackNeeded'); assert.equal(missingAck.body.field, 'allowInsecureLAN')
  const publicIP = await f.request({ method: 'POST', body: { action: 'configure', settings: { ...settings, host: '8.8.8.8', allowInsecureLAN: true } } })
  assert.equal(publicIP.body.errorCode, 'privateIPNeeded'); assert.equal(publicIP.body.field, 'host')
  const badIP = await f.request({ method: 'POST', body: { action: 'block', ip: 'invalid', reason: 'test' } })
  assert.equal(badIP.body.errorCode, 'blacklistIPInvalid'); assert.equal(badIP.body.field, 'ip')
  assert.equal((await f.request()).body.settings.origin, '')
  await f.dispose()
})


test('a failed legacy HTTP listener can be replaced and restarted as a proxy listener without LAN acknowledgement', async t => {
  const port = await freePort()
  const f = await fixture(t, { enabled: true, transport: 'http', allowInsecureLAN: false, host: '127.0.0.1', port, origin: `http://127.0.0.1:${port}`, certFile: '', keyFile: '' })
  t.after(() => f.dispose())
  const before = await f.request()
  assert.equal(before.body.running, false); assert.equal(before.body.error.errorCode, 'ackNeeded')
  const proxySettings = { enabled: false, deployment: 'reverse-proxy', transport: 'http', host: '127.0.0.1', port, origin: 'https://remote.example.test:1443', trustedProxyIPs: ['127.0.0.1'] }
  const disabled = await f.request({ method: 'POST', body: { action: 'configure', settings: proxySettings } })
  assert.equal(disabled.status, 200); assert.equal(disabled.body.error, null, 'saving the new mode clears obsolete LAN startup errors')
  const saved = await f.request({ method: 'POST', body: { action: 'configure', settings: { ...proxySettings, enabled: true } } })
  assert.equal(saved.status, 200, JSON.stringify(saved.body))
  assert.equal(saved.body.running, true); assert.equal(saved.body.error, null)
  assert.equal(saved.body.settings.allowInsecureLAN, false)
})
