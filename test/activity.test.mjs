import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { once } from 'node:events'
import { join } from 'node:path'
import { Security, SESSION_IDLE_MS } from '../lib/security.js'
import { Gateway } from '../lib/gateway.js'
import { activityScript } from '../lib/activity.js'
import { certificate, freePort, https as send } from './helpers.mjs'

const settle = async () => { for (let n = 0; n < 8; n++) await Promise.resolve() }
test('browser reports only trusted foreground interaction, batches exact activity age, and never polls', async () => {
  let now = 0, nextTimer = 0, focused = true, redirect, fail = false
  const listeners = new Map(), windowListeners = new Map(), timers = new Map(), requests = []
  const document = { visibilityState: 'visible', hasFocus: () => focused,
    addEventListener: (name, handler) => listeners.set(name, handler), removeEventListener: name => listeners.delete(name) }
  const window = { location: { replace: value => { redirect = value } }, addEventListener: (name, handler) => windowListeners.set(name, handler), removeEventListener: name => windowListeners.delete(name), dispatchEvent: event => windowListeners.get(event.type)?.(event) }
  vm.runInNewContext(activityScript, { document, window, Event, performance: { now: () => now },
    setTimeout: (fn, wait) => { timers.set(++nextTimer, { fn, at: now + wait }); return nextTimer }, clearTimeout: id => timers.delete(id),
    fetch: async (url, options) => { requests.push({ url, ...options }); if (fail) throw new Error('offline'); return { status: 200 } },
  })
  const event = (name, isTrusted = true) => listeners.get(name)?.({ isTrusted })
  event('pointerdown', false); event('scroll'); event('mousemove'); event('visibilitychange')
  focused = false; event('keydown'); focused = true
  document.visibilityState = 'hidden'; event('input'); document.visibilityState = 'visible'
  assert.equal(requests.length, 0); assert.equal(timers.size, 0)
  event('pointerdown'); await settle()
  assert.equal(requests.length, 1); assert.deepEqual(JSON.parse(requests[0].body), { ageMs: 0 })
  now = 1000; event('keydown'); now = 2000; event('input'); now = 3000; event('wheel'); now = 5000; event('touchmove')
  assert.equal(requests.length, 1); assert.equal(timers.size, 1)
  now = 30000; for (const [id, timer] of timers) { timers.delete(id); timer.fn() }; await settle()
  assert.equal(requests.length, 2); assert.deepEqual(JSON.parse(requests[1].body), { ageMs: 25000 })
  assert.equal(timers.size, 0, 'no activity means no repeating timer')
  now += SESSION_IDLE_MS; assert.equal(requests.length, 2)
  fail = true; event('keydown'); await settle()
  assert.equal(timers.size, 0, 'network failure must not create idle renewal retries')
  window.dispatchEvent(new Event('dsh-remote:stop-activity'))
  assert.equal(listeners.size, 0); event('pointerdown'); assert.equal(requests.length, 3)
  assert.equal(redirect, undefined)
})

for (const transport of ['http', 'https']) test(`${transport}: explicit activity renews server and Cookie; polling and stale sessions do not`, { timeout: 15000 }, async t => {
  const tls = await certificate(t)
  let now = 1800000000000
  const security = await new Security(join(tls.dir, 'security.json'), () => now).load()
  await security.setPassword('activity-test-password')
  const upstream = createServer((req, res) => res.end('background response'))
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
  const sockets = new Set()
  upstream.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)) })
  upstream.on('upgrade', (req, socket) => {
    socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n')
    socket.on('data', () => socket.write(Buffer.from([0x8a, 0])))
    socket.on('error', () => socket.destroy())
  })
  const gateway = new Gateway(security, { upstream: `http://127.0.0.1:${upstream.address().port}`, upstreamCookie: 'native=test' })
  t.after(async () => { await gateway.stop(); for (const socket of sockets) socket.destroy(); await new Promise(resolve => upstream.close(resolve)) })
  const port = await freePort(), origin = `${transport}://127.0.0.1:${port}`
  await gateway.start({ ...tls, enabled: true, transport, allowInsecureLAN: transport === 'http', host: '127.0.0.1', port, origin })
  const login = await send(origin, '/__dsh_remote/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ password: 'activity-test-password' }) })
  assert.match(login.headers['set-cookie'][0], /Max-Age=172800(?:;|$)/, 'initial cookie lasts 48 hours')
  const cookie = login.headers['set-cookie'][0].split(';')[0], token = cookie.split('=')[1]
  const headers = { cookie, origin, 'content-type': 'application/json' }
  const expires = () => security.session(token, '127.0.0.1', origin)?.expires
  const initial = expires()
  assert.equal(initial - now, 172800000, 'server lease lasts exactly 48 hours')
  assert.equal(JSON.parse((await send(origin, '/__dsh_remote/session', { headers })).body).idleTimeoutMs, 172800000)
  now += 47 * 3600000
  assert.equal((await send(origin, '/api', { headers })).status, 200)
  assert.equal((await send(origin, '/__dsh_remote/session', { headers })).status, 200)
  assert.match((await send(origin, '/__dsh_remote/activity.js', { headers })).body, /isTrusted/)
  const socket = await new Promise((resolve, reject) => {
    const request = (transport === 'https' ? httpsRequest : httpRequest)(origin + '/socket', { rejectUnauthorized: false, headers: { cookie, origin, connection: 'Upgrade', upgrade: 'websocket' } })
    request.on('upgrade', (_, socket) => resolve(socket)); request.on('error', reject); request.end()
  })
  const pong = once(socket, 'data'); socket.write(Buffer.from([0x89, 0x80, 0, 0, 0, 0])); await pong
  assert.equal(expires(), initial, 'API, WebSocket heartbeats and activity bootstrap must not renew')
  assert.equal((await send(origin, '/__dsh_remote/activity', { method: 'POST', headers: { ...headers, origin: 'https://evil.test' }, body: '{"ageMs":0}' })).status, 403)
  assert.equal((await send(origin, '/__dsh_remote/activity', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: '{"ageMs":0}' })).status, 403)
  for (const ageMs of [-1, 60001, '0', null]) assert.equal((await send(origin, '/__dsh_remote/activity', { method: 'POST', headers, body: JSON.stringify({ ageMs }) })).status, 400)
  assert.equal(expires(), initial)
  const renewed = await send(origin, '/__dsh_remote/activity', { method: 'POST', headers, body: '{"ageMs":25000}' })
  assert.equal(renewed.status, 200); assert.equal(expires(), now - 25000 + SESSION_IDLE_MS)
  assert.match(renewed.headers['set-cookie'][0], /Max-Age=172775/)
  assert.match(renewed.headers['set-cookie'][0], /HttpOnly/)
  assert.equal(renewed.headers['set-cookie'][0].includes(' Secure;'), transport === 'https')
  const latest = expires()
  await send(origin, '/__dsh_remote/activity', { method: 'POST', headers, body: '{"ageMs":60000}' })
  assert.equal(expires(), latest, 'out-of-order report cannot shorten the current lease')
  now = initial + 1000
  assert.equal((await send(origin, '/api', { headers })).status, 200, 'active session outlives original 48 hours')
  assert.equal(expires(), latest)
  now = latest
  const closed = once(socket, 'close'); gateway.reap(); await closed
  assert.equal((await send(origin, '/api', { headers })).status, 401)
  assert.equal((await send(origin, '/__dsh_remote/activity', { method: 'POST', headers, body: '{"ageMs":0}' })).status, 401)
  assert.equal((await send(origin, '/__dsh_remote/activity.js', { headers })).status, 401)
  assert.equal(expires(), undefined)
})

test('hiding flushes only pending input; expired activity redirects once and disposes listeners', async () => {
  let now = 0, status = 200, redirect
  const listeners = new Map(), callbacks = new Map(), timers = new Map(), requests = []
  const document = { visibilityState: 'visible', hasFocus: () => true,
    addEventListener: (name, fn) => listeners.set(name, fn), removeEventListener: name => listeners.delete(name) }
  const window = { dispatchEvent() {}, location: { replace: value => { redirect = value } }, addEventListener: (name, fn) => callbacks.set(name, fn), removeEventListener: name => callbacks.delete(name) }
  vm.runInNewContext(activityScript, { document, window, Event, performance: { now: () => now },
    setTimeout: (fn, wait) => { timers.set(1, fn); return 1 }, clearTimeout: id => timers.delete(id),
    fetch: async (_, options) => { requests.push(JSON.parse(options.body)); return { status } },
  })
  listeners.get('click')({ isTrusted: true }); await settle()
  now = 1000; listeners.get('input')({ isTrusted: true })
  now = 2000; document.visibilityState = 'hidden'; listeners.get('visibilitychange')(); await settle()
  assert.equal(requests.length, 2); assert.equal(requests[1].ageMs, 1000)
  assert.equal(timers.size, 0)
  listeners.get('visibilitychange')(); assert.equal(requests.length, 2)
  document.visibilityState = 'visible'; listeners.get('visibilitychange')(); assert.equal(requests.length, 2)
  now = 100000; status = 401; listeners.get('keydown')({ isTrusted: true }); await settle()
  assert.equal(redirect, '/__dsh_remote/login'); assert.equal(listeners.size, 0); assert.equal(timers.size, 0)
})
