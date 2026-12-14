import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request as httpRequest } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createHash, randomBytes } from 'node:crypto'
import { totp, Security, isLocalNetworkIP } from '../lib/security.js'
import { Gateway, validateSettings } from '../lib/gateway.js'
import { freePort, https as send } from './helpers.mjs'

const password = 'http-fixture-test-password'
test('LAN HTTP requires explicit consent, private bind and IP-only private origins; TLS default cannot silently downgrade', () => {
  const valid = { enabled: true, transport: 'http', allowInsecureLAN: true, host: '192.168.1.10', port: 3081, origin: 'http://192.168.1.10:3081' }
  const result = validateSettings(valid)
  assert.equal(result.certFile, ''); assert.equal(result.keyFile, '')
  assert.equal(result.transport, 'http')
  for (const patch of [{ allowInsecureLAN: false }, { allowInsecureLAN: undefined }, { host: '8.8.8.8' }, { origin: 'http://8.8.8.8:3081' }, { origin: 'http://harness.local:3081' }, { origin: 'http://public.example:3081' }, { additionalOrigins: ['http://8.8.8.8:3081'] }, { additionalOrigins: ['https://192.168.1.10:3081'] }, { transport: undefined }, { host: '0.0.0.0' }]) assert.throws(() => validateSettings({ ...valid, ...patch }))
  for (const ip of ['10.2.3.4', '172.16.1.1', '172.31.255.255', '192.168.1.10', '100.77.1.2', '127.0.0.1', '::1', 'fd00::123', '::ffff:192.168.1.10']) assert.equal(isLocalNetworkIP(ip), true)
  for (const ip of ['172.15.1.1', '172.32.1.1', '100.128.0.1', '8.8.8.8', '169.254.1.2', '0.0.0.0', '::', 'fe80::1', '2001:4860::1', 'localhost']) assert.equal(isLocalNetworkIP(ip), false)
})
test('HTTP listener works without certificate files; auth, cookies, streaming, upgrade and logout stay protected', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-remote-http-')); t.after(() => rm(dir, { recursive: true, force: true }))
  const security = await new Security(join(dir, 'state.json')).load(); await security.setPassword(password)
  const sockets = new Set()
  const upstream = createServer((req, res) => {
    assert.equal(req.headers.cookie, 'native=test-only')
    res.setHeader('strict-transport-security', 'max-age=31536000')
    res.setHeader('set-cookie', 'native=must-not-leak')
    if (req.url === '/stream') { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: ok\n\n'); return }
    res.end('authenticated Harness')
  })
  upstream.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)) })
  upstream.on('upgrade', (req, socket) => {
    const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
  })
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
  const gateway = new Gateway(security, { upstream: `http://127.0.0.1:${upstream.address().port}`, upstreamCookie: 'native=test-only' })
  t.after(async () => { await gateway.stop(); for (const socket of sockets) socket.destroy(); await new Promise(resolve => upstream.close(resolve)) })
  const port = await freePort(), origin = `http://127.0.0.1:${port}`
  const config = { enabled: true, transport: 'http', allowInsecureLAN: true, host: '127.0.0.1', port, origin, certFile: '/nonexistent-test-cert.pem', keyFile: '/nonexistent-test-key.pem' }
  await gateway.start(config)
  assert.doesNotMatch((await send(origin)).body, /name="code"/)
  const enrollment = await security.enroll()
  assert.doesNotMatch((await send(origin)).body, /name="code"/, 'pending enrollment must not show the second factor')
  await security.confirm(totp(enrollment.secret))
  assert.match((await send(origin)).body, /name="code"[^>]*required/)
  const missingFactor = await send(origin, '/__dsh_remote/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ password }) })
  assert.equal(missingFactor.status, 401, 'server still requires 2FA independently of the form')
  await security.disable2FA()
  assert.doesNotMatch((await send(origin)).body, /name="code"/)
  assert.match((await send(origin)).body, /此连接未加密/)
  assert.equal((await send(origin, '/api')).status, 401)
  const login = async password => send(origin, '/__dsh_remote/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ password }) })
  const result = await login(password)
  assert.equal(result.status, 200)
  assert.match(result.headers['set-cookie'][0], /^dsh-remote-http=.*HttpOnly; SameSite=Strict/)
  assert.ok(!result.headers['set-cookie'][0].includes('Secure'))
  const cookie = result.headers['set-cookie'][0].split(';')[0]
  const savedBudget = { ...security.loginBudget }
  security.loginBudget = { tokens: 0, updatedAt: security.now() }
  const throttled = await login(password)
  assert.equal(throttled.status, 429)
  assert.equal(throttled.headers['retry-after'], '5')
  assert.equal(security.state.attempts['127.0.0.1'], undefined)
  security.loginBudget = savedBudget

  const rawToken = cookie.slice(cookie.indexOf('=') + 1)
  assert.equal(security.session(rawToken, '127.0.0.1', `https://127.0.0.1:${port}`), undefined)
  assert.equal(security.session(rawToken, '127.0.0.1', origin)?.ip, '127.0.0.1')
  const response = await send(origin, '/api', { headers: { cookie, origin } })
  assert.equal(response.status, 200); assert.equal(response.body, 'authenticated Harness')
  assert.equal(response.headers['set-cookie'], undefined); assert.equal(response.headers['strict-transport-security'], undefined)
  assert.equal((await send(origin, '/api', { headers: { cookie: cookie.replace('dsh-remote-http=', '__Host-dsh-remote='), origin } })).status, 401)
  assert.equal((await send(origin, '/api', { headers: { cookie, origin: 'http://evil.test' } })).status, 403)
  assert.equal((await send(origin, '/dsh-remote/admin', { headers: { cookie, origin } })).status, 403)
  const streamed = await new Promise((resolve, reject) => {
    const request = httpRequest(origin + '/stream', { headers: { cookie, origin } }, res => res.once('data', chunk => resolve({ res, value: chunk.toString() })))
    request.on('error', reject); request.end()
  })
  assert.equal(streamed.value, 'data: ok\n\n'); streamed.res.destroy()
  const upgrade = cookie => new Promise((resolve, reject) => {
    const req = httpRequest(origin + '/api', { headers: { cookie, origin, connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': randomBytes(16).toString('base64') } })
    req.on('upgrade', (res, socket) => resolve({ status: res.statusCode, socket })); req.on('response', res => { res.resume(); resolve({ status: res.statusCode }) }); req.on('error', reject); req.end()
  })
  assert.equal((await upgrade('')).status, 403)
  const upgraded = await upgrade(cookie); assert.equal(upgraded.status, 101)
  const closed = once(upgraded.socket, 'close'); upgraded.socket.resume()
  assert.equal((await send(origin, '/__dsh_remote/logout', { method: 'POST', headers: { cookie, origin } })).status, 200)
  await closed
  assert.equal((await send(origin, '/api', { headers: { cookie, origin } })).status, 401)
  for (let i = 0; i < 4; i++) assert.equal((await login('bad')).status, 401)
  assert.equal((await login('bad')).status, 403)
  assert.equal((await login(password)).status, 403)
  assert.equal(security.status().blacklist[0].ip, '127.0.0.1')
  // Check peer fencing before any credential or body processing, even if a forwarding header lies.
  const mock = { headers: { host: new URL(origin).host, 'x-forwarded-for': '192.168.1.4' }, socket: { remoteAddress: '8.8.8.8' }, url: '/', method: 'GET' }
  const rejected = { writeHead(status) { this.status = status }, end() {} }
  await gateway.handle(mock, rejected, config); assert.equal(rejected.status, 403)
  const socket = { on() {}, end(value) { this.statusLine = value } }
  gateway.upgrade({ ...mock, headers: { ...mock.headers, origin, upgrade: 'websocket' } }, socket, Buffer.alloc(0), config)
  assert.match(socket.statusLine, /403/)
})
