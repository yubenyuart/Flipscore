package app.flipscore.reader

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.util.Size
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Button
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import org.json.JSONArray
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlin.math.hypot
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

class MainActivity : Activity(), LifecycleOwner {

    /* CameraX 要求 LifecycleOwner；这个 Activity 直接继承 Activity，
       所以自己拿一个最小的 LifecycleRegistry 顶上（只用于相机绑定/解绑） */
    private val lifecycleRegistry = LifecycleRegistry(this)
    override val lifecycle: Lifecycle get() = lifecycleRegistry

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    /** 阅读器里（且没写字、没弹层）时接管音量键翻页；其余时候放行给系统调音量 */
    private var readerActive = false
    /* 外接踏板/键盘：节流用，以及「第一次收到」时的提示 */
    private var lastPedalAt = 0L
    /** 音量键是否用来翻页（默认关：留着调音量/节拍器音量） */
    private var volumeTurn = false


    private fun loadVolumeTurn() {
        volumeTurn = getSharedPreferences("wink_cal", MODE_PRIVATE).getBoolean("volTurn", false)
    }
    private var pedalSeen = false

    /* ---- 眨眼翻页 ---- */
    /* 翻页识别有两种：单眼眨（MediaPipe，默认）/ 扭头（ML Kit 头部角度）。
       网页用 setWinkMode 切换，两个都保留。 */
    private var winkMode = "blink"
    private var blinkSensitivity = 0.35f
    private var blinkHoldMs = 130L
    private var blinkEngine: BlinkEngine? = null
    private var calView: View? = null
    private var calTitle: TextView? = null
    private var calSub: TextView? = null
    private var calBar: ProgressBar? = null
    private var calGo: Button? = null
    private var calStatus: TextView? = null
    private var calPreview: androidx.camera.view.PreviewView? = null
    /* 应用内当前的浅色/深色（不是系统）：由网页 applyTheme 通过桥同步过来 */
    private var appLight = false
    /* 全屏深色界面（校准 / 内置浏览器）期间强制深色系统栏，避免浅色状态栏压在黑底上 */
    private var darkBarsOverride = false
    /** 阅读器角落那个「只画线条」的人脸小窗（长按眼睛图标开关） */
    private var meshPanel: FrameLayout? = null
    private var meshView: FaceMeshView? = null
    private var calGuide: CalGuideView? = null
    private lateinit var previewPark: FrameLayout   // 不校准时预览藏在这里（保持 surface 活着）
    private var pendingCal = false      // 等用户授权后自动进校准
    /** 校准请求：引擎是异步创建的，第一次进入时引擎还不存在，
        必须等 startWink 的监听器里引擎就绪之后再推进阶段，否则页面会卡死在"启动中"。 */
    private var calRequested = false
    private var diagSens = 0.35f
    private var diagBiasL = 1f
    private var diagBiasR = 1f

    /* 「用翻个谱打开」：系统把 PDF 递过来，页面加载完再分块送进 WebView */
    private var webReady = false
    private var pendingExternal: Triple<String, String, ByteArray>? = null

    private var winkWanted = false       // 网页说「现在要眨眼翻页」
    private var winkRunning = false      // 相机真的在跑
    private var winkSwap = false         // 左右眼对调（相机镜像/个人习惯）
    /** 校准模式：true 时只上报「哪只眼眨了一下」，不翻页、不做左右翻转 */
    private var winkCalibrating = false
    /** 灵敏度 1~5，1 最稳（要甩得很狠才翻），5 最灵敏 */
    private var sensLevel = 2
    private var winkProvider: ProcessCameraProvider? = null
    /* 戴镜模式：镜片反光多时降低曝光、修补高光，并让引擎把虹膜视线降权 */
    private var glassesMode = false
    private var glassesFrames = 0
    private var winkCamera: androidx.camera.core.Camera? = null

    /** 戴镜时把曝光压一点，从源头少爆掉一些；退出戴镜恢复自动 */
    private fun applyExposure() {
        val cam = winkCamera ?: return
        try {
            val st = cam.cameraInfo.exposureState
            if (!st.isExposureCompensationSupported) return
            val r = st.exposureCompensationRange
            var target = 0
            if (glassesMode) {
                target = if (r.contains(-1)) -1 else r.lower
            }
            cam.cameraControl.setExposureCompensationIndex(target)
        } catch (e: Throwable) {}
    }

    /** 留住分析用例：旋屏后要更新 targetRotation，否则帧的旋转角按旧方向算，
        人脸在画面里是歪的、关键点全乱（平板竖放不眨眼的根因之一） */
    private var winkAnalysis: ImageAnalysis? = null
    private var winkExecutor: ExecutorService? = null
    /** 扭头模式用的 ML Kit 人脸检测器（4.68 原方案） */
    private var winkDetector: com.google.mlkit.vision.face.FaceDetector? = null

    /** 设备屏幕圆角（CSS px 的左上右下两角），底栏据此内缩避开弧线；iOS 之外只有 12+ 拿得到 */
    private var cornerCache = "0,0"

    companion object {
        private const val REQUEST_FILE = 1001
        private const val REQUEST_CAMERA = 1002
        /* 眼部区域高光占比：超过 3% 认为有镜片反光，低于 1.2% 退出戴镜模式 */
        private const val GLARE_ON = 0.030f
        private const val GLARE_OFF = 0.012f
    }

    private var pendingUpdateAction: String? = null
    private var pendingSyncCancel = false

    private fun readUpdateAction(intent: Intent?): String? {
        if (intent == null) return null
        return when {
            intent.getBooleanExtra("retry_update", false) -> "retry"
            intent.getBooleanExtra("open_about", false) -> "about"
            else -> null
        }
    }

    private fun runUpdateAction(action: String) {
        val js = if (action == "retry") {
            "window.__updateRetry && window.__updateRetry()"
        } else {
            "window.__openAbout && window.__openAbout()"
        }
        if (!::webView.isInitialized) return
        webView.post { try { webView.evaluateJavascript(js, null) } catch (e: Throwable) {} }
    }

    private fun readSyncCancel(intent: Intent?): Boolean {
        return intent != null && intent.getBooleanExtra("cancel_sync", false)
    }

    private fun runSyncCancel() {
        if (!::webView.isInitialized) return
        webView.post { try { webView.evaluateJavascript("window.__cancelSync && window.__cancelSync()", null) } catch (e: Throwable) {} }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyWindowBackground()
        setContentView(R.layout.activity_main)
        try { androidx.core.view.WindowCompat.setDecorFitsSystemWindows(window, false) } catch (e: Throwable) {}
        appLight = !isSystemDark()
        loadHeadCal()
        loadVolumeTurn()
        webView = findViewById(R.id.webview)

        /* 4.68 原样：预览容器**是全屏**的（垫在 WebView 底下），
           校准预览直接用它，不靠搬来搬去改尺寸 */
        previewPark = FrameLayout(this).apply {
            addView(androidx.camera.view.PreviewView(this@MainActivity).apply {
                implementationMode = androidx.camera.view.PreviewView.ImplementationMode.COMPATIBLE
                scaleType = androidx.camera.view.PreviewView.ScaleType.FILL_CENTER
                calPreview = this
            }, FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        }
        (findViewById<ViewGroup>(android.R.id.content)).addView(previewPark, 0,
            FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = true
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_NO_CACHE
            /* 4.68 原样：明暗由页面自己按 sysdark 处理，禁止 WebView 强制暗化。
               33+ 用 WebSettings 的官方开关；29~32 用 View 的 forceDark
               （4.68 的 dex 里这里是 settings.setForceDark，jadx 把接收者推断错了，
               而 WebSettings 并没有这个方法，故按等价语义写） */
            if (Build.VERSION.SDK_INT >= 33) {
                setAlgorithmicDarkeningAllowed(false)
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                /* 29~32 的 View#setForceDark 在 compileSdk 35 里已不可见，反射调用；
                   4.68 的 dex 里传的就是 0（AUTO），这里保持一致 */
                try {
                    View::class.java.getMethod("setForceDark", Int::class.javaPrimitiveType)
                        .invoke(webView, 0)
                } catch (_: Throwable) {}
            }
        }
        /* 4.68 原样：窗口背景、WebView 背景、状态栏、导航栏四处同色 */
        applyWindowBackground()
        /* 关掉长按：WebView 默认长按会弹文字选中/上下文菜单，读谱时很碍事 */
        webView.isLongClickable = false
        webView.setOnLongClickListener { true }

        webView.webViewClient = object : WebViewClient() {
            /* 页面里的 http(s) 链接（比如 NAS 说明文档）交给系统浏览器打开 */
            override fun shouldOverrideUrlLoading(view: WebView?, request: android.webkit.WebResourceRequest?): Boolean {
                val u = request?.url?.toString() ?: return false
                if (u.startsWith("http://") || u.startsWith("https://")) {
                    return try {
                        startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(u)))
                        true
                    } catch (e: Throwable) { false }
                }
                return false
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                webReady = true
                flushPendingExternal()
                pendingUpdateAction?.let { act -> pendingUpdateAction = null; runUpdateAction(act) }
                if (pendingSyncCancel) { pendingSyncCancel = false; runSyncCancel() }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            /* 页面里的 JS 报错/console 走这里 —— 排查"某块界面不干活"时，
               logcat -s WebChrome 能直接看到文件:行号，比盲猜快得多 */
            override fun onConsoleMessage(m: android.webkit.ConsoleMessage?): Boolean {
                if (m != null) {
                    val lvl = if (m.messageLevel() == android.webkit.ConsoleMessage.MessageLevel.ERROR) "E" else "D"
                    android.util.Log.println(
                        if (lvl == "E") android.util.Log.ERROR else android.util.Log.DEBUG,
                        "WebChrome", "${m.message()} @${m.sourceId()}:${m.lineNumber()}"
                    )
                }
                return true
            }

            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                params: android.webkit.WebChromeClient.FileChooserParams?
            ): Boolean {
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback
                return try {
                    /* 4.68 原实现：显式允许一次选多个文件，标题「选择曲谱」 */
                    val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                        type = "*/*"
                        addCategory(Intent.CATEGORY_OPENABLE)
                        putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    }
                    startActivityForResult(Intent.createChooser(intent, "选择曲谱"), REQUEST_FILE)
                    true
                } catch (e: Exception) {
                    filePathCallback = null
                    false
                }
            }
        }

        /* 人脸线条小窗：不显示摄像头画面，只把关键点连成轮廓。
           默认隐藏，长按工具栏的眼睛图标调出来，用来看「什么时候识别错了」 */
        meshPanel = FrameLayout(this).apply {
            background = GradientDrawable().apply {
                cornerRadius = dp(14f).toFloat()
                setColor(0xB3101014.toInt())
                setStroke(dp(1f).toInt(), 0x33FFFFFF)
            }
            visibility = View.GONE
            addView(FaceMeshView(this@MainActivity).also { meshView = it },
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
        }
        (findViewById<ViewGroup>(android.R.id.content)).addView(meshPanel,
            FrameLayout.LayoutParams(dp(126f), dp(98f), android.view.Gravity.BOTTOM or android.view.Gravity.START).apply {
                leftMargin = dp(12f)
                bottomMargin = dp(100f)
            })

        try {
            window.decorView.setOnApplyWindowInsetsListener { v, insets ->
                if (Build.VERSION.SDK_INT >= 30) {
                    val d = resources.displayMetrics.density.coerceAtLeast(1f)
                    val top = insets.getInsets(WindowInsets.Type.statusBars()).top / d
                    val nav = insets.getInsets(WindowInsets.Type.navigationBars()).bottom / d
                    var gesture = false
                    try {
                        gesture = android.provider.Settings.Secure.getInt(
                            contentResolver, "navigation_mode", 0
                        ) == 2
                    } catch (e: Throwable) {}
                    if (::webView.isInitialized) {
                        webView.post {
                            try {
                                webView.evaluateJavascript(
                                    "window.__setAndroidInsets && window.__setAndroidInsets(" +
                                        top + "," + nav + "," + (if (gesture) "true" else "false") + ")",
                                    null
                                )
                            } catch (e: Throwable) {}
                        }
                    }
                }
                insets
            }
        } catch (e: Throwable) {}
        try { webView.clearCache(true) } catch (e: Throwable) {}
        webView.addJavascriptInterface(ShareBridge(), "ScoreStand")
        webView.loadUrl("file:///android_asset/index.html?sysdark=" + (if (isSystemDark()) "1" else "0") + "&v=202612120k")
        handleExternalIntent(intent)
        pendingUpdateAction = readUpdateAction(intent)
        pendingSyncCancel = readSyncCancel(intent)
        hideSystemUI()
        lifecycleRegistry.currentState = Lifecycle.State.CREATED
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleExternalIntent(intent)
        val action = readUpdateAction(intent)
        if (action != null) {
            if (webReady) runUpdateAction(action) else pendingUpdateAction = action
        }
        if (readSyncCancel(intent)) {
            if (webReady) runSyncCancel() else pendingSyncCancel = true
        }
    }


    /** 其它应用 / 文件管理器把 PDF 递进来（ACTION_VIEW 或 ACTION_SEND） */
    private fun handleExternalIntent(intent: Intent?) {
        if (intent == null) return
        android.util.Log.i("ScoreStand", "external intent: action=" + intent.action + " data=" + intent.data + " type=" + intent.type)
        val uri: android.net.Uri = when (intent.action) {
            Intent.ACTION_VIEW -> intent.data
            Intent.ACTION_SEND -> {
                @Suppress("DEPRECATION")
                intent.getParcelableExtra(Intent.EXTRA_STREAM) as? android.net.Uri
            }
            else -> null
        } ?: return
        val mime = intent.type ?: contentResolver.getType(uri) ?: "application/pdf"
        if (mime != "application/pdf") {
            android.widget.Toast.makeText(this, "目前只支持用「翻个谱」打开 PDF",
                android.widget.Toast.LENGTH_SHORT).show()
            return
        }
        var name = uri.lastPathSegment?.substringAfterLast('/') ?: "外部曲谱.pdf"
        try {
            contentResolver.query(uri, null, null, null, null)?.use { c ->
                val i = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
                if (i >= 0 && c.moveToFirst()) c.getString(i)?.let { if (it.isNotBlank()) name = it }
            }
        } catch (_: Throwable) {}
        try {
            val input = if (uri.scheme == "file") java.io.File(uri.path!!).inputStream()
                        else contentResolver.openInputStream(uri)
            val bytes = input?.use { it.readBytes() } ?: return
            if (bytes.size > 80 * 1024 * 1024) {
                android.widget.Toast.makeText(this, "文件超过 80MB，请从应用内导入",
                    android.widget.Toast.LENGTH_LONG).show()
                return
            }
            if (!name.lowercase().endsWith(".pdf")) name += ".pdf"
            pendingExternal = Triple(name, mime, bytes)
            android.util.Log.i("ScoreStand", "external read ok: " + name + " " + bytes.size)
            flushPendingExternal()
        } catch (e: Throwable) {
            android.util.Log.w("ScoreStand", "读取外部文件失败", e)
        }
    }

    /** 页面就绪后分块送进 WebView —— 一次性传几十 MB 的 base64 会爆内存 */
    private fun flushPendingExternal() {
        val p = pendingExternal ?: return
        if (!webReady || !::webView.isInitialized) return
        pendingExternal = null
        val b64 = android.util.Base64.encodeToString(p.third, android.util.Base64.NO_WRAP)
        val id = "ext" + System.currentTimeMillis()
        val chunk = 400_000
        val total = (b64.length + chunk - 1) / chunk
        android.util.Log.i("ScoreStand", "flush external: bytes=" + p.third.size + " chunks=" + total)
        webView.post {
            webView.evaluateJavascript(
                "window.__extBegin(" + org.json.JSONObject.quote(id) + "," +
                    org.json.JSONObject.quote(p.first) + "," +
                    org.json.JSONObject.quote(p.second) + "," + total + ")", null)
            var off = 0
            var idx = 0
            while (off < b64.length) {
                val end = minOf(off + chunk, b64.length)
                webView.evaluateJavascript(
                    "window.__extChunk(" + org.json.JSONObject.quote(id) + "," + idx + "," +
                        org.json.JSONObject.quote(b64.substring(off, end)) + ")", null)
                off = end
                idx++
            }
            webView.evaluateJavascript("window.__extEnd(" + org.json.JSONObject.quote(id) + ")", null)
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQUEST_FILE) return
        val cb = filePathCallback
        filePathCallback = null
        if (cb == null) return
        if (resultCode != RESULT_OK || data == null) { cb.onReceiveValue(null); return }
        /* 允许了多选（EXTRA_ALLOW_MULTIPLE），系统就把结果放在 clipData 里，
           data.data 是 null。只读 data.data 的话 WebView 会当成「没选文件」，
           表现就是点了「导入 PDF」、选完文件却毫无反应。 */
        val uris = ArrayList<Uri>()
        val clip = data.clipData
        if (clip != null) {
            for (i in 0 until clip.itemCount) {
                clip.getItemAt(i)?.uri?.let { uris.add(it) }
            }
        }
        if (uris.isEmpty()) data.data?.let { uris.add(it) }
        cb.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        /* Android 13+ 通知权限：被拒绝时告诉页面，给出「去开启」入口 */
        if (requestCode == 5204) {
            val ok = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
            if (!ok && ::webView.isInitialized) {
                webView.post {
                    try { webView.evaluateJavascript("window.__notifDenied && window.__notifDenied()", null) } catch (e: Throwable) {}
                }
            }
            return
        }
        if (requestCode != REQUEST_CAMERA) return
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        if (granted && (winkWanted || pendingCal)) {
            winkWanted = true
            startWink()
            notifyWinkState(if (winkRunning) "on" else "error")
            if (pendingCal) { pendingCal = false; showCalibration() }
        } else if (!granted) {
            winkWanted = false
            notifyWinkState("denied")
        }
    }

    override fun onStart() {
        super.onStart()
        lifecycleRegistry.currentState = Lifecycle.State.STARTED
    }

    override fun onResume() {
        super.onResume()
        lifecycleRegistry.currentState = Lifecycle.State.RESUMED
        applyWindowBackground()
        if (::webView.isInitialized) webView.post { refreshCorners() }
        if (::webView.isInitialized) {
            val arg = if (isSystemDark()) "true" else "false"
            webView.evaluateJavascript("window.__setSystemDark && window.__setSystemDark($arg)", null)
            val uri = pendingUpdateUri
            if (uri != null) {
                webView.evaluateJavascript(
                    "window.__updateInstallPrompt && window.__updateInstallPrompt(" + org.json.JSONObject.quote(uri) + ")",
                    null
                )
            }
        }
    }

    override fun onPause() {
        super.onPause()
        lifecycleRegistry.currentState = Lifecycle.State.STARTED
        readerActive = false
    }

    override fun onStop() {
        super.onStop()
        lifecycleRegistry.currentState = Lifecycle.State.CREATED
    }

    override fun onDestroy() {
        super.onDestroy()
        stopWink()
        try { winkExecutor?.shutdown() } catch (e: Exception) {}
        lifecycleRegistry.currentState = Lifecycle.State.DESTROYED
    }

    /** 读一次屏幕圆角半径并缓存，再顺手推给页面（页面已加载时立即生效） */
    private fun refreshCorners() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
        try {
            val insets = window.decorView.rootWindowInsets ?: return
            val bl = insets.getRoundedCorner(android.view.RoundedCorner.POSITION_BOTTOM_LEFT)?.radius ?: 0
            val br = insets.getRoundedCorner(android.view.RoundedCorner.POSITION_BOTTOM_RIGHT)?.radius ?: 0
            val d = resources.displayMetrics.density.coerceAtLeast(1f)
            /* radius 是物理像素，页面用的是 CSS 像素。底栏只需要避开弧线那一小段，
               取六成足够；上限 40 免得圆角特别大的机器把内容挤太进 */
            val l = (bl / d * 0.6f).toInt().coerceIn(0, 40)
            val r = (br / d * 0.6f).toInt().coerceIn(0, 40)
            cornerCache = "$l,$r"
            if (::webView.isInitialized) {
                webView.post {
                    try {
                        webView.evaluateJavascript("window.__setCorners && window.__setCorners($l,$r)", null)
                    } catch (e: Throwable) {}
                }
            }
        } catch (e: Throwable) {}
    }

    private fun effectiveLight(): Boolean = appLight && !darkBarsOverride

    private fun syncBarsAppearance() {
        applyWindowBackground()
        applyBarsMode(barsMode)
    }

    private fun isSystemDark(): Boolean {
        val mode = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        return mode == Configuration.UI_MODE_NIGHT_YES
    }

    private fun applyWindowBackground() {
        /* 4.68 原样：深色 #000000 / 浅色 #F2F2F7，window / WebView / 状态栏 / 导航栏四处同色 */
        val c = if (effectiveLight()) 0xFFF2F2F7.toInt() else 0xFF000000.toInt()
        window.setBackgroundDrawable(ColorDrawable(c))
        if (::webView.isInitialized) webView.setBackgroundColor(c)
        window.statusBarColor = c
        window.navigationBarColor = c
    }

    /* 4.68 有这个方法；重建版漏掉了 —— 旋屏/折叠屏切换后窗口底色和页面明暗就不跟着变了 */
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        applyWindowBackground()
        /* 相机分析流跟着屏幕转：不更新的话 rotationDegrees 还是旧方向的，
           竖过来以后人脸在帧里就是歪的（平板摄像头在长边中间尤其明显） */
        try { winkAnalysis?.targetRotation = displayRotation() } catch (e: Throwable) {}
        try { blinkEngine?.setOrientation(displayRotation() / 90) } catch (e: Throwable) {}
        webView.post { refreshCorners() }
        if (::webView.isInitialized) {
            val arg = if (isSystemDark()) "true" else "false"
            webView.evaluateJavascript("window.__setSystemDark && window.__setSystemDark($arg)", null)
        }
    }

    /** 网页里的「分享」通过这个桥落到系统分享面板 */
    inner class ShareBridge {
        /* 网页切深浅色时同步过来：状态栏图标和窗口底色跟着换，避免浅色下通知栏看不见 */
        @android.webkit.JavascriptInterface
        fun setUiTheme(light: Boolean) {
            runOnUiThread {
                appLight = light
                applyWindowBackground()
                applyBarsMode(barsMode)
            }
        }

        /* ---- 端上文字识别（给扫描件判语言用）----
           扫描版 PDF 没有文本层，pdf.js 抽不出字。网页把第一页上半部分
           栅格化成 JPEG 传过来，这里用 ML Kit 离线认一遍，把纯文本回给网页，
           语言判别仍然在 JS 里做（同一套词表，电子版/扫描版走同一条逻辑）。
           Chinese 模型同时认汉字和拉丁字母，所以中/英/意/德/法一本就够；
           韩文、日文要靠各自的模型，这里不做，认不出的归「未识别」。 */
        private var ocrClient: TextRecognizer? = null

        @JavascriptInterface
        fun ocrImage(base64: String, reqId: String) {
            thread {
                val bmp = try {
                    val bytes = Base64.decode(base64, Base64.DEFAULT)
                    BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                } catch (e: Exception) {
                    null
                }
                if (bmp == null) { ocrReply(reqId, ""); return@thread }
                val client = ocrClient ?: TextRecognition
                    .getClient(ChineseTextRecognizerOptions.Builder().build())
                    .also { ocrClient = it }
                try {
                    client.process(InputImage.fromBitmap(bmp, 0))
                        .addOnSuccessListener { r ->
                            // 回「行 + 行高」而不只是整段文字：网页那边靠字号挑标题
                            val lines = JSONArray()
                            for (block in r.textBlocks) {
                                for (line in block.lines) {
                                    lines.put(
                                        JSONObject()
                                            .put("t", line.text)
                                            .put("h", line.boundingBox?.height() ?: 0)
                                    )
                                }
                            }
                            ocrReply(reqId, JSONObject().put("lines", lines).toString())
                            bmp.recycle()
                        }
                        .addOnFailureListener { ocrReply(reqId, ""); bmp.recycle() }
                } catch (e: Exception) {
                    ocrReply(reqId, "")
                    bmp.recycle()
                }
            }
        }

        private fun ocrReply(reqId: String, text: String) {
            val js = "window.__ocrResult && window.__ocrResult(" +
                JSONObject.quote(reqId) + "," + JSONObject.quote(text) + ")"
            webView.post { webView.evaluateJavascript(js, null) }
        }

        @JavascriptInterface
        fun shareFile(base64: String, fileName: String, mime: String): Boolean {
            return try {
                val dir = File(cacheDir, "share")
                if (!dir.exists()) dir.mkdirs()
                val safe = fileName.replace(Regex("[\\\\/:*?\"<>|]"), "_").take(90)
                val file = File(dir, if (safe.isBlank()) "score" else safe)
                file.writeBytes(Base64.decode(base64, Base64.DEFAULT))
                val uri = FileProvider.getUriForFile(
                    this@MainActivity,
                    "$packageName.fileprovider",
                    file
                )
                val send = Intent(Intent.ACTION_SEND).apply {
                    type = mime
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(Intent.createChooser(send, "分享曲谱"))
                true
            } catch (e: Exception) {
                false
            }
        }

        /** 网页告诉我们：现在按音量键该翻页还是该调音量 */
        @JavascriptInterface
        fun setReaderActive(on: Boolean) {
            readerActive = on
        }

        /** 开/关自动翻页；返回相机是否真的起来了（没权限时返回 false，随后会走权限申请） */
        @JavascriptInterface
        fun setWink(on: Boolean): Boolean {
            winkWanted = on
            if (!on) { stopWink(); return true }
            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this@MainActivity, arrayOf(Manifest.permission.CAMERA), REQUEST_CAMERA)
                return false
            }
            try {
                if (winkRunning) stopWink()
                startWink()
            } catch (e: Throwable) {
                android.util.Log.w("WinkEng", "setWinkCalibrate failed", e)
                runOnUiThread { android.widget.Toast.makeText(this@MainActivity, "校准启动失败：" + e.message, android.widget.Toast.LENGTH_LONG).show() }
            }
            return winkRunning
        }

        @JavascriptInterface
        fun setWinkSwap(swap: Boolean) {
            winkSwap = swap
            blinkEngine?.swap = swap
        }

        /** "blink" = 单眼眨，"head" = 扭头 */

        /** 按需 OCR：网页把当前页渲染成 JPEG 传过来，这里识别并回传每个词的归一化坐标 */
        @JavascriptInterface
        fun ocrPage(dataUrl: String, token: String): Boolean {
            try {
                val raw = dataUrl.substringAfter(',', dataUrl)
                val bytes = android.util.Base64.decode(raw, android.util.Base64.DEFAULT)
                val bmp = android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return false
                val img = com.google.mlkit.vision.common.InputImage.fromBitmap(bmp, 0)
                val client = ocrClient ?: TextRecognition
                    .getClient(ChineseTextRecognizerOptions.Builder().build())
                    .also { ocrClient = it }
                client.process(img)
                    .addOnSuccessListener { res ->
                        val w = bmp.width.toFloat().coerceAtLeast(1f)
                        val h = bmp.height.toFloat().coerceAtLeast(1f)
                        val sb = StringBuilder("[")
                        for (blk in res.textBlocks) for (ln in blk.lines) for (el in ln.elements) {
                            val bb = el.boundingBox ?: continue
                            val t = el.text.replace("\\", "").replace("\"", "")
                            if (sb.length > 1) sb.append(',')
                            sb.append("{\"t\":\"").append(t).append("\",\"x\":")
                                .append(bb.left / w).append(",\"y\":").append(bb.top / h)
                                .append(",\"w\":").append(bb.width() / w).append(",\"h\":").append(bb.height() / h).append("}")
                        }
                        sb.append("]")
                        val payload = sb.toString()
                        webView.post {
                            webView.evaluateJavascript("window.__ocrDone && window.__ocrDone('" + token + "'," + payload + ")", null)
                        }
                    }
                return true
            } catch (e: Throwable) {
                return false
            }
        }

        @JavascriptInterface
        fun setVolumeTurn(on: Boolean): Boolean {
            volumeTurn = on
            getSharedPreferences("wink_cal", MODE_PRIVATE).edit().putBoolean("volTurn", on).apply()
            return true
        }

        @JavascriptInterface
        fun setWinkMode(mode: String) {
            val m = if (mode == "head") "head" else "blink"
            if (m == winkMode) return
            winkMode = m
            blinkEngine?.swap = winkSwap
            if (winkRunning) { stopWink(); startWink() }
        }

        /** 眨眼灵敏度：自动阈值的倍数（1.0 = 默认，<1 更灵敏，>1 更稳） */
        @JavascriptInterface
        fun setBlinkSensitivity(v: Float) {
            blinkSensitivity = v.coerceIn(0.6f, 1.5f)
            blinkEngine?.sensitivityScale = blinkSensitivity
        }

        /** 闭眼要保持多久才算一次有意眨眼 */
        @JavascriptInterface
        fun setBlinkHold(ms: Int) {
            blinkHoldMs = ms.coerceIn(70, 220).toLong()
            blinkEngine?.holdMs = blinkHoldMs
        }

        /** 打开 Face ID 式校准（定位 → 睁眼 → 闭眼 → 左 5 次 → 右 5 次），完成后回调 __blinkCalDone(th) */
        @JavascriptInterface
        fun calibrateBlink(): Boolean {
            winkWanted = true
            winkMode = "blink"
            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
                pendingCal = true
                ActivityCompat.requestPermissions(this@MainActivity, arrayOf(Manifest.permission.CAMERA), REQUEST_CAMERA)
                return false
            }
            try {
                if (winkRunning) stopWink()
                startWink()
                showCalibration()
            } catch (e: Throwable) {
                android.util.Log.w("WinkEng", "calibrateBlink failed", e)
                runOnUiThread { android.widget.Toast.makeText(this@MainActivity, "校准启动失败：" + e.message, android.widget.Toast.LENGTH_LONG).show() }
            }
            return true
        }

        /** 触发灵敏度 1~5：同时决定「要转多少度」「要甩多快」 */
        @JavascriptInterface
        fun setSensitivity(level: Int) {
            sensLevel = level.coerceIn(1, 5)
        }

        /** 校准：让相机跑起来，并把每次转头的原始方向报给网页（-1 朝画面左 / +1 朝画面右） */
        @JavascriptInterface
        fun setWinkCalibrate(on: Boolean): Boolean {
            winkCalibrating = on
            if (!on) {
                /* 网页那边的 5+5 甩头引导结束时调这里：把实测幅度落成阈值 */
                finishHeadCal()
                return true
            }
            headCalN = 0; headCalPeakYaw = 0f; headCalPeakSpeed = 0f
            winkWanted = true
            if (ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this@MainActivity, arrayOf(Manifest.permission.CAMERA), REQUEST_CAMERA)
                return false
            }
            startWink()
            return winkRunning
        }


        /** 眨眼引擎的诊断快照（一行 JSON，供网页导出日志用，不在客户端展示） */
        @JavascriptInterface
        fun getWinkDiag(): String {
            val e = blinkEngine
            val eng = if (e == null)
                "{\"sensitivity\":%.3f,\"biasL\":%.3f,\"biasR\":%.3f}"
                    .format(diagSens, diagBiasL, diagBiasR)
            else
                "{\"sensitivity\":%.3f,\"biasL\":%.3f,\"biasR\":%.3f,\"holdMs\":%d,\"calibrating\":%b,\"lastError\":\"%s\"}"
                    .format(e.sensitivity, e.biasL, e.biasR, e.holdMs, e.calibrating, e.lastError ?: "")
            return "{\"mode\":\"$winkMode\",\"winkRunning\":$winkRunning,\"engine\":$eng}"
        }

        /** 线条人脸小窗开关（长按工具栏眼睛图标） */
        @JavascriptInterface
        fun setMesh(on: Boolean) {
            runOnUiThread {
                meshPanel?.visibility = if (on) View.VISIBLE else View.GONE
                if (!on) meshView?.update(emptyList(), 640, 480)
            }
        }

        /** 底栏要按设备圆角内缩：页面初始化时问一次（返回 "左,右"，单位 CSS px） */
        @JavascriptInterface
        fun corners(): String = cornerCache

        @JavascriptInterface
        fun openUrl(url: String): Boolean {
            return try {
                val u = url.trim()
                if (!u.startsWith("https://") && !u.startsWith("http://")) return false
                startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(u)))
                true
            } catch (e: Throwable) { false }
        }


        /* ---------------- NAS 密码（Android Keystore 加密） ---------------- */
        @JavascriptInterface
        fun saveNasPassword(p: String): Boolean = saveNasPasswordEncrypted(p)

        @JavascriptInterface
        fun loadNasPassword(): String = loadNasPasswordEncrypted()

        @JavascriptInterface
        fun clearNasPassword(): Boolean {
            clearNasPasswordEncrypted()
            return true
        }


        /* ---------------- WebDAV（原生异步实现：网络在后台线程跑，不卡 JS/界面） ---------------- */
        @JavascriptInterface
        fun davRequest(kind: String, url: String, user: String, pass: String, name: String, b64: String): String {
            val id = java.util.UUID.randomUUID().toString()
            davExec.execute {
                var ok = true
                var err = ""
                try {
                    when (kind) {
                        "list" -> {
                            val r = davListJson(url, user, pass)
                            if (r.startsWith("ERROR:")) { ok = false; err = r.substring(6) } else davResults[id] = r
                        }
                        "test" -> {
                            val r = davTestNative(url, user, pass)
                            if (r != "OK") { ok = false; err = r } else davResults[id] = "OK"
                        }
                        "get" -> {
                            val r = davGetB64Native(url, user, pass)
                            if (r.startsWith("ERROR:")) { ok = false; err = r.substring(6) } else davResults[id] = r
                        }
                        "put" -> {
                            val r = davPutB64Native(url, user, pass, name, b64)
                            if (r != "OK") { ok = false; err = r.removePrefix("ERROR:") } else davResults[id] = "OK"
                        }
                        else -> { ok = false; err = "未知操作" }
                    }
                } catch (e: Throwable) {
                    ok = false
                    err = e.message ?: "连接失败"
                }
                val jsArg = org.json.JSONObject.quote(err)
                webView.post {
                    webView.evaluateJavascript(
                        "window.__davDone && window.__davDone(" + org.json.JSONObject.quote(id) + "," + ok + "," + jsArg + ")",
                        null
                    )
                }
            }
            return id
        }

        @JavascriptInterface
        fun davResult(id: String): String = davResults[id] ?: ""

        @JavascriptInterface
        fun davAbort() {
            try { davCurrentCall?.cancel() } catch (e: Throwable) {}
        }

        @JavascriptInterface
        fun davFree(id: String) {
            davResults.remove(id)
        }


        /* ---------------- 检查更新 / 下载 APK ---------------- */
        @JavascriptInterface
        fun checkUpdate(currentVersion: String): String {
            val id = java.util.UUID.randomUUID().toString()
            updateExec.execute {
                var ok = true
                var payload = ""
                var lastErr = ""
                val stamp = System.currentTimeMillis()
                for ((idx, mu0) in UPDATE_MANIFEST_URLS.withIndex()) {
                    try {
                        /* 加时间戳参数穿透镜像缓存 */
                        val mu = mu0 + (if (mu0.contains("?")) "&" else "?") + "t=" + stamp
                        val json = fetchJson(mu)
                        payload = parseManifest(json)
                        break
                    } catch (e: Throwable) {
                        lastErr = e.message ?: "检查更新失败"
                        android.util.Log.w("Update", "manifest source #$idx failed: $mu0", e)
                    }
                }
                /* 清单拿到的版本不比当前新时，再用 GitHub API 复核一次（防镜像缓存滞后漏更新） */
                if (payload.isNotBlank()) {
                    try {
                        val tag = org.json.JSONObject(payload).optString("tag", "")
                        if (cmpVersion(tag, currentVersion) <= 0) {
                            val apiPayload = parseLatestRelease(fetchJson(UPDATE_API + "?t=" + stamp))
                            val apiTag = org.json.JSONObject(apiPayload).optString("tag", "")
                            if (cmpVersion(apiTag, tag) > 0) payload = apiPayload
                        }
                    } catch (e: Throwable) {
                        android.util.Log.w("Update", "api verify skipped", e)
                    }
                }
                if (payload.isBlank()) {
                    /* 清单全挂，最后再试一次 GitHub API */
                    try {
                        payload = parseLatestRelease(fetchJson(UPDATE_API + "?t=" + stamp))
                    } catch (e: Throwable) {
                        ok = false
                        payload = lastErr.ifBlank { e.message ?: "检查更新失败" }
                    }
                }
                val js = "window.__updateChecked && window.__updateChecked(" +
                    org.json.JSONObject.quote(id) + "," + ok + "," + org.json.JSONObject.quote(payload) + ")"
                webView.post { webView.evaluateJavascript(js, null) }
            }
            return id
        }

        @JavascriptInterface
        fun downloadUpdate(urlsJson: String, fileName: String, sha256: String, expectedSize: Long): String {
            val id = java.util.UUID.randomUUID().toString()
            runOnUiThread { requestNotifPermissionOnce() }
            updateExec.execute {
                try {
                    runOnUiThread { updateDownloading = true; showProgressNotif(0) }
                    val candidates = ArrayList<String>()
                    try {
                        val arr = org.json.JSONArray(urlsJson)
                        for (i in 0 until arr.length()) arr.optString(i).takeIf { it.isNotBlank() }?.let { candidates.add(it) }
                    } catch (e: Throwable) {
                        if (urlsJson.isNotBlank()) candidates.add(urlsJson)
                    }
                    if (candidates.isEmpty()) throw RuntimeException("没有可用的下载地址")
                    var uri: android.net.Uri? = null
                    var lastErr = ""
                    for ((ci, src) in candidates.withIndex()) {
                        try {
                            android.util.Log.i("Update", "download source #" + ci + ": " + src)
                            uri = downloadApk(src, fileName, sha256, expectedSize) { pct ->
                                runOnUiThread { showProgressNotif(pct) }
                                val js = "window.__updateProgress && window.__updateProgress(" +
                                    org.json.JSONObject.quote(id) + "," + pct + ")"
                                webView.post { webView.evaluateJavascript(js, null) }
                            }
                            break
                        } catch (e: Throwable) {
                            lastErr = e.message ?: "下载失败"
                            android.util.Log.w("Update", "download source #" + ci + " failed", e)
                        }
                    }
                    if (uri == null) throw RuntimeException(lastErr.ifBlank { "下载失败" })
                    pendingUpdateUri = uri.toString()
                    runOnUiThread { showDoneNotif(uri.toString()); webView.postDelayed({ cancelProgressNotif() }, 400) }
                    val js = "window.__updateDone && window.__updateDone(" +
                        org.json.JSONObject.quote(id) + ",true," + org.json.JSONObject.quote(uri.toString()) + ")"
                    webView.post { webView.evaluateJavascript(js, null) }
                } catch (e: Throwable) {
                    android.util.Log.w("Update", "download failed", e)
                    val msg = e.message ?: "下载失败"
                    runOnUiThread { showFailNotif(msg); webView.postDelayed({ cancelProgressNotif() }, 400) }
                    val js = "window.__updateDone && window.__updateDone(" +
                        org.json.JSONObject.quote(id) + ",false," + org.json.JSONObject.quote(msg) + ")"
                    webView.post { webView.evaluateJavascript(js, null) }
                }
            }
            return id
        }

        @JavascriptInterface
        fun installUpdate(uriStr: String): Boolean {
            return try {
                val i = android.content.Intent(android.content.Intent.ACTION_VIEW).apply {
                    setDataAndType(android.net.Uri.parse(uriStr), "application/vnd.android.package-archive")
                    addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(i)
                true
            } catch (e: Throwable) {
                android.util.Log.w("Update", "install failed", e)
                false
            }
        }

        @JavascriptInterface
        fun setBarsMode(mode: String) {
            runOnUiThread { applyBarsMode(if (mode == "immersive") "immersive" else "normal") }
        }

        @JavascriptInterface
        fun httpGet(url: String): String {
            val id = java.util.UUID.randomUUID().toString()
            httpExec.execute {
                var ok = true
                var payload = ""
                try {
                    payload = httpGetText(url)
                } catch (e: Throwable) {
                    ok = false
                    payload = e.message ?: "网络请求失败"
                    android.util.Log.w("HttpGet", "failed: $url", e)
                }
                val js = "window.__httpDone && window.__httpDone(" +
                    org.json.JSONObject.quote(id) + "," + ok + "," + org.json.JSONObject.quote(payload) + ")"
                webView.post { try { webView.evaluateJavascript(js, null) } catch (e: Throwable) {} }
            }
            return id
        }

        @JavascriptInterface
        fun openBrowser(url: String) {
            runOnUiThread { showAppBrowser(url) }
        }

        @JavascriptInterface
        fun closeBrowser() {
            runOnUiThread { hideAppBrowser() }
        }

        @JavascriptInterface
        fun syncProgress(pct: Int, text: String) {
            runOnUiThread {
                requestNotifPermissionOnce()
                showSyncProgressNotif(pct, text)
            }
        }

        @JavascriptInterface
        fun syncProgressDone() {
            runOnUiThread { cancelSyncNotif() }
        }

        @JavascriptInterface
        fun notifPermissionState(): String {
            return if (notifAllowed()) "granted" else "denied"
        }

        @JavascriptInterface
        fun openNotifSettings(): Boolean {
            return try {
                val i = if (android.os.Build.VERSION.SDK_INT >= 26) {
                    android.content.Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
                        putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, packageName)
                    }
                } else {
                    android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                        data = android.net.Uri.parse("package:" + packageName)
                    }
                }
                i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(i)
                true
            } catch (e: Throwable) {
                android.util.Log.w("Update", "open notif settings failed", e)
                false
            }
        }

        @JavascriptInterface
        fun copyText(text: String): Boolean {
            return try {
                val cm = getSystemService(CLIPBOARD_SERVICE) as android.content.ClipboardManager
                cm.setPrimaryClip(android.content.ClipData.newPlainText("曲谱名称", text))
                true
            } catch (e: Exception) {
                false
            }
        }


    }

    /* ---------------- 眨眼翻页 ----------------
       CameraX 取前置摄像头，ML Kit 每帧给出左右眼各自的「睁开概率」。
       判据必须是「一眼闭 + 另一眼睁开」，双眼同闭是自然眨眼，直接忽略 ——
       人在看谱时平均几秒就眨一次，双眼采信的方案没法用。 */

    /* ---------------- 眨眼 / 扭头翻页（共用 MediaPipe 引擎） ---------------- */

    private fun onTrackDebug(y: Float, pitch: Float, roll: Float, reason: String) {
        if (!winkWanted) return
        val f = { v: Float -> String.format(java.util.Locale.US, "%.1f", v) }
        webView.post {
            webView.evaluateJavascript(
                "window.__winkDebug && window.__winkDebug(" +
                    f(y) + "," + f(pitch) + "," + f(roll) + ",'" + reason + "')", null
            )
        }
    }

    private fun onTrigger(side: Int, yawAbs: Float = 0f, speed: Float = 0f) {
        if (!winkRunning) return
        if (winkCalibrating) {
            /* 顺手把本人的转头幅度记下来，校准结束时换算成阈值 */
            headCalN++
            if (yawAbs > headCalPeakYaw) headCalPeakYaw = yawAbs
            if (speed > headCalPeakSpeed) headCalPeakSpeed = speed
        }
        val js = if (winkCalibrating) {
            "window.__calHit && window.__calHit($side)"
        } else {
            if (!winkWanted) return
            val dir = if (winkSwap) -side else side
            "window.__winkTurn && window.__winkTurn($dir)"
        }
        webView.post { webView.evaluateJavascript(js, null) }
    }

    /* ---------------- 扭头校准 ---------------- */
    private var headCalYaw = 0f          // 校准得到的 yaw 阈值（度）
    private var headCalSpeed = 0f        // 校准得到的角速度阈值（度/秒）
    private var headCalPeakYaw = 0f
    private var headCalPeakSpeed = 0f
    private var headCalN = 0

    private fun headPrefs() = getSharedPreferences("head_cal", MODE_PRIVATE)

    private fun loadHeadCal() {
        val p = headPrefs()
        headCalYaw = p.getFloat("yaw", 0f)
        headCalSpeed = p.getFloat("speed", 0f)
    }

    private fun saveHeadCal() {
        headPrefs().edit().putFloat("yaw", headCalYaw).putFloat("speed", headCalSpeed).apply()
    }

    /** 校准过就用校准值，否则退回 1~5 档估算 */
    private fun yawThNow(): Float =
        if (headCalYaw > 0f) headCalYaw
        else when (sensLevel) { 1 -> 24f; 2 -> 21f; 3 -> 18f; 4 -> 15f; else -> 12f }

    private fun speedThNow(): Float =
        if (headCalSpeed > 0f) headCalSpeed
        else when (sensLevel) { 1 -> 150f; 2 -> 120f; 3 -> 90f; 4 -> 65f; else -> 45f }

    /** 甩头 5+5 之后落定阈值：取实测峰值的 60% / 55%，并夹在合理范围 */
    private fun finishHeadCal() {
        if (headCalN >= 6 && headCalPeakYaw > 8f) {
            headCalYaw = (headCalPeakYaw * 0.60f).coerceIn(12f, 40f)
            headCalSpeed = (headCalPeakSpeed * 0.55f).coerceIn(40f, 200f)
            saveHeadCal()
            android.util.Log.d("WinkEng", "headCal yaw=${headCalYaw} speed=${headCalSpeed} peak=${headCalPeakYaw}/${headCalPeakSpeed}")
        }
        headCalN = 0; headCalPeakYaw = 0f; headCalPeakSpeed = 0f
    }



    /* ============ NAS 密码：Android Keystore 加密存储 ============
       默认不存密码；只有用户勾选「记住密码」时才用设备里的 AndroidKeyStore
       生成 AES-GCM 密钥加密，密文放 SharedPreferences，不再写进 WebView 的明文 localStorage。 */
    private fun nasSecretPrefs() = getSharedPreferences("nas_secret", MODE_PRIVATE)

    private fun nasSecretKey(): javax.crypto.SecretKey {
        val alias = "flipscore_nas_secret"
        val ks = java.security.KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = ks.getEntry(alias, null) as? java.security.KeyStore.SecretKeyEntry
        if (existing != null) return existing.secretKey
        val gen = javax.crypto.KeyGenerator.getInstance("AES", "AndroidKeyStore")
        gen.init(
            android.security.keystore.KeyGenParameterSpec.Builder(
                alias,
                android.security.keystore.KeyProperties.PURPOSE_ENCRYPT or
                    android.security.keystore.KeyProperties.PURPOSE_DECRYPT
            )
                .setBlockModes(android.security.keystore.KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(android.security.keystore.KeyProperties.ENCRYPTION_PADDING_NONE)
                .build()
        )
        return gen.generateKey()
    }

    private fun saveNasPasswordEncrypted(p: String): Boolean = try {
        val cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(javax.crypto.Cipher.ENCRYPT_MODE, nasSecretKey())
        val enc = cipher.doFinal(p.toByteArray(Charsets.UTF_8))
        nasSecretPrefs().edit()
            .putString("iv", android.util.Base64.encodeToString(cipher.iv, android.util.Base64.NO_WRAP))
            .putString("enc", android.util.Base64.encodeToString(enc, android.util.Base64.NO_WRAP))
            .apply()
        true
    } catch (e: Throwable) {
        android.util.Log.w("NasSecret", "save failed", e)
        false
    }

    private fun loadNasPasswordEncrypted(): String = try {
        val prefs = nasSecretPrefs()
        val ivB = prefs.getString("iv", null)
        val encB = prefs.getString("enc", null)
        if (ivB.isNullOrEmpty() || encB.isNullOrEmpty()) {
            ""
        } else {
            val cipher = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(
                javax.crypto.Cipher.DECRYPT_MODE, nasSecretKey(),
                javax.crypto.spec.GCMParameterSpec(128, android.util.Base64.decode(ivB, android.util.Base64.NO_WRAP))
            )
            String(cipher.doFinal(android.util.Base64.decode(encB, android.util.Base64.NO_WRAP)), Charsets.UTF_8)
        }
    } catch (e: Throwable) {
        android.util.Log.w("NasSecret", "load failed", e)
        ""
    }

    private fun clearNasPasswordEncrypted() {
        try { nasSecretPrefs().edit().clear().apply() } catch (e: Throwable) {}
    }


    /* ============ NAS WebDAV：原生实现 ============
       网页层用 fetch 会被浏览器的 CORS 预检拦住（不少 NAS 的 OPTIONS 响应不带
       Access-Control-Allow-Origin，浏览器就报 Failed to fetch）。
       这里改用 HttpURLConnection 直接发 PROPFIND / GET / PUT，JS 只负责拼装和展示。 */
    private val DAV_PROP_BODY = "<?xml version=\"1.0\" encoding=\"utf-8\"?><propfind xmlns=\"DAV:\"><prop>" +
        "<displayname/><getcontentlength/><resourcetype/></prop></propfind>"

    /* WebDAV 网络操作在后台线程执行；结果暂存在这里，JS 按 id 取走 */
    private val davExec: java.util.concurrent.ExecutorService =
        java.util.concurrent.Executors.newFixedThreadPool(2)
    private val davResults = java.util.concurrent.ConcurrentHashMap<String, String>()
    @Volatile private var davCurrentCall: okhttp3.Call? = null



    private fun davBasic(user: String, pass: String): String =
        "Basic " + android.util.Base64.encodeToString(
            (user + ":" + pass).toByteArray(Charsets.UTF_8), android.util.Base64.NO_WRAP
        )

    private val davClient: okhttp3.OkHttpClient by lazy {
        okhttp3.OkHttpClient.Builder()
            .connectTimeout(15, java.util.concurrent.TimeUnit.SECONDS)
            .readTimeout(300, java.util.concurrent.TimeUnit.SECONDS)
            .writeTimeout(300, java.util.concurrent.TimeUnit.SECONDS)
            .followRedirects(true)
            .build()
    }

    private fun davStatusText(code: Int): String = when (code) {
        401 -> "账号或密码不对"
        403 -> "没有权限"
        404 -> "地址不对，这个目录不存在"
        else -> "服务器返回 $code"
    }

    private fun davAuthHeader(user: String, pass: String): String = davBasic(user, pass)

    private fun davListJson(urlStr: String, user: String, pass: String): String {
        return try {
            val base = urlStr.trim().trimEnd('/')
            val body = DAV_PROP_BODY.toRequestBody("application/xml; charset=utf-8".toMediaType())
            val req = okhttp3.Request.Builder().url(base + "/")
                .header("Authorization", davAuthHeader(user, pass))
                .header("Depth", "1")
                .method("PROPFIND", body)
                .build()
            val call = davClient.newCall(req)
            davCurrentCall = call
            call.execute().use { resp ->
                if (!resp.isSuccessful) return "ERROR:" + davStatusText(resp.code)
                val xml = resp.body?.string() ?: ""
                davParseList(xml)
            }
        } catch (e: Throwable) {
            android.util.Log.w("WebDAV", "list failed", e)
            davCurrentCall = null
            "ERROR:" + (e.message ?: e.javaClass.simpleName)
        }
    }

    private fun davParseList(xml: String): String {
        return try {
            val doc = javax.xml.parsers.DocumentBuilderFactory.newInstance().newDocumentBuilder()
                .parse(xml.byteInputStream(Charsets.UTF_8))
            val all = doc.getElementsByTagName("*")
            val out = org.json.JSONArray()
            for (i in 0 until all.length) {
                val resp = all.item(i) as? org.w3c.dom.Element ?: continue
                if (!resp.tagName.endsWith("response")) continue
                val kids = resp.getElementsByTagName("*")
                var isDir = false
                var href = ""
                var size = 0L
                val list = ArrayList<org.w3c.dom.Element>()
                for (j in 0 until kids.length) (kids.item(j) as? org.w3c.dom.Element)?.let { list.add(it) }
                for (k in list) {
                    when {
                        k.tagName.endsWith("collection") -> isDir = true
                        k.tagName.endsWith("href") && href.isEmpty() -> href = k.textContent ?: ""
                        k.tagName.endsWith("getcontentlength") -> size = k.textContent?.trim()?.toLongOrNull() ?: 0L
                    }
                }
                if (isDir || href.isEmpty()) continue
                val rawName = href.trimEnd('/').substringAfterLast('/')
                val name = try { java.net.URLDecoder.decode(rawName, "UTF-8") } catch (e: Throwable) { rawName }
                if (name.startsWith(".")) continue
                out.put(org.json.JSONObject().put("name", name).put("size", size).put("href", href))
            }
            out.toString()
        } catch (e: Throwable) {
            android.util.Log.w("WebDAV", "parse failed", e)
            "[]"
        }
    }

    private fun davTestNative(urlStr: String, user: String, pass: String): String {
        return try {
            val base = urlStr.trim().trimEnd('/')
            val body = DAV_PROP_BODY.toRequestBody("application/xml; charset=utf-8".toMediaType())
            val req = okhttp3.Request.Builder().url(base + "/")
                .header("Authorization", davAuthHeader(user, pass))
                .header("Depth", "0")
                .method("PROPFIND", body)
                .build()
            val call = davClient.newCall(req)
            davCurrentCall = call
            call.execute().use { resp ->
                if (resp.isSuccessful) "OK"
                else {
                    val snippet = try { resp.body?.string()?.take(120) ?: "" } catch (e: Throwable) { "" }
                    davStatusText(resp.code) + (if (snippet.isNotEmpty()) " · " + snippet else "")
                }
            }
        } catch (e: Throwable) {
            android.util.Log.w("WebDAV", "test failed", e)
            davCurrentCall = null
            "连接失败：" + (e.message ?: e.javaClass.simpleName)
        }
    }

    private fun davGetB64Native(urlStr: String, user: String, pass: String): String {
        return try {
            val req = okhttp3.Request.Builder().url(urlStr)
                .header("Authorization", davAuthHeader(user, pass))
                .get()
                .build()
            val call = davClient.newCall(req)
            davCurrentCall = call
            call.execute().use { resp ->
                if (!resp.isSuccessful) return "ERROR:" + davStatusText(resp.code)
                val bytes = resp.body?.bytes() ?: ByteArray(0)
                android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
            }
        } catch (e: Throwable) {
            android.util.Log.w("WebDAV", "get failed", e)
            davCurrentCall = null
            "ERROR:" + (e.message ?: e.javaClass.simpleName)
        }
    }

    private fun davPutB64Native(baseUrl: String, user: String, pass: String, name: String, b64: String): String {
        return try {
            val data = android.util.Base64.decode(b64, android.util.Base64.DEFAULT)
            val url = baseUrl.trim().trimEnd('/') + "/" + android.net.Uri.encode(name)
            val req = okhttp3.Request.Builder().url(url)
                .header("Authorization", davAuthHeader(user, pass))
                .put(data.toRequestBody("application/octet-stream".toMediaType()))
                .build()
            val call = davClient.newCall(req)
            davCurrentCall = call
            call.execute().use { resp ->
                if (resp.isSuccessful) "OK" else davStatusText(resp.code)
            }
        } catch (e: Throwable) {
            android.util.Log.w("WebDAV", "put failed", e)
            davCurrentCall = null
            "ERROR:" + (e.message ?: e.javaClass.simpleName)
        }
    }


    private fun davDeleteNative(urlStr: String, user: String, pass: String): String {
        return try {
            val req = okhttp3.Request.Builder().url(urlStr)
                .header("Authorization", davAuthHeader(user, pass))
                .delete()
                .build()
            val call = davClient.newCall(req)
            davCurrentCall = call
            call.execute().use { resp ->
                if (resp.isSuccessful || resp.code == 404) "OK" else davStatusText(resp.code)
            }
        } catch (e: Throwable) {
            android.util.Log.w("WebDAV", "delete failed", e)
            davCurrentCall = null
            "ERROR:" + (e.message ?: e.javaClass.simpleName)
        }
    }

    /* ---------------- 应用内轻量浏览器 / IMSLP 下载导入 ---------------- */
    private val BROWSER_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 " +
        "(KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"

    private fun httpGetText(url: String): String {
        val req = okhttp3.Request.Builder().url(url)
            .header("User-Agent", BROWSER_UA)
            .header("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8")
            .build()
        val call = davClient.newCall(req)
        davCurrentCall = call
        call.execute().use { resp ->
            if (!resp.isSuccessful) throw RuntimeException("HTTP " + resp.code)
            return resp.body?.string() ?: ""
        }
    }

    private fun dpPx(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    /** 当前窗口顶部系统栏（状态栏）高度；沉浸式时返回 0 */
    private fun topInset(): Int {
        return try {
            if (android.os.Build.VERSION.SDK_INT >= 30) {
                val ins = window?.decorView?.rootWindowInsets
                if (ins != null) {
                    val sb = ins.getInsets(android.view.WindowInsets.Type.statusBars()).top
                    if (sb > 0) return sb
                    return ins.getInsets(android.view.WindowInsets.Type.displayCutout()).top
                }
            }
            val id = resources.getIdentifier("status_bar_height", "dimen", "android")
            if (id > 0) resources.getDimensionPixelSize(id) else 0
        } catch (e: Throwable) { 0 }
    }

    private fun showAppBrowser(url: String) {
        try {
            if (browserOverlay != null) {
                browserWeb?.loadUrl(url)
                return
            }
            val root = findViewById<ViewGroup>(android.R.id.content) ?: return
            val overlay = android.widget.FrameLayout(this)
            overlay.setBackgroundColor(0xFF000000.toInt())

            val bar = android.widget.LinearLayout(this)
            bar.orientation = android.widget.LinearLayout.HORIZONTAL
            bar.gravity = android.view.Gravity.CENTER_VERTICAL
            bar.setBackgroundColor(0xFF111114.toInt())
            bar.setPadding(dpPx(8), dpPx(6), dpPx(8), dpPx(6))
            val close = TextView(this)
            close.text = "‹ 返回"
            close.setTextColor(0xFFFFFFFF.toInt())
            close.textSize = 15f
            close.isSingleLine = true
            close.setPadding(dpPx(10), 0, dpPx(10), 0)
            close.gravity = android.view.Gravity.CENTER_VERTICAL
            close.layoutParams = android.widget.LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT)
            close.setOnClickListener { hideAppBrowser() }
            val title = TextView(this)
            title.text = "点击预览图进行下载"
            title.setTextColor(0xFFB9B9C0.toInt())
            title.textSize = 13f
            title.isSingleLine = true
            title.gravity = android.view.Gravity.CENTER
            title.setPadding(dpPx(8), 0, dpPx(8), 0)
            title.layoutParams = android.widget.LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
            val sysBtn = android.widget.ImageView(this)
            sysBtn.setImageResource(app.flipscore.reader.R.drawable.ic_safari)
            sysBtn.contentDescription = "在浏览器中打开"
            sysBtn.scaleType = android.widget.ImageView.ScaleType.CENTER_INSIDE
            sysBtn.setPadding(dpPx(8), dpPx(6), dpPx(8), dpPx(6))
            sysBtn.layoutParams = android.widget.LinearLayout.LayoutParams(dpPx(52), ViewGroup.LayoutParams.MATCH_PARENT)
            sysBtn.setOnClickListener {
                try {
                    val cur = browserWeb?.url ?: return@setOnClickListener
                    startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(cur)))
                } catch (e: Throwable) {
                    android.widget.Toast.makeText(this@MainActivity, "没有可用浏览器", android.widget.Toast.LENGTH_SHORT).show()
                }
            }
            bar.addView(close)
            bar.addView(title)
            bar.addView(sysBtn)
            browserTitle = title

            val web = WebView(this)
            web.settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                cacheMode = WebSettings.LOAD_DEFAULT
                userAgentString = BROWSER_UA
                setSupportZoom(true)
                builtInZoomControls = true
                displayZoomControls = false
                useWideViewPort = true
                loadWithOverviewMode = true
                /* 人机验证（IMSLP Bot Check）常通过弹窗/新窗口打开，必须支持多窗口 */
                setSupportMultipleWindows(true)
                javaScriptCanOpenWindowsAutomatically = true
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
            }
            try {
                val cm = android.webkit.CookieManager.getInstance()
                cm.setAcceptCookie(true)
                cm.setAcceptThirdPartyCookies(web, true)
            } catch (e: Throwable) {}
            web.webChromeClient = object : WebChromeClient() {
                override fun onReceivedTitle(view: WebView?, t: String?) { /* 顶栏用固定提示，不显示网页标题 */ }
                override fun onConsoleMessage(msg: android.webkit.ConsoleMessage?): Boolean {
                    android.util.Log.i("BrowserJS", (msg?.message() ?: "") + " @" + (msg?.lineNumber() ?: 0))
                    return true
                }
                /* 验证弹窗/新窗口：新建一个隐藏 WebView 接住 URL，再塞回主浏览器 */
                override fun onCreateWindow(
                    view: WebView?, isDialog: Boolean, isUserGesture: Boolean,
                    resultMsg: android.os.Message?
                ): Boolean {
                    return try {
                        val popup = WebView(this@MainActivity)
                        popup.settings.apply {
                            javaScriptEnabled = true
                            domStorageEnabled = true
                            databaseEnabled = true
                            userAgentString = BROWSER_UA
                            setSupportMultipleWindows(true)
                            javaScriptCanOpenWindowsAutomatically = true
                        }
                        popup.webChromeClient = object : WebChromeClient() {
                            override fun onConsoleMessage(msg: android.webkit.ConsoleMessage?): Boolean {
                                android.util.Log.i("BrowserJS", "[popup] " + (msg?.message() ?: ""))
                                return true
                            }
                            override fun onCloseWindow(w: WebView?) {
                                android.util.Log.i("Browser", "popup window.close")
                                hideBrowserPopup()
                            }
                            override fun onReceivedTitle(v: WebView?, t: String?) {
                                browserTitle?.text = t ?: browserTitle?.text
                            }
                        }
                        popup.webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(v: WebView?, request: android.webkit.WebResourceRequest?): Boolean {
                                android.util.Log.i("Browser", "popup nav: " + (request?.url?.toString() ?: ""))
                                return false
                            }
                        }
                        popup.setDownloadListener { downloadUrl, _, contentDisposition, mimeType, _ ->
                            val name = guessFileName(downloadUrl, contentDisposition, mimeType)
                            android.widget.Toast.makeText(this@MainActivity, "正在下载：" + name, android.widget.Toast.LENGTH_SHORT).show()
                            httpExec.execute { downloadToCacheAndImport(downloadUrl, name) }
                        }
                        val transport = resultMsg?.obj as? WebView.WebViewTransport
                        if (transport == null) { popup.destroy(); return false }
                        transport.webView = popup
                        resultMsg.sendToTarget()

                        /* 把验证弹窗放进全屏浮层（不抢主浏览器），window.close() 时只关它 */
                        val root = findViewById<ViewGroup>(android.R.id.content) ?: return true
                        val box = android.widget.FrameLayout(this@MainActivity)
                        box.setBackgroundColor(0xFFFFFFFF.toInt())
                        val bar = android.widget.LinearLayout(this@MainActivity)
                        bar.orientation = android.widget.LinearLayout.HORIZONTAL
                        bar.gravity = android.view.Gravity.CENTER_VERTICAL
                        bar.setBackgroundColor(0xFF111114.toInt())
                        bar.setPadding(dpPx(8), dpPx(6), dpPx(8), dpPx(6))
                        val label = TextView(this@MainActivity)
                        label.text = "人机验证"
                        label.setTextColor(0xFFFFFFFF.toInt())
                        label.textSize = 14f
                        label.setPadding(dpPx(10), dpPx(10), 0, dpPx(10))
                        label.layoutParams = android.widget.LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                        val close = TextView(this@MainActivity)
                        close.text = "关闭"
                        close.setTextColor(0xFFFFFFFF.toInt())
                        close.textSize = 15f
                        close.setPadding(dpPx(14), dpPx(10), dpPx(14), dpPx(10))
                        close.setOnClickListener { hideBrowserPopup() }
                        val sys2 = TextView(this@MainActivity)
                        sys2.text = "浏览器打开"
                        sys2.setTextColor(0xFF7AB8FF.toInt())
                        sys2.textSize = 13f
                        sys2.setPadding(dpPx(10), dpPx(10), dpPx(10), dpPx(10))
                        sys2.setOnClickListener {
                            try {
                                val u = browserPopup?.url ?: return@setOnClickListener
                                startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(u)))
                            } catch (e: Throwable) {}
                        }
                        bar.addView(label); bar.addView(sys2); bar.addView(close)
                        val pTop = topInset()
                        bar.setPadding(dpPx(8), pTop + dpPx(6), dpPx(8), dpPx(6))
                        val wlp = android.widget.FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                        wlp.topMargin = dpPx(46) + pTop
                        box.addView(popup, wlp)
                        box.addView(bar, android.widget.FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dpPx(46) + pTop))
                        root.addView(box, android.widget.FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
                        browserPopup = popup
                        browserPopupRoot = box
                        darkBarsOverride = true
                        syncBarsAppearance()
                        true
                    } catch (e: Throwable) {
                        android.util.Log.w("Browser", "onCreateWindow failed", e)
                        false
                    }
                }
            }
            web.webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView?, req: android.webkit.WebResourceRequest?): Boolean {
                    android.util.Log.i("Browser", "nav: " + (req?.url?.toString() ?: ""))
                    return false
                }
                override fun onPageFinished(view: WebView?, url: String?) {
                    android.util.Log.i("Browser", "finished: " + (url ?: ""))
                }
            }
            web.setDownloadListener { downloadUrl, _, contentDisposition, mimeType, _ ->
                val name = guessFileName(downloadUrl, contentDisposition, mimeType)
                android.widget.Toast.makeText(this, "正在下载：" + name, android.widget.Toast.LENGTH_SHORT).show()
                httpExec.execute { downloadToCacheAndImport(downloadUrl, name) }
            }
            val top = topInset()
            bar.setPadding(dpPx(8), top + dpPx(6), dpPx(8), dpPx(6))
            val wlp = android.widget.FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            wlp.topMargin = dpPx(46) + top
            overlay.addView(web, wlp)
            overlay.addView(bar, android.widget.FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dpPx(46) + top))
            root.addView(overlay, android.widget.FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
            browserOverlay = overlay
            browserWeb = web
            darkBarsOverride = true
            syncBarsAppearance()
            /* 从右边插入进来 */
            try {
                overlay.translationX = resources.displayMetrics.widthPixels.toFloat()
                overlay.animate().translationX(0f).setDuration(320L)
                    .setInterpolator(android.view.animation.PathInterpolator(0.22f, 1f, 0.36f, 1f)).start()
            } catch (e: Throwable) {}
            web.loadUrl(url)
        } catch (e: Throwable) {
            android.util.Log.w("Browser", "open failed", e)
        }
    }

    private fun hideBrowserPopup() {
        try {
            browserPopupRoot?.let { box -> (box.parent as? ViewGroup)?.removeView(box) }
            browserPopup?.let { try { it.stopLoading(); it.destroy() } catch (e: Throwable) {} }
        } catch (e: Throwable) {}
        browserPopup = null
        browserPopupRoot = null
        darkBarsOverride = browserOverlay != null
        syncBarsAppearance()
    }

    private fun hideAppBrowser() {
        try {
            val ov = browserOverlay ?: return
            (ov.parent as? ViewGroup)?.removeView(ov)
            browserWeb?.let { try { it.stopLoading(); it.destroy() } catch (e: Throwable) {} }
        } catch (e: Throwable) {}
        hideBrowserPopup()
        browserOverlay = null
        browserWeb = null
        browserTitle = null
        darkBarsOverride = false
        syncBarsAppearance()
    }

    private fun guessFileName(url: String, disposition: String?, mime: String?): String {
        var name = ""
        try {
            disposition?.let { d ->
                val m = Regex("filename\\*?=(?:UTF-8'')?\"?([^\";]+)").find(d)
                if (m != null) name = java.net.URLDecoder.decode(m.groupValues[1], "UTF-8")
            }
        } catch (e: Throwable) {}
        if (name.isBlank()) {
            name = try { url.substringBefore('?').substringAfterLast('/') } catch (e: Throwable) { "score" }
        }
        if (!name.lowercase().endsWith(".pdf")) {
            name = (if (mime?.contains("pdf") == true || url.contains(".pdf")) name.substringBeforeLast('.') else name) + ".pdf"
        }
        return name.replace(Regex("[\\/:*?\"<>|]"), "_").take(80)
    }

    private fun downloadToCacheAndImport(url: String, fileName: String) {
        try {
            val req = okhttp3.Request.Builder().url(url)
                .header("User-Agent", BROWSER_UA)
                .build()
            val call = davClient.newCall(req)
            davCurrentCall = call
            call.execute().use { resp ->
                if (!resp.isSuccessful) throw RuntimeException("HTTP " + resp.code)
                val bytes = resp.body?.bytes() ?: ByteArray(0)
                if (bytes.isEmpty()) throw RuntimeException("空文件")
                if (bytes.size > 30 * 1024 * 1024) throw RuntimeException("文件超过 30MB")
                val b64 = android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
                val js = "window.__importImslpPdf && window.__importImslpPdf(" +
                    org.json.JSONObject.quote(fileName) + "," + org.json.JSONObject.quote(b64) + ")"
                runOnUiThread {
                    hideAppBrowser()
                    webView.post { try { webView.evaluateJavascript(js, null) } catch (e: Throwable) {} }
                }
            }
        } catch (e: Throwable) {
            android.util.Log.w("Imslp", "download failed", e)
            runOnUiThread {
                android.widget.Toast.makeText(this, "下载失败：" + (e.message ?: "未知错误"), android.widget.Toast.LENGTH_LONG).show()
            }
        }
    }

    /* ============ 检查更新 / 下载 APK ============ */
    private val UPDATE_REPO = "Yubenyuart/Flipscore"
    private val UPDATE_API = "https://api.github.com/repos/$UPDATE_REPO/releases/latest"
    /* 版本清单 update.json 的候选源：国内直连 → jsDelivr → 几个 gh-proxy 镜像 → 最后兜底 API */
    /* raw / gh-proxy 缓存短，放前面；jsDelivr 有分钟级缓存，放最后兜底 */
    private val UPDATE_MANIFEST_URLS = listOf(
        "https://raw.githubusercontent.com/$UPDATE_REPO/main/update.json",
        "https://gh-proxy.com/https://raw.githubusercontent.com/$UPDATE_REPO/main/update.json",
        "https://ghfast.top/https://raw.githubusercontent.com/$UPDATE_REPO/main/update.json",
        "https://ghproxy.net/https://raw.githubusercontent.com/$UPDATE_REPO/main/update.json",
        "https://cdn.jsdelivr.net/gh/$UPDATE_REPO@main/update.json"
    )
    /* 下载 APK 的候选源：直连 → 镜像 */
    private fun apkCandidates(tag: String, apk: String): List<String> {
        val t = tag.trim()
        if (t.isBlank()) return emptyList()
        val f = if (apk.isNotBlank()) apk else "FlipScore-$t.apk"
        val base = "https://github.com/$UPDATE_REPO/releases/download/$t/$f"
        return listOf(
            base,
            "https://gh-proxy.com/$base",
            "https://ghfast.top/$base",
            "https://ghproxy.net/$base"
        )
    }
    private val updateFetchClient = okhttp3.OkHttpClient.Builder()
        .connectTimeout(6, java.util.concurrent.TimeUnit.SECONDS)
        .readTimeout(8, java.util.concurrent.TimeUnit.SECONDS)
        .callTimeout(10, java.util.concurrent.TimeUnit.SECONDS)
        .build()
    private val updateExec = java.util.concurrent.Executors.newSingleThreadExecutor()
    @Volatile private var pendingUpdateUri: String? = null
    @Volatile private var updateDownloading = false
    private var updateCall: okhttp3.Call? = null

    /* ---------- 更新下载通知（Android 通知规范） ---------- */
    private val NOTIF_CH_PROGRESS = "flipscore_update_progress"
    private val NOTIF_CH_RESULT = "flipscore_update_result"
    private val NOTIF_ID_PROGRESS = 5201
    private val NOTIF_ID_DONE = 5202
    private val NOTIF_ID_FAIL = 5203

    private fun ensureUpdateChannels() {
        if (android.os.Build.VERSION.SDK_INT < 26) return
        val mgr = getSystemService(NotificationManager::class.java) ?: return
        if (mgr.getNotificationChannel(NOTIF_CH_PROGRESS) == null) {
            val ch = NotificationChannel(NOTIF_CH_PROGRESS, "更新下载进度", NotificationManager.IMPORTANCE_LOW)
            ch.description = "下载新版本时显示进度"
            ch.setShowBadge(false)
            ch.setSound(null, null)
            mgr.createNotificationChannel(ch)
        }
        if (mgr.getNotificationChannel(NOTIF_CH_RESULT) == null) {
            val ch = NotificationChannel(NOTIF_CH_RESULT, "更新下载结果", NotificationManager.IMPORTANCE_DEFAULT)
            ch.description = "下载完成或失败时提醒"
            ch.setShowBadge(true)
            mgr.createNotificationChannel(ch)
        }
    }

    private fun notifAllowed(): Boolean {
        return if (android.os.Build.VERSION.SDK_INT >= 33) {
            checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) ==
                android.content.pm.PackageManager.PERMISSION_GRANTED
        } else true
    }

    private fun requestNotifPermissionOnce() {
        if (android.os.Build.VERSION.SDK_INT >= 33 && !notifAllowed()) {
            try { requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 5204) } catch (e: Throwable) {}
        }
    }

    private fun appUpdatePendingIntent(requestCode: Int): PendingIntent {
        return PendingIntent.getActivity(
            this, requestCode,
            android.content.Intent(this, MainActivity::class.java).apply {
                addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP)
                putExtra("open_about", true)
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun installPendingIntent(uriStr: String): PendingIntent {
        val i = android.content.Intent(android.content.Intent.ACTION_VIEW).apply {
            setDataAndType(android.net.Uri.parse(uriStr), "application/vnd.android.package-archive")
            addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        return PendingIntent.getActivity(
            this, NOTIF_ID_DONE, i,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }

    private fun showProgressNotif(pct: Int) {
        if (!updateDownloading) return
        if (!notifAllowed()) return
        ensureUpdateChannels()
        val p = pct.coerceIn(0, 100)
        val b = NotificationCompat.Builder(this, NOTIF_CH_PROGRESS)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("正在下载翻个谱更新")
            .setContentText(if (p < 100) "已完成 $p%" else "正在校验安装包")
            .setProgress(100, p, false)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(appUpdatePendingIntent(NOTIF_ID_PROGRESS))
            .setPriority(NotificationCompat.PRIORITY_LOW)
        try { NotificationManagerCompat.from(this).notify(NOTIF_ID_PROGRESS, b.build()) } catch (e: Throwable) {}
    }

    private fun cancelProgressNotif() {
        try { NotificationManagerCompat.from(this).cancel(NOTIF_ID_PROGRESS) } catch (e: Throwable) {}
    }

    /* ---------- NAS 同步进度通知（后台看进度，不占前台） ---------- */
    private val NOTIF_CH_SYNC = "flipscore_sync_progress"
    private val NOTIF_ID_SYNC = 5301

    private fun ensureSyncChannel() {
        if (android.os.Build.VERSION.SDK_INT < 26) return
        val mgr = getSystemService(NotificationManager::class.java) ?: return
        if (mgr.getNotificationChannel(NOTIF_CH_SYNC) == null) {
            val ch = NotificationChannel(NOTIF_CH_SYNC, "NAS 同步进度", NotificationManager.IMPORTANCE_LOW)
            ch.description = "同步曲谱时显示进度"
            ch.setShowBadge(false)
            ch.setSound(null, null)
            mgr.createNotificationChannel(ch)
        }
    }

    private fun showSyncProgressNotif(pct: Int, text: String) {
        if (!notifAllowed()) return
        ensureSyncChannel()
        val p = pct.coerceIn(0, 100)
        val open = PendingIntent.getActivity(
            this, NOTIF_ID_SYNC,
            android.content.Intent(this, MainActivity::class.java).apply {
                addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP)
            },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val cancel = PendingIntent.getBroadcast(
            this, NOTIF_ID_SYNC,
            android.content.Intent(this, SyncCancelReceiver::class.java).apply { putExtra("cancel_sync", true) },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val b = NotificationCompat.Builder(this, NOTIF_CH_SYNC)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle("正在同步 NAS 曲谱")
            .setContentText(if (p < 100) "已完成 $p% · " + text else text)
            .setProgress(100, p, false)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(open)
            .addAction(0, "取消", cancel)
            .setPriority(NotificationCompat.PRIORITY_LOW)
        try { NotificationManagerCompat.from(this).notify(NOTIF_ID_SYNC, b.build()) } catch (e: Throwable) {}
    }

    private fun cancelSyncNotif() {
        try { NotificationManagerCompat.from(this).cancel(NOTIF_ID_SYNC) } catch (e: Throwable) {}
    }

    private fun showDoneNotif(uriStr: String) {
        updateDownloading = false
        cancelProgressNotif()
        if (!notifAllowed()) return
        ensureUpdateChannels()
        val b = NotificationCompat.Builder(this, NOTIF_CH_RESULT)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle("更新已下载完成")
            .setContentText("点按这里安装最新版翻个谱")
            .setAutoCancel(true)
            .setContentIntent(installPendingIntent(uriStr))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
        try { NotificationManagerCompat.from(this).notify(NOTIF_ID_DONE, b.build()) } catch (e: Throwable) {}
    }

    private fun showFailNotif(msg: String) {
        updateDownloading = false
        cancelProgressNotif()
        if (!notifAllowed()) return
        ensureUpdateChannels()
        val open = appUpdatePendingIntent(NOTIF_ID_FAIL)
        val retry = PendingIntent.getBroadcast(
            this, NOTIF_ID_FAIL,
            android.content.Intent(this, UpdateRetryReceiver::class.java).apply { putExtra("retry_update", true) },
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        val b = NotificationCompat.Builder(this, NOTIF_CH_RESULT)
            .setSmallIcon(android.R.drawable.stat_notify_error)
            .setContentTitle("更新下载失败")
            .setContentText("请连接加速器后点「重试」")
            .setStyle(NotificationCompat.BigTextStyle().bigText("下载失败：" + msg + "\n请连接加速器后重试。"))
            .setAutoCancel(true)
            .setContentIntent(open)
            .addAction(0, "重试", retry)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
        try { NotificationManagerCompat.from(this).notify(NOTIF_ID_FAIL, b.build()) } catch (e: Throwable) {}
    }

    private fun fetchJson(url: String): String {
        val req = okhttp3.Request.Builder().url(url)
            .header("Accept", "application/vnd.github+json")
            .header("User-Agent", "FlipScore-Android")
            .build()
        val call = updateFetchClient.newCall(req)
        updateCall = call
        call.execute().use { resp ->
            if (!resp.isSuccessful) throw RuntimeException("HTTP " + resp.code)
            return resp.body?.string() ?: ""
        }
    }

    private fun parseLatestRelease(json: String): String {
        val o = org.json.JSONObject(json)
        val assets = o.optJSONArray("assets") ?: org.json.JSONArray()
        var apkUrl = ""
        var size = 0L
        for (i in 0 until assets.length()) {
            val a = assets.optJSONObject(i) ?: continue
            val name = a.optString("name", "")
            if (name.endsWith(".apk", ignoreCase = true)) {
                apkUrl = a.optString("browser_download_url", "")
                size = a.optLong("size", 0L)
                break
            }
        }
        val urls = org.json.JSONArray()
        if (apkUrl.isNotBlank()) {
            urls.put(apkUrl)
            urls.put("https://gh-proxy.com/" + apkUrl)
            urls.put("https://ghfast.top/" + apkUrl)
            urls.put("https://ghproxy.net/" + apkUrl)
        }
        return org.json.JSONObject()
            .put("tag", o.optString("tag_name", ""))
            .put("name", o.optString("name", ""))
            .put("notes", o.optString("body", ""))
            .put("url", apkUrl)
            .put("urls", urls)
            .put("size", size)
            .put("sha256", "")
            .put("source", "api")
            .toString()
    }

    /* update.json：{tag,name,notes,apk,size,sha256} → 生成带候选下载地址的 JSON */
    /* 简单语义版本比较：5.1.46 > 5.1.45 > 5.1.42.1 */
    private fun cmpVersion(a: String, b: String): Int {
        fun parts(v: String): List<Int> =
            v.trim().removePrefix("v").removePrefix("V").split(".")
                .map { it.toIntOrNull() ?: 0 }
        val x = parts(a); val y = parts(b)
        val n = maxOf(x.size, y.size)
        for (i in 0 until n) {
            val xi = x.getOrElse(i) { 0 }
            val yi = y.getOrElse(i) { 0 }
            if (xi != yi) return xi - yi
        }
        return 0
    }

    private fun parseManifest(json: String): String {
        val o = org.json.JSONObject(json)
        val tag = o.optString("tag", "").trim()
        if (tag.isBlank()) throw RuntimeException("清单缺少 tag")
        val urls = org.json.JSONArray()
        apkCandidates(tag, o.optString("apk", "")).forEach { urls.put(it) }
        return org.json.JSONObject()
            .put("tag", tag)
            .put("name", o.optString("name", ""))
            .put("notes", o.optString("notes", ""))
            .put("url", if (urls.length() > 0) urls.optString(0) else "")
            .put("urls", urls)
            .put("size", o.optLong("size", 0L))
            .put("sha256", o.optString("sha256", ""))
            .put("source", "manifest")
            .toString()
    }

    /* 断点续传：先下到 cache 里的 .part 文件，换源时带 Range 接着下；下完校验 sha256 再发布到「下载」目录 */
    private fun downloadApk(
        url: String, fileName: String, expectedSha: String, expectedSize: Long,
        progress: (Int) -> Unit
    ): android.net.Uri {
        val dir = java.io.File(cacheDir, "updates")
        dir.mkdirs()
        val targetName = if (fileName.lowercase().endsWith(".apk")) fileName else fileName + ".apk"
        val part = java.io.File(dir, targetName + ".part")
        val already = if (part.exists()) part.length() else 0L
        val reqB = okhttp3.Request.Builder().url(url)
            .header("User-Agent", "FlipScore-Android")
        if (already > 0) reqB.header("Range", "bytes=" + already + "-")
        val call = davClient.newCall(reqB.build())
        updateCall = call
        call.execute().use { resp ->
            if (!resp.isSuccessful) throw RuntimeException("HTTP " + resp.code)
            val body = resp.body ?: throw RuntimeException("空响应")
            val append = (resp.code == 206 && already > 0)
            val bodyLen = body.contentLength()
            val total = if (expectedSize > 0) expectedSize else (if (append) already else 0L) + bodyLen
            val startDone = if (append) already else 0L
            if (!append && part.exists()) part.delete()
            java.io.FileOutputStream(part, append).use { out ->
                copyWithProgress(body.byteStream(), out, startDone, total, progress) { call.cancel() }
            }
            if (expectedSize > 0 && part.length() != expectedSize) {
                /* 大小对不上：可能镜像返回了错误页，删掉重下 */
                part.delete()
                throw RuntimeException("安装包大小不符，已切换下载源")
            }
            if (expectedSha.isNotBlank()) {
                val got = sha256File(part)
                if (!got.equals(expectedSha.trim(), ignoreCase = true)) {
                    part.delete()
                    throw RuntimeException("安装包校验失败，已切换下载源")
                }
            }
            progress(100)
            return publishApk(part, targetName)
        }
    }

    private fun sha256File(f: java.io.File): String {
        val md = java.security.MessageDigest.getInstance("SHA-256")
        f.inputStream().use { ins ->
            val buf = ByteArray(64 * 1024)
            while (true) {
                val n = ins.read(buf)
                if (n <= 0) break
                md.update(buf, 0, n)
            }
        }
        return md.digest().joinToString("") { String.format("%02x", it) }
    }

    private fun publishApk(part: java.io.File, targetName: String): android.net.Uri {
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            val resolver = contentResolver
            val values = android.content.ContentValues()
            values.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, targetName)
            values.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/vnd.android.package-archive")
            values.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, android.os.Environment.DIRECTORY_DOWNLOADS)
            values.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 1)
            val uri = resolver.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: throw RuntimeException("无法创建下载文件")
            try {
                resolver.openOutputStream(uri)?.use { os ->
                    part.inputStream().use { ins -> ins.copyTo(os, 128 * 1024) }
                } ?: throw RuntimeException("无法写入下载文件")
                values.clear()
                values.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 0)
                resolver.update(uri, values, null, null)
            } catch (e: Throwable) {
                try { resolver.delete(uri, null, null) } catch (e2: Throwable) {}
                throw e
            }
            part.delete()
            return uri
        }
        val dir = java.io.File(cacheDir, "updates")
        val f = java.io.File(dir, targetName)
        if (f.exists()) f.delete()
        if (!part.renameTo(f)) {
            part.inputStream().use { ins -> f.outputStream().use { os -> ins.copyTo(os, 128 * 1024) } }
            part.delete()
        }
        return androidx.core.content.FileProvider.getUriForFile(
            this@MainActivity, "$packageName.fileprovider", f
        )
    }

    private fun checkSha(got: String, expected: String, cleanup: () -> Unit) {
        if (expected.isBlank()) return
        if (!got.equals(expected.trim(), ignoreCase = true)) {
            cleanup()
            throw RuntimeException("安装包校验失败，已切换下载源")
        }
    }

    private fun copyWithProgress(
        input: java.io.InputStream, output: java.io.OutputStream, startDone: Long, total: Long,
        progress: (Int) -> Unit, abort: () -> Unit
    ) {
        val buf = ByteArray(64 * 1024)
        var done = startDone
        var lastPct = -1
        /* 卡死看门狗：10 秒收不到任何新数据就取消当前请求，让上层换下一个镜像 */
        val lastDataAt = java.util.concurrent.atomic.AtomicLong(System.currentTimeMillis())
        val alive = java.util.concurrent.atomic.AtomicBoolean(true)
        val watchdog = Thread {
            while (alive.get()) {
                try { Thread.sleep(500) } catch (e: InterruptedException) { return@Thread }
                if (System.currentTimeMillis() - lastDataAt.get() > 10_000L) {
                    try { abort() } catch (e: Throwable) {}
                    return@Thread
                }
            }
        }.apply { isDaemon = true; start() }
        try {
            while (true) {
                val n = input.read(buf)
                if (n <= 0) break
                output.write(buf, 0, n)
                done += n
                lastDataAt.set(System.currentTimeMillis())
                if (total > 0) {
                    val pct = (done * 100 / total).toInt().coerceIn(0, 100)
                    if (pct != lastPct) {
                        lastPct = pct
                        progress(pct)
                    }
                }
            }
            output.flush()
        } finally {
            alive.set(false)
            watchdog.interrupt()
        }
    }

    private fun notifyWinkState(state: String) {
        if (!::webView.isInitialized) return
        webView.post {
            webView.evaluateJavascript("window.__winkState && window.__winkState('$state')", null)
        }
    }

    private fun dp(v: Float) = (v * resources.displayMetrics.density).toInt()

    private fun navBarInset(): Int {
        return try {
            if (Build.VERSION.SDK_INT >= 30) {
                window.decorView.rootWindowInsets
                    .getInsets(WindowInsets.Type.navigationBars()).bottom
            } else {
                @Suppress("DEPRECATION")
                window.decorView.rootWindowInsets.stableInsetBottom
            }
        } catch (e: Throwable) { 0 }
    }

    private fun startWink() {
        if (winkRunning) return
        winkRunning = true
        val future = ProcessCameraProvider.getInstance(this)
        future.addListener({
            try {
                val provider = future.get()
                winkProvider = provider
                val executor = winkExecutor ?: Executors.newSingleThreadExecutor().also { winkExecutor = it }
                val analysis = ImageAnalysis.Builder()
                    .setResolutionSelector(
                        ResolutionSelector.Builder()
                            .setResolutionStrategy(
                                ResolutionStrategy(
                                    Size(640, 480),
                                    ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER
                                )
                            )
                            .build()
                    )
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    /* 两点提速（实测把 5fps 拉到 20fps 量级）：
                       1) RGBA_8888 输出：让 CameraX 在 native 层做完 YUV→RGB，
                          否则 proxy.toBitmap() 要在 Kotlin 里逐像素转换，是最大的开销；
                       2) 输出已旋正：省掉自己 new Matrix + createBitmap 的全图拷贝。
                       帧率直接决定能抓到多快的 wink —— 5fps 时 110ms 的门槛等于"1 帧"。 */
                    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                    .setOutputImageRotationEnabled(true)
                    .setTargetRotation(displayRotation())
                    .build()
                winkAnalysis = analysis
                val engine = blinkEngine ?: BlinkEngine(this).also { blinkEngine = it }
                engine.sensitivityScale = blinkSensitivity
                engine.holdMs = blinkHoldMs
                engine.swap = winkSwap
                engine.onCalStage = { stage, progress, count -> onCalStage(stage, progress, count) }
                engine.onLandmarks = { lm, w, h ->
                    runOnUiThread {
                        calGuide?.set(lm, w, h)
                        meshView?.update(lm, w, h)
                    }
                }
                engine.onEar = { cL, cR ->
                    runOnUiThread { meshView?.setEar(cL, cR) }
                }
                /* 视线零点按显示方向分槽：旋屏后自动换槽，不会因为方向变了就判成"没看屏幕" */
                engine.setOrientation(displayRotation() / 90)
                engine.onCalDone = { th -> onCalDone(th) }
                if (winkMode != "head") {
                    engine.onFire = { dir -> onBlinkTrigger(dir) }
                    engine.onHeadPose = null
                } else {
                    /* 4.68 原样：扭头模式不吃 MediaPipe 的头部角度，走 ML Kit TurnAnalyzer */
                    engine.onFire = null
                    engine.onHeadPose = null
                }
                if (!engine.start()) {
                    winkRunning = false
                    val why = engine.lastError ?: "模型加载失败"
                    runOnUiThread { calStatus?.text = "引擎错误：$why" }
                    notifyWinkState("error")
                    return@addListener
                }
                runOnUiThread { calStatus?.text = "引擎就绪" }
                if (winkMode != "head") {
                    analysis.setAnalyzer(executor) { proxy -> blinkAnalyze(engine, proxy) }
                } else {
                    val det = winkDetector ?: buildDetector().also { winkDetector = it }
                    analysis.setAnalyzer(executor, TurnAnalyzer(
                        det,
                        { yawThNow() },
                        { speedThNow() },
                        { y, p, r, why -> onTrackDebug(y, p, r, why) },
                        { side, yawAbs, spd -> onTrigger(side, yawAbs, spd) }
                    ))
                }
                provider.unbindAll()
                /* 只绑分析，不绑 Preview：界面上不再出现摄像头画面，
                   人脸一律用线条画（显示/隐私/「看清什么时候认错」都更好） */
                winkCamera = provider.bindToLifecycle(this, CameraSelector.DEFAULT_FRONT_CAMERA, analysis)
                /* 引擎到这里才算真正就绪：如果用户是从「眨眼校准」进来的，
                   现在才推进校准阶段（否则第一次进入会卡在"正在启动相机"）。 */
                if (calRequested) {
                    calRequested = false
                    engine.beginCalibration()
                }
                applyExposure()
            } catch (e: Exception) {
                winkRunning = false
                notifyWinkState("error")
            }
        }, ContextCompat.getMainExecutor(this))
    }

    private fun stopWink() {
        winkRunning = false
        try { winkProvider?.unbindAll() } catch (e: Exception) {}
        blinkEngine?.stop()
        blinkEngine = null
        hideCalibration()
    }

    private var blinkLastFrameAt = 0L
    private var blinkFrameNo = 0

    private fun blinkAnalyze(engine: BlinkEngine, proxy: ImageProxy) {
        val now = System.currentTimeMillis()
        if (now - blinkLastFrameAt < 45) { proxy.close(); return }
        blinkLastFrameAt = now
        val t0 = System.nanoTime()
        try {
            val raw = proxy.toBitmap()
            val t1 = System.nanoTime()
            val rot = proxy.imageInfo.rotationDegrees
            val bmp = if (rot == 0) raw else {
                val m = android.graphics.Matrix().apply { postRotate(rot.toFloat()) }
                android.graphics.Bitmap.createBitmap(raw, 0, 0, raw.width, raw.height, m, true)
            }
            blinkFrameNo++
            if (blinkFrameNo % 10 == 0) {
                android.util.Log.d("WinkEng", String.format(java.util.Locale.US,
                    "frame fmt=%d rot=%d src=%dx%d conv=%dms total=%dms",
                    proxy.format, rot, raw.width, raw.height,
                    (t1 - t0) / 1000000, (System.nanoTime() - t0) / 1000000))
            }
            /* 眼镜反光：先量眼部高光占比。超阈值就修补，并进入「戴镜模式」——
               该模式下虹膜视线降权（镜片确实挡住了眼睛），判据交给全脸模板与头姿 */
            val ratio = Glare.ratio(bmp)
            if (ratio > GLARE_ON) {
                glassesFrames++
                if (!glassesMode && glassesFrames >= 3) {
                    glassesMode = true
                    runOnUiThread { applyExposure() }
                }
            } else if (ratio < GLARE_OFF) {
                glassesFrames = 0
                if (glassesMode) {
                    glassesMode = false
                    runOnUiThread { applyExposure() }
                }
            }
            /* 不再对眼部做高光修补：那会把唯一有用的几像素眼睑细节糊掉，等于先把信号弄坏再送模型。
               曝光补偿（applyExposure）保留 —— 它是在源头少爆一点，不破坏图像。 */
            engine.glareMode = glassesMode
            /* CameraX 的时间戳是纳秒，MediaPipe 要毫秒 */
            engine.detect(bmp, proxy.imageInfo.timestamp / 1_000_000)
        } catch (_: Throwable) {
        } finally {
            try { proxy.close() } catch (_: Throwable) {}
        }
    }

    private fun onBlinkTrigger(dir: Int) {
        if (!winkRunning) return
        if (blinkEngine?.calibrating == true) return
        if (!winkWanted) return
        /* 方向对调已经在 engine.swap 里做过了，这里不能再取反 ——
           两边各反一次等于没反，「方向对调」开关会完全失效。 */
        webView.post { webView.evaluateJavascript("window.__winkTurn && window.__winkTurn($dir)", null) }
    }

    private fun showCalibration() {
        runOnUiThread {
            if (calView == null) {
                /* 校准页就是整屏黑底：不显示相机画面，也不会透出底下的设置文字 */
                val root = FrameLayout(this).apply { setBackgroundColor(0xFF000000.toInt()) }
                calGuide = CalGuideView()
                root.addView(calGuide, FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT))
                fun rounded(color: Int, radiusDp: Float): GradientDrawable =
                    GradientDrawable().apply {
                        shape = GradientDrawable.RECTANGLE
                        cornerRadius = dp(radiusDp).toFloat()
                        setColor(color)
                    }
                val card = LinearLayout(this).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(dp(22f), dp(20f), dp(22f), dp(18f))
                    background = rounded(0xFF1B1D22.toInt(), 22f)
                }
                calTitle = android.widget.TextView(this).apply {
                    setTextColor(0xFFFFFFFF.toInt())
                    textSize = 18f
                    gravity = android.view.Gravity.CENTER
                }
                val sub = android.widget.TextView(this).apply {
                    setTextColor(0xFF9AA3B2.toInt())
                    textSize = 13.5f
                    gravity = android.view.Gravity.CENTER
                    setPadding(0, dp(8f), 0, dp(12f))
                }
                val bar = android.widget.ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
                    max = 1000
                    progressTintList = android.content.res.ColorStateList.valueOf(0xFF0A84FF.toInt())
                    progressBackgroundTintList = android.content.res.ColorStateList.valueOf(0xFF2A2D34.toInt())
                }
                val go = android.widget.Button(this).apply {
                    text = "继续"
                    textSize = 16f
                    setTextColor(0xFFFFFFFF.toInt())
                    background = rounded(0xFF0A84FF.toInt(), 12f)
                    setPadding(dp(18f), 0, dp(18f), 0)
                    minimumHeight = dp(48f)
                    setOnClickListener {
                        /* 不要再在这里 isEnabled=false：confirmStage() 会同步触发下一阶段并
                           重新启用按钮，紧接着再禁用就会让按钮"看着亮、点不动"。 */
                        blinkEngine?.confirmStage()
                    }
                }
                val cancel = android.widget.Button(this).apply {
                    text = "取消"
                    textSize = 14f
                    setTextColor(0xFF9AA3B2.toInt())
                    background = rounded(0xFF2A2D34.toInt(), 12f)
                    minimumHeight = dp(44f)
                    setOnClickListener {
                        blinkEngine?.cancelCalibration()
                        hideCalibration()
                        winkWanted = false
                        stopWink()
                    }
                }
                calSub = sub
                calBar = bar
                calGo = go
                calStatus = TextView(this).apply {
                    setTextColor(0xFF7F8A99.toInt()); textSize = 11f; text = ""
                    gravity = android.view.Gravity.CENTER
                    setPadding(0, dp(10f), 0, dp(2f))
                }
                card.addView(calTitle)
                card.addView(sub)
                card.addView(bar)
                card.addView(calStatus)
                card.addView(go, LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(48f)
                ).apply { topMargin = dp(10f) })
                card.addView(cancel, LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, dp(44f)
                ).apply { topMargin = dp(6f) })
                val lp = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT,
                    android.view.Gravity.BOTTOM or android.view.Gravity.CENTER_HORIZONTAL
                )
                lp.leftMargin = dp(16f); lp.rightMargin = dp(16f)
                lp.bottomMargin = dp(24f) + navBarInset()
                root.addView(card, lp)
                calView = root
                (findViewById<ViewGroup>(android.R.id.content)).addView(root, FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT
                ))
            }
            val vv = calView ?: return@runOnUiThread
            /* 每次打开都重新滑入（第一次之后 calView 已存在，不能只在创建时做动画） */
            try {
                val wpx = resources.displayMetrics.widthPixels.toFloat()
                val itp = android.view.animation.PathInterpolator(0.22f, 1f, 0.36f, 1f)
                vv.translationX = wpx
                vv.visibility = View.VISIBLE
                vv.animate().translationX(0f).setDuration(340L).setInterpolator(itp).start()
            } catch (e: Throwable) {
                vv.visibility = View.VISIBLE
            }
            /* 别再写"保持不动，会自动开始"——那是 4.68 旧流程的残留，自动开始早被删了，
               现在是必须点「开始」。第一次进入时相机还没起来（引擎是异步创建的），
               阶段推送会落在空引擎上，所以才出现"只显示一句话、没有按钮"的死页。
               改成：引擎就绪前先显示"正在启动相机"，就绪后再推阶段 10。 */
            calSub?.text = "正在启动相机…"
            calBar?.progress = 0
            calGo?.visibility = View.GONE
            calRequested = true
            if (!winkRunning) startWink()
            blinkEngine?.let {
                calRequested = false
                it.beginCalibration()
            }
        }
    }

    private fun hideCalibration() {
        runOnUiThread {
            val v = calView ?: return@runOnUiThread
            try {
                val w = resources.displayMetrics.widthPixels.toFloat()
                val itp = android.view.animation.PathInterpolator(0.45f, 0f, 0.25f, 1f)
                v.animate().translationX(w).setDuration(300L).setInterpolator(itp)
                    .withEndAction {
                        v.visibility = View.GONE
                        v.translationX = 0f
                        darkBarsOverride = false
                        syncBarsAppearance()
                    }.start()
            } catch (e: Throwable) {
                v.visibility = View.GONE
                darkBarsOverride = false
                syncBarsAppearance()
            }
        }
    }

    private fun onCalStage(stage: Int, progress: Float, count: Int) {
        runOnUiThread {
            if (calView == null) return@runOnUiThread
            val subTv = calSub ?: return@runOnUiThread
            val pv = calBar ?: return@runOnUiThread
            val btn = calGo ?: return@runOnUiThread
            btn.isEnabled = true
            calGuide?.progress = progress
            calGuide?.ok = stage != 10 || progress > 0f
            when (stage) {
                10 -> { calTitle?.text = "把脸放进圆圈里"; subTv.text = "检测到人脸就可以开始"; pv.progress = 0; btn.visibility = View.VISIBLE; btn.text = "开始" }
                20 -> { calTitle?.text = "保持睁眼"; subTv.text = "点下面的按钮开始（3 秒）"; btn.visibility = View.VISIBLE; btn.text = "继续（准备好了）" }
                21 -> { calTitle?.text = "保持睁眼"; subTv.text = "别眨眼…"; pv.progress = (progress * 1000).toInt(); btn.visibility = View.GONE }
                30 -> { calTitle?.text = "请闭上双眼"; subTv.text = "闭好之后再点按钮"; btn.visibility = View.VISIBLE; btn.text = "继续（已闭眼）" }
                31 -> { calTitle?.text = "保持闭眼"; subTv.text = "3 秒…"; pv.progress = (progress * 1000).toInt(); btn.visibility = View.GONE }
                40 -> { calTitle?.text = "单眨左眼 1 次"; subTv.text = "共 5 次，点按钮开始"; btn.visibility = View.VISIBLE; btn.text = "继续（开始左眼）"; pv.progress = 0 }
                41 -> { calTitle?.text = "单眨左眼"; subTv.text = "已识别 $count / 5"; pv.progress = (progress * 1000).toInt(); btn.visibility = View.GONE }
                50 -> { calTitle?.text = "单眨右眼 1 次"; subTv.text = "共 5 次，点按钮开始"; btn.visibility = View.VISIBLE; btn.text = "继续（开始右眼）"; pv.progress = 0 }
                51 -> { calTitle?.text = "单眨右眼"; subTv.text = "已识别 $count / 5"; pv.progress = (progress * 1000).toInt(); btn.visibility = View.GONE }
            }
        }
    }

    private fun onCalDone(th: Float) {
        diagSens = th
        diagBiasL = blinkEngine?.biasL ?: 1f
        diagBiasR = blinkEngine?.biasR ?: 1f
        hideCalibration()
        webView.post {
            webView.evaluateJavascript("window.__blinkCalDone && window.__blinkCalDone($th)", null)
        }
    }

    /** 校准引导层：Face ID 式固定圆圈 + 五官关键点 + 进度环 */
    /* ---------------- 只用线条画的人脸 ----------------
       MediaPipe 的 468 个点里挑出轮廓链：脸廓、眉、眼、鼻、唇、耳。
       不显示摄像头画面，只把这些点连成线 —— 既能看清「什么时候认错了」，
       也不必把镜头内容渲染到屏幕上。 */
    private val FACE_CHAINS: Array<IntArray> = arrayOf(
        intArrayOf(10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
            400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10),
        intArrayOf(70, 63, 105, 66, 107, 55, 65, 52, 53, 46),
        intArrayOf(300, 293, 334, 296, 336, 285, 295, 282, 283, 276),
        intArrayOf(33, 160, 158, 133, 153, 144, 33),
        intArrayOf(362, 385, 387, 263, 373, 380, 362),
        intArrayOf(168, 6, 197, 195, 5, 4, 1, 2, 98, 327, 168),
        intArrayOf(98, 327, 294, 278, 344, 440, 275, 4, 45, 220, 115, 48, 64, 98),
        intArrayOf(61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61),
        intArrayOf(78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 78),
        intArrayOf(132, 58, 172, 136, 150, 149, 176, 148, 152),
        intArrayOf(361, 288, 397, 365, 379, 378, 400, 377, 152)
    )

    private fun drawFaceWire(
        canvas: Canvas,
        lm: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>,
        mx: (Float) -> Float,
        my: (Float) -> Float,
        paint: Paint
    ) {
        FACE_CHAINS.forEachIndexed { idx, ids ->
            /* 5、6 是鼻梁/鼻翼网格：太密，换成下面的「短竖线 + 鼻底」简笔鼻子 */
            if (idx == 5 || idx == 6) return@forEachIndexed
            val path = android.graphics.Path()
            var started = false
            for (id in ids) {
                if (id < 0 || id >= lm.size) continue
                val x = mx(lm[id].x())
                val y = my(lm[id].y())
                if (!started) { path.moveTo(x, y); started = true } else path.lineTo(x, y)
            }
            if (started) canvas.drawPath(path, paint)
        }
        /* 简笔鼻子（方案 C）：鼻梁一小段竖线 + 鼻底一小段横线 */
        if (lm.size > 327) {
            val bx = mx(lm[6].x()); val by = my(lm[6].y())
            val tx = mx(lm[4].x()); val ty = my(lm[4].y())
            canvas.drawLine(bx, by, tx, ty, paint)
            val baseY = ty + resources.displayMetrics.density * 1.6f
            val w = maxOf(resources.displayMetrics.density * 7f, Math.abs(mx(lm[327].x()) - mx(lm[98].x())) * 0.42f)
            canvas.drawLine(tx - w / 2f, baseY, tx + w / 2f, baseY, paint)
        }
    }

    /** 虹膜（瞳孔）圈：468~477 是虹膜点，模型不给就跳过。圈心跟着瞳孔走，即实时视线方向 */
    private fun drawIris(
        canvas: Canvas,
        lm: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>,
        mx: (Float) -> Float,
        my: (Float) -> Float,
        paint: Paint
    ) {
        if (lm.size < 478) return
        fun circle(center: Int, from: Int, to: Int, cA: Int, cB: Int) {
            if (center >= lm.size || to >= lm.size || cA >= lm.size || cB >= lm.size) return
            val cx0 = mx(lm[center].x())
            val cy0 = my(lm[center].y())
            var r = 1f
            for (i in from..to) {
                val dx = mx(lm[i].x()) - cx0
                val dy = my(lm[i].y()) - cy0
                r = maxOf(r, hypot(dx.toDouble(), dy.toDouble()).toFloat())
            }
            /* 眼宽做上限：虹膜点缺失/偏移时不会画出一个套住整只眼的大圈，
               始终收在蓝色眼轮廓里面 */
            val ew = hypot(
                (mx(lm[cA].x()) - mx(lm[cB].x())).toDouble(),
                (my(lm[cA].y()) - my(lm[cB].y())).toDouble()
            ).toFloat()
            if (ew > 1f) r = minOf(r, ew * 0.26f).coerceAtLeast(ew * 0.10f)
            canvas.drawCircle(cx0, cy0, r, paint)
        }
        circle(468, 469, 472, 33, 133)
        circle(473, 474, 477, 362, 263)
    }

    /** 角落里的线条人脸小窗：平时隐藏，长按眼睛图标召出 */
    inner class FaceMeshView(context: android.content.Context) : View(context) {
        private var lm: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark> = emptyList()
        private var iw = 640
        private var ih = 480
        private val wire = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = 0xFF6FD3FF.toInt()
        }
        private val idle = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = 0x55FFFFFF
        }
        private val iris = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = 0xFFFFD166.toInt()
        }
        private val txt = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xFFB6E3FF.toInt()
            textSize = 11f * resources.displayMetrics.density
        }
        private var confText = ""

        /** 置信度与最像的一侧（L/R），打在左上角，方便看什么时候认错 */
        private var earText = ""

        fun setConf(conf: Float, side: Int) {
            confText = (if (side < 0) "L " else "R ") + String.format("%.2f", conf)
            invalidate()
        }

        /** 左右眼闭合度：静息应都接近 0；单眨时才有一侧冲上去 */
        fun setEar(cL: Float, cR: Float) {
            earText = String.format("cL %.2f  cR %.2f", cL, cR)
            invalidate()
        }

        fun update(list: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>, w: Int, h: Int) {
            lm = list
            if (w > 0) iw = w
            if (h > 0) ih = h
            invalidate()
        }

        private fun fdp(v: Float) = v * resources.displayMetrics.density

        override fun onDraw(canvas: Canvas) {
            val w = width.toFloat()
            val h = height.toFloat()
            if (w <= 0f || h <= 0f) return
            if (lm.isEmpty()) {
                idle.strokeWidth = fdp(1f)
                canvas.drawRect(fdp(6f), fdp(6f), w - fdp(6f), h - fdp(6f), idle)
                return
            }
            val scale = maxOf(w / iw, h / ih)
            val dw = iw * scale
            val dh = ih * scale
            val ox = (w - dw) / 2f
            val oy = (h - dh) / 2f
            wire.strokeWidth = fdp(1.5f)
            drawFaceWire(canvas, lm,
                { nx -> ox + (1f - nx) * dw },
                { ny -> oy + ny * dh }, wire)
            iris.strokeWidth = fdp(1.6f)
            drawIris(canvas, lm,
                { nx -> ox + (1f - nx) * dw },
                { ny -> oy + ny * dh }, iris)
            if (confText.isNotEmpty()) canvas.drawText(confText, fdp(8f), fdp(16f), txt)
            if (earText.isNotEmpty()) canvas.drawText(earText, fdp(8f), fdp(30f), txt)
        }
    }

    inner class CalGuideView : View(this) {
        var progress = 0f
            set(v) { field = v.coerceIn(0f, 1f); invalidate() }
        var ok = false
            set(v) { field = v; invalidate() }
        private var lm: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark> = emptyList()
        private var iw = 640
        private var ih = 480
        private val dim = Paint().apply { color = 0xB3000000.toInt() }
        private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        private val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            color = 0xFF35C759.toInt()
        }
        private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = 0xFF7FB2FF.toInt()
        }
        private val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0xFF7FB2FF.toInt() }
        private val irisPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = 0xFFFFD166.toInt()
        }

        fun set(list: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>, w: Int, h: Int) {
            lm = list; iw = w; ih = h; invalidate()
        }
        private fun dpf(v: Float) = v * resources.displayMetrics.density
        /* 线稿人脸整体缩放：圆圈大小不变，只把里面这张脸画小一点 */
        private val wireScale = 0.58f

        private fun mapX(nx: Float): Float {
            if (iw <= 0 || ih <= 0 || width == 0 || height == 0) return nx * width
            val scale = maxOf(width.toFloat() / iw, height.toFloat() / ih)
            val dw = iw * scale
            val base = (width - dw) / 2f + (1f - nx) * dw
            val cxp = width / 2f
            return cxp + (base - cxp) * wireScale
        }
        private fun mapY(ny: Float): Float {
            if (iw <= 0 || ih <= 0 || width == 0 || height == 0) return ny * height
            val scale = maxOf(width.toFloat() / iw, height.toFloat() / ih)
            val dh = ih * scale
            val base = (height - dh) / 2f + ny * dh
            /* 人脸线稿以圆圈中心为基准缩放（圆圈 cy = 0.38h） */
            val cyp = height * 0.38f
            return cyp + (base - cyp) * wireScale
        }

        override fun onDraw(canvas: Canvas) {
            val w = width.toFloat(); val h = height.toFloat()
            /* 圆圈只是**视觉引导**，不参与判定（判定看 yaw/pitch/贴边/形状一致性）。
               0.33 在 1168 宽的屏上直径只有 770px，脸稍大就顶出圆圈，容易让人以为没对准，
               所以放大到 0.42。 */
            val r = minOf(w, h) * 0.30f
            val cx = w / 2f; val cy = h * 0.38f
            canvas.saveLayer(0f, 0f, w, h, null)
            canvas.drawRect(0f, 0f, w, h, dim)
            dim.xfermode = android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.CLEAR)
            canvas.drawCircle(cx, cy, r, dim)
            dim.xfermode = null
            canvas.restore()
            ring.strokeWidth = dpf(2.5f)
            ring.color = if (ok) 0xFF35C759.toInt() else 0xAAFFFFFF.toInt()
            canvas.drawCircle(cx, cy, r, ring)
            if (progress > 0f) {
                arc.strokeWidth = dpf(6f)
                canvas.drawArc(cx - r, cy - r, cx + r, cy + r, -90f, 360f * progress, false, arc)
            }
            if (lm.isEmpty()) return
            /* 校准界面也是纯线条：脸廓/眉/眼/鼻/唇/耳 */
            line.strokeWidth = dpf(1.8f)
            drawFaceWire(canvas, lm, ::mapX, ::mapY, line)
        }
    }

    /** 扭头翻页：用 MediaPipe 关键点算出的 yaw/pitch/roll 复刻原来的甩头判定 */
    /** 当前显示方向（Surface.ROTATION_*）：相机帧要按它纠偏 */
    private fun displayRotation(): Int =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            display?.rotation ?: android.view.Surface.ROTATION_0
        } else {
            @Suppress("DEPRECATION")
            windowManager.defaultDisplay.rotation
        }

    /* ---------------- 扭头翻页：4.68 原方案（ML Kit 人脸 + 欧拉角） ----------------
       反编译 4.68 的 dex 后逐行还原：阈值、防守逻辑、上报节奏都跟当年一致。
       参数集中在 headOn() / headSpeedMin()，灵敏度不顺手只调这两个。 */

    private fun buildDetector(): com.google.mlkit.vision.face.FaceDetector =
        com.google.mlkit.vision.face.FaceDetection.getClient(
            com.google.mlkit.vision.face.FaceDetectorOptions.Builder()
                .setPerformanceMode(com.google.mlkit.vision.face.FaceDetectorOptions.PERFORMANCE_MODE_FAST)
                .setClassificationMode(com.google.mlkit.vision.face.FaceDetectorOptions.CLASSIFICATION_MODE_ALL)
                .setLandmarkMode(com.google.mlkit.vision.face.FaceDetectorOptions.LANDMARK_MODE_ALL)
                .setMinFaceSize(0.12f)
                .build()
        )

    private class TurnAnalyzer(
        private val detector: com.google.mlkit.vision.face.FaceDetector,
        private val yawTh: () -> Float,
        private val speedTh: () -> Float,
        private val debug: (Float, Float, Float, String) -> Unit,
        /** (方向, |yaw|, 角速度)：校准时要靠后两个量定阈值 */
        private val fire: (Int, Float, Float) -> Unit
    ) : ImageAnalysis.Analyzer {

        private var lastAt = 0L
        private var lastDebugAt = 0L
        private var prevY = 0f
        private var prevT = 0L
        private var hasPrev = false
        private var speed = 0f
        private var side = 0
        private var sideAt = 0L
        private var sideSpeed = 0f
        private var armed = true
        private var lastFireAt = 0L

        companion object {
            private const val PITCH_MAX = 22f
            private const val ROLL_MAX = 25f
            private const val OFF = 8f
            private const val HOLD = 120L
            private const val COOLDOWN = 700L
            private const val SPEED_TRACK = 300L
        }

        /** 阈值由外部提供：校准过就用校准值，否则退回 1~5 档估算 */
        private fun headOn(): Float = yawTh()

        private fun headSpeedMin(): Float = speedTh()

        override fun analyze(image: ImageProxy) {
            val now = System.currentTimeMillis()
            if (now - lastAt < 45) { image.close(); return }
            lastAt = now
            val media = image.image ?: run { image.close(); return }
            val w = image.width
            val h = image.height
            /* 相机分析流给的是 RGBA_8888（眨眼引擎要用），但 ML Kit 的 fromMediaImage
               只认 JPEG / YUV_420_888，直接塞 MediaImage 会抛
               "Only JPEG and YUV_420_888 are supported now" 并在分析线程里闪退。
               这里对非 YUV 的帧改走 Bitmap 通道。 */
            var tmpBmp: android.graphics.Bitmap? = null
            val input = try {
                if (image.format == android.graphics.ImageFormat.YUV_420_888 ||
                    image.format == android.graphics.ImageFormat.JPEG) {
                    InputImage.fromMediaImage(media, image.imageInfo.rotationDegrees)
                } else {
                    tmpBmp = image.toBitmap()
                    InputImage.fromBitmap(tmpBmp, image.imageInfo.rotationDegrees)
                }
            } catch (e: Throwable) {
                android.util.Log.w("TurnAnalyzer", "make input failed", e)
                image.close(); return
            }
            detector.process(input)
                .addOnSuccessListener { faces ->
                    val f = pickFace(faces, w, h)
                    val t = System.currentTimeMillis()
                    if (f == null) {
                        side = 0; sideAt = 0L; sideSpeed = 0f
                        armed = true; hasPrev = false; speed = 0f
                        report(t, 0f, 0f, 0f, "没看到脸")
                    } else {
                        onFrame(f, t)
                    }
                }
                .addOnCompleteListener {
                    image.close()
                    try { tmpBmp?.recycle() } catch (e: Throwable) {}
                }
        }

        private fun onFrame(face: com.google.mlkit.vision.face.Face, t: Long) {
            val y = face.headEulerAngleY
            val x = face.headEulerAngleX
            val r = face.headEulerAngleZ
            val ay = abs(y)
            if (hasPrev) {
                speed = speed * 0.55f + (abs(y - prevY) / maxOf(t - prevT, 1L)) * 1000f * 0.45f
            }
            prevY = y; prevT = t; hasPrev = true

            if (abs(x) >= PITCH_MAX || abs(r) >= ROLL_MAX) {
                side = 0; sideAt = 0L; sideSpeed = 0f; armed = true
                report(t, y, x, r, "没在看屏幕"); return
            }
            val on = headOn()
            if (!armed && ay < OFF) armed = true
            if (ay < on) {
                side = 0; sideAt = 0L; sideSpeed = 0f
                report(t, y, x, r, if (!armed) "回中才可再触发" else ""); return
            }
            val s = if (y > 0f) -1 else 1
            if (s != side) {
                side = s; sideAt = t; sideSpeed = speed
                report(t, y, x, r, "刚转过来"); return
            }
            if (t - sideAt < SPEED_TRACK) sideSpeed = maxOf(sideSpeed, speed)
            val why = when {
                !armed -> "回中才可再触发"
                sideSpeed < headSpeedMin() -> "太慢了，甩一下"
                t - sideAt < HOLD -> "保持一下"
                t - lastFireAt < COOLDOWN -> "冷却中"
                else -> {
                    lastFireAt = t; armed = false; fire(s, abs(y), sideSpeed); "可触发"
                }
            }
            report(t, y, x, r, why)
        }

        private fun report(t: Long, a: Float, b: Float, c: Float, why: String) {
            if (t - lastDebugAt < 200) return
            lastDebugAt = t
            debug(a, b, c, why)
        }

        private fun pickFace(
            faces: List<com.google.mlkit.vision.face.Face>, w: Int, h: Int
        ): com.google.mlkit.vision.face.Face? {
            if (faces.isEmpty()) return null
            val total = w.toFloat() * h
            fun area(f: com.google.mlkit.vision.face.Face) =
                f.boundingBox.width().toFloat() * f.boundingBox.height()
            /* 先去掉太小的（<3% 画面），再去掉比最大脸小太多的（<60%），
               剩下来的取离画面中心最近的 —— 屏幕反光里的小脸不会抢走控制权 */
            var pool = faces.filter { area(it) >= 0.03f * total }
            if (pool.isEmpty()) pool = faces
            val maxA = pool.maxOf { area(it) }
            pool = pool.filter { area(it) >= 0.6f * maxA }
            val cx = w / 2f
            val cy = h / 2f
            return pool.minByOrNull {
                hypot(
                    it.boundingBox.exactCenterX() - cx,
                    it.boundingBox.exactCenterY() - cy
                )
            }
        }
    }


    /* 音量键翻页：演奏时双手在乐器上，这是最省事的一对翻页键。
       只在网页说「现在在阅读器里」时接管，其余状态一律放行，
       否则用户想调音量却发现屏幕在翻页。 */
    /** 外接翻页键：蓝牙踏板和蓝牙键盘发的都是这几组。
     *  常见踏板出厂默认是 PageUp/PageDown，也有人配成方向键或媒体键 —— 全都认。 */
    private fun pedalDir(code: Int): Int = when (code) {
        KeyEvent.KEYCODE_PAGE_UP,
        KeyEvent.KEYCODE_DPAD_UP,
        KeyEvent.KEYCODE_DPAD_LEFT,
        KeyEvent.KEYCODE_MEDIA_PREVIOUS -> -1
        KeyEvent.KEYCODE_PAGE_DOWN,
        KeyEvent.KEYCODE_DPAD_DOWN,
        KeyEvent.KEYCODE_DPAD_RIGHT,
        KeyEvent.KEYCODE_MEDIA_NEXT -> 1
        else -> 0
    }

    /* 只在阅读器里接管按键（readerActive），其余状态一律放行 ——
       否则连了蓝牙键盘，连曲谱列表都翻不动。 */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (readerActive) {
            val code = event.keyCode
            /* 音量键不再翻页：交给系统调音量（含节拍器音量）。踏板/键盘翻页仍由 pedalDir 处理。 */
            val isVol = false
            val dir = pedalDir(code)

            if (dir != 0) {
                if (event.action == KeyEvent.ACTION_DOWN && ::webView.isInitialized) {
                    val now = System.currentTimeMillis()
                    // 按住会连续发 DOWN（键盘约 50ms 一次），节流一下，不然会翻飞
                    if (now - lastPedalAt > 110) {
                        lastPedalAt = now
                        webView.evaluateJavascript("window.__pedalTurn && window.__pedalTurn($dir)", null)
                        if (!isVol && !pedalSeen) {
                            pedalSeen = true
                            webView.evaluateJavascript("window.__pedalSeen && window.__pedalSeen()", null)
                        }
                    }
                }
                return true
            }
        }
        return super.dispatchKeyEvent(event)
    }

    /* 返回键 / 侧边返回：先问网页「有没有开着的二级界面」。
       有就关掉那一层（菜单、弹窗、面板、抽屉…），一层层退；
       全关完了才走原来的逻辑（阅读器 → 曲谱库 → 退出）。 */
    override fun onBackPressed() {
        if (calView != null && calView?.visibility == View.VISIBLE) {
            try { blinkEngine?.cancelCalibration() } catch (e: Throwable) {}
            winkWanted = false
            stopWink()
            hideCalibration()
            return
        }
        if (browserPopupRoot != null) { hideBrowserPopup(); return }
        if (browserOverlay != null) { hideAppBrowser(); return }
        if (!::webView.isInitialized) { super.onBackPressed(); return }
        webView.evaluateJavascript(
            "window.__backPressed ? (window.__backPressed() ? '1' : '0') : '0'"
        ) { r ->
            if (r == null || !r.contains("1")) {
                if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
            }
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemUI()
    }

    @Volatile private var barsMode = "normal"

    /* ---------- 应用内轻量浏览器（IMSLP 在线搜谱） ---------- */
    private val httpExec = java.util.concurrent.Executors.newFixedThreadPool(3)
    private var browserOverlay: android.widget.FrameLayout? = null
    private var browserWeb: WebView? = null
    private var browserTitle: TextView? = null
    private var browserPopup: WebView? = null
    private var browserPopupRoot: android.widget.FrameLayout? = null

    private fun hideSystemUI() { applyBarsMode(barsMode) }

    private fun applyBarsMode(mode: String) {
        android.util.Log.i("FlipBars", "applyBarsMode=$mode")
        barsMode = if (mode == "immersive") "immersive" else "normal"
        val immersive = barsMode == "immersive"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.let { controller ->
                if (immersive) {
                    /* 一次调用同时收起通知栏和小白条，避免先后执行造成闪一下 */
                    controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                    controller.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                } else {
                    controller.show(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                    controller.systemBarsBehavior = WindowInsetsController.BEHAVIOR_DEFAULT
                }
                /* 浅色模式：状态栏白底 + 深色图标；深色模式：黑底 + 浅色图标 */
                controller.setSystemBarsAppearance(
                    if (effectiveLight()) (WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS) else 0,
                    WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                )
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or (if (immersive) View.SYSTEM_UI_FLAG_HIDE_NAVIGATION else 0)
                    or (if (immersive) View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY else 0)
                    or (if (effectiveLight()) View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR else 0)
                    or (if (effectiveLight() && Build.VERSION.SDK_INT >= 26) View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR else 0)
                )
        }
    }
}
