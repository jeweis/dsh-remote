import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, symlink, writeFile, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { totp } from '../lib/security.js'
import { certificate, freePort, https } from './helpers.mjs'
import { reverseProxy } from './proxy-fixture.mjs'

const runtime = process.env.DSH_RUNTIME_DIR
const plugin = fileURLToPath(new URL('../', import.meta.url))
test('isolated real Harness Web profile loads plugin and authenticates through HTTPS, certificate-free LAN HTTP and TLS reverse proxy', { skip: !runtime, timeout: process.env.DSH_REMOTE_QA_FILE ? 600000 : 60000 }, async t => {
  const tls = await certificate(t)
  const home = join(tls.dir, 'home'), profile = join(home, 'profiles', 'remote-test'), cwd = join(tls.dir, 'project')
  await mkdir(join(profile, 'node_modules'), { recursive: true }); await mkdir(cwd)
  await symlink(join(resolve(runtime), 'node_modules', '@deepseek-ai'), join(profile, 'node_modules', '@deepseek-ai'))
  await mkdir(join(profile, 'node_modules', '@jeweis'))
  await symlink(plugin, join(profile, 'node_modules', '@jeweis', 'dsh-remote'))
  await writeFile(join(profile, 'package.json'), JSON.stringify({ name: 'remote-isolated-acceptance', private: true, type: 'module', dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app', '@jeweis/dsh-remote'] } } }))
  await writeFile(join(profile, 'cordis.patch.yml'), '[]\n')
  const port = await freePort(), remotePort = await freePort(), local = `http://127.0.0.1:${port}`, remote = `https://127.0.0.1:${remotePort}`
  const env = { PATH: process.env.PATH, HOME: join(tls.dir, 'user'), DSH_HOME: home, DSH_AGENTS_HOME: join(tls.dir, 'agents'), DSH_TELEMETRY_DISABLED: '1', BROWSER: 'none', LANG: 'en_US.UTF-8', TMPDIR: tls.dir }
  let output = '', stopped = false
  const child = spawn(process.execPath, [join(resolve(runtime), 'node_modules/@deepseek-ai/dsh/lib/bin.js'), '--profile', 'remote-test', '--host', '127.0.0.1', '--port', String(port), '--no-open'], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.on('data', data => { output += data.toString() }); child.stderr.on('data', data => { output += data.toString() })
  child.on('exit', () => { stopped = true })
  t.after(async () => {
    if (!stopped) { child.kill('SIGTERM'); await Promise.race([new Promise(resolve => child.once('exit', resolve)), new Promise(resolve => setTimeout(resolve, 3000))]); if (!stopped) child.kill('SIGKILL') }
  })
  let launch
  for (let n = 0; n < 200; n++) {
    launch = output.match(new RegExp(`http://127\\.0\\.0\\.1:${port}/\\?token=[A-Za-z0-9_-]+`))?.[0]
    if (launch) break
    if (stopped) throw new Error('Harness exited: ' + output.replace(/token=[\w-]+/g, 'token=REDACTED'))
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  assert.ok(launch, 'Harness did not produce a launch URL: ' + output.replace(/token=[\w-]+/g, 'token=REDACTED'))
  const boot = await fetch(launch, { redirect: 'manual' })
  assert.equal(boot.status, 303)
  const localCookie = boot.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
  const admin = async body => {
    const res = await fetch(local + '/dsh-remote/admin', { method: body ? 'POST' : 'GET', headers: { cookie: localCookie, origin: local, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
    assert.equal(res.status, 200, `Admin ${body?.action ?? 'status'}: HTTP ${res.status}; ${output.split('\n').filter(line => /error|warn|missing|remote\b/i.test(line) && !/token|secret|cookie|password/i.test(line)).slice(-8).join('\n')}`)
    return res.json()
  }
  const initial = await admin()
  assert.ok([401, 403].includes((await fetch(local + '/dsh-remote/admin', { headers: { origin: local } })).status))
  assert.equal(initial.running, false); assert.equal(initial.configured, false)
  assert.ok(Array.isArray(initial.network.interfaces)); assert.equal(initial.network.publicDiscovery, 'manual')
  await admin({ action: 'password', password: 'isolated-harness-password' })
  const configured = await admin({ action: 'configure', settings: { enabled: true, host: '127.0.0.1', port: remotePort, origin: remote, additionalOrigins: ['https://remote.example.test:3443', 'https://harness.example.test:3443'], certFile: tls.certFile, keyFile: tls.keyFile } })
  assert.equal(configured.running, true)
  assert.match((await https(remote)).body, /远程登录/)
  const login = await https(remote, '/__dsh_remote/login', { method: 'POST', headers: { origin: remote, 'content-type': 'application/json' }, body: JSON.stringify({ password: 'isolated-harness-password' }) })
  assert.equal(login.status, 200)
  const cookie = login.headers['set-cookie'][0].split(';')[0]
  const index = await https(remote, '/', { headers: { cookie } })
  assert.equal(index.status, 200)
  assert.match(index.body, /__ModuleLoader__|<html/)
  assert.equal(index.headers['set-cookie'], undefined)
  assert.equal(index.body.includes('token='), false)
  assert.ok(!index.body.includes('dsh-remote-hop='))
  if (process.env.DSH_REMOTE_CHROMIUM) {
    const { chromium } = await import('playwright-core')
    const browser = await chromium.launch({ executablePath: process.env.DSH_REMOTE_CHROMIUM })
    try {
      for (const [url, auth] of [[remote, cookie], [local, localCookie]]) {
        const context = await browser.newContext({ ignoreHTTPSErrors: true })
        const page = await context.newPage(), errors = []
        page.on('pageerror', error => errors.push(error.name))
        await context.addCookies(auth.split('; ').map(pair => ({
          name: pair.split('=')[0], value: pair.slice(pair.indexOf('=') + 1), url, secure: url === remote, httpOnly: true,
        })))
        await page.goto(url)
        await page.getByText(/New session|新建?会话|New chat/i).first().waitFor({ timeout: 10000 })
        await page.waitForSelector('style[data-plugin="dsh-remote"]', { state: 'attached', timeout: 6000 })
        await page.waitForFunction(() => /默认工作区|Default workspace/i.test(document.body.innerText), null, { timeout: 6000 })
        assert.deepEqual(errors, [])
        await context.close()
      }
    } finally { await browser.close() }
  }
  const api = await https(remote, '/api', { headers: { cookie, origin: remote } })
  assert.notEqual(api.status, 401); assert.notEqual(api.status, 403)
  assert.equal((await https(remote, '/dsh-remote/admin', { headers: { cookie } })).status, 403)
  const stored = JSON.parse(await readFile(join(home, 'dsh-remote/remote-test/security.json')))
  assert.equal(stored.settings.enabled, true)
  const accessCode = await admin({ action: 'qr', origin: 'https://remote.example.test:3443' })
  assert.equal(accessCode.qr.origin, 'https://remote.example.test:3443')
  assert.match(accessCode.qr.dataUrl, /^data:image\/png;base64,/)
  assert.ok(accessCode.certificate.addresses.every(row => row.matches))
  await admin({ action: 'enroll' })
  assert.equal((await admin({ action: 'cancelEnroll' })).twoFactor, false)
  const enrollment = await admin({ action: 'enroll' })
  assert.match(enrollment.qr, /^data:image\/png;base64,/)
  const enabled = await admin({ action: 'confirm', code: totp(enrollment.secret) })
  assert.equal(enabled.twoFactor, true)
  assert.equal((await https(remote, '/api', { headers: { cookie } })).status, 401)
  const factorLogin = await https(remote, '/__dsh_remote/login', { method: 'POST', headers: { origin: remote, 'content-type': 'application/json' }, body: JSON.stringify({ password: 'isolated-harness-password', code: enabled.recovery[0] }) })
  assert.equal(factorLogin.status, 200)
  await admin({ action: 'stop' })
  await assert.rejects(https(remote))
  const httpPort = await freePort(), plain = `http://127.0.0.1:${httpPort}`
  const httpSettings = { enabled: true, transport: 'http', allowInsecureLAN: true, host: '127.0.0.1', port: httpPort, origin: plain, additionalOrigins: [`http://192.168.50.42:${httpPort}`] }
  const plainStatus = await admin({ action: 'configure', settings: httpSettings })
  assert.equal(plainStatus.running, true); assert.equal(plainStatus.certificate.required, false)
  assert.match((await https(plain)).body, /此连接未加密/)
  const plainLogin = await https(plain, '/__dsh_remote/login', { method: 'POST', headers: { origin: plain, 'content-type': 'application/json' }, body: JSON.stringify({ password: 'isolated-harness-password', code: enabled.recovery[1] }) })
  assert.equal(plainLogin.status, 200)
  assert.match(plainLogin.headers['set-cookie'][0], /^dsh-remote-http=/)
  assert.ok(!plainLogin.headers['set-cookie'][0].includes('Secure'))
  const plainCookie = plainLogin.headers['set-cookie'][0].split(';')[0]
  assert.equal((await https(plain, '/', { headers: { cookie: plainCookie } })).status, 200)
  assert.notEqual((await https(plain, '/api', { headers: { cookie: plainCookie, origin: plain } })).status, 401)
  const plainQR = await admin({ action: 'qr', origin: httpSettings.additionalOrigins[0] })
  assert.equal(plainQR.qr.origin, httpSettings.additionalOrigins[0])
  await admin({ action: 'stop' })
  await assert.rejects(https(plain))
  const proxyPort = await freePort(), proxyOrigin = 'https://remote.example.test:1443'
  const proxySettings = { enabled: true, deployment: 'reverse-proxy', transport: 'http', host: '127.0.0.1', port: proxyPort, origin: proxyOrigin, trustedProxyIPs: ['127.0.0.1'] }
  const proxyStatus = await admin({ action: 'configure', settings: proxySettings })
  assert.equal(proxyStatus.running, true); assert.equal(proxyStatus.certificate.managedBy, 'proxy'); assert.equal(proxyStatus.certificate.verified, false)
  const front = await reverseProxy(t, tls, `http://127.0.0.1:${proxyPort}`, new URL(proxyOrigin).host)
  const proxyLogin = await https(front, '/__dsh_remote/login', { method: 'POST', headers: { origin: proxyOrigin, 'content-type': 'application/json' }, body: JSON.stringify({ password: 'isolated-harness-password', code: enabled.recovery[2] }) })
  assert.equal(proxyLogin.status, 200); assert.match(proxyLogin.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Strict/)
  const proxyCookie = proxyLogin.headers['set-cookie'][0].split(';')[0]
  assert.equal((await https(front, '/', { headers: { cookie: proxyCookie } })).status, 200)
  assert.notEqual((await https(front, '/api', { headers: { cookie: proxyCookie, origin: proxyOrigin } })).status, 401)
  assert.equal((await https(front, '/dsh-remote/admin', { headers: { cookie: proxyCookie } })).status, 403)
  const lease = await https(front, '/__dsh_remote/activity', { method: 'POST', headers: { cookie: proxyCookie, origin: proxyOrigin, 'content-type': 'application/json' }, body: JSON.stringify({ ageMs: 0 }) })
  assert.equal(lease.status, 200)
  assert.equal((await admin({ action: 'qr', origin: proxyOrigin })).qr.origin, proxyOrigin)
  await admin({ action: 'configure', settings: proxySettings })
  assert.equal((await https(front, '/__dsh_remote/session', { headers: { cookie: proxyCookie } })).status, 200, 'unchanged save preserves sessions')
  if (process.env.DSH_REMOTE_QA_FILE) {
    await writeFile(process.env.DSH_REMOTE_QA_FILE, JSON.stringify({ launch, local, proxyPort }), { mode: 0o600 })
    for (let n = 0; n < 480; n++) {
      try { await readFile(process.env.DSH_REMOTE_QA_FILE + '.done'); break } catch {}
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  }
  await admin({ action: 'stop' })
  await assert.rejects(https(`http://127.0.0.1:${proxyPort}`))
  console.log('Real Harness: HTTPS, LAN HTTP and TLS reverse proxy, 2FA, Secure cookies, native index/API, activity renewal, unchanged-save session preservation, QR and stop passed; isolated profile only.')
})
