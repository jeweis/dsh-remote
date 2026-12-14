import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { interfaceInventory, networkStatus, addressScope, accessQR, qrImage, certificateStatus } from '../lib/network.js'
import { certificate } from './helpers.mjs'
const raw = {
  en0: [{ address: '192.168.1.10', internal: false }, { address: '2001:4860:1234::1', internal: false }, { address: 'fe80::1%en0', internal: false }],
  en1: [{ address: '10.0.0.5', internal: false }],
  lo0: [{ address: '127.0.0.1', internal: true }, { address: '::1', internal: true }],
  utun0: [{ address: '100.64.10.5', internal: false }, { address: 'fc00::1', internal: false }],
}
function decode(dataURL) {
  assert.match(dataURL, /^data:image\/png;base64,/)
  const png = PNG.sync.read(Buffer.from(dataURL.split(',')[1], 'base64'))
  const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)
  assert.ok(result, 'Generated QR must decode')
  return result.data
}
test('interface discovery keeps NIC identity and IPv4/IPv6 without treating link-local or loopback as shareable', () => {
  const rows = interfaceInventory(raw, 3443)
  assert.equal(rows[0].ip, '192.168.1.10')
  assert.equal(rows.find(r => r.ip === '2001:4860:1234::1').candidate, 'https://[2001:4860:1234::1]:3443')
  assert.equal(rows.find(r => r.ip === 'fe80::1').usable, false)
  assert.equal(rows.find(r => r.ip === '127.0.0.1').candidate, null)
  assert.equal(rows.find(r => r.ip === '10.0.0.5').interface, 'en1')
  assert.equal(addressScope('100.64.10.5'), 'shared')
  assert.equal(addressScope('203.0.113.10'), 'reserved')
  assert.equal(addressScope('198.51.99.1'), 'public-candidate')
  assert.equal(addressScope('fc00::1'), 'lan')
  assert.equal(addressScope('2001:db8::1'), 'reserved')
  assert.equal(interfaceInventory(raw, 443)[0].candidate, 'https://192.168.1.10')
})
test('saved addresses are distinct from discovered candidates and do not claim external reachability', () => {
  const settings = { host: '192.168.1.10', port: 3443, origin: 'https://192.168.1.10:3443', additionalOrigins: ['https://remote.example.test', 'https://10.0.0.5:3443', 'https://127.0.0.1:3443'] }
  const status = networkStatus(settings, true, interfaceInventory(raw))
  assert.equal(status.publicDiscovery, 'manual')
  assert.equal(status.addresses.length, 4)
  assert.equal(status.addresses[0].qrAllowed, true)
  assert.equal(status.addresses[1].scope, 'custom')
  assert.equal(status.addresses[1].reachability, 'unverified')
  assert.equal(status.addresses[2].reason, 'not-bound')
  assert.equal(status.addresses[3].reason, 'loopback')
  assert.equal(status.addresses.some(row => row.origin.includes('2001:4860')), false)
  assert.ok(networkStatus(settings, false, interfaceInventory(raw)).addresses.every(row => !row.qrAllowed))
})
test('access QR round-trips only the selected saved origin; rejects unconfigured, stopped, mismatched and local-only addresses', async t => {
  const tls = await certificate(t)
  const settings = { ...tls, host: '192.168.1.10', port: 3443, origin: 'https://remote.example.test:3443', additionalOrigins: ['https://harness.example.test:443'] }
  const result = await accessQR(settings.origin, settings, true, [])
  assert.equal(decode(result.dataUrl), settings.origin)
  assert.equal(result.reachability, 'unverified')
  const second = await accessQR('https://harness.example.test', settings, true, [])
  assert.equal(decode(second.dataUrl), 'https://harness.example.test')
  for (const input of ['https://evil.example', settings.origin + '?password=secret', settings.origin + '/?token=launch']) await assert.rejects(accessQR(input, settings, true, []))
  await assert.rejects(accessQR(settings.origin, settings, false, []))
  const local = { ...settings, origin: 'https://127.0.0.1:3443', additionalOrigins: [] }
  await assert.rejects(accessQR(local.origin, local, true, []))
  const wrong = { ...settings, origin: 'https://wrong.example', additionalOrigins: [] }
  await assert.rejects(accessQR(wrong.origin, wrong, true, []))
  const missing = { ...settings, certFile: join(tls.dir, 'absent.pem') }
  await assert.rejects(accessQR(settings.origin, missing, true, []))
  const cert = await certificateStatus(settings)
  assert.equal(cert.configured, true)
  assert.ok(cert.addresses.every(row => row.matches))
  assert.ok(Date.parse(cert.expiresAt) > Date.now())
  t.mock.method(Date, 'now', () => Date.parse(cert.expiresAt) + 1000)
  await assert.rejects(accessQR(settings.origin, settings, true, []), /unexpired/)
})
test('authenticator QR round-trips the full otpauth URI locally', async () => {
  const uri = 'otpauth://totp/DeepSeek%20Harness:Remote?secret=JBSWY3DPEHPK3PXP&issuer=DeepSeek%20Harness&algorithm=SHA1&digits=6&period=30'
  assert.equal(decode(await qrImage(uri)), uri)
})
test('LAN HTTP QR needs no certificate and keeps public candidates and hostnames out', async () => {
  const settings = { transport: 'http', allowInsecureLAN: true, host: '192.168.1.10', port: 3081, origin: 'http://192.168.1.10:3081', additionalOrigins: [] }
  assert.equal(decode((await accessQR(settings.origin, settings, true, [])).dataUrl), settings.origin)
  assert.deepEqual(await certificateStatus(settings), { configured: false, required: false })
  assert.equal(interfaceInventory(raw, 80, 'http')[0].candidate, 'http://192.168.1.10')
  assert.equal(interfaceInventory(raw, 3081, 'http').find(row => row.ip === '2001:4860:1234::1').candidate, null)
  const invalid = { ...settings, origin: 'http://remote.example.test' }
  await assert.rejects(accessQR(invalid.origin, invalid, true, []))
  const publicAddress = { ...settings, origin: 'http://8.8.8.8:3081' }
  await assert.rejects(accessQR(publicAddress.origin, publicAddress, true, []))
})
