import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Security, totp, base32, normalizeIP } from '../lib/security.js'
const password = 'test-only-long-password'
async function fixture(t, now) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-remote-security-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const security = await new Security(join(dir, 'state.json'), now).load()
  await security.setPassword(password)
  return security
}
test('RFC 6238 SHA1 test vectors', () => {
  const secret = base32(Buffer.from('12345678901234567890'))
  for (const [time, expected] of [[59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'], [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130']]) assert.equal(totp(secret, Math.floor(time / 30), 8), expected)
})
test('IPv4-mapped IPv6 and alternate IPv6 spellings have one identity', () => {
  assert.equal(normalizeIP('::ffff:192.168.1.8'), '192.168.1.8')
  assert.equal(normalizeIP('::ffff:c0a8:108'), '192.168.1.8')
  assert.equal(normalizeIP('2001:0db8:0:0:0:0:0:1'), '2001:db8::1')
  assert.throws(() => normalizeIP('spoofed'))
})
test('fifth concurrent failure persists a ban; restart, reason, unblock and reset', async t => {
  const s = await fixture(t)
  const results = await Promise.all(Array.from({ length: 7 }, () => s.login('::ffff:192.0.2.1', 'wrong')))
  assert.equal(results.filter(result => !result.blocked).length, 4)
  assert.equal(s.state.attempts['192.0.2.1'], 5)
  const restarted = await new Security(s.file).load()
  assert.equal((await restarted.login('192.0.2.1', password)).blocked, true)
  assert.match(restarted.status().blacklist[0].reason, /密码/)
  assert.equal(restarted.status().blacklist[0].failures, 5)
  await restarted.unblock('192.0.2.1')
  const login = await restarted.login('192.0.2.1', password)
  assert.equal(login.ok, true)
  assert.ok(restarted.session(login.token, '::ffff:192.0.2.1'))
  assert.equal(restarted.session(login.token, '192.0.2.2'), undefined)
  await restarted.block('192.0.2.1', '测试手动原因')
  assert.equal(restarted.session(login.token, '192.0.2.1'), undefined)
  assert.equal(restarted.status().blacklist[0].reason, '测试手动原因')
})
test('password hash, permissions, success reset, logout, expiry and password rotation', async t => {
  let now = 1000000000000
  const s = await fixture(t, () => now)
  assert.equal((await stat(s.file)).mode & 0o777, 0o600)
  assert.ok(!(await readFile(s.file, 'utf8')).includes(password))
  await s.login('192.0.2.1', 'wrong')
  let login = await s.login('192.0.2.1', password)
  assert.equal(s.state.attempts['192.0.2.1'], undefined)
  s.logout(login.token); assert.equal(s.session(login.token, '192.0.2.1'), undefined)
  login = await s.login('192.0.2.1', password)
  now += 8 * 3600000
  assert.ok(s.session(login.token, '192.0.2.1'), 'eight idle hours no longer expire a session')
  now += 40 * 3600000 - 1
  assert.ok(s.session(login.token, '192.0.2.1'), 'session remains valid just before 48 idle hours')
  now += 1
  assert.equal(s.session(login.token, '192.0.2.1'), undefined, 'expires exactly at 48 idle hours')
  login = await s.login('192.0.2.1', password)
  await s.setPassword('another-test-password')
  assert.equal(s.session(login.token, '192.0.2.1'), undefined)
  await assert.rejects(s.setPassword('short'))
})
test('2FA confirmation, replay rejection across restart, recovery single use and local recovery', async t => {
  let now = 1800000000000
  const s = await fixture(t, () => now)
  const enrollment = await s.enroll()
  assert.equal(s.status().twoFactor, false)
  await assert.rejects(s.confirm('bad'))
  const confirmed = await s.confirm(totp(enrollment.secret, now / 30000))
  assert.equal(confirmed.recovery.length, 8)
  assert.equal(s.status().twoFactor, true)
  await assert.rejects(s.enroll())
  assert.equal((await s.login('192.0.2.1', password, totp(enrollment.secret, now / 30000))).ok, false)
  now += 30000
  const code = totp(enrollment.secret, now / 30000)
  assert.equal((await s.login('192.0.2.1', password, code)).ok, true)
  const restarted = await new Security(s.file, () => now).load()
  assert.equal((await restarted.login('192.0.2.2', password, code)).ok, false)
  assert.equal((await restarted.login('192.0.2.1', password, confirmed.recovery[0])).ok, true)
  assert.equal((await restarted.login('192.0.2.2', password, confirmed.recovery[0])).ok, false)
  assert.ok(!(await readFile(s.file, 'utf8')).includes(confirmed.recovery[0]))
  await restarted.disable2FA()
  assert.equal((await restarted.login('192.0.2.1', password)).ok, true)
})
test('five wrong second factors block password-correct attacker and keep reason', async t => {
  const now = 1800000000000, s = await fixture(t, () => now)
  const { secret } = await s.enroll(); await s.confirm(totp(secret, now / 30000))
  for (let n = 0; n < 5; n++) await s.login('192.0.2.9', password, 'bad')
  assert.equal(s.blocked('192.0.2.9'), true)
  assert.match(s.status().blacklist[0].reason, /双重验证/)
})
test('storage failure fails closed and corruption does not reset security', async t => {
  const s = await fixture(t)
  const login = await s.login('192.0.2.1', password)
  const original = s.file
  s.file = join(original, 'impossible.json')
  await assert.rejects(s.block('192.0.2.2', 'storage failure test'))
  assert.equal(s.fault, true)
  assert.equal(s.session(login.token, '192.0.2.1'), undefined)
  await assert.rejects(s.login('192.0.2.1', password))
  await writeFile(original, 'corrupt')
  await assert.rejects(new Security(original).load())
})


test('structurally damaged security state fails closed without resetting passwords, factors or bans', async t => {
  const s = await fixture(t)
  const { secret } = await s.enroll(); await s.confirm(totp(secret))
  await s.block('192.0.2.9', 'preserved ban')
  const original = await readFile(s.file, 'utf8')
  const valid = JSON.parse(original)
  for (const patch of [
    { password: false }, { password: { salt: 'bad', hash: 'bad' } }, { factor: false },
    { factor: { secret: 'BAD', last: -1, recovery: [] } }, { factor: { secret: 'A'.repeat(32), last: 0, recovery: ['plaintext'] } },
    { attempts: [] }, { attempts: { '192.0.2.1': '4' } }, { attempts: { '192.0.2.1': -1 } },
    { attempts: { '192.0.2.1': 5 }, blacklist: {} }, { blacklist: { '192.0.2.1': { reason: 'missing identity' } } },
    { settings: { ...valid.settings, enabled: 'false' } },
  ]) {
    const raw = JSON.stringify({ ...valid, ...patch })
    await writeFile(s.file, raw)
    await assert.rejects(new Security(s.file).load(), /Invalid remote security state/)
    assert.equal(await readFile(s.file, 'utf8'), raw, 'corruption must not silently reset state')
  }
  for (const key of ['password', 'factor', 'attempts', 'blacklist']) {
    const damaged = { ...valid }; delete damaged[key]
    await writeFile(s.file, JSON.stringify(damaged))
    await assert.rejects(new Security(s.file).load(), /Invalid remote security state/)
  }
  await writeFile(s.file, original)
  const restored = (await new Security(s.file).load()).status()
  assert.equal(restored.configured, true); assert.equal(restored.twoFactor, true); assert.equal(restored.blacklist[0].reason, 'preserved ban')
  const legacy = JSON.parse(original)
  for (const key of ['transport', 'allowInsecureLAN', 'additionalOrigins']) delete legacy.settings[key]
  await writeFile(s.file, JSON.stringify(legacy))
  assert.equal((await new Security(s.file).load()).status().configured, true, 'pre-HTTP settings remain readable')
})


test('rotating IPs share a bounded login budget; throttling never counts as a password failure', async t => {
  let now = 1800000000000
  const s = await fixture(t, () => now)
  for (let n = 0; n < 16; n++) assert.equal((await s.login(`192.0.2.${n + 1}`, null)).ok, false)
  await assert.rejects(s.login('192.0.2.99', password), error => error.status === 429 && error.retryAfter === 5)
  assert.equal(s.state.attempts['192.0.2.99'], undefined)
  now += 4999
  await assert.rejects(s.login('192.0.2.99', password), error => error.status === 429)
  now += 1
  assert.equal((await s.login('192.0.2.99', password)).ok, true)
  assert.equal(s.state.attempts['192.0.2.99'], undefined)
})
