# FlipScore iOS（原生外壳）

复用 `score-viewer/` 网页层，原生壳用 SwiftUI + WKWebView。

## 构建（云端）

GitHub Actions 的 macOS runner 会：

1. `ios/sync-web.sh` 把网页层拷进 `FlipScore/Resources/Web`；
2. `xcodegen generate` 生成工程；
3. `xcodebuild` 输出未签名 `.app`，打包为 `FlipScore-unsigned.ipa`（Artifact）。

## 安装到 iPhone / iPad

1. Windows 装 Apple Devices（或 iTunes）+ [Sideloadly](https://sideloadly.io/)；
2. 下载 Artifact 里的 `FlipScore-unsigned.ipa`；
3. Sideloadly 里登录自己的 Apple ID，勾选该 IPA，连接设备，点 Start；
4. 首次安装后在 设置 → 通用 → VPN与设备管理 里信任自己的开发者证书；
5. 免费 Apple ID 证书 **7 天**过期，到期前用 Sideloadly 重签一次（数据保留）。

> 只签我们自己的包；不要使用网上的"已签名 IPA"或共享证书。

## 阶段计划

- **v0.1**：壳 + 网页加载 + 文件导入（先能看谱）
- **v0.2**：NAS 同步（URLSession + 异步桥）
- **v0.3**：眨眼/扭头翻页（AVFoundation + Vision/MediaPipe）
- **v0.4**：IMSLP 在线搜谱（异步 httpGet + 内置浏览器）
- **v0.5**：分享/导出、Keychain 密码、iPad 安全区与手势
