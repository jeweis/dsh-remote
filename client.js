window.__ModuleLoader__.load({
  id: '@jeweis/dsh-remote',
  factory(require) {
    const React = require('react'), h = React.createElement
    const { useState, useEffect, useRef, useId } = React
    const dictionaries = {
      zh: {
        actionFailed: '这次操作未完成。请重试；如果仍失败，可展开技术详情查看原因。',
        legacyLANRequirements: '局域网 HTTP 只能使用本机局域网 IP，并需勾选明文传输风险确认；已有 HTTPS 反向代理请选择 Nginx 模式。',
        backendOutdated: '插件后台尚未更新。请在本机插件列表重新加载远程访问插件，再刷新此页面。Nginx 模式不需要勾选局域网 HTTP 风险确认。',
        portInUse: '这个监听端口已被占用。请换一个端口，或先停止占用它的服务，再保存。',
        addressUnavailable: '所选监听 IP 不在这台电脑上。请重新选择当前网卡的 IP，再保存。',
        permissionDenied: '系统拒绝了访问。请检查证书文件的读取权限；如果使用低于 1024 的端口，请改用更高端口。',
        fileMissing: '找不到填写的证书或私钥文件。请填写运行 Harness 的这台电脑上的文件路径。',
        fileNotReadable: '填写的位置不是可读取的证书文件。请检查文件路径和读取权限。',
        certificateInvalid: '无法加载 HTTPS 证书或私钥。请检查 PEM 格式，以及私钥是否需要额外密码。',
        certificateMismatch: '证书和私钥不匹配。请选择属于同一套证书的两个文件。',
        deploymentInvalid: '连接方式与监听协议不一致。请重新选择部署方式后再保存。',
        requestInvalid: '这次请求的格式不正确。请刷新页面后重试；仍失败时可展开技术详情。',
        requestTooLarge: '填写的内容过长。请减少访问地址或说明文字后重试。',
        passwordInvalid: '访问密码至少需要 12 个字符，且不能超过 1024 字节。请修改后重试。',
        reasonInvalid: '请填写拉黑原因，长度为 1–200 个字符。',
        blacklistIPInvalid: 'IP 格式不正确。请填写单个 IPv4 或 IPv6 地址，不要填写网址或网段。',
        factorAlreadyEnabled: '验证器已经绑定。如需更换，请先关闭当前双重验证，再重新绑定。',
        enrollmentExpired: '本次绑定已超时。请取消后重新点击「绑定验证器」，使用新二维码完成绑定。',
        verificationInvalid: '动态码不正确或已使用。请检查手机时间，并输入验证器中最新的 6 位动态码。',
        pluginStopping: '插件正在停止或重新加载，请稍后刷新状态。',
        hostAuthFailed: '无法连接 Harness 的本机认证。请重新加载插件；仍失败时检查 Harness 版本是否受支持。',
        hostLoopbackRequired: 'Harness 原网页入口需要只监听本机回环地址。请先调整宿主监听设置，再启用远程入口。',
        tooManyAddresses: '最多添加 8 个其他访问地址，请移除多余的地址。',
        technicalDetails: '技术详情（用于排查）',

        deployTitle: '你准备怎样连接？',
        deployHint: '选择部署方式，只需填写相关设置。',
        lanChoice: '局域网直连',
        tlsChoice: '插件提供 HTTPS',
        proxyChoice: '已有 Nginx／反向代理',
        lanIntro: '设备直接通过 HTTP 连接插件。适合信任的局域网，无需证书。',
        tlsIntro: '设备直接通过 HTTPS 连接插件，证书由插件读取和提供。',
        proxyIntro: '设备通过 HTTPS 连接 Nginx，Nginx 再通过内部 HTTP 连接插件。证书继续由 Nginx 管理。',
        publicAddressTitle: '其他设备打开哪个地址？',
        publicAddressHint: '填写用户实际打开的地址，用于浏览器和二维码。内部转发地址在下一步填写。',
        extraAddresses: '更多用户访问地址（可选）',
        proxyListener: 'Nginx 转发到哪里？',
        proxyListenerHint: '这是 Harness 电脑上的内部入口，供 Nginx 连接，与用户访问地址分开配置。',
        proxySame: '与 Harness 同机（非容器）',
        proxyOther: '另一台机器或容器',
        proxyLocation: 'Nginx 所在位置',
        proxyIPs: '允许连接的 Nginx IP',
        proxyIPsHint: '填写插件实际看到的 Nginx 来源 IP，每行一个。不信任整个局域网。容器场景可能是容器或网关出口地址。',
        proxyOnlyLocal: '默认只允许本机 Nginx 连接，真实访问者 IP 由它提供。',
        proxyCertificate: '证书由 Nginx 管理，这里无需填写证书或私钥。',
        proxyTag: 'HTTPS · 反向代理',
        internalTarget: '内部连接',
        reviewTitle: '确认这条连接路径',
        reviewHint: '格式检查通过；尚未验证网络可达、证书信任或 Nginx 的真实 IP 配置。',
        checkConfirm: '检查并确认配置',
        backEdit: '返回修改',
        confirmSave: '确认保存',
        confirmRestart: '确认保存并重启',
        modeLabel: '部署方式',
        certOwner: '证书管理',
        certPlugin: '由插件提供',
        certNone: '无需证书（HTTP）',
        nginxTitle: '把内部地址接到现有 Nginx',
        nginxHint: '保留现有 HTTPS 证书配置。将下方示例合并到现有 Nginx，插件不会自动应用。',
        nginxDetails: '查看与复制 Nginx 配置示例',
        copyConfig: '复制配置示例',
        configCopied: '配置示例已复制',
        nginxPlacement: 'map 放在 http 块内、server 块外；location 放入已有 HTTPS server 块。',
        proxyReviewWarning: '内部入口仅接受列出的代理。请确保 Nginx 覆盖真实 IP 请求头；格式正确不代表部署已完成。',
        fieldIssues: '请检查下方标记的设置。',
        invalidOrigin: '请填写完整地址，只包含协议、域名／IP 和端口，不带账号、路径或查询参数。',
        needHTTPS: '请填写浏览器实际打开的 HTTPS 地址；内部 HTTP 地址在下一步填写。',
        needHTTP: '局域网直连请使用私有 IP 的 HTTP 地址；已有 HTTPS 代理请选择 Nginx 模式。',
        invalidIP: '请填写一个具体的本机网卡 IP，不支持任意地址或网段。',
        privateIPNeeded: '请选择本机的局域网 IP（例如 192.168.1.10）或回环 IP（127.0.0.1）；不要填写公网 IP。',
        invalidPort: '端口范围为 1–65535。',
        invalidProxies: '请填写 1–8 个具体的私有网络／回环 IP，每行一个，不支持网段。',
        requiredFile: '请填写服务器上的文件路径。',
        ackNeeded: '请在下方勾选明文传输风险确认，再保存。',
        emptyExtra: '请填写地址或移除这一行。',
        title: '远程访问', intro: '从手机、平板或另一台电脑连接此 Harness。',
        overview: '连接与扫码', connection: '连接设置', security: '安全验证', blacklist: '黑名单',
        loading: '正在读取远程访问状态…', retry: '重新读取', refresh: '刷新状态', busy: '处理中…', saved: '已保存', passwordSaved: '访问密码已更新', blocked: '已加入黑名单', unblocked: '已解除拉黑', factorEnabled: '双重验证已启用', factorDisabled: '双重验证已关闭', accessStopped: '远程访问已停止', connectionSaved: '连接设置已保存', accessEnabled: '连接配置已应用，远程访问已开启', error: '操作失败', unknown: '请求未完成，结果可能已生效。请刷新状态确认。',
        paused: '远程认证已暂停', storageFault: '安全状态无法保存，请修复存储后重新加载插件。', running: '远程访问已开启', stopped: '远程访问未开启', runningHint: '使用下方地址连接，并按已启用的安全验证登录。', stoppedHint: '完成安全与连接设置后，再开启远程入口。',
        start: '开启远程访问', stop: '停止访问', listen: '当前监听', access: '访问地址', selectAddress: '选择访问地址', copy: '复制地址', copied: '地址已复制', copyFailed: '无法自动复制，请选中地址手动复制。', open: '打开', manage: '管理地址',
        scan: '扫码连接', scanAlt: '远程访问地址二维码', qrLoading: '正在生成二维码…', qrHint: '使用手机相机扫描。二维码只包含地址，不包含密码或登录凭据。', qrUnavailable: '暂无可分享地址', download: '保存二维码', unverified: '连通性未验证',
        stoppedQR: '入口尚未开启。开启后才能分享二维码。', loopbackQR: '这个地址只能在服务器本机打开。请在连接设置中选择局域网 IP。', bindingQR: '这个 IP 不在当前监听网卡上。请先修改监听 IP 并保存。', unsupportedQR: '此地址不适合跨设备访问，请选择其他地址。', certificateQR: '请先配置匹配此地址且未过期的证书，再生成二维码。',
        reachability: '手机需能访问所选网络；HTTPS 还需要手机信任证书。公网访问需使用 HTTPS 并配置防火墙与端口映射。',
        lan: '局域网', publicCandidate: '公网 IP 候选', custom: '自定义地址', loopback: '仅本机', shared: '共享地址', linkLocal: '链路本地', reserved: '特殊地址',
        setupTitle: '首次连接，只需三步', step1: '设置访问密码', step2: '配置连接方式与地址', step3: '开启后扫码连接', setupSecurity: '设置密码', setupConnection: '配置连接', done: '已完成', chooseInterface: '请选择本机网卡地址', configureFirst: '配置连接后开启', protocolPending: 'HTTPS · 待配置', factorPrerequisite: '请先设置访问密码，再绑定验证器。', ipHint: '填写单个 IPv4 或 IPv6 地址，不支持网段。', manualBlock: '手动拉黑', recoveryPending: '恢复码尚未确认保存，请返回安全验证妥善保存。', returnSecurity: '查看恢复码',
        protected: '密码保护已开启', noPassword: '尚未设置密码', factorOn: '2FA 已开启', factorOff: '2FA 未开启', blockedCount: '个已拉黑 IP', fullAccess: '登录后可操作此 Harness 的任务、文件和终端。请只向信任的人分享访问权限。',
        transport: '连接方式', httpsMode: 'HTTPS（推荐，需要证书）', httpMode: 'HTTP（仅局域网，免证书）', transportHint: 'HTTPS 加密连接；信任的局域网可选 HTTP，无需填写证书。', httpWarning: 'HTTP 不加密密码、动态码和会话，请只在信任的局域网中使用。2FA 不能替代传输加密。', httpAcknowledge: '我了解明文传输风险，允许在信任的局域网使用 HTTP。', httpAddressHint: 'HTTP 只接受局域网/私有网络 IP，不支持域名或公网 IP；请移除不适用的访问地址。', httpTag: 'HTTP · 未加密', httpsTag: 'HTTPS · 已加密', connectionIntro: '选择连接方式与服务器网卡，再配置其他设备实际使用的地址。', listener: '服务器监听', bindIP: '监听 IP', chooseIP: '选择本机网卡地址', manualIP: '手动输入 IP', port: '监听端口', listenerHint: '每次只监听一个具体 IP。切换网卡需要保存后生效。',
        addresses: '允许的访问地址', primary: '主要访问地址', primaryHint: '填写与连接方式一致的完整地址和外部端口；这里不会自动配置路由器。', additional: '其他访问地址', addAddress: '添加地址', removeAddress: '移除地址',
        detected: '本机检测到的地址', detectedHint: '来自服务器网卡，可能包含 VPN 或虚拟网卡。选择后仍需保存；检测结果不代表其他设备可达。', useAddress: '用于连接配置', noInterfaces: '暂未检测到可用的外部网卡地址，可手动填写 IP。', notEnabled: '尚未配置',
        publicHint: '路由器后的公网 IP、域名和映射端口无法仅靠网卡可靠获知，请手动添加。插件不会请求第三方 IP 查询服务。',
        tls: 'HTTPS 证书', certFile: '证书链 PEM 路径', keyFile: '私钥 PEM 路径', tlsHint: '填写服务器上的文件路径。证书需覆盖所有分享地址；手机也需要信任其签发者。', expires: '证书到期', mismatch: '证书不覆盖此地址', unreadable: '无法读取证书，请检查文件路径。',
        saveConnection: '保存连接设置', applyConnection: '保存并重启入口', restartHint: '应用连接修改会断开现有远程会话。', unsaved: '有未保存的连接修改', discard: '放弃修改', configuredHint: '扫码页使用已保存且正在运行的配置。',
        securityIntro: '密码是必需项。再启用验证器，为远程访问增加一道保护。', password: '访问密码', passwordHint: '至少 12 字符。密码不会显示或保存在二维码中。', passwordStatus: '已设置，原密码不会回显', newPassword: '新访问密码', repeatPassword: '再次输入密码', passwordMismatch: '两次输入的密码不一致。', setPassword: '设置密码', changePassword: '更换密码', cancel: '取消', savePassword: '保存密码',
        twoFactor: '双重验证（2FA）', enabled: '已启用', disabled: '未启用', factorHint: '每次登录同时验证密码与验证器的 6 位动态码。', enroll: '绑定验证器', disableFactor: '关闭双重验证', disableTitle: '关闭双重验证？', disableHint: '后续远程登录只需访问密码，现有远程登录将撤销。', keepFactor: '保持开启', confirmDisable: '确认关闭',
        enrollTitle: '用验证器扫描二维码', enrollHint: '在验证器中添加账号，扫描下方二维码，再输入生成的 6 位动态码。', enrollAlt: '验证器绑定二维码，包含私密密钥', manualSecret: '无法扫码？手动输入密钥', secretLabel: '验证器密钥', code: '6 位动态码', confirmFactor: '验证并启用', enrollPrivate: '绑定二维码包含私密密钥，请勿与他人分享。10 分钟内完成验证。',
        recoveryTitle: '保存恢复码', recoveryHint: '仅显示一次。无法使用验证器时，可用其中一条替代动态码；每条只能使用一次。', downloadRecovery: '下载恢复码', acknowledge: '我已妥善保存', revoke: '撤销所有远程登录', revokeHint: '立即要求其他设备重新登录，当前本机入口不受影响。', revokeDone: '已撤销所有远程登录', sessionHint: '连续 48 小时没有实际操作才需要重新登录；后台轮询和 WebSocket 心跳不会延长会话。', credentialHint: '更换密码或启停 2FA 后，现有远程登录都会失效。',
        blacklistIntro: '反复试错的来源会被阻止，也可以手动添加或解除。', policy: '密码或验证码累计错误 5 次即永久拉黑；完整登录成功会清零次数。同一出口 IP 的设备可能一起受影响。',
        addBlock: '添加 IP', ip: 'IP 地址', reason: '拉黑原因', reasonHint: '例如：未知设备反复尝试登录', blockSubmit: '添加到黑名单', search: '搜索 IP 或拉黑原因', emptyTitle: '暂无拉黑记录', emptyHint: '达到失败阈值的 IP 会自动出现在这里。', noResults: '没有匹配的拉黑记录。', unblock: '解除拉黑', unblockTitle: '允许此 IP 重新登录？', unblockHint: '将移除黑名单记录并清零失败次数。', confirmUnblock: '确认解除', at: '拉黑于', failures: '次失败', attempts: '未达封禁阈值的尝试',
        remoteOnly: '你正在远程连接。请在运行 Harness 的电脑上管理访问配置与黑名单。', logout: '退出远程登录',
      },
      en: {
        actionFailed: 'The operation could not be completed. Try again, or expand technical details for troubleshooting.',
        legacyLANRequirements: 'LAN HTTP needs a private server IP and acknowledgement of unencrypted access. Use Nginx mode for an HTTPS reverse proxy.',
        backendOutdated: 'The plugin backend needs reloading. Reload Remote access in the local plugin list, then refresh this page. Nginx mode does not require LAN HTTP acknowledgement.',
        portInUse: 'This listening port is already in use. Choose another port or stop the service using it, then save again.',
        addressUnavailable: 'The selected listening IP is not available on this computer. Choose a current server-interface IP and save again.',
        permissionDenied: 'Access was denied by the system. Check certificate-file permissions; for ports below 1024, try a higher port.',
        fileMissing: 'The certificate or private-key file was not found. Use a path on the computer running Harness.',
        fileNotReadable: 'The selected path is not a readable certificate file. Check the path and read permissions.',
        certificateInvalid: 'The HTTPS certificate or key could not be loaded. Check PEM format and whether the key requires a passphrase.',
        certificateMismatch: 'The certificate and private key do not match. Choose the corresponding pair of files.',
        deploymentInvalid: 'The deployment mode and listening protocol do not match. Choose the deployment mode again before saving.',
        requestInvalid: 'The request format was invalid. Refresh the page and try again; see technical details if it persists.',
        requestTooLarge: 'The request is too large. Reduce the addresses or description text and try again.',
        passwordInvalid: 'Use at least 12 characters and no more than 1024 bytes for the access password.',
        reasonInvalid: 'Enter a blacklist reason containing 1–200 characters.',
        blacklistIPInvalid: 'Enter one valid IPv4 or IPv6 address, without a URL or network range.',
        factorAlreadyEnabled: 'An authenticator is already enabled. Disable it before enrolling a replacement.',
        enrollmentExpired: 'This enrollment has expired. Cancel and start enrollment again using the new QR code.',
        verificationInvalid: 'The code is invalid or already used. Check your phone clock and enter the latest six-digit authenticator code.',
        pluginStopping: 'The plugin is stopping or reloading. Refresh its status shortly.',
        hostAuthFailed: 'Harness local authentication could not be initialized. Reload the plugin and check that your Harness version is supported.',
        hostLoopbackRequired: 'The original Harness server must listen on loopback. Adjust its listening address before enabling remote access.',
        tooManyAddresses: 'Up to eight additional access addresses are supported. Remove the extra entries.',
        technicalDetails: 'Technical details (for troubleshooting)',

        deployTitle: 'How will you connect?',
        deployHint: 'Choose your deployment and fill in only its settings.',
        lanChoice: 'LAN direct',
        tlsChoice: 'Plugin HTTPS',
        proxyChoice: 'Nginx / reverse proxy',
        lanIntro: 'Connect directly over HTTP on a trusted LAN. No certificate needed.',
        tlsIntro: 'Connect directly over HTTPS. The plugin reads and serves the certificate.',
        proxyIntro: 'Devices connect to Nginx over HTTPS; Nginx connects to the plugin over internal HTTP. Nginx keeps managing the certificate.',
        publicAddressTitle: 'What address will other devices open?',
        publicAddressHint: 'Use the address opened by browsers and QR codes. Configure the internal target below.',
        extraAddresses: 'More user-facing addresses (optional)',
        proxyListener: 'Where should Nginx forward requests?',
        proxyListenerHint: 'This internal listener is on the Harness computer. It is separate from the user-facing address.',
        proxySame: 'Same computer (not a container)',
        proxyOther: 'Another computer or container',
        proxyLocation: 'Nginx location',
        proxyIPs: 'Allowed Nginx source IPs',
        proxyIPsHint: 'Enter the Nginx source IP seen by the plugin, one per line. Do not trust the entire LAN. Containers may use a container or gateway egress IP.',
        proxyOnlyLocal: 'Only local Nginx is allowed by default. It supplies the real visitor IP.',
        proxyCertificate: 'Nginx manages the certificate. No certificate or private key is needed here.',
        proxyTag: 'HTTPS · Reverse proxy',
        internalTarget: 'Internal connection',
        reviewTitle: 'Confirm this connection path',
        reviewHint: 'Format checks passed. Network reachability, certificate trust and proxy identity are not verified.',
        checkConfirm: 'Check and confirm',
        backEdit: 'Back to editing',
        confirmSave: 'Confirm save',
        confirmRestart: 'Confirm save and restart',
        modeLabel: 'Deployment',
        certOwner: 'Certificate management',
        certPlugin: 'Served by plugin',
        certNone: 'No certificate (HTTP)',
        nginxTitle: 'Connect the internal listener to your Nginx',
        nginxHint: 'Keep the existing HTTPS certificate configuration. Merge this example into Nginx; nothing is applied automatically.',
        nginxDetails: 'View and copy Nginx example',
        copyConfig: 'Copy configuration example',
        configCopied: 'Configuration example copied',
        nginxPlacement: 'Place map inside http, outside server; place location in the existing HTTPS server.',
        proxyReviewWarning: 'Only listed proxies can use the internal listener. Nginx must overwrite client-IP headers; valid syntax does not prove deployment is complete.',
        fieldIssues: 'Check the marked settings below.',
        invalidOrigin: 'Enter a full origin: protocol, hostname/IP and port, without credentials, paths or query parameters.',
        needHTTPS: 'Use the HTTPS address opened by browsers. Configure internal HTTP below.',
        needHTTP: 'LAN direct requires an HTTP private-IP address. Choose Nginx mode for an HTTPS proxy.',
        invalidIP: 'Enter a concrete server-interface IP, without wildcard addresses or ranges.',
        privateIPNeeded: 'Enter a concrete private-network or loopback IP.',
        invalidPort: 'Port must be 1–65535.',
        invalidProxies: 'Enter 1–8 concrete private/loopback IPs, one per line, without network ranges.',
        requiredFile: 'Enter the file path on the server.',
        ackNeeded: 'Acknowledge unencrypted LAN HTTP first.',
        emptyExtra: 'Enter an address or remove this row.',
        title: 'Remote access', intro: 'Connect to this Harness from your phone, tablet or another computer.',
        overview: 'Connect & scan', connection: 'Connection', security: 'Security', blacklist: 'IP blacklist',
        loading: 'Loading remote access…', retry: 'Try again', refresh: 'Refresh status', busy: 'Working…', saved: 'Saved', passwordSaved: 'Access password updated', blocked: 'IP blocked', unblocked: 'IP unblocked', factorEnabled: 'Two-factor authentication enabled', factorDisabled: 'Two-factor authentication disabled', accessStopped: 'Remote access stopped', connectionSaved: 'Connection settings saved', accessEnabled: 'Connection applied; remote access is on', error: 'Operation failed', unknown: 'The outcome is unknown. Refresh status before trying again.',
        paused: 'Remote authentication paused', storageFault: 'Security state could not be saved. Repair storage and reload the plugin.', running: 'Remote access is on', stopped: 'Remote access is off', runningHint: 'Connect using an address below and complete the enabled sign-in checks.', stoppedHint: 'Complete security and connection settings before enabling access.',
        start: 'Enable remote access', stop: 'Stop access', listen: 'Listening on', access: 'Access address', selectAddress: 'Choose an access address', copy: 'Copy address', copied: 'Address copied', copyFailed: 'Automatic copying failed. Select and copy the address manually.', open: 'Open', manage: 'Manage addresses',
        scan: 'Scan to connect', scanAlt: 'Remote access address QR code', qrLoading: 'Generating QR code…', qrHint: 'Scan with your phone camera. This code contains only the address, with no password or login credentials.', qrUnavailable: 'No address to share', download: 'Save QR code', unverified: 'Connectivity unverified',
        stoppedQR: 'Enable the listener before sharing a QR code.', loopbackQR: 'This address works only on the server. Choose a LAN IP in Connection settings.', bindingQR: 'This IP is on a different interface. Change the listener IP and save first.', unsupportedQR: 'Choose another address for access from another device.', certificateQR: 'Configure a matching, unexpired certificate before generating this QR code.',
        reachability: 'Your phone must reach the network and trust any HTTPS certificate. Public access requires HTTPS, firewall rules and port forwarding.',
        lan: 'LAN', publicCandidate: 'Public IP candidate', custom: 'Custom address', loopback: 'This computer only', shared: 'Shared address', linkLocal: 'Link-local', reserved: 'Special address',
        setupTitle: 'Three steps to your first connection', step1: 'Set an access password', step2: 'Configure protocol and addresses', step3: 'Enable access and scan', setupSecurity: 'Set password', setupConnection: 'Configure connection', done: 'Complete', chooseInterface: 'Choose a server interface', configureFirst: 'Configure connection first', protocolPending: 'HTTPS · Not configured', factorPrerequisite: 'Set an access password before adding an authenticator.', ipHint: 'Enter one IPv4 or IPv6 address. Network ranges are not supported.', manualBlock: 'Manually blocked', recoveryPending: 'Recovery codes have not been acknowledged. Return to Security and save them.', returnSecurity: 'View recovery codes',
        protected: 'Password protected', noPassword: 'Password required', factorOn: '2FA enabled', factorOff: '2FA not enabled', blockedCount: 'blocked IPs', fullAccess: 'Signing in grants access to this Harness’s tasks, files and terminal. Share access only with people you trust.',
        transport: 'Connection method', httpsMode: 'HTTPS (recommended, certificate required)', httpMode: 'HTTP (LAN only, no certificate)', transportHint: 'HTTPS encrypts the connection. HTTP requires no certificate on a trusted LAN.', httpWarning: 'HTTP does not encrypt passwords, codes or sessions. Use only on a trusted LAN. 2FA does not replace transport encryption.', httpAcknowledge: 'I understand the plaintext risk and allow HTTP on a trusted LAN.', httpAddressHint: 'HTTP accepts only private-network IPs, with no domains or public IPs. Remove incompatible addresses.', httpTag: 'HTTP · Unencrypted', httpsTag: 'HTTPS · Encrypted', connectionIntro: 'Choose the protocol and server interface, then add the addresses other devices will use.', listener: 'Server listener', bindIP: 'Listen IP', chooseIP: 'Choose a server interface', manualIP: 'Enter an IP manually', port: 'Listen port', listenerHint: 'One concrete IP is bound at a time. Interface changes take effect after saving.',
        addresses: 'Allowed access addresses', primary: 'Primary access address', primaryHint: 'Use the selected protocol and external port. This does not configure your router.', additional: 'Additional address', addAddress: 'Add address', removeAddress: 'Remove address',
        detected: 'Detected server addresses', detectedHint: 'From the server’s network interfaces; may include VPNs or virtual interfaces. Save to apply. Detection does not prove reachability.', useAddress: 'Use in connection settings', noInterfaces: 'No external interface found. Enter a server IP manually.', notEnabled: 'Not configured',
        publicHint: 'An IP behind a router does not reveal its public IP, domain or mapped port. Add these manually. No third-party IP service is contacted.',
        tls: 'HTTPS certificate', certFile: 'Certificate chain PEM path', keyFile: 'Private key PEM path', tlsHint: 'Paths are on the server. The certificate must cover every shared address and be trusted by the phone.', expires: 'Certificate expires', mismatch: 'Certificate does not cover this address', unreadable: 'Certificate could not be read. Check its path.',
        saveConnection: 'Save connection settings', applyConnection: 'Save and restart listener', restartHint: 'Applying connection changes disconnects remote sessions.', unsaved: 'Unsaved connection changes', discard: 'Discard changes', configuredHint: 'The scan page uses the saved, running configuration.',
        securityIntro: 'A password is required. Add authenticator verification for another layer of protection.', password: 'Access password', passwordHint: 'At least 12 characters. Passwords never appear in an access QR code.', passwordStatus: 'Configured; the original password is never shown', newPassword: 'New access password', repeatPassword: 'Repeat password', passwordMismatch: 'The two passwords do not match.', setPassword: 'Set password', changePassword: 'Change password', cancel: 'Cancel', savePassword: 'Save password',
        twoFactor: 'Two-factor authentication', enabled: 'Enabled', disabled: 'Disabled', factorHint: 'Require the access password and a 6-digit authenticator code at every login.', enroll: 'Set up authenticator', disableFactor: 'Disable 2FA', disableTitle: 'Disable two-factor authentication?', disableHint: 'Future logins will need only the password. Existing remote sessions will be revoked.', keepFactor: 'Keep enabled', confirmDisable: 'Disable 2FA',
        enrollTitle: 'Scan with your authenticator', enrollHint: 'Add an account in your authenticator, scan this code, then enter the generated 6-digit code.', enrollAlt: 'Authenticator enrollment QR code containing a private secret', manualSecret: 'Cannot scan? Enter the secret manually', secretLabel: 'Authenticator secret', code: '6-digit verification code', confirmFactor: 'Verify and enable', enrollPrivate: 'This code contains a private secret. Do not share it. Complete verification within 10 minutes.',
        recoveryTitle: 'Save your recovery codes', recoveryHint: 'Shown once. If your authenticator is unavailable, use one code instead. Each code works once.', downloadRecovery: 'Download recovery codes', acknowledge: 'I have saved these codes', revoke: 'Revoke remote sessions', revokeHint: 'Require other devices to sign in again. The local session stays available.', revokeDone: 'All remote sessions revoked', sessionHint: 'Sign in again after 48 hours without user interaction. Background polling and WebSocket heartbeats do not extend the session.', credentialHint: 'Changing the password or enabling/disabling 2FA revokes existing remote sessions.',
        blacklistIntro: 'Repeated failed attempts are blocked automatically. You can also block or unblock an IP.', policy: 'Five cumulative password or code failures permanently block an IP. A complete successful login resets its count. Devices sharing an IP may be blocked together.',
        addBlock: 'Add IP', ip: 'IP address', reason: 'Reason for blocking', reasonHint: 'For example: repeated attempts from an unknown device', blockSubmit: 'Block IP', search: 'Search IPs or reasons', emptyTitle: 'No blocked addresses', emptyHint: 'IPs reaching the failure limit will appear here automatically.', noResults: 'No matching blocked addresses.', unblock: 'Unblock', unblockTitle: 'Allow this IP to sign in again?', unblockHint: 'Remove the blacklist entry and reset the failed-attempt count.', confirmUnblock: 'Unblock IP', at: 'Blocked', failures: 'failures', attempts: 'Attempts below the block threshold',
        remoteOnly: 'You are connected remotely. Manage connection settings and the blacklist on the computer running Harness.', logout: 'Log out',
      },
    }
    const CSS = `
.dsh-remote{container-type:inline-size;color:var(--dsw-alias-label-primary);font-size:14px;line-height:1.55;max-width:720px;padding:2px 0 12px;overflow-wrap:anywhere}
.dsh-remote *{box-sizing:border-box}.dsh-remote h2,.dsh-remote h3,.dsh-remote p{margin:0}.dsh-remote h2{font-size:20px;line-height:28px;font-weight:600;letter-spacing:-.3px}.dsh-remote h3{font-size:14px;font-weight:600;line-height:22px}
.dsh-remote .dr-muted{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:19px}.dsh-remote .dr-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:18px}.dsh-remote .dr-header p{margin-top:5px}
.dsh-remote .dr-tabs{position:sticky;top:0;z-index:4;background:var(--dsw-alias-bg-layer-2);display:flex;gap:18px;border-bottom:1px solid var(--dsw-alias-border-l2);margin:0 0 20px;overflow-x:auto}.dsh-remote .dr-tab{border:0;border-bottom:2px solid transparent;padding:10px 0;white-space:nowrap;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer}.dsh-remote .dr-tab[aria-selected=true]{color:var(--dsw-alias-label-primary);border-bottom-color:currentColor;font-weight:600}
.dsh-remote .dr-stack{display:flex;flex-direction:column;gap:16px}.dsh-remote .dr-card{border:1px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l2));border-radius:var(--dsw-radius-xl,14px);background:var(--dsw-alias-settings-card-fill,transparent);padding:18px}.dsh-remote .dr-cardhead,.dsh-remote .dr-row{display:flex;align-items:center;justify-content:space-between;gap:12px}.dsh-remote .dr-cardhead{margin-bottom:14px}.dsh-remote .dr-cardhead p{margin-top:3px}.dsh-remote .dr-row>.dr-grow{min-width:0;flex:1}
.dsh-remote .dr-buttons{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.dsh-remote .dr-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:6px 12px;border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md,8px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:20px;text-decoration:none;cursor:pointer;white-space:nowrap}.dsh-remote .dr-button:hover{background:var(--dsw-alias-interactive-bg-hover)}.dsh-remote .dr-button:disabled{opacity:.45;cursor:default}.dsh-remote .dr-primary{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-layer-2);border-color:transparent}.dsh-remote .dr-primary:hover{opacity:.85;background:var(--dsw-alias-label-primary)}.dsh-remote .dr-danger{color:var(--dsw-alias-state-error-primary)}.dsh-remote .dr-subtle{border-color:transparent;padding:4px 6px}
.dsh-remote :is(button,input,select,textarea,a,summary):focus-visible{outline:2px solid var(--dsw-alias-state-info-primary,#4361ee);outline-offset:3px}.dsh-remote .dr-status{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:600}.dsh-remote .dr-dot{height:8px;width:8px;flex:none;border-radius:50%;background:var(--dsw-alias-label-tertiary)}.dsh-remote .dr-dot.on{background:var(--dsw-alias-state-success-primary,#168354)}.dsh-remote .dr-status-card p{margin:7px 0 0}.dsh-remote .dr-tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}.dsh-remote .dr-tag{font-size:11px;line-height:18px;padding:2px 7px;border-radius:5px;background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}
.dsh-remote .dr-field{display:flex;flex-direction:column;gap:6px;min-width:0;margin-bottom:14px;font-size:12px}.dsh-remote .dr-field:last-child{margin-bottom:0}.dsh-remote :is(input,select,textarea){width:100%;min-width:0;min-height:38px;border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md,8px);padding:8px 10px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);font:inherit;font-size:13px;line-height:20px}.dsh-remote input[readonly]{background:var(--dsw-alias-interactive-bg-hover);font-family:ui-monospace,monospace;font-size:12px}.dsh-remote :is(input,textarea)::placeholder{color:var(--dsw-alias-label-tertiary)}.dsh-remote .dr-grid{display:grid;grid-template-columns:minmax(0,1fr) 120px;gap:12px}.dsh-remote .dr-share{display:grid;grid-template-columns:minmax(0,1fr) 164px;gap:20px;align-items:start}.dsh-remote .dr-qr{display:flex;align-items:center;justify-content:center;min-height:164px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:#fff;padding:4px}.dsh-remote .dr-qr img{display:block;width:156px;height:156px;max-width:100%;object-fit:contain}.dsh-remote .dr-qr-empty{padding:18px;border:1px dashed var(--dsw-alias-border-l3);border-radius:12px;min-height:164px;display:flex;align-items:center;justify-content:center;text-align:center}.dsh-remote .dr-qr-column{display:flex;flex-direction:column;gap:8px}.dsh-remote .dr-note{margin-top:14px!important}.dsh-remote .dr-notice{padding:10px 12px;border-radius:8px;background:var(--dsw-alias-interactive-bg-hover);font-size:12px;margin-bottom:14px}.dsh-remote .dr-warning{color:var(--dsw-alias-state-warn-label,#946200)}.dsh-remote .dr-error{color:var(--dsw-alias-state-error-primary)}.dsh-remote .dr-success{color:var(--dsw-alias-label-primary)}
.dsh-remote .dr-step{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--dsw-alias-border-l2)}.dsh-remote .dr-step:last-child{border:0;padding-bottom:0}.dsh-remote .dr-number{width:25px;height:25px;border-radius:50%;display:grid;place-items:center;background:var(--dsw-alias-interactive-bg-hover);font-size:12px;flex:none}.dsh-remote .dr-step span:nth-child(2){flex:1}
.dsh-remote .dr-feedback{position:sticky;top:44px;z-index:3;background:var(--dsw-alias-bg-layer-2);padding-top:4px}.dsh-remote .dr-feedback:empty{display:none}
.dsh-remote .dr-check{display:flex;gap:9px;align-items:flex-start;font-size:12px}.dsh-remote .dr-check input{width:16px;min-height:16px;flex:none;margin-top:2px;padding:0}
.dsh-remote details>summary{cursor:pointer;font-size:12px;line-height:22px}.dsh-remote details[open]>summary{margin-bottom:14px}.dsh-remote .dr-inventory{display:flex;flex-direction:column;gap:10px}.dsh-remote .dr-interface{padding:10px 0;border-bottom:1px solid var(--dsw-alias-border-l2)}.dsh-remote .dr-interface:last-child{border:0}.dsh-remote .dr-mono{font-family:ui-monospace,monospace;font-size:12px;word-break:break-all}.dsh-remote .dr-divider{height:1px;background:var(--dsw-alias-border-l2);margin:16px 0}.dsh-remote .dr-footer{position:sticky;bottom:0;z-index:2;background:var(--dsw-alias-bg-layer-2);border-top:1px solid var(--dsw-alias-border-l2);padding:12px 0!important;display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:4px;flex-wrap:wrap}.dsh-remote .dr-footer p{flex:1;min-width:180px}.dsh-remote .dr-confirm{padding:12px;margin-top:12px;border:1px solid var(--dsw-alias-border-l3);border-radius:8px}.dsh-remote .dr-confirm p{margin-bottom:10px}.dsh-remote .dr-empty{text-align:center;padding:28px 16px}.dsh-remote .dr-empty h3{margin-bottom:5px}.dsh-remote .dr-entry{padding:14px 0;border-bottom:1px solid var(--dsw-alias-border-l2)}.dsh-remote .dr-entry:last-child{border:0;padding-bottom:0}.dsh-remote .dr-entry:first-child{padding-top:0}.dsh-remote .dr-entry p{margin-top:4px}.dsh-remote .dr-recovery{white-space:pre-wrap;user-select:all;font-size:12px;line-height:25px;background:var(--dsw-alias-interactive-bg-hover);padding:14px;border-radius:8px}.dsh-remote .dr-enrollqr{display:block;width:200px;max-width:100%;height:auto;background:white;border-radius:10px;margin:14px auto}.dsh-remote .dr-count{font-size:10px;margin-left:4px;opacity:.65}
.dsh-remote .dr-mode-options{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.dsh-remote .dr-mode{border:1px solid var(--dsw-alias-border-l3);border-radius:8px;padding:10px 6px;display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer}.dsh-remote .dr-mode:has(input:checked){background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-label-primary)}.dsh-remote .dr-mode input{width:14px;min-height:14px;padding:0;margin:0;flex:none}.dsh-remote .dr-summary{display:grid;grid-template-columns:110px minmax(0,1fr);gap:10px 14px;font-size:12px}.dsh-remote .dr-summary dt{color:var(--dsw-alias-label-secondary)}.dsh-remote .dr-summary dd{margin:0;overflow-wrap:anywhere}.dsh-remote .dr-config{font:12px/1.7 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--dsw-alias-interactive-bg-hover);padding:12px;border-radius:8px}
@container(max-width:440px){.dsh-remote .dr-mode-options{grid-template-columns:1fr}.dsh-remote .dr-share{grid-template-columns:minmax(0,1fr)}.dsh-remote .dr-qr-column{align-items:center}.dsh-remote .dr-qr,.dsh-remote .dr-qr-empty{width:180px;min-height:180px}.dsh-remote .dr-grid{grid-template-columns:minmax(0,1fr)}.dsh-remote .dr-row{align-items:flex-start;flex-wrap:wrap}.dsh-remote .dr-card{padding:14px}.dsh-remote .dr-tabs{gap:14px}.dsh-remote h2{font-size:18px}}
`
    // Keep only non-secret connection drafts across settings navigation; never cache passwords or 2FA material.
    let connectionDraftCache = null
    let selectedAddressCache = ''
    const deploymentOf = settings => settings?.deployment ?? (settings?.transport === 'http' ? 'lan-http' : 'direct-https')
    let modeDraftCache = {}
    const cleanSettings = settings => ({ deployment: deploymentOf(settings), trustedProxyIPs: settings.trustedProxyIPs ?? [], transport: settings.transport ?? 'https', allowInsecureLAN: settings.allowInsecureLAN ?? false, host: settings.host, port: Number(settings.port), origin: settings.origin, additionalOrigins: settings.additionalOrigins ?? [], certFile: settings.certFile, keyFile: settings.keyFile })
    const sameSettings = (a, b) => a && b && JSON.stringify(cleanSettings(a)) === JSON.stringify(cleanSettings(b))
    const originForIP = (ip, port, transport = 'https') => `${transport}://${ip.includes(':') ? `[${ip}]` : ip}${Number(port) === (transport === 'http' ? 80 : 443) ? '' : ':' + port}`
    const scopeKey = value => ({ 'public-candidate': 'publicCandidate', 'link-local': 'linkLocal' })[value] ?? value
    function Field({ label, hint, error, children }) {
      const id = useId(), hintId = id + '-hint'
      return h('div', { className: 'dr-field' }, h('label', { htmlFor: id }, label), React.cloneElement(children, { id, ...(error ? { 'aria-invalid': true } : {}), ...((hint || error) ? { 'aria-describedby': [hint && hintId, error && id + '-error'].filter(Boolean).join(' ') } : {}) }), hint && h('span', { id: hintId, className: 'dr-muted' }, hint), error && h('span', { id: id + '-error', className: 'dr-error', role: 'status' }, error))
    }
    function Panel({ t }) {
      const uid = useId(), root = useRef(null), draftRef = useRef(null), statusRef = useRef(null), operation = useRef(false), focusPanel = useRef(false)
      const [state, setState] = useState(null), [draft, setDraft] = useState(() => connectionDraftCache?.draft ?? null), [tab, setTab] = useState('overview')
      const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState(''), [remoteOnly, setRemoteOnly] = useState(false)
      const [selected, setSelected] = useState(() => selectedAddressCache), [qr, setQR] = useState(null), [qrError, setQRError] = useState(''), [qrBusy, setQRBusy] = useState(false)
      const [passwordOpen, setPasswordOpen] = useState(false), [password, setPassword] = useState(''), [repeat, setRepeat] = useState('')
      const [enrollment, setEnrollment] = useState(null), [code, setCode] = useState(''), [recovery, setRecovery] = useState(null), [disableOpen, setDisableOpen] = useState(false)
      const [adding, setAdding] = useState(false), [ip, setIP] = useState(''), [reason, setReason] = useState(''), [search, setSearch] = useState(''), [unblocking, setUnblocking] = useState(null)
      const [manual, setManual] = useState(false)
      const [review, setReview] = useState(false), [fieldErrors, setFieldErrors] = useState({})
      const proxyOtherDraft = useRef(null)
      const [errorDetails, setErrorDetails] = useState('')
      const explainError = value => t(Object.hasOwn(dictionaries.zh, value?.errorCode) ? value.errorCode : 'actionFailed')
      function focusInvalid() { requestAnimationFrame(() => { const target = root.current?.querySelector('[aria-invalid=true]:not(:disabled)'); const details = target?.closest('details'); if (details) details.open = true; target?.focus() }) }
      draftRef.current = draft; statusRef.current = state
      const dirty = draft && state && !sameSettings(draft, state.settings)
      async function api(body, signal) {
        const response = await fetch('/dsh-remote/admin', { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', signal,
          ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) })
        if (response.status === 403) { setRemoteOnly(true); throw Object.assign(new Error(t('remoteOnly')), { localized: true }) }
        const value = await response.json()
        if (!response.ok) {
          const legacy = value.error === 'LAN HTTP requires a private IP and explicit acknowledgement of unencrypted access'
          const errorCode = value.errorCode ?? (legacy ? deploymentOf(body?.settings) === 'reverse-proxy' ? 'backendOutdated' : 'legacyLANRequirements' : 'actionFailed')
          throw Object.assign(new Error(explainError({ errorCode })), { localized: true, field: value.field, details: value.error })
        }
        return value
      }
      async function run(body, resetDraft = false) {
        if (operation.current) return null
        operation.current = true; setBusy(true); setError(''); setErrorDetails(''); setMessage('')
        try {
          const value = await api(body)
          const baseline = statusRef.current?.settings ?? connectionDraftCache?.baseline
          const preserveDraft = draftRef.current && baseline && !sameSettings(draftRef.current, baseline)
          const { secret: _secret, uri: _uri, qr: _qr, recovery: _recovery, ...snapshot } = value
          setState(snapshot)
          if (!preserveDraft || resetDraft) setDraft(cleanSettings(value.settings))
          const feedback = { revoke: 'revokeDone', password: 'passwordSaved', block: 'blocked', unblock: 'unblocked', confirm: 'factorEnabled', disable2FA: 'factorDisabled', stop: 'accessStopped', configure: value.running ? 'accessEnabled' : 'connectionSaved' }
          if (body && feedback[body.action]) setMessage(t(feedback[body.action]))
          return value
        } catch (error) {
          const explanation = error.localized ? error.message : t(error instanceof TypeError ? 'unknown' : 'actionFailed')
          setError(explanation); setErrorDetails(error.details ?? '')
          // A failed restart may have stopped the old listener; refresh facts, retain the draft.
          if (body?.action === 'configure') { try { setState(await api()) } catch {} }
          if (error.field) {
            setFieldErrors(current => ({ ...current, [error.field]: explanation }))
            if (body?.action === 'configure') { setReview(false); setTab('connection') }
            focusInvalid()
          }
          return null
        }
        finally { operation.current = false; setBusy(false) }
      }
      useEffect(() => { void run() }, [])
      useEffect(() => { if (draft && state) connectionDraftCache = { draft, baseline: cleanSettings(state.settings) } }, [draft, state?.settings])
      const addresses = state?.network?.addresses ?? [], interfaces = state?.network?.interfaces ?? []
      const certificateFor = origin => deploymentOf(state?.settings) === 'reverse-proxy' || !!state?.certificate?.addresses?.find(row => row.origin === origin)?.matches && Date.parse(state.certificate.expiresAt) > Date.now()
      const selection = addresses.find(entry => entry.origin === selected) ?? addresses.find(entry => entry.qrAllowed && (state?.settings.transport === 'http' || certificateFor(entry.origin))) ?? addresses.find(entry => entry.qrAllowed) ?? addresses[0]
      const certificate = state?.certificate
      const certRow = certificate?.addresses?.find(entry => entry.origin === selection?.origin)
      const savedProxy = deploymentOf(state?.settings) === 'reverse-proxy', draftProxy = deploymentOf(draft) === 'reverse-proxy'
      const savedHTTP = deploymentOf(state?.settings) === 'lan-http'
      const draftHTTP = deploymentOf(draft) === 'lan-http'
      const privateListener = draftHTTP || draftProxy
      const certValid = savedProxy || savedHTTP || !!certRow?.matches && Date.parse(certificate.expiresAt) > Date.now()
      const storageFault = state?.storageHealthy === false
      const canShare = selection?.qrAllowed && certValid && !storageFault
      const shareReason = !certValid && selection?.qrAllowed ? 'certificateQR' : ({ stopped: 'stoppedQR', loopback: 'loopbackQR', 'not-bound': 'bindingQR', unsupported: 'unsupportedQR' })[selection?.reason] ?? 'qrUnavailable'
      const selectionOrigin = selection?.origin ?? ''
      useEffect(() => {
        const controller = new AbortController(); setQR(null); setQRError(''); setQRBusy(false)
        if (canShare && selectionOrigin) {
          setQRBusy(true)
          api({ action: 'qr', origin: selectionOrigin }, controller.signal).then(result => { if (!controller.signal.aborted) setQR(result.qr) })
            .catch(error => { if (!controller.signal.aborted) setQRError(error.message) }).finally(() => { if (!controller.signal.aborted) setQRBusy(false) })
        }
        return () => controller.abort()
      }, [selectionOrigin, canShare, state?.running, certificate?.expiresAt])
      function navigate(next, moveFocus = true) { focusPanel.current = moveFocus; setTab(next); setError(''); setErrorDetails(''); setMessage('') }
      useEffect(() => {
        if (focusPanel.current) root.current?.querySelector('[role=tabpanel]')?.focus({ preventScroll: true })
        focusPanel.current = false
        root.current?.querySelector('h2')?.scrollIntoView({ block: 'nearest' })
      }, [tab])
      function patch(key, value) {
        setReview(false); setFieldErrors(current => ({ ...current, [key === 'origin' ? 'primary' : key]: '' }))
        setDraft(current => {
          const next = { ...current, [key]: value }
          if (deploymentOf(current) !== 'reverse-proxy' && ['host', 'port'].includes(key) && (!current.origin || current.origin === originForIP(current.host, current.port, current.transport))) next.origin = next.host ? originForIP(next.host, next.port, next.transport) : ''
          return next
        })
      }
      function useInterface(row) {
        setDraft(current => ({ ...current, host: row.ip, origin: deploymentOf(current) === 'reverse-proxy' ? current.origin : originForIP(row.ip, current.port, current.transport) })); setManual(false); navigate('connection')
      }
      const button = (label, onClick, { primary = false, danger = false, disabled = false, subtle = false, ...props } = {}) => h('button', {
        type: 'button', className: `dr-button${primary ? ' dr-primary' : ''}${danger ? ' dr-danger' : ''}${subtle ? ' dr-subtle' : ''}`,
        disabled: busy || disabled, onClick, ...props,
      }, t(label))
      const input = (value, onChange, props = {}) => h('input', { value, disabled: busy, onChange: e => onChange(e.target.value), ...props })
      const field = (key, value, onChange, props = {}, hint) => h(Field, { label: t(key), error: fieldErrors[key], hint: hint ? t(hint) : undefined }, input(value, onChange, props))
      const card = (title, intro, content, action) => h('section', { className: 'dr-card' }, h('div', { className: 'dr-cardhead' }, h('div', null, h('h3', null, t(title)), intro && h('p', { className: 'dr-muted' }, t(intro))), action), content)
      async function start() {
        if (!state.configured) { navigate('security'); setPasswordOpen(true); return }
        if (!state.settings.host || !state.settings.origin || (!savedProxy && !savedHTTP && (!state.settings.certFile || !state.settings.keyFile))) { navigate('connection'); return }
        await run({ action: 'configure', settings: { ...state.settings, enabled: true } })
      }
      const connectionReady = !!state?.settings.host && !!state?.settings.origin && (savedProxy ? !!state.settings.trustedProxyIPs?.length : savedHTTP ? !!state.settings.allowInsecureLAN : !!state?.settings.certFile && !!state?.settings.keyFile)
      const downloadCodes = recovery ? `data:text/plain;charset=utf-8,${encodeURIComponent(recovery.join('\n') + '\n')}` : undefined
      const header = h('header', { className: 'dr-header' }, h('div', null, h('h2', null, t('title')), h('p', { className: 'dr-muted' }, t('intro'))), button('refresh', () => run(), { subtle: true }))
      if (remoteOnly) return h('section', { className: 'dsh-remote' }, header, card('title', 'remoteOnly', button('logout', async () => {
        try { const response = await fetch('/__dsh_remote/logout', { method: 'POST', credentials: 'same-origin' }); if (!response.ok) throw new Error(t('unknown')); location.replace('/') } catch { setError(t('unknown')) }
      })), error && h('p', { role: 'alert', className: 'dr-error' }, error))
      if (!state || !draft) return h('section', { className: 'dsh-remote', 'aria-busy': busy }, header, h('p', { role: error ? 'alert' : 'status', className: error ? 'dr-error' : 'dr-muted' }, error || t('loading')), !busy && button('retry', () => run()))
      const tabs = ['overview', 'connection', 'security', 'blacklist']
      const tabbar = h('div', { className: 'dr-tabs', role: 'tablist', 'aria-label': t('title') }, ...tabs.map((key, index) => h('button', {
        key, id: uid + '-tab-' + key, role: 'tab', type: 'button', className: 'dr-tab', 'aria-selected': tab === key, 'aria-controls': uid + '-' + key, tabIndex: tab === key ? 0 : -1,
        onClick: () => navigate(key, false), onKeyDown: event => {
          let next
          if (event.key === 'ArrowRight') next = (index + 1) % tabs.length
          if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length
          if (event.key === 'Home') next = 0
          if (event.key === 'End') next = tabs.length - 1
          if (next !== undefined) { event.preventDefault(); navigate(tabs[next], false); event.currentTarget.parentElement.querySelectorAll('[role=tab]')[next].focus() }
        },
      }, t(key), key === 'blacklist' && state.blacklist.length > 0 && h('span', { className: 'dr-count', 'aria-hidden': true }, state.blacklist.length))))
      let content
      if (tab === 'overview') content = h('div', { className: 'dr-stack' },
        h('section', { className: 'dr-card dr-status-card' }, h('div', { className: 'dr-row' }, h('div', { className: 'dr-grow' },
          h('div', { className: 'dr-status' }, h('span', { className: 'dr-dot' + (state.running && !storageFault ? ' on' : ''), 'aria-hidden': true }), t(storageFault ? 'paused' : state.running ? 'running' : 'stopped')),
          h('p', { className: 'dr-muted' }, t(storageFault ? 'storageFault' : state.running ? 'runningHint' : 'stoppedHint'))),
          state.running ? button('stop', () => run({ action: 'stop' })) : button(!state.configured ? 'setupSecurity' : !connectionReady ? 'configureFirst' : 'start', start, { primary: true })),
          state.running && h('p', { className: 'dr-muted dr-mono' }, `${t('listen')} ${state.settings.host}:${state.settings.port}`),
          h('div', { className: 'dr-tags' }, h('span', { className: 'dr-tag' + (savedHTTP ? ' dr-warning' : '') }, t(savedProxy ? 'proxyTag' : savedHTTP ? 'httpTag' : connectionReady ? 'httpsTag' : 'protocolPending')), h('span', { className: 'dr-tag' }, t(state.configured ? 'protected' : 'noPassword')), h('span', { className: 'dr-tag' }, t(state.twoFactor ? 'factorOn' : 'factorOff')), h('span', { className: 'dr-tag' }, `${state.blacklist.length} ${t('blockedCount')}`))),
        !state.running && card('setupTitle', null, h('div', null, ...['step1', 'step2', 'step3'].map((key, i) => h('div', { key, className: 'dr-step' }, h('span', { className: 'dr-number' }, i + 1), h('span', null, t(key)),
          i === 0 ? state.configured ? h('span', { className: 'dr-muted' }, t('done')) : button('setupSecurity', () => { setPasswordOpen(true); navigate('security') }, { subtle: true }) : i === 1 ? connectionReady ? h('span', { className: 'dr-muted' }, t('done')) : button('setupConnection', () => navigate('connection'), { subtle: true }) : null)))),
        addresses.length > 0 && card('scan', null, h('div', null, h('div', { className: 'dr-share' }, h('div', null,
          h(Field, { label: t('selectAddress') }, h('select', { value: selectionOrigin, disabled: !addresses.length, onChange: event => { setSelected(event.target.value); selectedAddressCache = event.target.value; setMessage('') } },
            !addresses.length && h('option', { value: '' }, t('qrUnavailable')),
            ...addresses.map(entry => h('option', { key: entry.origin, value: entry.origin }, `${t(scopeKey(entry.scope))} · ${entry.origin}`)),
            interfaces.some(row => row.candidate && !addresses.some(entry => entry.origin === row.candidate)) && h('optgroup', { label: t('detected') }, ...interfaces.filter(row => row.candidate && !addresses.some(entry => entry.origin === row.candidate)).map(row => h('option', { key: row.interface + row.ip, disabled: true }, `${row.candidate} · ${t('notEnabled')}`))))),
          selection && h('div', { className: 'dr-stack', style: { gap: 10 } }, input(selection.origin, () => {}, { readOnly: true, 'aria-label': t('access'), onFocus: e => e.target.select() }), h('div', { className: 'dr-buttons' },
            button('copy', async () => { try { await navigator.clipboard.writeText(selection.origin); setMessage(t('copied')) } catch { setMessage(t('copyFailed')) } }),
            canShare && h('a', { className: 'dr-button', href: selection.origin, target: '_blank', rel: 'noreferrer' }, t('open'))),
            h('span', { className: 'dr-muted' }, t('unverified'))),
          !canShare && h('p', { className: 'dr-muted dr-note' }, t(shareReason))),
          h('div', { className: 'dr-qr-column' }, qr?.origin === selectionOrigin && canShare ? h('div', { className: 'dr-qr' }, h('img', { src: qr.dataUrl, alt: `${t('scanAlt')} ${selectionOrigin}`, width: 156, height: 156 })) : h('div', { className: 'dr-qr-empty dr-muted', role: 'status' }, qrBusy ? t('qrLoading') : t('qrUnavailable')),
            qr?.origin === selectionOrigin && canShare && h('a', { className: 'dr-button dr-subtle', href: qr.dataUrl, download: 'dsh-remote-access.png' }, t('download')))),
          qrError && h('p', { className: 'dr-error dr-note', role: 'alert' }, qrError), h('p', { className: 'dr-muted dr-note' }, t('qrHint')), h('p', { className: 'dr-muted dr-note' }, t('reachability'))), button('manage', () => navigate('connection'), { subtle: true })),
        savedProxy && h('p', { className: 'dr-muted' }, t('proxyCertificate')),
        savedHTTP && h('p', { className: 'dr-notice dr-warning' }, t('httpWarning')),
        h('p', { className: 'dr-muted' }, t('fullAccess')))
      if (tab === 'connection') {
        const mode = deploymentOf(draft), proxySame = draftProxy && draft.host === '127.0.0.1' && draft.trustedProxyIPs.length === 1 && draft.trustedProxyIPs[0] === '127.0.0.1'
        const modeNames = { 'lan-http': 'lanChoice', 'direct-https': 'tlsChoice', 'reverse-proxy': 'proxyChoice' }
        function switchMode(next) {
          modeDraftCache[mode] = draft
          const transport = next === 'direct-https' ? 'https' : 'http'
          const generated = !draft.origin || draft.origin === originForIP(draft.host, draft.port, draft.transport)
          const rewrite = address => { try { const url = new URL(address); const port = url.port || (url.protocol === 'https:' ? '443' : '80'); url.protocol = next === 'lan-http' ? 'http:' : 'https:'; url.port = port; return url.origin } catch { return address } }
          const fresh = { ...draft, deployment: next, transport, allowInsecureLAN: false, trustedProxyIPs: next === 'reverse-proxy' ? ['127.0.0.1'] : [], host: next === 'reverse-proxy' ? '127.0.0.1' : draft.host, origin: next === 'reverse-proxy' && generated ? '' : rewrite(draft.origin), additionalOrigins: next === 'reverse-proxy' ? [] : draft.additionalOrigins.map(rewrite) }
          setDraft(modeDraftCache[next] ?? fresh); setReview(false); setFieldErrors({}); setManual(false); setError('')
        }
        const proxyLocationControls = draftProxy && h('div', { className: 'dr-buttons dr-note', role: 'radiogroup', 'aria-label': t('proxyLocation') }, ...['same', 'other'].map(value => h('label', { key: value, className: 'dr-check' }, h('input', { type: 'radio', name: uid + '-proxy-location', checked: (proxySame ? 'same' : 'other') === value, disabled: busy, onChange: () => {
          if (!proxySame) proxyOtherDraft.current = { host: draft.host, trustedProxyIPs: draft.trustedProxyIPs }
          setDraft(current => ({ ...current, ...(value === 'same' ? { host: '127.0.0.1', trustedProxyIPs: ['127.0.0.1'] } : proxyOtherDraft.current ?? { host: interfaces.find(row => row.scope === 'lan' && row.family === 'IPv4')?.ip ?? '', trustedProxyIPs: [] }) })); setReview(false); setManual(false); setFieldErrors({})
        } }), t(value === 'same' ? 'proxySame' : 'proxyOther'))))
        const internal = originForIP(draft.host || '127.0.0.1', draft.port, draft.transport)
        const nginx = `# http {} (outside server {})
map $http_upgrade $dsh_connection_upgrade {
    default upgrade;
    '' close;
}

# existing HTTPS server {}
location / {
    proxy_pass ${internal};
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For "";
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $dsh_connection_upgrade;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
}`
        const validIP = value => { try { if (!value || value.includes('%')) return false; const url = new URL(value.includes(':') ? `http://[${value}]/` : `http://${value}/`); return value.includes(':') ? url.hostname.startsWith('[') && !['[::]', '[::ffff:0:0]'].includes(url.hostname) : /^([0-9]{1,3}\.){3}[0-9]{1,3}$/.test(value) && url.hostname === value && value !== '0.0.0.0' } catch { return false } }
        const privateIP = value => { if (!validIP(value)) return false; if (value.includes(':')) return /^f[cd]/i.test(value) || new URL(`http://[${value}]/`).hostname === '[::1]'; const [a,b] = value.split('.').map(Number); return a === 127 || a === 10 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 100 && b >= 64 && b <= 127 }
        function validateDraft() {
          setErrorDetails('')
          const errors = {}
          function checkOrigin(value) { try { const url = new URL(value); if (url.protocol !== (draftHTTP ? 'http:' : 'https:')) return t(draftHTTP ? 'needHTTP' : 'needHTTPS'); if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) return t('invalidOrigin'); if (draftHTTP && !privateIP(url.hostname.replace(/^\[|\]$/g, ''))) return t('needHTTP'); return '' } catch { return t('invalidOrigin') } }
          errors.primary = checkOrigin(draft.origin)
          if (!(privateListener ? privateIP(draft.host) : validIP(draft.host))) errors.host = t(privateListener ? 'privateIPNeeded' : 'invalidIP')
          if (!Number.isInteger(Number(draft.port)) || +draft.port < 1 || +draft.port > 65535) errors.port = t('invalidPort')
          if (draftProxy && (!draft.trustedProxyIPs.filter(ip => ip.trim()).length || draft.trustedProxyIPs.filter(ip => ip.trim()).length > 8 || draft.trustedProxyIPs.filter(ip => ip.trim()).some(ip => !privateIP(ip.trim())))) errors.trustedProxyIPs = t('invalidProxies')
          if (!draftProxy && !draftHTTP) for (const key of ['certFile', 'keyFile']) if (!draft[key]?.trim()) errors[key] = t('requiredFile')
          if (draftHTTP && !draft.allowInsecureLAN) errors.allowInsecureLAN = t('ackNeeded')
          draft.additionalOrigins.forEach((value,index) => { errors['additional' + index] = value.trim() ? checkOrigin(value) : t('emptyExtra') })
          setFieldErrors(errors)
          if (Object.values(errors).some(Boolean)) { setError(t('fieldIssues')); focusInvalid(); return false }
          setError(''); return true
        }
        const summary = h('dl', { className: 'dr-summary' }, ...[[t('modeLabel'), t(modeNames[mode])], [t('primary'), draft.origin], [t('certOwner'), t(draftProxy ? 'proxyCertificate' : draftHTTP ? 'certNone' : 'certPlugin')], [t('internalTarget'), internal], ...(draftProxy ? [[t('proxyIPs'), draft.trustedProxyIPs.join(', ')]] : []), ...draft.additionalOrigins.map(value => [t('additional'), value])].flatMap(([label,value],index) => [h('dt', { key: index + 'k' }, label), h('dd', { key: index + 'v' }, value)]))
        content = review ? h('div', { className: 'dr-stack' }, card('reviewTitle', 'reviewHint', h('div', null, summary, h('p', { className: 'dr-muted dr-note' }, t(draftProxy ? 'proxyReviewWarning' : draftHTTP ? 'httpWarning' : 'tlsHint')))), h('div', { className: 'dr-footer' }, button('backEdit', () => setReview(false)), button(state.running ? 'confirmRestart' : 'confirmSave', async () => { if (await run({ action: 'configure', settings: { ...draft, trustedProxyIPs: draft.trustedProxyIPs.map(ip => ip.trim()).filter(Boolean), port: Number(draft.port), enabled: state.running } }, true)) { setReview(false); setFieldErrors({}); modeDraftCache = {}; navigate('overview') } }, { primary: true }))) : h('form', { className: 'dr-stack', noValidate: true, onSubmit: event => { event.preventDefault(); if (validateDraft()) { setReview(true); requestAnimationFrame(() => root.current?.querySelector('[role=tabpanel]')?.focus({ preventScroll: true })) } } },
          dirty && h('div', { className: 'dr-notice dr-row', role: 'status' }, h('span', null, t('unsaved')), button('discard', () => { setDraft(cleanSettings(state.settings)); setManual(false); setFieldErrors({}); setReview(false); modeDraftCache = {} }, { subtle: true })),
          card('deployTitle', 'deployHint', h('div', null, h('div', { className: 'dr-mode-options', role: 'radiogroup', 'aria-label': t('deployTitle') }, ...Object.entries(modeNames).map(([value,label]) => h('label', { key: value, className: 'dr-mode' }, h('input', { type: 'radio', name: uid + '-deployment', checked: mode === value, disabled: busy, onChange: () => switchMode(value) }), t(label)))), h('p', { className: 'dr-muted dr-note' }, t(draftProxy ? 'proxyIntro' : draftHTTP ? 'lanIntro' : 'tlsIntro')))),
          card('publicAddressTitle', 'publicAddressHint', h('div', null, field('primary', draft.origin, value => patch('origin', value), { type: 'url', placeholder: draftHTTP ? 'http://192.168.1.10:3443' : 'https://harness.example.com:1443', spellCheck: false }),
            h('details', null, h('summary', null, t('extraAddresses')), ...draft.additionalOrigins.map((value,index) => h('div', { key: index, className: 'dr-row' }, h('div', { className: 'dr-grow' }, h(Field, { label: `${t('additional')} ${index + 1}`, error: fieldErrors['additional' + index] }, input(value, next => patch('additionalOrigins', draft.additionalOrigins.map((item,i) => i === index ? next : item)), { type: 'url', spellCheck: false }))), button('removeAddress', () => patch('additionalOrigins', draft.additionalOrigins.filter((_,i) => i !== index)), { subtle: true, 'aria-label': `${t('removeAddress')} ${index + 1}` }))), button('addAddress', () => patch('additionalOrigins', [...draft.additionalOrigins, '']), { subtle: true, disabled: draft.additionalOrigins.length >= 8 })),
            h('p', { className: 'dr-notice dr-note' }, t(draftProxy ? 'proxyCertificate' : draftHTTP ? 'certNone' : 'certPlugin')))),
          card(draftProxy ? 'proxyListener' : 'listener', draftProxy ? 'proxyListenerHint' : 'listenerHint', h('div', null, proxyLocationControls, h('div', { className: 'dr-grid' }, h(Field, { label: t('bindIP'), error: fieldErrors.host }, h('select', { disabled: busy || proxySame, value: !draft.host && !manual ? '' : manual || !interfaces.some(row => row.usable && row.ip === draft.host && (!privateListener || ['lan', 'shared', 'loopback'].includes(row.scope))) ? '__manual' : draft.host, onChange: event => {
          if (event.target.value === '__manual') { setManual(true); return }
          const next = event.target.value
          setManual(false); setDraft(current => ({ ...current, host: next, origin: deploymentOf(current) !== 'reverse-proxy' && (!current.origin || current.origin === originForIP(current.host, current.port, current.transport)) ? originForIP(next, current.port, current.transport) : current.origin }))
        } }, !draft.host && h('option', { value: '', disabled: true }, t('chooseInterface')), ...interfaces.filter(row => row.usable && (!privateListener || ['lan', 'shared', 'loopback'].includes(row.scope))).map(row => h('option', { key: row.interface + row.ip, value: row.ip }, `${row.ip} · ${row.interface} · ${t(scopeKey(row.scope))}`)), h('option', { value: '__manual' }, t('manualIP')))),
          field('port', draft.port, value => patch('port', value), { type: 'number', min: 1, max: 65535, required: true })),
          (manual || draft.host && !interfaces.some(row => row.usable && row.ip === draft.host && (!privateListener || ['lan', 'shared', 'loopback'].includes(row.scope)))) && field('manualIP', draft.host, value => patch('host', value), { required: true, placeholder: '192.168.1.10', spellCheck: false }),
          h('details', null, h('summary', null, t('detected')), h('p', { className: 'dr-muted' }, t('detectedHint')), h('div', { className: 'dr-inventory' },
            ...interfaces.filter(row => !row.internal).map(row => h('div', { key: row.interface + row.ip, className: 'dr-interface dr-row' }, h('div', { className: 'dr-grow' }, h('div', { className: 'dr-mono' }, row.ip), h('div', { className: 'dr-muted' }, `${row.interface} · ${row.family} · ${t(scopeKey(row.scope))}`)), row.usable && (!privateListener || ['lan', 'shared', 'loopback'].includes(row.scope)) && button('useAddress', () => useInterface(row), { subtle: true }))),
            !interfaces.some(row => !row.internal && row.usable) && h('p', { className: 'dr-muted' }, t('noInterfaces')))))),
          h('p', { className: 'dr-notice dr-mono' }, `${t('internalTarget')}: ${internal}`),
          draftProxy && (proxySame ? h('p', { className: 'dr-muted' }, t('proxyOnlyLocal')) : card('proxyIPs', 'proxyIPsHint', h(Field, { label: t('proxyIPs'), error: fieldErrors.trustedProxyIPs }, h('textarea', { value: draft.trustedProxyIPs.join('\n'), disabled: busy, rows: 3, spellCheck: false, onChange: event => patch('trustedProxyIPs', event.target.value.split('\n')) })))),
          !draftProxy && !draftHTTP && card('tls', 'tlsHint', h('div', null, field('certFile', draft.certFile, value => patch('certFile', value), { required: true, spellCheck: false }), field('keyFile', draft.keyFile, value => patch('keyFile', value), { required: true, spellCheck: false }))),
          draftHTTP && h('div', { className: 'dr-notice dr-warning' }, h('p', null, t('httpWarning')), h('label', { className: 'dr-check dr-note' }, h('input', { type: 'checkbox', checked: !!draft.allowInsecureLAN, disabled: busy, 'aria-invalid': !!fieldErrors.allowInsecureLAN, onChange: event => patch('allowInsecureLAN', event.target.checked) }), t('httpAcknowledge')), fieldErrors.allowInsecureLAN && h('p', { className: 'dr-error', role: 'status' }, fieldErrors.allowInsecureLAN)),
          draftProxy && card('nginxTitle', 'nginxHint', h('details', null, h('summary', null, t('nginxDetails')), h('p', { className: 'dr-muted' }, t('nginxPlacement')), h('pre', { className: 'dr-config' }, nginx), button('copyConfig', async () => { if (!validateDraft()) return; try { await navigator.clipboard.writeText(nginx); setMessage(t('configCopied')) } catch { setMessage(t('copyFailed')) } }))),
          h('div', { className: 'dr-footer' }, h('p', { className: 'dr-muted' }, t(state.running ? 'restartHint' : 'configuredHint')), h('button', { className: 'dr-button dr-primary', type: 'submit', disabled: busy || !dirty }, t('checkConfirm'))))
      }
      if (tab === 'security') content = h('div', { className: 'dr-stack' }, h('p', { className: 'dr-muted' }, t('securityIntro')),
        card('password', 'passwordHint', h('div', null, !passwordOpen ? h('div', { className: 'dr-row' }, h('span', { className: 'dr-muted' }, t(state.configured ? 'passwordStatus' : 'noPassword')), button(state.configured ? 'changePassword' : 'setPassword', () => setPasswordOpen(true), { primary: !state.configured })) : h('form', { onSubmit: async event => {
          event.preventDefault(); if (password !== repeat) { setError(t('passwordMismatch')); return }
          if (await run({ action: 'password', password })) { setPassword(''); setRepeat(''); setPasswordOpen(false) }
        } }, field('newPassword', password, setPassword, { type: 'password', minLength: 12, maxLength: 1024, required: true, autoFocus: true, autoComplete: 'new-password' }), field('repeatPassword', repeat, setRepeat, { type: 'password', required: true, autoComplete: 'new-password', 'aria-invalid': !!repeat && password !== repeat, 'aria-describedby': repeat && password !== repeat ? uid + '-password-error' : undefined }),
          repeat && password !== repeat && h('p', { id: uid + '-password-error', className: 'dr-error dr-notice', role: 'status' }, t('passwordMismatch')),
          h('div', { className: 'dr-buttons' }, h('button', { type: 'submit', className: 'dr-button dr-primary', disabled: busy || password.length < 12 || password !== repeat }, t('savePassword')), button('cancel', () => { setPasswordOpen(false); setPassword(''); setRepeat(''); setError('') }))))),
        card('twoFactor', 'factorHint', h('div', null, h('div', { className: 'dr-row' }, h('span', { className: 'dr-tag' }, t(state.twoFactor ? 'enabled' : 'disabled')),
          state.twoFactor ? button('disableFactor', () => setDisableOpen(true), { danger: true }) : !enrollment && button('enroll', async () => { const result = await run({ action: 'enroll' }); if (result) { setEnrollment(result); setRecovery(null); setMessage('') } }, { disabled: !state.configured })),
          !state.configured && h('p', { className: 'dr-muted dr-note' }, t('factorPrerequisite')),
          disableOpen && h('div', { className: 'dr-confirm', role: 'group', 'aria-label': t('disableTitle') }, h('h3', null, t('disableTitle')), h('p', { className: 'dr-muted' }, t('disableHint')), h('div', { className: 'dr-buttons' }, button('keepFactor', () => setDisableOpen(false)), button('confirmDisable', async () => { if (await run({ action: 'disable2FA' })) { setDisableOpen(false); setRecovery(null); setEnrollment(null) } }, { danger: true }))),
          enrollment && !state.twoFactor && h('form', { onSubmit: async event => { event.preventDefault(); const result = await run({ action: 'confirm', code }); if (result) { setRecovery(result.recovery); setEnrollment(null); setCode('') } } },
            h('div', { className: 'dr-divider' }), h('h3', null, t('enrollTitle')), h('p', { className: 'dr-muted dr-note' }, t('enrollHint')), h('img', { src: enrollment.qr, alt: t('enrollAlt'), width: 200, height: 200, className: 'dr-enrollqr' }),
            h('details', null, h('summary', null, t('manualSecret')), input(enrollment.secret, () => {}, { readOnly: true, 'aria-label': t('secretLabel'), onFocus: event => event.target.select() })),
            h('p', { className: 'dr-warning dr-note' }, t('enrollPrivate')), field('code', code, setCode, { inputMode: 'numeric', autoComplete: 'one-time-code', pattern: '[0-9]{6}', maxLength: 6, required: true }),
            h('div', { className: 'dr-buttons' }, h('button', { type: 'submit', className: 'dr-button dr-primary', disabled: busy || !/^\d{6}$/.test(code) }, t('confirmFactor')), button('cancel', async () => { if (await run({ action: 'cancelEnroll' })) { setEnrollment(null); setCode('') } }))))),
        recovery && card('recoveryTitle', 'recoveryHint', h('div', null, h('pre', { className: 'dr-recovery' }, recovery.join('\n')), h('div', { className: 'dr-buttons' }, h('a', { href: downloadCodes, download: 'dsh-remote-recovery-codes.txt', className: 'dr-button' }, t('downloadRecovery')), button('acknowledge', () => setRecovery(null), { primary: true })))),
        card('revoke', 'revokeHint', button('revoke', () => run({ action: 'revoke' }))), h('p', { className: 'dr-muted' }, t('sessionHint')), h('p', { className: 'dr-muted' }, t('credentialHint')))
      if (tab === 'blacklist') {
        const filtered = state.blacklist.filter(entry => `${entry.ip} ${entry.reason}`.toLowerCase().includes(search.toLowerCase()))
        const attempts = state.attempts.filter(entry => !state.blacklist.some(blocked => blocked.ip === entry.ip))
        content = h('div', { className: 'dr-stack' }, h('div', { className: 'dr-row' }, h('p', { className: 'dr-muted dr-grow' }, t('blacklistIntro')), button('addBlock', () => setAdding(true), { primary: true })),
          adding && card('addBlock', null, h('form', { onSubmit: async event => { event.preventDefault(); if (await run({ action: 'block', ip: ip.trim(), reason: reason.trim() })) { setIP(''); setReason(''); setAdding(false) } } },
            field('ip', ip, setIP, { required: true, autoFocus: true, placeholder: '192.168.1.42', spellCheck: false }, 'ipHint'), field('reason', reason, setReason, { required: true, maxLength: 200, placeholder: t('reasonHint') }),
            h('div', { className: 'dr-buttons' }, h('button', { type: 'submit', className: 'dr-button dr-primary', disabled: busy || !ip.trim() || !reason.trim() }, t('blockSubmit')), button('cancel', () => { setAdding(false); setIP(''); setReason(''); setError('') })))),
          state.blacklist.length > 0 && field('search', search, setSearch, { type: 'search', placeholder: t('search') }),
          h('section', { className: 'dr-card' }, !state.blacklist.length ? h('div', { className: 'dr-empty' }, h('h3', null, t('emptyTitle')), h('p', { className: 'dr-muted' }, t('emptyHint'))) : !filtered.length ? h('p', { className: 'dr-muted' }, t('noResults')) :
            h('div', { role: 'list', 'aria-label': t('blacklist') }, ...filtered.map(entry => h('article', { key: entry.ip, className: 'dr-entry', role: 'listitem' }, h('div', { className: 'dr-row' }, h('div', { className: 'dr-grow' }, h('strong', { className: 'dr-mono' }, entry.ip), h('p', null, entry.reason), h('p', { className: 'dr-muted' }, `${t('at')} ${new Date(entry.at).toLocaleString()} · ${entry.failures ? `${entry.failures} ${t('failures')}` : t('manualBlock')}`)), button('unblock', () => setUnblocking(entry.ip), { subtle: true, 'aria-label': `${t('unblock')} ${entry.ip}` })),
              unblocking === entry.ip && h('div', { className: 'dr-confirm', role: 'group', 'aria-label': t('unblockTitle') }, h('p', null, t('unblockTitle')), h('p', { className: 'dr-muted' }, t('unblockHint')), h('div', { className: 'dr-buttons' }, button('cancel', () => setUnblocking(null)), button('confirmUnblock', async () => { if (await run({ action: 'unblock', ip: entry.ip })) setUnblocking(null) }, { primary: true }))))))),
          h('p', { className: 'dr-muted' }, t('policy')),
          attempts.length > 0 && h('details', null, h('summary', null, `${t('attempts')} (${attempts.length})`), ...attempts.map(entry => h('p', { key: entry.ip, className: 'dr-mono' }, `${entry.ip} · ${entry.count}/5`))))
      }
      return h('section', { className: 'dsh-remote', ref: root, 'aria-busy': busy }, header, tabbar,
        h('div', { className: 'dr-feedback' }, busy && h('div', { className: 'dr-notice', role: 'status' }, t('busy')), error && h('div', { className: 'dr-notice dr-error', role: 'alert' }, `${t('error')}：${error}`, errorDetails && h('details', { className: 'dr-note' }, h('summary', null, t('technicalDetails')), h('pre', { className: 'dr-config' }, errorDetails))), message && h('div', { className: 'dr-notice dr-success', role: 'status' }, message)),
        recovery && tab !== 'security' && h('div', { className: 'dr-notice dr-row', role: 'status' }, h('span', null, t('recoveryPending')), button('returnSecurity', () => navigate('security'))),
        state.error && h('div', { className: 'dr-notice dr-error', role: 'alert' }, explainError(state.error), h('details', { className: 'dr-note' }, h('summary', null, t('technicalDetails')), h('pre', { className: 'dr-config' }, typeof state.error === 'string' ? state.error : state.error.error))),
        storageFault && tab !== 'overview' && h('div', { className: 'dr-notice dr-error', role: 'alert' }, t('storageFault')),
        dirty && tab !== 'connection' && h('div', { className: 'dr-notice dr-row' }, h('span', null, t('unsaved')), button('connection', () => navigate('connection'), { subtle: true })),
        h('div', { id: uid + '-' + tab, role: 'tabpanel', tabIndex: -1, 'aria-labelledby': uid + '-tab-' + tab }, content))
    }
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('dsh-remote', dictionaries))
        ctx.effect(() => { const style = document.createElement('style'); style.dataset.plugin = 'dsh-remote'; style.textContent = CSS; document.head.appendChild(style); return () => style.remove() })
        // Runs with the client plugin, not only while its settings panel is mounted.
        ctx.effect(() => {
          const controller = new AbortController()
          let script
          fetch('/__dsh_remote/session', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal, headers: { Accept: 'application/json' } })
            .then(async response => {
              if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return
              const value = await response.json()
              if (controller.signal.aborted || value.remoteSession !== true) return
              script = document.createElement('script'); script.src = '/__dsh_remote/activity.js'; script.async = true; script.onload = () => { if (controller.signal.aborted) window.dispatchEvent(new Event('dsh-remote:stop-activity')) }; document.head.appendChild(script)
            }).catch(() => {})
          return () => { controller.abort(); if (script) { script.remove(); window.dispatchEvent(new Event('dsh-remote:stop-activity')) } }
        })
        const t = ctx.locale.bind('dsh-remote')
        ctx.slots.inject('settings.section', () => ctx.slots.register({ name: 'settings.section', id: 'dsh-remote', order: 5, label: () => t('title'), locale: 'dsh-remote' }, Panel))
      },
    }
  },
})
