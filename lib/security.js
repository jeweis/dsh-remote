import { createHash, createHmac, randomBytes, scrypt as derive, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdir, readFile, open, rename, unlink } from 'node:fs/promises'
import { dirname } from 'node:path'
import { isIP } from 'node:net'

export const SESSION_IDLE_MS = 48 * 3600000

const scrypt = promisify(derive)
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export const digest = value => createHash('sha256').update(value).digest('hex')
export function base32(bytes) {
  let bits = 0, value = 0, out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte; bits += 8
    while (bits >= 5) { bits -= 5; out += alphabet[(value >>> bits) & 31] }
  }
  if (bits) out += alphabet[(value << (5 - bits)) & 31]
  return out
}
function decode32(value) {
  let bits = 0, buffer = 0; const out = []
  for (const char of value) {
    const n = alphabet.indexOf(char)
    if (n < 0) throw new Error('Invalid TOTP secret')
    buffer = (buffer << 5) | n; bits += 5
    if (bits >= 8) { bits -= 8; out.push((buffer >>> bits) & 255) }
  }
  return Buffer.from(out)
}
export function totp(secret, step = Math.floor(Date.now() / 30000), digits = 6, algorithm = 'sha1') {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step))
  const hmac = createHmac(algorithm, decode32(secret)).update(counter).digest()
  const offset = hmac.at(-1) & 15
  return ((hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits).toString().padStart(digits, '0')
}
function matchStep(secret, code, last, now) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return undefined
  const step = Math.floor(now / 30000)
  for (const n of [step, step - 1, step + 1]) {
    if (n > last && timingSafeEqual(Buffer.from(totp(secret, n)), Buffer.from(code))) return n
  }
}
export function normalizeIP(input) {
  if (typeof input !== 'string' || !isIP(input)) throw new Error('Invalid IP address')
  if (isIP(input) === 4) return input
  const hostname = new URL(`http://[${input}]/`).hostname.slice(1, -1)
  const mapped = /^::ffff:([0-9a-f]+):([0-9a-f]+)$/.exec(hostname)
  if (!mapped) return hostname
  const high = parseInt(mapped[1], 16), low = parseInt(mapped[2], 16)
  return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`
}
export const isLoopback = ip => { try { const n = normalizeIP(ip); return n === '::1' || n.startsWith('127.') } catch { return false } }
/** Private/overlay peers permitted for explicitly opted-in LAN HTTP. */
export function isLocalNetworkIP(input) {
  try {
    const ip = normalizeIP(input)
    if (isLoopback(ip)) return true
    if (isIP(ip) === 6) return /^f[cd]/.test(ip)
    const [a, b] = ip.split('.').map(Number)
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)
  } catch { return false }
}
async function passwordHash(password, salt) {
  return Buffer.from(await scrypt(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }))
}
function validState(state) {
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  const integer = value => Number.isSafeInteger(value) && value >= 0
  const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
  const identity = ip => { try { return normalizeIP(ip) === ip } catch { return false } }
  if (!record(state) || state.version !== 1 || !record(state.settings) || !record(state.attempts) || !record(state.blacklist)) return false
  if (!Object.hasOwn(state, 'password') || !Object.hasOwn(state, 'factor')) return false
  if (state.password !== null && (!record(state.password) || typeof state.password.salt !== 'string' || !/^[a-f0-9]{32}$/.test(state.password.salt) || typeof state.password.hash !== 'string' || !/^[a-f0-9]{128}$/.test(state.password.hash))) return false
  if (state.factor !== null && (!state.password || !record(state.factor) || typeof state.factor.secret !== 'string' || !/^[A-Z2-7]{32}$/.test(state.factor.secret) || !integer(state.factor.last) || !Array.isArray(state.factor.recovery) || state.factor.recovery.length > 8 || !state.factor.recovery.every(hash))) return false
  const settings = state.settings
  if (typeof settings.enabled !== 'boolean' || typeof settings.host !== 'string' || !Number.isInteger(settings.port) || settings.port < 1 || settings.port > 65535 || typeof settings.origin !== 'string') return false
  if (settings.enabled && !state.password) return false
  if (settings.transport !== undefined && !['http', 'https'].includes(settings.transport)) return false
  if (settings.deployment !== undefined && !['lan-http', 'direct-https', 'reverse-proxy'].includes(settings.deployment)) return false
  if (settings.trustedProxyIPs !== undefined && (!Array.isArray(settings.trustedProxyIPs) || settings.trustedProxyIPs.length > 8 || !settings.trustedProxyIPs.every(ip => typeof ip === 'string' && isLocalNetworkIP(ip)))) return false
  if (settings.deployment === 'reverse-proxy' && (settings.transport !== 'http' || !settings.trustedProxyIPs?.length || settings.allowInsecureLAN === true)) return false
  if (settings.allowInsecureLAN !== undefined && typeof settings.allowInsecureLAN !== 'boolean') return false
  for (const key of ['certFile', 'keyFile']) if (typeof settings[key] !== 'string') return false
  if (settings.additionalOrigins !== undefined && (!Array.isArray(settings.additionalOrigins) || settings.additionalOrigins.length > 8 || !settings.additionalOrigins.every(value => typeof value === 'string'))) return false
  for (const [ip, count] of Object.entries(state.attempts)) {
    if (!identity(ip) || !integer(count) || count === 0 || count >= 5 && !Object.hasOwn(state.blacklist, ip)) return false
  }
  for (const [ip, entry] of Object.entries(state.blacklist)) {
    if (!identity(ip) || !record(entry) || entry.ip !== ip || typeof entry.reason !== 'string' || !entry.reason.trim() || entry.reason.length > 200 || typeof entry.at !== 'string' || !Number.isFinite(Date.parse(entry.at)) || !integer(entry.failures)) return false
  }
  return true
}

export class Security {
  constructor(file, now = Date.now) {
    this.file = file; this.now = now; this.sessions = new Map(); this.pending = null
    this.queue = Promise.resolve(); this.queued = 0; this.fault = false
    this.loginBudget = { tokens: 16, updatedAt: this.now() }
    this.state = { version: 1, password: null, factor: null, attempts: {}, blacklist: {}, settings: { enabled: false, transport: 'https', allowInsecureLAN: false, host: '', port: 3443, origin: '', additionalOrigins: [], certFile: '', keyFile: '' } }
  }
  async load() {
    try {
      const state = JSON.parse(await readFile(this.file, 'utf8'))
      if (!validState(state)) throw new Error('Invalid remote security state')
      this.state = state
    } catch (error) { if (error.code !== 'ENOENT') throw error }
    return this
  }
  serial(work) {
    if (this.queued >= 16) return Promise.reject(Object.assign(new Error('Busy; try again later'), { status: 429 }))
    this.queued++
    const result = this.queue.then(() => { if (this.fault) throw new Error('Security storage unavailable; reload plugin after repair'); return work() })
    this.queue = result.catch(() => {}).finally(() => { this.queued-- })
    return result
  }
  async save() {
    let handle
    const temp = `${this.file}.${randomBytes(8).toString('hex')}.tmp`
    try {
      await mkdir(dirname(this.file), { recursive: true, mode: 0o700 })
      handle = await open(temp, 'wx', 0o600)
      await handle.writeFile(JSON.stringify(this.state)); await handle.sync(); await handle.close(); handle = null
      await rename(temp, this.file)
      // Persist the rename before acknowledging an authentication or security change.
      if (process.platform !== 'win32') { const dir = await open(dirname(this.file), 'r'); try { await dir.sync() } finally { await dir.close() } }
    } catch (error) {
      this.fault = true; this.sessions.clear(); throw error
    } finally { await handle?.close(); await unlink(temp).catch(() => {}) }
  }
  status() {
    return { configured: !!this.state.password, twoFactor: !!this.state.factor, settings: this.state.settings,
      blacklist: Object.values(this.state.blacklist), attempts: Object.entries(this.state.attempts).map(([ip, count]) => ({ ip, count })), storageHealthy: !this.fault }
  }
  setPassword(password) { return this.serial(async () => {
    if (typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 1024) throw new Error('Password must contain 12–1024 bytes and at least 12 characters')
    const salt = randomBytes(16).toString('hex')
    this.state.password = { salt, hash: (await passwordHash(password, salt)).toString('hex') }
    await this.save(); this.sessions.clear()
  }) }
  block(ip, reason = '管理员手动拉黑') { return this.serial(async () => {
    ip = normalizeIP(ip)
    if (typeof reason !== 'string' || !reason.trim() || reason.length > 200) throw new Error('A reason of 1–200 characters is required')
    this.state.blacklist[ip] = { ip, reason, at: new Date(this.now()).toISOString(), failures: this.state.attempts[ip] ?? 0 }
    await this.save(); this.revokeIP(ip)
  }) }
  unblock(ip) { return this.serial(async () => { ip = normalizeIP(ip); delete this.state.blacklist[ip]; delete this.state.attempts[ip]; await this.save() }) }
  revokeIP(ip) { for (const [key, session] of this.sessions) if (session.ip === ip) this.sessions.delete(key) }
  blocked(ip) { return this.fault || !!this.state.blacklist[normalizeIP(ip)] }
  async fail(ip, reason) {
    const count = this.state.attempts[ip] = (this.state.attempts[ip] ?? 0) + 1
    if (count >= 5) {
      this.state.blacklist[ip] = { ip, reason, at: new Date(this.now()).toISOString(), failures: count }
      this.revokeIP(ip)
    }
    await this.save()
    return { ok: false, blocked: count >= 5 }
  }
  limitLogin() {
    // Bound scrypt and fsync work even when an attacker keeps changing source IPs.
    const now = Math.max(this.now(), this.loginBudget.updatedAt)
    this.loginBudget.tokens = Math.min(16, this.loginBudget.tokens + (now - this.loginBudget.updatedAt) / 5000)
    this.loginBudget.updatedAt = now
    if (this.loginBudget.tokens < 1) throw Object.assign(new Error('Too many login attempts; try again later'), { status: 429, retryAfter: Math.ceil((1 - this.loginBudget.tokens) * 5) })
    this.loginBudget.tokens--
  }
  login(ip, password, code, audience) { return this.serial(async () => {
    ip = normalizeIP(ip)
    if (this.blocked(ip) || !this.state.password) return { ok: false, blocked: true }
    // Bound persisted anonymous identities without evicting bans or resetting counters.
    if (!Object.hasOwn(this.state.attempts, ip) && Object.keys(this.state.attempts).length >= 10000) throw Object.assign(new Error('Authentication capacity reached'), { status: 503 })
    this.limitLogin()
    const credential = this.state.password
    if (typeof password !== 'string' || Buffer.byteLength(password) > 1024) return this.fail(ip, '密码错误累计达到 5 次')
    const candidate = await passwordHash(password, credential.salt)
    if (!timingSafeEqual(candidate, Buffer.from(credential.hash, 'hex'))) return this.fail(ip, '密码错误累计达到 5 次')
    if (this.state.factor) {
      const factor = this.state.factor
      const step = matchStep(factor.secret, code, factor.last, this.now())
      const recovery = typeof code === 'string' ? factor.recovery.indexOf(digest(code)) : -1
      if (step === undefined && recovery < 0) return this.fail(ip, '密码或双重验证错误累计达到 5 次')
      if (step !== undefined) factor.last = step
      else factor.recovery.splice(recovery, 1)
    }
    delete this.state.attempts[ip]; await this.save()
    for (const [key, entry] of this.sessions) if (entry.expires <= this.now()) this.sessions.delete(key)
    if (this.sessions.size >= 1000) throw Object.assign(new Error('Session capacity reached'), { status: 503 })
    const token = randomBytes(32).toString('base64url')
    this.sessions.set(digest(token), { ip, audience, expires: this.now() + SESSION_IDLE_MS })
    return { ok: true, token }
  }) }
  session(token, ip, audience) {
    if (!token || this.blocked(ip)) return undefined
    const session = this.sessions.get(digest(token))
    if (!session || session.expires <= this.now() || session.ip !== normalizeIP(ip) || (session.audience !== undefined && session.audience !== audience)) return undefined
    return session
  }
  renew(token, ip, audience, ageMs = 0) {
    if (!Number.isInteger(ageMs) || ageMs < 0 || ageMs > 60000) return undefined
    const session = this.session(token, ip, audience)
    if (!session) return undefined
    // Backdate batched input reports, and never let delayed reports shorten a newer lease.
    session.expires = Math.max(session.expires, this.now() - ageMs + SESSION_IDLE_MS)
    return session
  }
  logout(token) { if (token) this.sessions.delete(digest(token)) }
  enroll() { return this.serial(async () => {
    if (!this.state.password) throw new Error('Set an access password first')
    if (this.state.factor) throw new Error('Disable existing 2FA before replacing it')
    const secret = base32(randomBytes(20))
    this.pending = { secret, expires: this.now() + 600000 }
    return { secret, uri: `otpauth://totp/DeepSeek%20Harness:Remote?secret=${secret}&issuer=DeepSeek%20Harness&algorithm=SHA1&digits=6&period=30` }
  }) }
  confirm(code) { return this.serial(async () => {
    if (!this.pending || this.pending.expires <= this.now()) throw new Error('2FA enrollment expired')
    const step = matchStep(this.pending.secret, code, -1, this.now())
    if (step === undefined) throw new Error('Invalid verification code')
    const recovery = Array.from({ length: 8 }, () => randomBytes(12).toString('hex'))
    this.state.factor = { secret: this.pending.secret, last: step, recovery: recovery.map(digest) }
    await this.save(); this.pending = null; this.sessions.clear()
    return { recovery }
  }) }
  disable2FA() { return this.serial(async () => { this.state.factor = null; this.pending = null; await this.save(); this.sessions.clear() }) }
  configure(settings) { return this.serial(async () => { this.state.settings = settings; await this.save(); this.sessions.clear() }) }
}
