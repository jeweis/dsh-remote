import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { request as httpsRequest } from 'node:https'
import { request as httpRequest } from 'node:http'
import { createServer } from 'node:net'
export async function certificate(t) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-remote-tls-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const certFile = join(dir, 'cert.pem'), keyFile = join(dir, 'key.pem')
  const configFile = join(dir, 'openssl.cnf')
  await writeFile(configFile, '[req]\ndistinguished_name=dn\nx509_extensions=ext\n[dn]\n[ext]\nsubjectAltName=DNS:localhost,DNS:remote.example.test,DNS:harness.example.test,IP:127.0.0.1\n')
  await promisify(execFile)('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyFile, '-out', certFile, '-days', '1', '-subj', '/CN=localhost', '-config', configFile])
  return { dir, certFile, keyFile }
}
export async function freePort() {
  const server = createServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port
}
export function https(origin, path = '/', { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const request = new URL(origin).protocol === 'http:' ? httpRequest : httpsRequest
    const req = request(new URL(path, origin), { method, rejectUnauthorized: false, headers }, res => {
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }))
    })
    req.on('error', reject); req.end(body)
  })
}
