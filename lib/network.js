import { networkInterfaces } from 'node:os'
import { X509Certificate } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { isIP } from 'node:net'
import { deploymentOf, externalTransport } from './settings.js'
import QRCode from 'qrcode'
import { isLoopback, normalizeIP, isLocalNetworkIP } from './security.js'

/** Local interface inventory only: no requests to public IP services. */
export function addressScope(input) {
  const ip = normalizeIP(input)
  if (isLoopback(ip)) return 'loopback'
  if (isIP(ip) === 4) {
    const [a, b, c] = ip.split('.').map(Number)
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'lan'
    if (a === 169 && b === 254) return 'link-local'
    if (a === 100 && b >= 64 && b <= 127) return 'shared'
    if (a === 0 || a >= 224 || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 192 && b === 88 && c === 99) || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113)) return 'reserved'
    return 'public-candidate'
  }
  if (/^f[cd]/.test(ip)) return 'lan'
  if (/^fe[89ab]/.test(ip)) return 'link-local'
  return /^[23]/.test(ip) && !ip.startsWith('2001:db8:') ? 'public-candidate' : 'reserved'
}
const hostOf = ip => isIP(ip) === 6 ? `[${ip}]` : ip
export function interfaceInventory(interfaces = networkInterfaces(), port = 3443, transport = 'https') {
  const result = [], seen = new Set()
  for (const [name, values] of Object.entries(interfaces)) for (const item of values ?? []) {
    // Link-local IPv6 needs an interface zone and is unsuitable for browser sharing.
    const address = item.address.split('%')[0]
    if (!isIP(address)) continue
    const ip = normalizeIP(address), key = `${name}:${ip}`
    if (seen.has(key)) continue
    seen.add(key)
    const scope = addressScope(ip), internal = item.internal || scope === 'loopback'
    const usable = !['link-local', 'reserved'].includes(scope)
    result.push({ interface: name, ip, family: isIP(ip) === 4 ? 'IPv4' : 'IPv6', scope, internal,
      usable,
      candidate: !internal && usable && (transport !== 'http' || isLocalNetworkIP(ip)) ? `${transport}://${hostOf(ip)}${port === (transport === 'http' ? 80 : 443) ? '' : ':' + port}` : null })
  }
  const rank = row => row.scope === 'lan' && row.family === 'IPv4' ? 0 : row.internal ? 4 : row.usable ? 1 : 3
  return result.sort((a, b) => rank(a) - rank(b) || a.interface.localeCompare(b.interface) || a.ip.localeCompare(b.ip))
}
export function networkStatus(settings, running, inventory = interfaceInventory(undefined, settings.port, externalTransport(settings))) {
  const addresses = []
  for (const input of [settings.origin, ...(settings.additionalOrigins ?? [])]) {
    let url
    try { url = new URL(input) } catch { continue }
    if (url.protocol !== (externalTransport(settings)) + ':' || url.username || url.password || url.search || url.hash || url.pathname !== '/' || addresses.some(row => row.origin === url.origin)) continue
    const host = url.hostname.replace(/^\[|\]$/g, '')
    const literal = isIP(host) ? normalizeIP(host) : null
    const scope = literal ? addressScope(literal) : 'custom'
    const localOnly = scope === 'loopback' || host === 'localhost' || host.endsWith('.localhost')
    const iface = inventory.find(row => row.ip === literal)
    const proxy = deploymentOf(settings) === 'reverse-proxy'
    const differentInterface = !proxy && !!iface && literal !== normalizeIP(settings.host)
    const httpUnsupported = deploymentOf(settings) === 'lan-http' && (!isLocalNetworkIP(host) || !isLocalNetworkIP(settings.host))
    const reason = httpUnsupported ? 'unsupported' : !running ? 'stopped' : localOnly ? 'loopback' : differentInterface ? 'not-bound' : ['link-local', 'reserved'].includes(scope) ? 'unsupported' : null
    addresses.push({ origin: url.origin, scope, interface: iface?.interface ?? null, qrAllowed: reason === null, reason, reachability: 'unverified' })
  }
  return { interfaces: deploymentOf(settings) === 'reverse-proxy' ? inventory.map(row => ({ ...row, candidate: null })) : inventory, addresses, publicDiscovery: 'manual' }
}
export async function qrImage(text) {
  // Local generation. Data never leaves this process, including TOTP secrets.
  return QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 4, width: 256, color: { dark: '#000000ff', light: '#ffffffff' } })
}
export async function accessQR(origin, settings, running, inventory) {
  const entry = networkStatus(settings, running, inventory).addresses.find(row => row.origin === origin)
  if (!entry?.qrAllowed) throw new Error('Choose an enabled, non-loopback access address before sharing a QR code')
  const certificate = await certificateStatus(settings)
  if (certificate.required !== false && (!certificate.addresses?.some(row => row.origin === entry.origin && row.matches) || Date.parse(certificate.expiresAt) <= Date.now())) throw new Error('A matching, unexpired certificate is required before sharing this address')
  return { origin: entry.origin, dataUrl: await qrImage(entry.origin), reachability: 'unverified' }
}
export async function certificateStatus(settings) {
  if (deploymentOf(settings) === 'reverse-proxy') return { configured: false, required: false, managedBy: 'proxy', verified: false }
  if (settings.transport === 'http') return { configured: false, required: false }
  if (!settings.certFile) return { configured: false, required: true }
  try {
    const cert = new X509Certificate(await readFile(settings.certFile))
    return { configured: true, expiresAt: cert.validTo, addresses: [settings.origin, ...(settings.additionalOrigins ?? [])].filter(Boolean).map(origin => {
      try {
        const url = new URL(origin), host = url.hostname.replace(/^\[|\]$/g, '')
        return { origin: url.origin, matches: !!(isIP(host) ? cert.checkIP(host) : cert.checkHost(host, { subject: 'never' })) }
      } catch { return { origin, matches: false } }
    }) }
  } catch { return { configured: true, unreadable: true } }
}
