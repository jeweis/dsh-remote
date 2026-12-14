import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { request } from 'node:https'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { join } from 'node:path'
import { Security, totp, SESSION_IDLE_MS } from '../lib/security.js'
import { Gateway, requestContext, validateSettings, PREFIX } from '../lib/gateway.js'
import { accessQR, certificateStatus, networkStatus } from '../lib/network.js'
import { certificate, freePort, https } from './helpers.mjs'
import { reverseProxy } from './proxy-fixture.mjs'
const settings = { enabled: true, deployment: 'reverse-proxy', transport: 'http', host: '127.0.0.1', port: 3443, origin: 'https://remote.example.test:1443', trustedProxyIPs: ['127.0.0.1'] }

test('proxy mode separates private HTTP listener, external HTTPS origins and explicit trusted peers; legacy modes survive', async () => {
  const valid = validateSettings(settings)
  assert.equal(valid.certFile, ''); assert.equal(valid.allowInsecureLAN, false)
  assert.equal(validateSettings({ ...settings, host: '192.168.0.157', trustedProxyIPs: ['::ffff:192.168.0.2'] }).trustedProxyIPs[0], '192.168.0.2')
  for (const change of [{ transport: 'https' }, { host: '8.8.8.8' }, { host: '0.0.0.0' }, { trustedProxyIPs: [] }, { trustedProxyIPs: ['0.0.0.0'] }, { trustedProxyIPs: ['8.8.8.8'] }, { trustedProxyIPs: ['192.168.0.0/24'] }, { origin: 'http://remote.example.test' }, { additionalOrigins: ['http://192.168.0.2'] }, { origin: 'https://remote.example.test/path' }]) assert.throws(() => validateSettings({ ...settings, ...change }))
  assert.equal(validateSettings({ enabled: false, transport: 'http', allowInsecureLAN: true, host: '127.0.0.1', port: 3443, origin: 'http://127.0.0.1:3443' }).deployment, 'lan-http')
  assert.equal((await certificateStatus(valid)).managedBy, 'proxy')
  const network = networkStatus(valid, true, [{ ip: '192.168.1.1', candidate: 'https://192.168.1.1:3443' }])
  assert.equal(network.addresses[0].qrAllowed, true); assert.equal(network.interfaces[0].candidate, null)
  assert.equal((await accessQR(settings.origin, valid, true, [])).origin, settings.origin)
})

test('HTTP and WebSocket resolver rejects untrusted peers and ambiguous identity without proxy-IP fallback', () => {
  const config = validateSettings(settings), req = { socket: { remoteAddress: '::ffff:127.0.0.1' }, headers: { host: 'remote.example.test:1443', origin: settings.origin, 'x-real-ip': '::ffff:192.0.2.10', 'x-forwarded-proto': 'https', 'x-forwarded-for': 'evil' } }
  assert.deepEqual(requestContext(req, config), { ip: '192.0.2.10', origin: settings.origin, transport: 'https' })
  assert.throws(() => requestContext({ ...req, socket: { remoteAddress: '192.168.0.5' } }, config))
  for (const change of [{ 'x-real-ip': undefined }, { 'x-real-ip': ['192.0.2.10'] }, { 'x-real-ip': '192.0.2.10, 192.0.2.20' }, { 'x-real-ip': 'bad' }, { 'x-forwarded-proto': 'http' }, { 'x-forwarded-proto': 'https, https' }, { host: 'remote.example.test' }, { origin: 'https://evil.test' }]) assert.throws(() => requestContext({ ...req, headers: { ...req.headers, ...change } }, config))
  const direct = { ...config, deployment: 'direct-https', transport: 'https' }
  assert.equal(requestContext(req, direct).ip, '127.0.0.1')
})

test('TLS terminator → HTTP gateway: isolated visitor bans, 2FA, Secure cookies, activity lease, streams and WebSocket revocation', { timeout: 30000 }, async t => {
  const tls = await certificate(t), file = join(tls.dir, 'security.json')
  let now = Date.now()
  const security = await new Security(file, () => now).load(), password = 'proxy-test-long-password'
  await security.setPassword(password)
  const enrollment = await security.enroll(), codes = (await security.confirm(totp(enrollment.secret, Math.floor(now / 30000)))).recovery
  const sockets = new Set()
  const upstream = createServer((req,res) => {
    assert.equal(req.headers.cookie, 'native=private'); assert.equal(req.headers['x-real-ip'], undefined); assert.equal(req.headers['x-forwarded-proto'], undefined); assert.equal(req.headers['x-forwarded-for'], undefined)
    if (req.url === '/stream') { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: ready\n\n'); return }
    res.setHeader('set-cookie', 'native=private'); res.end('Harness')
  })
  upstream.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)) })
  upstream.on('upgrade', (req,socket) => { const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64'); socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`); socket.on('data', () => socket.write(Buffer.from([0x8a,0]))); socket.on('error', () => socket.destroy()) })
  await new Promise(resolve => upstream.listen(0,'127.0.0.1',resolve))
  const gateway = new Gateway(security, { upstream: `http://127.0.0.1:${upstream.address().port}`, upstreamCookie: 'native=private' })
  t.after(async () => { await gateway.stop(); for (const socket of sockets) socket.destroy(); await new Promise(resolve => upstream.close(resolve)) })
  const config = validateSettings({ ...settings, port: await freePort() }), target = `http://127.0.0.1:${config.port}`
  await gateway.start(config); await security.configure(config)
  const front = await reverseProxy(t, tls, target, new URL(config.origin).host)
  assert.equal((await https(target, '/', { headers: { host: new URL(config.origin).host } })).status,403, 'raw backend access without trusted headers is denied')
  for (const real of ['bad', '192.0.2.10, 192.0.2.20', ['192.0.2.10', '192.0.2.20']]) assert.equal((await https(target, '/', { headers: { host: new URL(config.origin).host, 'x-forwarded-proto': 'https', 'x-real-ip': real } })).status, 403)
  const headers = (visitor, cookie) => ({ origin: config.origin, 'x-test-visitor': visitor, ...(cookie ? { cookie } : {}) })
  const login = (visitor,code) => https(front, PREFIX + '/login', { method:'POST', headers:{ ...headers(visitor), 'content-type':'application/json', 'x-real-ip':'spoofed', 'x-forwarded-for':'spoofed' }, body: JSON.stringify({ password, code }) })
  const a = '192.0.2.10', b = '192.0.2.20'
  assert.match((await https(front)).body, /name="code"/)
  assert.equal((await login(a)).status,401)
  const loggedA = await login(a,codes[0]), loggedB = await login(b,codes[1])
  assert.equal(loggedA.status,200); assert.equal(loggedB.status,200)
  assert.match(loggedB.headers['set-cookie'][0], /^__Host-dsh-remote=.*HttpOnly; Secure; SameSite=Strict/)
  assert.match(loggedB.headers['set-cookie'][0], /Max-Age=172800(?:;|$)/)
  const cookieA = loggedA.headers['set-cookie'][0].split(';')[0], cookieB = loggedB.headers['set-cookie'][0].split(';')[0]
  assert.equal((await https(front,'/api',{ headers:headers(b,cookieA) })).status,401)
  assert.equal((await https(front,'/api',{ headers:headers(b,cookieB) })).headers['set-cookie'],undefined)
  for (let n=0;n<5;n++) assert.equal((await login(a,'invalid-factor')).status,n===4?403:401)
  assert.equal(security.status().blacklist[0].ip,a); assert.match(security.status().blacklist[0].reason,/双重验证/)
  assert.equal(security.blocked('127.0.0.1'),false); assert.equal((await https(front,'/api',{ headers:headers(b,cookieB) })).status,200)
  const restarted = await new Security(file).load(); assert.equal(restarted.blocked(a),true); assert.ok(restarted.state.factor)
  const upgrade = visitor => new Promise((resolve,reject) => {
    const req = request(front + '/ws',{ rejectUnauthorized:false,headers:{ ...headers(visitor,cookieB),connection:'Upgrade',upgrade:'websocket','sec-websocket-version':'13','sec-websocket-key':randomBytes(16).toString('base64') } })
    req.on('upgrade',(res,socket)=>resolve({status:res.statusCode,socket})); req.on('response',res=>{res.resume();resolve({status:res.statusCode})});req.on('error',reject);req.end()
  })
  assert.equal((await upgrade(a)).status,403)
  const ws = await upgrade(b); assert.equal(ws.status,101); ws.socket.resume()
  const initialLease = security.session(cookieB.split('=')[1],b,config.origin).expires
  now += 3600000
  const pong = once(ws.socket,'data'); ws.socket.write(Buffer.from([0x89,0x80,0,0,0,0])); await pong
  assert.equal(security.session(cookieB.split('=')[1],b,config.origin).expires,initialLease,'proxied WebSocket heartbeats do not renew')
  const stream = await new Promise((resolve,reject) => { const req=request(front+'/stream',{rejectUnauthorized:false,headers:headers(b,cookieB)},res=>res.once('data',()=>resolve(res)));req.on('error',reject);req.end() })
  stream.on('error',()=>{}); const wsClosed=once(ws.socket,'close'), streamClosed=new Promise(resolve => stream.once('close', resolve))
  await security.block(b,'Manual QA ban');gateway.reap(); await Promise.all([wsClosed,streamClosed]); assert.equal(security.status().blacklist.find(row=>row.ip===b).reason,'Manual QA ban')
  await security.unblock(b);assert.equal((await https(front,'/api',{headers:headers(b,cookieB)})).status,401)
  const renewedLogin=await login(b,codes[2]), activeCookie=renewedLogin.headers['set-cookie'][0].split(';')[0]
  const lease=[...security.sessions.values()][0]; const original=lease.expires
  now += SESSION_IDLE_MS - 1000
  assert.equal((await https(front,'/api',{headers:headers(b,activeCookie)})).status,200); assert.equal(lease.expires,original)
  const renew = (visitor,origin=config.origin) => https(front,PREFIX+'/activity',{method:'POST',headers:{...headers(visitor,activeCookie),origin,'content-type':'application/json'},body:'{"ageMs":500}'})
  assert.equal((await renew(a)).status,403);assert.equal((await renew(b,'https://evil.test')).status,403)
  const activity=await renew(b);assert.equal(activity.status,200);assert.match(activity.headers['set-cookie'][0],/Secure/);assert.equal(lease.expires,now-500+SESSION_IDLE_MS)
  now=lease.expires+1;assert.equal((await renew(b)).status,401)
  await security.unblock(a);assert.equal((await https(front,'/api',{headers:headers(a,cookieA)})).status,401)
})
