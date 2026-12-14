# dsh-remote

- Independent repository; work only in this plugin. Do not commit, push, publish or install into a live profile unless requested.
- Target verified runtime: DeepSeek Harness 0.2.1-alpha.5 Web profile. Keep configured upstream source read-only.
- Keep public traffic behind HTTPS and the authentication gate, including streams and upgrades. Direct modes use the socket client IP. In explicitly configured reverse-proxy mode, accept one X-Real-IP only from an allowlisted socket peer with X-Forwarded-Proto=https; never trust arbitrary forwarding headers.
- Preserve persistent counters, fifth-failure bans, reasons and TOTP replay protection. Storage errors must fail closed.
- Use disposable homes, profiles, certificates, browsers and ports for acceptance; never use personal login or model credentials.
- Run npm run check, npm test and npm pack --dry-run --ignore-scripts. Run test:harness with an existing isolated runtime for Host integration changes.
- Keep .env and .env.* ignored except .env.example. Never put credentials or machine-specific absolute paths in tracked files.
