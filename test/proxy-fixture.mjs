// Disposable TLS terminator exercising the documented Nginx header contract.
// x-test-visitor exists only in this fixture; production must use Nginx $remote_addr.
import { createServer } from 'node:https'
import { request } from 'node:http'
import { readFile } from 'node:fs/promises'
export async function reverseProxy(t, tls, target, externalHost, visitor = '192.0.2.20') {
  const server = createServer({ cert: await readFile(tls.certFile), key: await readFile(tls.keyFile) })
  const sockets = new Set()
  server.on('connection', socket => { sockets.add(socket); socket.on('close', () => sockets.delete(socket)) })
  const headers = req => {
    const result = { ...req.headers, host: externalHost, 'x-real-ip': req.headers['x-test-visitor'] ?? visitor, 'x-forwarded-proto': 'https' }
    delete result['x-forwarded-for']; delete result['x-test-visitor']
    return result
  }
  server.on('request', (req, res) => {
    const proxy = request(new URL(req.url, target), { method: req.method, headers: headers(req) }, source => { source.on('error', () => res.destroy()); res.on('close', () => source.destroy()); res.writeHead(source.statusCode, source.headers); source.pipe(res) })
    proxy.on('error', () => res.destroy()); req.on('aborted', () => proxy.destroy()); res.on('close', () => proxy.destroy()); req.pipe(proxy)
  })
  server.on('upgrade', (req, socket, head) => {
    const proxy = request(new URL(req.url, target), { headers: headers(req) })
    proxy.on('upgrade', (res, upstream, rest) => {
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${Object.entries(res.headers).map(([key,value]) => `${key}: ${value}`).join('\r\n')}\r\n\r\n`)
      socket.on('close', () => upstream.destroy()); upstream.on('close', () => socket.destroy()); upstream.on('error', () => socket.destroy()); socket.on('error', () => upstream.destroy())
      if (head.length) upstream.write(head); if (rest.length) socket.write(rest)
      socket.pipe(upstream); upstream.pipe(socket)
    })
    proxy.on('response', res => { res.resume(); socket.end(`HTTP/1.1 ${res.statusCode} Rejected\r\nConnection: close\r\n\r\n`) }); proxy.on('error', () => socket.destroy()); socket.on('error', () => proxy.destroy()); proxy.end()
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => { for (const socket of sockets) socket.destroy(); await new Promise(resolve => server.close(resolve)) })
  return `https://127.0.0.1:${server.address().port}`
}
