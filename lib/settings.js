import { isIP } from 'node:net'
import { failure } from './errors.js'
import { normalizeIP, isLocalNetworkIP } from './security.js'

export const deploymentOf = settings => settings.deployment ?? (settings.transport === 'http' ? 'lan-http' : 'direct-https')
export const externalTransport = settings => deploymentOf(settings) === 'reverse-proxy' ? 'https' : settings.transport ?? 'https'

export function validateSettings(input) {
  if (!input || typeof input.enabled !== 'boolean') throw new Error('Expected enabled flag')
  const { enabled, host, port, origin } = input
  const deployment = input.deployment ?? (input.transport === 'http' ? 'lan-http' : 'direct-https')
  if (!['lan-http', 'direct-https', 'reverse-proxy'].includes(deployment)) throw new Error('Choose a supported deployment mode')
  const proxy = deployment === 'reverse-proxy'
  const transport = deployment === 'direct-https' ? 'https' : 'http'
  if (input.transport !== undefined && input.transport !== transport) throw new Error('Listener protocol does not match deployment mode')
  if (!['http', 'https'].includes(transport)) throw new Error('Choose HTTP or HTTPS')
  if (!isIP(host) || ['0.0.0.0', '::'].includes(normalizeIP(host))) throw new Error('Bind one concrete local IP address')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Port must be 1–65535')
  if (!proxy && transport === 'http') {
    if (!isLocalNetworkIP(host)) throw failure('LAN HTTP requires a private bind IP', 'privateIPNeeded', 'host')
    if (input.allowInsecureLAN !== true) throw failure('LAN HTTP requires acknowledgement of unencrypted access', 'ackNeeded', 'allowInsecureLAN')
  }
  let trustedProxyIPs = []
  if (proxy) {
    if (!isLocalNetworkIP(host)) throw new Error('Reverse proxy listener requires a private or loopback IP')
    if (!Array.isArray(input.trustedProxyIPs) || !input.trustedProxyIPs.length || input.trustedProxyIPs.length > 8 || input.trustedProxyIPs.some(ip => typeof ip !== 'string' || !isLocalNetworkIP(ip))) throw new Error('Specify 1–8 concrete private or loopback proxy IPs')
    trustedProxyIPs = [...new Set(input.trustedProxyIPs.map(normalizeIP))]
  }
  const protocol = proxy ? 'https' : transport
  const parseOrigin = (value, field) => {
    let url
    try { url = new URL(value) } catch { throw failure('Invalid access address', 'invalidOrigin', field) }
    if (url.protocol !== protocol + ':') throw failure('Access address protocol does not match deployment mode', protocol === 'https' ? 'needHTTPS' : 'needHTTP', field)
    if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw failure('Access address must not include credentials, paths or query parameters', 'invalidOrigin', field)
    if (!proxy && transport === 'http' && !isLocalNetworkIP(url.hostname.replace(/^\[|\]$/g, ''))) throw failure('LAN HTTP accepts only private IP addresses, not public IPs or domain names', 'needHTTP', field)
    return url.origin
  }
  const primary = parseOrigin(origin, 'primary')
  const additional = input.additionalOrigins ?? []
  if (!Array.isArray(additional) || additional.length > 8 || additional.some(value => typeof value !== 'string')) throw new Error('At most eight additional access addresses are allowed')
  const additionalOrigins = [...new Set(additional.map((value, index) => parseOrigin(value, 'additional' + index)))].filter(value => value !== primary)
  const certFile = transport === 'https' && typeof input.certFile === 'string' ? input.certFile : ''
  const keyFile = transport === 'https' && typeof input.keyFile === 'string' ? input.keyFile : ''
  if (transport === 'https' && (!certFile || !keyFile)) throw failure('Certificate and private key files are required for HTTPS', 'requiredFile', !certFile ? 'certFile' : 'keyFile')
  return { enabled, deployment, transport, trustedProxyIPs, allowInsecureLAN: deployment === 'lan-http', host, port, origin: primary, additionalOrigins, certFile, keyFile }
}
