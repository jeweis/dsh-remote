# DeepSeek Harness 远程访问

在浏览器中远程使用当前 DeepSeek Harness Web profile，支持局域网免证书 HTTP，以及插件 HTTPS、已有 Nginx 的 HTTPS 反向代理访问、访问密码、IP 黑名单和验证器双重验证。远程登录后拥有当前 Harness 的完整操作权限。

> **兼容性：** 本版仅面向 DeepSeek Harness Web `0.2.1-alpha.5`。在 `0.3.0-rc.2` 上管理接口返回 HTTP 400，请勿强制启用或为此降级现有环境。
> Requires Harness Web `0.2.1-alpha.5`. Not compatible with `0.3.0-rc.2`. Do not bypass the version check.

## 安装

打开 DeepSeek Harness 的「插件 → 添加插件」，选择 npm，输入完整包名，安装并启用（若 npm 首发尚未同步，可下载本仓库源码并在解压目录运行 `npm ci --ignore-scripts`，再选择「本地目录」）：

```text
@jeweis/dsh-remote
```

请保留 `@jeweis/`，不带作用域的同名包是其他项目。如果已安装旧版本地插件，不要同时启用两个版本。首次配置请使用本机入口，在「账号菜单 → 设置 → 远程访问」设置独立密码。建议使用 HTTPS 并启用双重验证。

**English quick start** — Access your existing DeepSeek Harness Web profile from a phone, tablet or another computer. In **Plugins → Add plugin**, install `@jeweis/dsh-remote` from npm. Enable it, then open **Settings → Remote Access** on the host. Set a unique password, configure HTTPS directly or behind a trusted reverse proxy, and enable TOTP before sharing the access URL. Keep the authenticator QR code private. Remote sign-in grants full Harness access, including files and terminals. LAN HTTP is unencrypted; never expose it to the internet.

## 使用

在运行 Harness 的电脑上打开原有本地网页入口，进入 **账号菜单 → 设置 → 远程访问**，与「通用设置」平级。

1. 在「安全验证」中设置至少 12 字符的访问密码。
2. 在「连接设置」选择「局域网直连」「插件提供 HTTPS」或「已有 Nginx／反向代理」。先填写其他设备实际打开的地址，再选择插件的内部监听地址。局域网 HTTP 无需证书，但需确认明文风险；插件 HTTPS 需要服务器上的证书链和私钥 PEM 路径；Nginx 模式继续使用 Nginx 的证书。
3. 如有多个用户访问域名，在「更多用户访问地址（可选）」添加。点击「检查并确认配置」，核对访问地址、证书负责人、内部连接和允许的代理 IP 后确认保存。原 Harness 入口继续绑定回环地址；插件另开独立入口。
4. 在「连接与扫码」中点击「开启远程访问」，从地址列表选择要分享的地址，复制链接、打开网页或让手机扫描二维码。二维码只包含选中的地址，扫码后仍需密码，以及已启用的 2FA 验证。
5. 如需 2FA，在「安全验证」点击「绑定验证器」，使用验证器应用扫描绑定二维码或手动输入密钥，再输入当前动态码确认。保存只展示一次的 8 个恢复码。
6. 在「黑名单」查看 IP、原因、时间和失败次数，支持添加、搜索和解除。解除前会提示将清零失败次数。

二维码在服务器本地生成，不使用外部二维码服务。访问二维码可以分享；**验证器绑定二维码包含私密密钥，不要分享**。仅本机地址、未监听的其他网卡 IP 不会提供访问二维码；插件直接提供 HTTPS 时，证书不匹配或过期的地址也不会提供。局域网 HTTP 和由 Nginx 管理证书的代理模式无需插件证书。即使已生成二维码，也不代表公网已可达或手机已信任证书。

连接修改采用显式保存。未保存的连接草稿在同一网页的设置导航间保留，刷新状态不会覆盖；重载网页后草稿清除。密码和 2FA 材料不进入草稿缓存。正在运行时应用连接修改会重启入口，断开现有远程会话；重复保存相同设置不会重启。

插件默认关闭远程监听。已启用的入口会随该 Web profile 启动；关闭 Harness 后远程入口也会关闭。插件直接提供 HTTPS 时，证书文件更新后需要先停止再开启入口，或重启 profile；相同配置的重复保存不会重读证书。

### 局域网和公网

**HTTPS 证书不是所有模式都必填。** HTTP 模式不读取证书或私钥，仍要求密码，并保留 2FA、5 次失败拉黑和二维码。HTTP 下密码、动态码和会话没有传输加密，2FA 不能替代 HTTPS；仅应在信任的网络使用。

HTTP 需要显式选择和风险确认，绑定 IP 与所有访问地址必须是私有／共享网络 IP（或本机回环），不接受域名或公网 IP。网关还会拒绝直接来自公网 IP 的 HTTP／WebSocket 请求。不要通过反向代理或将外部来源改写成私网 IP 的 SNAT 向公网转发此模式，它无法识别代理背后的真实来源。公网请使用 HTTPS。已有配置默认保持 HTTPS，不会因证书缺失自动降级。

「连接设置」会检测本机多个网卡的 IPv4 / IPv6 地址，展示网卡名称，并区分局域网、共享地址、仅本机与公网 IP 候选。公网 IP 候选也可能被防火墙阻止，不等于互联网可达。IPv6 链路本地地址不用于扫码分享。

网卡不能可靠提供路由器后的公网 IP、域名或端口映射，因此这些信息需要手动添加。插件不会联系第三方 IP 查询服务。切换扫码地址只改变要复制/编码的地址，不改变正在监听的网卡；网卡切换需在连接设置中保存。

- 局域网：绑定电脑的固定局域网 IP，例如 `192.168.1.10`，HTTP 可填写 `http://192.168.1.10:3443`，无需证书；HTTPS 可填写 `https://192.168.1.10:3443`，证书需包含该 IP。域名访问请用 HTTPS。
- 公网：需要可达的公网 IP 或域名、防火墙放行，以及路由器将外部端口映射到插件端口；公网访问地址填写真实的外部端口。证书须匹配域名。
- 插件不申请证书、不配置路由器、不提供内网穿透、不自动开启系统启动。没有入站公网条件时，单独开启插件不会获得公网访问能力。
- 直接连接或保留来源 IP 的四层转发使用直连模式；已有 Nginx 请显式选择反向代理模式，不能把局域网直连模式直接发布到公网。

### 已有 Nginx HTTPS 反向代理

用户访问 `https://dsh.example.com:1443`，Nginx 转发到 `http://127.0.0.1:3443` 是支持的：在插件选择「已有 Nginx／反向代理」，主要访问地址填写前者，内部端口填写 3443，证书仍由 Nginx 管理。

- Nginx 与 Harness 同机且都不在容器中：选择「与 Harness 同机（非容器）」，自动使用回环监听与可信代理 `127.0.0.1`。
- Nginx 在另一台机器或容器中：选择相应选项，设置 Harness 电脑上的具体私有监听 IP，并填写插件实际看到的 Nginx 来源 IP，每行一个，最多 8 个；不支持网段或信任全部来源。容器 NAT 可能使来源变成网关地址。
- 展开「查看与复制 Nginx 配置示例」，将 map 合并到 http 块、location 合并到已有 HTTPS server 块。保留现有证书配置。插件不会修改或重载 Nginx；部署前自行运行 `nginx -t`。
- Nginx 必须用 `$remote_addr` **覆盖** X-Real-IP，用 `https` 覆盖 X-Forwarded-Proto，保留外部 Host 和端口。示例也配置 WebSocket 升级及关闭响应缓冲。仅支持独立域名／端口根路径。
- 内部 HTTP 口只接受列出的代理来源，并要求有效的代理头；不作为额外的局域网用户直连地址。真实访问者 IP 用于封禁和会话绑定，不会因一个访问者输错密码而把 Nginx 整体拉黑。外部 HTTPS 会话仍使用 Secure Cookie。
- Nginx 前还有 CDN 时，需先在 Nginx 明确配置可信来源并恢复真实 IP；不要直接采用客户端自报的 IP。二维码和格式检查不代表域名、证书、真实 IP 或公网连通性已验证。

### 密码、黑名单与会话

为限制持续登录请求的资源消耗，所有来源共享短时登录限速：突发最多 16 次，每 5 秒恢复一次额度。超过时提示稍后重试，不计入密码错误次数。

密码或第二因子**累计失败 5 次**后，该来源 IP 永久进入黑名单；第 5 次请求立即被拒绝。只有完整登录成功，或本机解除拉黑，才会清零次数。成功输入密码但动态码错误仍算失败。

本机管理界面显示 IP、拉黑原因、时间、失败次数，支持手动拉黑与解除。共享 NAT 出口的多个设备会共享一个 IP，因此会一并受影响。IPv4 与其 IPv6 映射形式视为同一个地址。

会话在连续 48 小时无实际操作后过期。前台页面中的点击、键盘输入、滚轮和触摸操作会自动续期；后台轮询、WebSocket 心跳、仅保持页面打开不会续期。会话绑定来源 IP 与所用访问地址／协议。切换到另一访问地址可能需要重新登录。改密码、启停 2FA、撤销登录、关闭入口或重启都会使远程会话失效；拉黑 IP 也会断开其现有连接。远程用户可在同一设置区域点击「退出远程登录」。管理操作只允许通过原有已认证的本机入口执行。

忘记动态码时使用一次性恢复码；丢失恢复码时，在原本机认证入口关闭 2FA 后重新绑定。请保留原本机入口的访问能力。

## 兼容与状态

已在 DSH `0.2.1-alpha.5` 的独立 Web profile 验证插件加载、HTTPS、免证书 HTTP 与 TLS 反向代理登录、网页/API 认证转发、停止入口，以及浏览器中的独立设置菜单、地址切换、扫码界面、连接草稿保留和黑名单交互。支持 HTTP 流式响应和 WebSocket 转发。

当前针对 **Web profile**；未验收 Desktop。真实异机局域网、公网端口映射和浏览器对实际部署证书的信任需在部署环境验收。

[源代码](https://github.com/jeweis/dsh-remote) · [开发与安全说明](https://github.com/jeweis/dsh-remote/blob/main/docs/development.md) · [MIT 许可](https://github.com/jeweis/dsh-remote/blob/main/LICENSE)
