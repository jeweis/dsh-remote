/** Stable management API codes; UI owns the localized explanation and recovery action. */
export const failure = (message, errorCode, field) => Object.assign(new Error(message), { errorCode, field })
const known = new Map([
  ['Bind one concrete local IP address', ['invalidIP', 'host']],
  ['Port must be 1–65535', ['invalidPort', 'port']],
  ['Reverse proxy listener requires a private or loopback IP', ['privateIPNeeded', 'host']],
  ['Specify 1–8 concrete private or loopback proxy IPs', ['invalidProxies', 'trustedProxyIPs']],
  ['At most eight additional access addresses are allowed', ['tooManyAddresses']],
  ['Choose a supported deployment mode', ['deploymentInvalid']],
  ['Listener protocol does not match deployment mode', ['deploymentInvalid']],
  ['Expected enabled flag', ['requestInvalid']],
  ['Choose HTTP or HTTPS', ['deploymentInvalid']],
  ['Password must contain 12–1024 bytes and at least 12 characters', ['passwordInvalid', 'newPassword']],
  ['A reason of 1–200 characters is required', ['reasonInvalid', 'reason']],
  ['Invalid IP address', ['blacklistIPInvalid', 'ip']],
  ['Set an access password first', ['factorPrerequisite']],
  ['Disable existing 2FA before replacing it', ['factorAlreadyEnabled']],
  ['2FA enrollment expired', ['enrollmentExpired']],
  ['Invalid verification code', ['verificationInvalid']],
  ['Choose an enabled, non-loopback access address before sharing a QR code', ['qrUnavailable']],
  ['A matching, unexpired certificate is required before sharing this address', ['certificateQR']],
  ['Authenticated local access required', ['remoteOnly']],
  ['Plugin stopping', ['pluginStopping']],
  ['Method not allowed', ['requestInvalid']],
  ['Unknown operation', ['requestInvalid']],
  ['Expected application/json', ['requestInvalid']],
  ['Request too large', ['requestTooLarge']],
  ['Invalid JSON', ['requestInvalid']],
  ['Expected JSON object', ['requestInvalid']],
  ['Unsupported Harness authentication', ['hostAuthFailed']],
  ['Could not initialize Harness browser authentication', ['hostAuthFailed']],
  ['Harness must listen on loopback', ['hostLoopbackRequired']],
])
export function errorInfo(error) {
  const message = typeof error === 'string' ? error : error?.message ?? 'Unknown error'
  const [knownCode, knownField] = known.get(message) ?? []
  const systemCodes = { EADDRINUSE: 'portInUse', EADDRNOTAVAIL: 'addressUnavailable', EACCES: 'permissionDenied', EPERM: 'permissionDenied', ENOENT: 'fileMissing', EISDIR: 'fileNotReadable', ERR_OSSL_PEM_NO_START_LINE: 'certificateInvalid', ERR_OSSL_X509_KEY_VALUES_MISMATCH: 'certificateMismatch' }
  const errorCode = error?.errorCode ?? knownCode ?? systemCodes[error?.code] ?? (String(error?.code).startsWith('ERR_OSSL_') || String(error?.code).startsWith('ERR_SSL_') ? 'certificateInvalid' : message.startsWith('Security storage unavailable') ? 'storageFault' : 'actionFailed')
  const field = error?.field ?? knownField ?? ({ EADDRINUSE: 'port', EADDRNOTAVAIL: 'host' })[error?.code]
  return { error: message, errorCode, ...(field ? { field } : {}) }
}
