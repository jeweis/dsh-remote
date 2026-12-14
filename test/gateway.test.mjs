import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { request } from 'node:https'
import { createHash, randomBytes } from 'node:crypto'
import { join } from 'node:path'
import { once } from 'node:events'
import { totp, Security } from '../lib/security.js'
import { Gateway, PREFIX, validateSettings } from '../lib/gateway.js'
import { certificate, freePort, https } from './helpers.mjs'
const password = 'gateway-test-password'

test('HTTPS authentication protects HTTP and upgrades, ignores forged IPs, revokes sockets', async t => {
  const tls = await certificate(t)
  const security = await new Security(join(tls.dir, 'state.json')).load(); await security.setPassword(password)
  const upstreamSockets = new Set()
  const upstream = createServer((req, res) => {
    assert.equal(req.headers.cookie, 'internal=never-expose')
    assert.equal(req.headers['x-forwarded-for'], undefined)
    assert.equal(req.headers.authorization, undefined)
    res.setHeader('set-cookie', 'internal=never-expose')
    res.setHeader('content-security-policy', ["default-src 'self'; script-src 'nonce-test'; object-src 'none'", "base-uri 'none'"])
    res.setHeader('content-security-policy-report-only', "connect-src 'self'")
    if (req.url === '/bad-redirect') { res.writeHead(302, { location: 'http://[' }); res.end(); return }
    if (req.url === '/redirect') { res.writeHead(302, { location: `http://${req.headers.host}/?token=secret-launch-token` }); res.end(); return }
    if (req.url === '/stream') { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: stream\n\n'); return }
    res.end(JSON.stringify({ url: req.url, host: req.headers.host, origin: req.headers.origin }))
  })
  upstream.on('connection', s => { upstreamSockets.add(s); s.on('close', () => upstreamSockets.delete(s)) })
  upstream.on('upgrade', (req, socket) => {
    assert.equal(req.headers.cookie, 'internal=never-expose')
    const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
  })
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve))
  const upstreamOrigin = `http://127.0.0.1:${upstream.address().port}`
  const gateway = new Gateway(security, { upstream: upstreamOrigin, upstreamCookie: () => 'internal=never-expose' })
  t.after(async () => { await gateway.stop(); for (const s of upstreamSockets) s.destroy(); await new Promise(resolve => upstream.close(resolve)) })
  const port = await freePort(), origin = `https://127.0.0.1:${port}`
  const config = { ...tls, enabled: true, host: '127.0.0.1', port, origin, additionalOrigins: ['https://remote.example.test'] }
  await gateway.start(config)
  assert.doesNotMatch((await https(origin)).body, /name="code"/)
  const enrollment = await security.enroll()
  assert.doesNotMatch((await https(origin)).body, /name="code"/, 'pending enrollment must not show the second factor')
  await security.confirm(totp(enrollment.secret))
  assert.match((await https(origin)).body, /name="code"[^>]*required/)
  const missingFactor = await https(origin, '/__dsh_remote/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ password }) })
  assert.equal(missingFactor.status, 401, 'server still requires 2FA independently of the form')
  await security.disable2FA()
  const reset = await security.login('127.0.0.1', password, undefined, origin)
  assert.equal(reset.ok, true)
  security.logout(reset.token)
  assert.doesNotMatch((await https(origin)).body, /name="code"/)
  const login = (password, extra = {}) => https(origin, PREFIX + '/login', { method: 'POST', headers: { 'content-type': 'application/json', origin, ...extra }, body: JSON.stringify({ password }) })
  assert.match((await https(origin)).body, /远程登录/)
  assert.equal((await https(origin, '/api')).status, 401)
  assert.equal((await https(origin, '/asset.js')).status, 401)
  assert.equal((await https(origin, '/', { headers: { host: 'evil.example' } })).status, 403)
  assert.equal((await https(origin, '/', { headers: { origin: 'https://evil.example' } })).status, 403)
  assert.equal((await login(password, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await https(origin, PREFIX + '/login', { method: 'POST', headers: { origin, 'content-type': 'text/plain' }, body: '{}' })).status, 415)
  for (let n = 0; n < 4; n++) assert.equal((await login('bad', { 'x-forwarded-for': `192.0.2.${n}` })).status, 401)
  assert.equal((await login('bad', { 'x-forwarded-for': '192.0.2.99' })).status, 403)
  assert.equal(security.status().blacklist[0].ip, '127.0.0.1')
  assert.equal((await https(origin)).status, 403)
  await security.unblock('127.0.0.1')
  const logged = await login(password)
  assert.equal(logged.status, 200)
  assert.match(logged.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Strict/)
  const cookie = logged.headers['set-cookie'][0].split(';')[0]
  const auth = { cookie, origin, 'x-forwarded-for': 'spoof', authorization: 'Bearer should-not-forward' }
  assert.equal((await https(origin, '/api', { headers: { cookie: cookie + '; ' + cookie, origin } })).status, 401)
  for (const marker of [{ origin: 'null' }, { 'sec-fetch-site': 'cross-site' }]) {
    assert.equal((await https(origin, '/api', { headers: { cookie, origin, ...marker } })).status, 403)
  }
  for (const path of ['/%64sh-remote%2fadmin', '/dsh-remote%2fadmin', '/%5cdsh-remote/admin', '/%00', '/?to%6ben=test']) {
    assert.equal((await https(origin, path, { headers: { cookie, origin } })).status, 403)
  }
  for (const path of ['//external.invalid/api', 'http://external.invalid/api', '/\\external.invalid/api']) {
    const status = await new Promise((resolve, reject) => {
      const req = request(origin, { path, rejectUnauthorized: false, headers: { cookie, origin } }, res => { res.resume(); resolve(res.statusCode) })
      req.on('error', reject); req.end()
    })
    assert.equal(status, 400, 'absolute/authority-form paths must never become proxy targets')
  }

  const proxied = await https(origin, '/api/test?q=1', { headers: auth })
  assert.equal(proxied.status, 200)
  assert.equal(proxied.headers['set-cookie'], undefined)
  assert.match(proxied.headers['content-security-policy'], /script-src 'nonce-test'/)
  assert.match(proxied.headers['content-security-policy'], /base-uri 'none'/)
  assert.match(proxied.headers['content-security-policy'], /frame-ancestors 'none'/)
  assert.equal(proxied.headers['content-security-policy-report-only'], "connect-src 'self'")
  assert.equal(JSON.parse(proxied.body).origin, upstreamOrigin)
  assert.equal(JSON.parse(proxied.body).url, '/api/test?q=1')
  const alternate = await https(origin, '/api', { headers: { cookie, host: 'remote.example.test', origin: 'https://remote.example.test' } })
  assert.equal(alternate.status, 401)
  const alternateLogin = await login(password, { host: 'remote.example.test', origin: 'https://remote.example.test' })
  assert.equal(alternateLogin.status, 200)
  const alternateCookie = alternateLogin.headers['set-cookie'][0].split(';')[0]
  assert.equal((await https(origin, '/api', { headers: { cookie: alternateCookie, host: 'remote.example.test', origin: 'https://remote.example.test' } })).status, 200)
  assert.equal((await https(origin, '/api', { headers: { cookie, host: 'remote.example.test', origin } })).status, 403)
  const stream = await new Promise((resolve, reject) => {
    const req = request(new URL('/stream', origin), { rejectUnauthorized: false, headers: auth }, res => res.once('data', chunk => resolve({ res, chunk: chunk.toString() })))
    req.on('error', reject); req.end()
  })
  assert.equal(stream.res.statusCode, 200); assert.equal(stream.chunk, 'data: stream\n\n')
  stream.res.destroy()
  assert.equal((await https(origin, '/bad-redirect', { headers: auth })).status, 502)
  const redirect = await https(origin, '/redirect', { headers: auth })
  assert.equal(redirect.headers.location, origin + '/')
  for (const path of ['/dsh-remote/admin', '/%64sh-remote/admin', '/?token=bad']) assert.equal((await https(origin, path, { headers: auth })).status, 403)
  const upgrade = headers => new Promise((resolve, reject) => {
    const req = request(new URL('/api', origin), { rejectUnauthorized: false, headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': randomBytes(16).toString('base64'), ...headers } })
    req.on('upgrade', (res, socket) => resolve({ status: res.statusCode, socket })); req.on('response', res => { res.resume(); resolve({ status: res.statusCode }) }); req.on('error', reject); req.end()
  })
  assert.equal((await upgrade({ origin })).status, 403)
  assert.equal((await upgrade({ ...auth, origin: 'https://evil.example' })).status, 403)
  const upgraded = await upgrade(auth)
  assert.equal(upgraded.status, 101)
  const closed = once(upgraded.socket, 'close')
  await security.block('127.0.0.1', 'test live socket revocation'); gateway.reap()
  upgraded.socket.resume(); await closed
  assert.equal((await https(origin, '/api', { headers: auth })).status, 403)
  await security.unblock('127.0.0.1')
  const second = await login(password), secondCookie = second.headers['set-cookie'][0].split(';')[0]
  assert.equal((await https(origin, PREFIX + '/logout', { method: 'POST', headers: { origin, cookie: secondCookie } })).status, 200)
  assert.equal((await https(origin, '/api', { headers: { origin, cookie: secondCookie } })).status, 401)
  await gateway.stop()
  await assert.rejects(gateway.start({ ...config, keyFile: join(tls.dir, 'absent.pem') }))
  assert.equal(gateway.server, null)
})
test('HTTPS remains the default and requires a concrete bind IP, HTTPS origins and certificate files', () => {
  const valid = { enabled: true, host: '192.168.1.10', port: 3443, origin: 'https://example.com:3443', certFile: 'cert.pem', keyFile: 'key.pem' }
  assert.equal(validateSettings(valid).origin, valid.origin)
  for (const change of [{ origin: 'http://example.com' }, { host: '0.0.0.0' }, { host: '::' }, { host: '::ffff:0.0.0.0' }, { host: 'localhost' }, { port: 0 }, { port: 1.5 }, { origin: 'https://example.com/path' }, { certFile: '' }]) assert.throws(() => validateSettings({ ...valid, ...change }))
})
