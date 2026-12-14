import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { errorInfo } from './lib/errors.js'
import { networkStatus, accessQR, qrImage, certificateStatus } from './lib/network.js'
import { Security, isLoopback } from './lib/security.js'
import { Gateway, json, readJSON, validateSettings } from './lib/gateway.js'

export const name = 'dsh-remote'
export const inject = ['webServer', 'connection', 'profileContext']

/** Mint the upstream credential in-process. It never enters a remote response. */
export function upstreamCredential(connection, origin) {
  const url = new URL(connection.authenticatedUrl(origin))
  let cookies
  connection.authorizeIndex({ method: 'GET', url: url.pathname + url.search, headers: { host: url.host } }, {
    writeHead(status, headers) { if (status !== 303) throw new Error('Unsupported Harness authentication'); cookies = headers['set-cookie'] },
    end() {},
  })
  const value = (Array.isArray(cookies) ? cookies : [cookies]).filter(Boolean).map(item => item.split(';')[0]).join('; ')
  if (!value) throw new Error('Could not initialize Harness browser authentication')
  return value
}
// A single-use ticket crosses only the internal loopback hop. A remote
// browser never receives a native Harness login cookie or a local admin Peer.
function bridge(ctx, upstream) {
  const connection = ctx.connection
  if (typeof connection.requestRejection === 'function') return {
    cookie: () => upstreamCredential(connection, upstream),
    reject: req => connection.requestRejection(req),
  }
  const remote = connection.createPeer({ principal: { kind: 'owner' } })
  const tickets = new Map()
  const host = new URL(upstream).host
  ctx.effect(() => () => { tickets.clear(); return remote.dispose() })
  connection.authentication.register({
    authenticate({ headers, socket, url }) {
      const cookie = headers.get?.('cookie') ?? headers.cookie
      const authority = headers.get?.('host') ?? headers.host ?? (url && new URL(url, upstream).host)
      if (authority !== host || (socket && !isLoopback(socket.remoteAddress))) return
      const expires = tickets.get(cookie)
      if (expires === undefined) return
      tickets.delete(cookie)
      if (expires > Date.now()) return remote
    },
  })
  return {
    cookie() {
      const now = Date.now()
      for (const [key, expires] of tickets) {
        if (expires > now && tickets.size < 4096) break
        tickets.delete(key)
      }
      const key = 'dsh-remote-hop=' + randomBytes(32).toString('hex')
      tickets.set(key, now + 10000)
      return key
    },
    reject: (_, peer) => peer?.principal?.kind === 'owner' && peer.id !== remote.id && !peer.signal.aborted ? undefined : 403,
  }
}
export async function apply(ctx) {
  if (typeof ctx.connection.requestRejection === 'function') return start(ctx)
  ctx.inject(['connection.authentication'], start)
}
async function start(ctx) {
  if (!ctx.profileContext?.home) throw new Error('A persistent Harness Web profile is required')
  const security = await new Security(join(ctx.profileContext.home, 'dsh-remote', ctx.profileContext.name, 'security.json')).load()
  const upstream = ctx.webServer.getOrigin()
  const auth = bridge(ctx, upstream)
  const gateway = new Gateway(security, { upstream, upstreamCookie: auth.cookie })
  let disposed = false, queue = Promise.resolve()
  const status = async () => ({ ...security.status(), running: !!gateway.server, error: gateway.error ? errorInfo(gateway.error) : null,
    network: networkStatus(security.state.settings, !!gateway.server), certificate: await certificateStatus(security.state.settings) })
  const run = work => { const task = queue.then(work); queue = task.catch(() => {}); return task }
  ctx.effect(() => () => { disposed = true; return run(() => gateway.stop()) })
  ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/dsh-remote/admin', auth: 'required', handler: async (req, res, peer) => {
    const rejection = auth.reject(req, peer)
    if (rejection !== undefined || !isLoopback(req.socket?.remoteAddress)) return json(res, rejection ?? 403, errorInfo('Authenticated local access required'))
    if (disposed) return json(res, 503, errorInfo('Plugin stopping'))
    if (req.method === 'GET') return json(res, 200, await status())
    if (req.method !== 'POST') return json(res, 405, errorInfo('Method not allowed'), { allow: 'GET, POST' })
    try {
      const body = await readJSON(req)
      const result = await run(async () => {
        if (disposed) throw new Error('Plugin stopping')
        let extra = {}
        switch (body.action) {
          case 'password': await security.setPassword(body.password); break
          case 'block': await security.block(body.ip, body.reason); break
          case 'unblock': await security.unblock(body.ip); break
          case 'enroll': extra = await security.enroll(); extra.qr = await qrImage(extra.uri); break
          case 'cancelEnroll': await security.serial(() => { security.pending = null }); break
          case 'qr': extra = { qr: await accessQR(body.origin, security.state.settings, !!gateway.server) }; break
          case 'confirm': extra = await security.confirm(body.code); break
          case 'disable2FA': await security.disable2FA(); break
          case 'revoke': await security.serial(() => security.sessions.clear()); break
          case 'configure': {
            const settings = validateSettings(body.settings)
            // Invalid legacy settings must not prevent replacing them with valid settings.
            let previous = null
            try { previous = validateSettings({ ...security.state.settings, enabled: !!gateway.server }) } catch {}
            if (JSON.stringify(settings) === JSON.stringify(previous)) break
            await gateway.stop()
            // Persist disabled first; a failed bind cannot claim to have enabled access.
            await security.configure({ ...settings, enabled: false })
            if (settings.enabled) {
              await gateway.start(settings)
              try { await security.configure(settings) } catch (error) { await gateway.stop(); throw error }
            }
            break
          }
          case 'stop': await gateway.stop(); await security.configure({ ...security.state.settings, enabled: false }); break
          default: throw new Error('Unknown operation')
        }
        gateway.reap()
        return { ...await status(), ...extra }
      })
      json(res, 200, result)
    } catch (error) { json(res, error.status ?? 400, errorInfo(security.fault ? 'Security storage unavailable; reload after repair' : error)) }
  } }))
  if (security.state.settings.enabled) {
    try { await gateway.start(security.state.settings) } catch (error) { gateway.error = error; ctx.logger?.warn('Remote access could not start: %s', error.message) }
  }
}
