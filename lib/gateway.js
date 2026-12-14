import { createServer as createHTTPSServer } from 'node:https'
import { request as httpRequest, createServer as createHTTPServer } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { readFile } from 'node:fs/promises'
import { isIP } from 'node:net'
import { validateSettings, deploymentOf, externalTransport } from './settings.js'
import { SESSION_IDLE_MS, isLoopback, normalizeIP, isLocalNetworkIP } from './security.js'

import { activityScript } from './activity.js'

export const PREFIX = '/__dsh_remote'
const cookieName = transport => transport === 'http' ? 'dsh-remote-http' : '__Host-dsh-remote'
export function json(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers })
  res.end(JSON.stringify(body))
}
export async function readJSON(req) {
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw Object.assign(new Error('Expected application/json'), { status: 415 })
  let size = 0; const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    if (size > 8192) throw Object.assign(new Error('Request too large'), { status: 413 })
    chunks.push(chunk)
  }
  let body
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }) }
  if (!body || Array.isArray(body) || typeof body !== 'object') throw Object.assign(new Error('Expected JSON object'), { status: 400 })
  return body
}
export { validateSettings } from './settings.js'

function token(req, transport) {
  const name = cookieName(transport)
  const entries = (req.headers.cookie ?? '').split(';').map(item => item.trim()).filter(item => item.startsWith(name + '='))
  return entries.length === 1 ? entries[0].slice(name.length + 1) : undefined
}
const cookie = (value, age, transport) => `${cookieName(transport)}=${value}; Path=/; HttpOnly;${transport === 'http' ? '' : ' Secure;'} SameSite=Strict; Max-Age=${age}`

function originFor(req, config) {
  return [config.origin, ...(config.additionalOrigins ?? [])].find(origin => req.headers.host === new URL(origin).host)
}
/** Resolve identity once, before authentication, for HTTP and WebSocket alike. */
export function requestContext(req, config) {
  const peer = normalizeIP(req.socket.remoteAddress)
  const proxy = deploymentOf(config) === 'reverse-proxy'
  let ip = peer
  if (proxy) {
    if (!config.trustedProxyIPs?.includes(peer)) throw Object.assign(new Error('Untrusted reverse proxy'), { status: 403 })
    const real = req.headers['x-real-ip']
    if (req.headers['x-forwarded-proto'] !== 'https' || typeof real !== 'string' || !isIP(real)) throw Object.assign(new Error('Invalid reverse proxy identity'), { status: 403 })
    ip = normalizeIP(real)
  } else if (config.transport === 'http' && !isLocalNetworkIP(peer)) throw Object.assign(new Error('LAN access only'), { status: 403 })
  const origin = originFor(req, config)
  if (!fenced(req, origin)) throw Object.assign(new Error('Forbidden'), { status: 403 })
  return { ip, origin, transport: externalTransport(config) }
}
export function fenced(req, origin) {
  if (!origin) return false
  if (req.headers.host !== new URL(origin).host) return false
  if (req.headers['sec-fetch-site'] === 'cross-site') return false
  if (req.headers.origin !== undefined && req.headers.origin !== origin) return false
  return true
}
function upstreamHeaders(req, upstream, upstreamCookie, upgrade = false) {
  const headers = { ...req.headers }
  const connectionHeaders = (headers.connection ?? '').toLowerCase().split(',').map(value => value.trim())
  for (const key of [...connectionHeaders, 'connection', 'keep-alive', 'proxy-authorization', 'proxy-authenticate', 'te', 'trailer', 'transfer-encoding', 'upgrade', 'authorization', 'forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto', 'x-real-ip']) delete headers[key]
  headers.host = upstream.host
  headers.cookie = typeof upstreamCookie === 'function' ? upstreamCookie() : upstreamCookie
  headers.origin = upstream.origin
  if (upgrade) { headers.connection = 'Upgrade'; headers.upgrade = 'websocket' }
  return headers
}
function responseHeaders(upstream, remote, source) {
  const headers = { ...source }
  for (const name of ['set-cookie', 'connection', 'keep-alive', 'transfer-encoding', 'proxy-authenticate', 'upgrade']) delete headers[name]
  const connectionHeaders = (source.connection ?? '').toLowerCase().split(',').map(s => s.trim())
  for (const key of connectionHeaders) delete headers[key]
  if (headers.location) {
    const location = new URL(headers.location, upstream)
    if (location.origin === upstream.origin) { location.protocol = remote.protocol; location.host = remote.host }
    location.searchParams.delete('token')
    headers.location = location.href
  }
  headers['cache-control'] = 'no-store'
  headers['referrer-policy'] = 'no-referrer'
  headers['x-content-type-options'] = 'nosniff'
  const policies = headers['content-security-policy']
  // Separate policies are enforced together; never replace the upstream script restrictions.
  headers['content-security-policy'] = [...(Array.isArray(policies) ? policies : policies ? [policies] : []), "frame-ancestors 'none'"]
  if (remote.protocol === 'https:') headers['strict-transport-security'] = 'max-age=31536000'
  else delete headers['strict-transport-security']
  return headers
}
function pathOf(req) {
  if (!req.url?.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) throw Object.assign(new Error('Invalid request target'), { status: 400 })
  const url = new URL(req.url, 'https://gateway.invalid')
  const path = decodeURIComponent(url.pathname)
  // Never forward the dedicated local administration API, including encoded aliases.
  if (path.startsWith('/dsh-remote') || /[\\\x00-\x1f]/.test(path)) throw Object.assign(new Error('Local management only'), { status: 403 })
  if (url.searchParams.has('token')) throw Object.assign(new Error('Launch tokens are not accepted remotely'), { status: 403 })
  return { url, path }
}
const loginPage = (twoFactor, transport) => `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DeepSeek Harness · 远程登录</title><style>body{font:16px system-ui;background:#10131e;color:#eef1ff;display:grid;min-height:95vh;place-items:center}main{width:min(360px,85vw)}input,button{box-sizing:border-box;display:block;width:100%;padding:12px;margin:10px 0;border-radius:8px;border:1px solid #596077;font:inherit}button{background:#4361ee;color:white;cursor:pointer}small{color:#b7bfd8}#error{color:#ffb4b4}</style><main><h1>DeepSeek Harness</h1><p>登录远程工作台</p>${transport === 'http' ? '<p>局域网 HTTP：此连接未加密，请仅在信任的网络中使用。</p>' : ''}<form><label>访问密码<input name="password" type="password" autocomplete="current-password" required maxlength="1024"></label>${twoFactor ? '<label>动态码或恢复码<input name="code" autocomplete="one-time-code" required maxlength="64"></label>' : ''}<button>登录</button><p id="error" role="alert"></p></form><small>连续 48 小时无操作需重新登录。累计验证失败 5 次将拉黑当前 IP。登录后拥有此 Harness 的完整操作权限。</small></main><script src="${PREFIX}/login.js"></script></html>`
const LOGIN_JS = `document.querySelector('form').onsubmit=async e=>{e.preventDefault();const b=document.querySelector('button'),m=document.querySelector('#error');b.disabled=true;m.textContent='';try{const f=new FormData(e.target);const r=await fetch('${PREFIX}/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(f)),credentials:'same-origin'});if(r.ok)location.replace('/');else m.textContent=r.status===403?'当前 IP 已被拉黑，请在本机管理界面解除。':r.status===429?'请求过多，请稍后再试。':(e.target.elements.code?'登录失败，请检查密码和动态码或恢复码。':'登录失败，请检查访问密码。')}catch{m.textContent='连接失败，请重试。'}finally{b.disabled=false}};`

export class Gateway {
  constructor(security, { upstream, upstreamCookie }) {
    this.security = security; this.upstream = new URL(upstream); this.upstreamCookie = upstreamCookie
    if (!isLoopback(this.upstream.hostname.replace(/^\[|\]$/g, ''))) throw new Error('Harness must listen on loopback')
    this.server = null; this.sockets = new Set(); this.upgrades = new Set(); this.error = null
  }
  async start(settings) {
    if (!this.security.state.password) throw new Error('Set an access password first')
    const config = validateSettings(settings)
    let tls = null
    if (config.transport === 'https') {
      const [cert, key] = await Promise.all([readFile(config.certFile).catch(error => { error.field = 'certFile'; throw error }), readFile(config.keyFile).catch(error => { error.field = 'keyFile'; throw error })])
      tls = { cert, key, minVersion: 'TLSv1.2', maxHeaderSize: 16384 }
    }
    const handler = (req, res) => {
      this.handle(req, res, config).catch(error => {
        if (res.headersSent) res.destroy()
        else json(res, error.status ?? 503, { error: error.status ? error.message : 'Gateway unavailable' }, error.retryAfter ? { 'retry-after': String(error.retryAfter) } : {})
      })
    }
    const server = tls ? createHTTPSServer(tls, handler) : createHTTPServer({ maxHeaderSize: 16384 }, handler)
    server.headersTimeout = 15000; server.requestTimeout = 30000
    server.on('connection', socket => { this.sockets.add(socket); socket.on('close', () => this.sockets.delete(socket)) })
    server.on('upgrade', (req, socket, head) => this.upgrade(req, socket, head, config))
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(config.port, config.host, resolve) })
    server.on('error', error => { this.error = error })
    server.maxConnections = 1024
    this.server = server; this.error = null
    this.timer = setInterval(() => this.reap(), 1000); this.timer.unref()
  }
  reap() {
    for (const entry of this.upgrades) if (!this.security.session(entry.token, entry.ip, entry.origin)) { entry.socket.destroy(); entry.upstream.destroy() }
  }
  async stop() {
    clearInterval(this.timer)
    this.security.sessions.clear()
    const server = this.server; this.server = null; this.error = null
    for (const socket of this.sockets) socket.destroy()
    for (const entry of this.upgrades) entry.upstream.destroy()
    if (server) await new Promise(resolve => server.close(resolve))
  }
  async handle(req, res, config) {
    let context
    try { context = requestContext(req, config) } catch { return json(res, 403, { error: 'Forbidden' }) }
    const { ip, origin, transport } = context
    if (this.security.blocked(ip)) return json(res, 403, { error: 'Forbidden' })
    const { path } = pathOf(req)
    if (path === PREFIX + '/login' && req.method === 'POST') {
      if (req.headers.origin !== origin) return json(res, 403, { error: 'Forbidden' })
      const body = await readJSON(req)
      const result = await this.security.login(ip, body.password, body.code, origin)
      return json(res, result.ok ? 200 : result.blocked ? 403 : 401, { ok: result.ok }, result.ok ? { 'set-cookie': cookie(result.token, SESSION_IDLE_MS / 1000, transport) } : {})
    }
    if (path === PREFIX + '/logout' && req.method === 'POST') {
      if (req.headers.origin !== origin) return json(res, 403, { error: 'Forbidden' })
      this.security.logout(token(req, transport)); this.reap()
      return json(res, 200, { ok: true }, { 'set-cookie': cookie('', 0, transport) })
    }
    if (path === PREFIX + '/login.js' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(LOGIN_JS); return
    }
    const authToken = token(req, transport)
    if (!this.security.session(authToken, ip, origin)) {
      if (req.method === 'GET' && (path === '/' || path === PREFIX + '/login')) {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'" }); res.end(loginPage(!!this.security.state.factor, transport)); return
      }
      return json(res, 401, { error: 'Authentication required' })
    }
    if (path === PREFIX + '/session' && req.method === 'GET') {
      return json(res, 200, { remoteSession: true, idleTimeoutMs: SESSION_IDLE_MS })
    }
    if (path === PREFIX + '/activity.js' && req.method === 'GET') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(activityScript); return
    }
    if (path === PREFIX + '/activity' && req.method === 'POST') {
      if (req.headers.origin !== origin) return json(res, 403, { error: 'Forbidden' })
      const body = await readJSON(req)
      if (!Number.isInteger(body.ageMs) || body.ageMs < 0 || body.ageMs > 60000) return json(res, 400, { error: 'Invalid activity age' })
      const session = this.security.renew(authToken, ip, origin, body.ageMs)
      if (!session) return json(res, 401, { error: 'Session expired' })
      const age = Math.ceil((session.expires - this.security.now()) / 1000)
      return json(res, 200, { ok: true }, { 'set-cookie': cookie(authToken, age, transport) })
    }
    if (path.startsWith(PREFIX)) return json(res, 404, { error: 'Not found' })
    const request = this.upstream.protocol === 'https:' ? httpsRequest : httpRequest
    const proxy = request(new URL(req.url, this.upstream), { method: req.method, headers: upstreamHeaders(req, this.upstream, this.upstreamCookie) }, source => {
      source.on('error', () => res.destroy())
      if (!this.security.session(authToken, ip, origin)) { source.destroy(); return json(res, 401, { error: 'Session expired' }) }
      try {
        res.writeHead(source.statusCode, responseHeaders(this.upstream, new URL(origin), source.headers)); source.pipe(res)
      } catch {
        source.destroy()
        if (!res.headersSent) json(res, 502, { error: 'Invalid Harness response' }); else res.destroy()
      }
    })
    // Streaming requests are also disconnected when their session is revoked.
    const entry = { token: authToken, ip, origin, socket: res, upstream: proxy }
    this.upgrades.add(entry)
    res.on('close', () => { proxy.destroy(); this.upgrades.delete(entry) })
    proxy.on('error', () => { if (!res.headersSent) json(res, 502, { error: 'Harness unavailable' }); else res.destroy() })
    req.on('aborted', () => proxy.destroy()); req.pipe(proxy)
  }
  upgrade(req, socket, head, config) {
    socket.on('error', () => socket.destroy())
    try {
      const { ip, origin, transport } = requestContext(req, config), authToken = token(req, transport)
      const { path } = pathOf(req)
      if (req.headers.origin !== origin || !this.security.session(authToken, ip, origin) || path.startsWith(PREFIX) || req.headers.upgrade?.toLowerCase() !== 'websocket') throw new Error('Forbidden')
      const request = this.upstream.protocol === 'https:' ? httpsRequest : httpRequest
      const proxy = request(new URL(req.url, this.upstream), { headers: upstreamHeaders(req, this.upstream, this.upstreamCookie, true) })
      proxy.setTimeout(15000, () => proxy.destroy())
      socket.on('close', () => proxy.destroy())
      proxy.on('upgrade', (response, upstream, upstreamHead) => {
        proxy.setTimeout(0)
        if (!this.security.session(authToken, ip, origin)) { upstream.destroy(); socket.destroy(); return }
        let headers
        try { headers = responseHeaders(this.upstream, new URL(origin), response.headers) } catch { upstream.destroy(); socket.destroy(); return }
        headers.connection = 'Upgrade'; headers.upgrade = 'websocket'
        socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`)
        const entry = { socket, upstream, ip, origin, token: authToken }; this.upgrades.add(entry)
        const close = () => { this.upgrades.delete(entry); socket.destroy(); upstream.destroy() }
        socket.on('close', close); upstream.on('close', close); upstream.on('error', close); socket.on('error', close)
        if (head.length) upstream.write(head)
        if (upstreamHead.length) socket.write(upstreamHead)
        socket.pipe(upstream); upstream.pipe(socket)
      })
      proxy.on('response', response => { response.resume(); socket.end(`HTTP/1.1 ${response.statusCode} Rejected\r\nConnection: close\r\n\r\n`) })
      proxy.on('error', () => socket.destroy()); proxy.end()
    } catch { socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n') }
  }
}
