# FlipScore · 翻个谱

> 一个为「翻谱」这件事做的 Android 读谱 App：横屏双页、轻划翻页、眨眼/扭头翻页、外文术语中文标注；默认本地使用，云同步可选。

[![Platform](https://img.shields.io/badge/platform-Android-3DDC84?logo=android&logoColor=white)](#)
[![Kotlin](https://img.shields.io/badge/Kotlin-2.x-7F52FF?logo=kotlin&logoColor=white)](#)
[![License](https://img.shields.io/badge/license-MIT-0A84FF)](#许可)
[![Local-first](https://img.shields.io/badge/data-local--first-34C759)](#隐私)

> **最新 GitHub Release：v5.3.1**（versionCode 250，账号中心 / 邮箱登录）。从 5.3.1 起，应用内检查更新走官网 flipscore.cn（国内服务器）；GitHub 仅用于旧版（≤5.3.0）升级到 5.3.1，后续版本不再上传 GitHub。账号与云同步服务使用阿里云服务器；仓库 `main` 的源码基线仍为 5.2.0。

---

## 这是什么

弹琴、排练的时候翻谱总是手忙脚乱：PDF 在平板里要一页页划、外文术语看不懂、想翻页还得腾出手。

**FlipScore（翻个谱）** 把「读谱」这件事重新做了一遍：

- **横屏一次看两页，一次翻两页**；竖屏自动退成单页；
- **轻微横向一划就立即切到下一页**，不用划到底、也不用等抬手；
- **眨眼、扭头就能翻页**，手不用离开琴键；
- 谱面上的 `Adagio`、`渐强`、`♩=46` 旁边直接标中文；
- 节拍器就在谱面上，点速度术语就能设定；
- 不登录也能本地使用；云同步是可选功能，登录并使用云同步后，数据会通过 HTTPS 上传至阿里云服务器上的云同步服务。

![阅读器](docs/images/reader-landscape.png)

## 功能

> 下表对应仓库 `main` 的 5.2.0 源码基线；最新 Release 5.3.1 的账号中心、邮箱 + 密码登录、绑定邮箱等见 Release 说明（5.3.1 已移除用户侧 NAS/WebDAV 双向同步）。

| | 功能 | 说明 |
|---|---|---|
| 📖 | **双页 / 单页** | 横屏双页跨页对齐，竖屏单页；缩放作用于整张跨页 |
| 👆 | **轻划翻页** | 轻微横向滑动立即切到下一页，不用划到底、不用等抬手 |
| 😉 | **眨眼翻页** | MediaPipe FaceLandmarker 识别单眼闭合，带校准与灵敏度 |
| 🙃 | **扭头翻页** | 头部转动触发，带校准、阈值按个人实测写入 |
| 🔤 | **术语翻译** | 约 300 条乐谱术语；文字层 + 本地 OCR 双通路；标题/歌词不误标 |
| 🎵 | **节拍器** | WebAudio 提前排程，重音分 2/3/4/6 拍；点速度术语即可设定 |
| 📥 | **导入** | 多选 PDF、图片、ZIP（自动解包导入里面的 PDF）、整库备份 |
| 🌐 | **外部打开** | 文件管理器里「用翻个谱打开」= 导入并打开 |
| 🗂️ | **NAS 双向同步** | 通过 WebDAV 与你的 NAS / 坚果云 / Alist 双向同步：新的拉下来，本地新谱传回去；同步在后台进行，进度页可随时收起（[说明](docs/nas-sync.md)） |
| 🖼️ | **自适应视图** | 网格列数按屏幕自动定：手机/折叠外屏 2（横屏 3），折叠内屏 3/4，平板 4/5；列表固定两列 |
| 🎚️ | **页码滑条** | 拖动底部胶囊快速跳页：白点与进度条 1:1 跟手，缩略图带同步预览，松手落到对应页 |
| ⬆️ | **应用内更新** | 5.3.1 起走官网 flipscore.cn；旧版（≤5.3.0）通过 GitHub Releases 升级到 5.3.1 |
| 🎨 | **全场景动画** | 开谱/切页/侧栏/各级页面/弹窗/菜单/工具栏/选项滑块全部连续过渡，统一非线性缓动 |
| 🔒 | **本地优先** | 相机与 OCR 在本机处理；云同步可选，主动登录并使用云同步后上传至阿里云服务器上的云同步服务 |

## 全场景动画

这不是「只有开合才动一下」的应用——几乎每个场景都有连续、统一的动画：

- **打开曲谱**：缩略图非线性放大进入阅读器；关闭时收回原缩略图；
- **侧边栏进入设置**：黑色遮罩扩展的同时标题文字长大飞入，遮罩铺满屏幕后才切换页面；
- **各级页面**：设置子页、重复曲谱检测、识别校准等统一从右侧切入、向右切回；
- **弹窗与菜单**：从所点的图标位置弹出，关闭时缩回同一个图标；设置内弹层为底部切入/切出；
- **工具栏与底栏**：上下滑入滑出，不打断读谱；
- **选项切换**：主题、默认视图、识别方式的浅色滑块跟手滑动；
- **细节过渡**：翻译标签、同步进度、书签条、笔记栏都有淡入淡出或位移过渡；
- 所有动画统一使用**非线性缓动（慢-快-慢）**，不是生硬的线性切换。

![术语翻译](docs/images/reader-terms.png)

![书库](docs/images/library.png)

## 安装

1. 从 [Releases](https://github.com/Yubenyuart/Flipscore/releases) 下载最新的 `FlipScore-*.apk`；
2. 允许「安装未知来源应用」，安装即可。

> 要求 Android 7.0（API 24）及以上（以最新 Release 5.3.1 为准）。相机权限只在开启眨眼/扭头翻页时才会用到。
>
> 本仓库源码基线：**5.2.0**（versionCode 245）；最新 GitHub Release 见页首。

## 自己编译

```bash
# 1. 环境：JDK 17、Android SDK 35
# 2. 把网页层同步进 assets（改过 app.js/style.css/index.html 之后必须做）
cp score-viewer/{app.js,index.html,style.css,sw.js,THIRD_PARTY_NOTICES.txt} \
   score-viewer-android/app/src/main/assets/

# 3. 构建
cd score-viewer-android
./gradlew assembleRelease
# 产物：app/build/outputs/apk/release/app-release.apk
```

工程结构：

```
score-viewer/            # 网页层（vanilla JS，无框架）
  app.js                 # 阅读器、术语、导入、同步、动画
  index.html / style.css # 界面
  vendor/pdf.min.js      # PDF.js
score-viewer-android/    # Kotlin 外壳
  MainActivity.kt        # WebView + JS 桥（OCR / 相机 / 分享 / 眨眼引擎）
  BlinkEngine.kt         # MediaPipe 眨眼与头部姿态
docs/                    # 文档（NAS 同步说明等）
tools/                   # 术语识别离线回归脚本
```

## 技术要点

- **外壳**：Kotlin Activity + 全屏 WebView，JS 桥 `ScoreStand`；
- **PDF**：PDF.js 渲染，IndexedDB 存原始字节与笔记；
- **OCR**：ML Kit 中文识别，分块 2 张渲染图，本地完成；
- **人脸**：MediaPipe Face Landmarker（blendshape），眨眼/扭头共用一套引擎；
- **节拍器**：WebAudio 25ms 前瞻排程，避免 WebView 定时器抖动；
- **术语**：文字层 + OCR 双通路，谱表检测区分歌词区，多个过滤器防误报。

## 隐私

> 以下为仓库 5.2.0 源码基线的说明；5.3.1 的隐私政策以应用内与官网页面为准。

- 不登录也能本地使用；没有统计 SDK；
- 相机画面只在内存中逐帧分析，不录制、不保存、不上传；
- 曲谱、笔记与设置默认保存在设备本地；只有你主动登录并使用云同步时，才会通过 HTTPS 上传至阿里云服务器上的云同步服务，并同步到你的云端账号空间；
- NAS 同步是你主动填地址后直连你自己的服务器；NAS 密码用 Android Keystore 加密保存，且已关闭系统备份，不会随备份外流；
- 「在线搜索曲谱（IMSLP）」只有你主动搜索时才把搜索文字发给 IMSLP；曲名中译会把曲名文字发给翻译服务 MyMemory，不发送曲谱文件、笔记或账号。

完整说明见应用内 **设置 → 隐私政策**。

## 许可

- 应用代码：[MIT](LICENSE)
- 第三方组件：PDF.js（Apache-2.0）、MediaPipe（Apache-2.0）、ML Kit（Google 服务条款）、
  CameraX / AndroidX（Apache-2.0），详见 [THIRD_PARTY_NOTICES.txt](score-viewer/THIRD_PARTY_NOTICES.txt)
- 联网服务：IMSLP（公有领域曲谱库）、MyMemory（曲名翻译）
- 字体：界面字体引用系统 MiSans（小米，免费商用），不打包字体文件

## 联系

问题 / 建议：欢迎开 Issue。邮箱：2050593416@qq.com
