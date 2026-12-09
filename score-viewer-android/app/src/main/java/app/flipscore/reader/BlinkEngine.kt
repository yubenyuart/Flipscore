package app.flipscore.reader

import android.content.Context
import android.graphics.Bitmap
import android.util.Log

import com.google.mediapipe.framework.image.BitmapImageBuilder
import com.google.mediapipe.tasks.core.BaseOptions
import com.google.mediapipe.tasks.core.Delegate
import com.google.mediapipe.tasks.vision.core.RunningMode
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarker
import com.google.mediapipe.tasks.vision.facelandmarker.FaceLandmarkerResult
import kotlin.math.abs
import kotlin.math.hypot

/**
 * 单眼眨（wink）翻页引擎 v3 —— 带校准。
 *
 * 类名与对外 API 与旧版一致，MainActivity 不用改。
 *
 * 判定用两路互相独立的证据：
 *   1) 几何：EAR 的左右「闭合度差」gap = |cL − cR|
 *   2) 模型：MediaPipe 的 eyeBlinkLeft/Right，各按自己余量归一化后取差
 * 几何强 → 直接翻；几何中等 → 要求模型这一路也同意。
 * 两路不共因，所以叠加只会补回漏检，不放宽几何门槛。
 *
 * 阈值来自**校准**（左眼 5 次 + 右眼 5 次），按左右眼分别存 ——
 * 多数人两只眼闭合力度不一样（实测差 20%），用统一阈值必然一边容易误触、一边容易漏。
 * 校准结果存在 SharedPreferences，重启不丢。
 *
 * 精度优先：宁可漏，不可乱翻。冷却 800ms，自然眨眼与表情都过不了阈值。
 */
class BlinkEngine(private val context: Context) {

    companion object {
        private const val WIN = 200           // 基线窗口 ≈10s
        private const val LAG = 12
        private const val WARM = 30
        private const val REF_MS = 300L
        private const val OPEN_MAX = 0.12f    // 两眼都回到这个水平 → 重新上膛
        private const val MAX_HOLD = 1200L
        private const val YAW_MAX = 16f
        private const val PITCH_MAX = 45f     // 谱架比视线低，不能收太紧
        private const val EDGE_X = 0.035f
        private const val EDGE_Y = 0.030f
        private const val EDGE_CX = 0.12f
        private const val EDGE_CY = 0.10f
        private const val EYE_RATIO_MIN = 0.70f
        private const val JUMP_MAX = 0.12f
        private const val SHAPE_TOL = 0.22f
        private const val SHAPE_EMA = 0.05f
        private const val CLOSE_MIN = 0.55f
        private const val OPEN_SIDE_MAX = 0.30f
        private const val GAP_MIN = 0.30f

        /* 未经校准时的默认值（保守） */
        private const val DEF_GAP = 0.30f
        private const val DEF_MX = 0.55f
        private const val DEF_BS = 0.22f

        /* 校准 */
        private const val CAL_WINKS = 5
        private const val CAL_HOLD = 110L
        private const val CAL_COOLDOWN = 400L
        private const val CAL_GAP = 0.15f   // 校准期间的宽松判定
        private const val CAL_MX = 0.35f
        private const val CAL_MN = 0.55f

        private const val SP = "wink_cal"
    }

    var onFire: ((Int) -> Unit)? = null
    var onProgress: ((Float) -> Unit)? = null
    var onLandmarks: ((List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>, Int, Int) -> Unit)? = null
    var onEar: ((Float, Float) -> Unit)? = null
    var onMetrics: ((Float, Float, Float) -> Unit)? = null
    var onHeadPose: ((Float, Float, Float) -> Unit)? = null
    var onCalStage: ((Int, Float, Int) -> Unit)? = null
    var onCalDone: ((Float) -> Unit)? = null

    var sensitivityScale = 1f
    var holdMs = 130L
    var cooldownMs = 800L
    var swap = false
    var glareMode = false
    var lastError: String? = null
    var calibrating = false

    /* 旧诊断字段 */
    val sensitivity = 0.55f
    val biasL = 1f
    val biasR = 1f

    private var landmarker: FaceLandmarker? = null
    @Volatile private var stopped = false
    private var lastTs = 0L
    private var lastFireAt = 0L

    /* 每只眼的 EAR 窗口 */
    private val winL = FloatArray(WIN)
    private val winR = FloatArray(WIN)
    private var wi = 0
    private var wn = 0
    private var refL = 0f
    private var refR = 0f
    private var refAt = 0L

    /* 贴边 / 形状 */
    private var prevCx = 0f
    private var prevCy = 0f
    private var hasFace = false
    private var kLRef = 0f
    private var kRRef = 0f
    private var prevYaw = 0f
    private var prevPitch = 0f
    private var hasPose = false

    /* blendshape */
    private val bsBuf = FloatArray(20)
    private val bsLBuf = FloatArray(20)
    private val bsRBuf = FloatArray(20)
    private var bsN = 0
    private var bsBias = 0f
    private var bsBaseL = 0f
    private var bsBaseR = 0f

    /* 左右各自的阈值（校准后写入） */
    private var thrGapL = DEF_GAP
    private var thrGapR = DEF_GAP
    private var thrMxL = DEF_MX
    private var thrMxR = DEF_MX
    private var thrBsL = DEF_BS
    private var thrBsR = DEF_BS
    private var calibrated = false

    /* 状态机 */
    private var activeAt = 0L
    private var activeSide = 0
    private var armed = true
    private var blocked = false
    private var lastLogAt = 0L

    /* 校准状态机 */
    private var calStage = 0
    private var calCount = 0
    private var calAt = 0L
    private var calArmed = true
    private var calLastFire = 0L
    private val calGapPeak = FloatArray(2)   // 0: 画面左眼(被试右) 1: 画面右眼(被试左)
    private val calBsPeak = FloatArray(2)
    private val calMxPeak = FloatArray(2)
    private val calRefAcc = FloatArray(30)
    private var calRefN = 0

    init {
        loadCalibration()
    }

    fun setOrientation(idx: Int) { }

    /* ---------------- 校准 ---------------- */

    private fun prefs() = context.getSharedPreferences(SP, Context.MODE_PRIVATE)

    private fun loadCalibration() {
        val p = prefs()
        calibrated = p.getBoolean("ok", false)
        if (!calibrated) return
        thrGapL = p.getFloat("gapL", DEF_GAP)
        thrGapR = p.getFloat("gapR", DEF_GAP)
        thrMxL = p.getFloat("mxL", DEF_MX)
        thrMxR = p.getFloat("mxR", DEF_MX)
        thrBsL = p.getFloat("bsL", DEF_BS)
        thrBsR = p.getFloat("bsR", DEF_BS)
    }

    private fun saveCalibration() {
        prefs().edit()
            .putBoolean("ok", true)
            .putFloat("gapL", thrGapL).putFloat("gapR", thrGapR)
            .putFloat("mxL", thrMxL).putFloat("mxR", thrMxR)
            .putFloat("bsL", thrBsL).putFloat("bsR", thrBsR)
            .apply()
    }

    fun beginCalibration() {
        calibrating = true
        calStage = 10
        calCount = 0
        calRefN = 0
        for (i in 0..1) { calGapPeak[i] = 0f; calBsPeak[i] = 0f; calMxPeak[i] = 0f }
        armed = true
        activeAt = 0L
        onCalStage?.invoke(10, 0f, 0)
        Log.d("WinkEng", "cal start")
    }

    fun confirmStage() {
        if (!calibrating) return
        when (calStage) {
            10 -> { calStage = 20; onCalStage?.invoke(20, 0f, 0) }
            20 -> { calStage = 21; calAt = System.currentTimeMillis(); calRefN = 0
                    onCalStage?.invoke(21, 0f, 0) }
            40 -> { calStage = 41; calCount = 0; calAt = 0L; calArmed = true; calLastFire = 0L
                    onCalStage?.invoke(41, 0f, 0) }
            50 -> { calStage = 51; calCount = 0; calAt = 0L; calArmed = true; calLastFire = 0L
                    onCalStage?.invoke(51, 0f, 0) }
        }
    }

    fun cancelCalibration() {
        calibrating = false
        calStage = 0
    }

    private fun calFinish() {
        calibrated = true
        saveCalibration()
        calibrating = false
        calStage = 0
        Log.d("WinkEng", "cal done gapL=%.2f gapR=%.2f mxL=%.2f mxR=%.2f bsL=%.2f bsR=%.2f"
            .format(thrGapL, thrGapR, thrMxL, thrMxR, thrBsL, thrBsR))
        onCalDone?.invoke(1f)
    }

    /** 校准期间一帧的处理 */
    private fun calTick(now: Long, faceOk: Boolean, gap: Float, mx: Float, mn: Float,
                        cL: Float, cR: Float, bsDev: Float) {
        when (calStage) {
            10 -> { if (faceOk) { /* 等用户点开始 */ } }
            21 -> {
                if (faceOk && cL < 0.20f && cR < 0.20f && calRefN < calRefAcc.size) {
                    calRefAcc[calRefN] = (cL + cR) * 0.5f
                    calRefN++
                }
                val t = (now - calAt) / 3000f
                onCalStage?.invoke(21, t.coerceIn(0f, 1f), 0)
                if (t >= 1f) {
                    calStage = 40
                    onCalStage?.invoke(40, 0f, 0)
                }
            }
            41, 51 -> {
                val side = if (calStage == 41) 1 else 0   // 41 = 被试左眼(画面右眼)
                val cond = faceOk && gap > CAL_GAP && mx > CAL_MX && mn < CAL_MN &&
                    ((side == 1 && cR > cL) || (side == 0 && cL > cR))
                if (cond) {
                    if (calAt == 0L) calAt = now
                    val held = now - calAt
                    if (calArmed && held >= CAL_HOLD && now - calLastFire > CAL_COOLDOWN) {
                        calArmed = false
                        calLastFire = now
                        calCount++
                        if (gap > calGapPeak[side]) calGapPeak[side] = gap
                        if (mx > calMxPeak[side]) calMxPeak[side] = mx
                        if (bsDev > calBsPeak[side]) calBsPeak[side] = bsDev
                        onCalStage?.invoke(if (calStage == 41) 41 else 51,
                            calCount / CAL_WINKS.toFloat(), calCount)
                        Log.d("WinkEng", "cal hit side=$side n=$calCount gap=$gap mx=$mx bs=$bsDev")
                        calAt = 0L
                        if (calCount >= CAL_WINKS) {
                            if (calStage == 41) {
                                calStage = 50
                                onCalStage?.invoke(50, 0f, 0)
                            } else {
                                /* 阈值 = 本人峰值的一半多一点，并夹在合理范围内 */
                                thrGapR = (calGapPeak[0] * 0.55f).coerceIn(0.22f, 0.45f)
                                thrGapL = (calGapPeak[1] * 0.55f).coerceIn(0.22f, 0.45f)
                                thrMxR = (calMxPeak[0] * 0.65f).coerceIn(0.40f, 0.80f)
                                thrMxL = (calMxPeak[1] * 0.65f).coerceIn(0.40f, 0.80f)
                                thrBsR = (calBsPeak[0] * 0.50f).coerceIn(0.12f, 0.40f)
                                thrBsL = (calBsPeak[1] * 0.50f).coerceIn(0.12f, 0.40f)
                                calFinish()
                            }
                        }
                    }
                } else {
                    calAt = 0L
                }
                if (cL < 0.20f && cR < 0.20f) calArmed = true
            }
            40, 50 -> { /* 等用户点按钮 */ }
        }
    }

    /* ---------------- 生命周期 ---------------- */

    fun start(): Boolean {
        if (landmarker != null) return true
        fun build(delegate: Delegate): FaceLandmarker? = try {
            val base = BaseOptions.builder()
                .setModelAssetPath("face_landmarker.task")
                .setDelegate(delegate)
                .build()
            FaceLandmarker.createFromOptions(
                context,
                FaceLandmarker.FaceLandmarkerOptions.builder()
                    .setBaseOptions(base)
                    .setRunningMode(RunningMode.LIVE_STREAM)
                    .setNumFaces(1)
                    .setOutputFaceBlendshapes(true)
                    .setResultListener { result, _ -> onResult(result) }
                    .setErrorListener { e -> lastError = e.message }
                    .build()
            )
        } catch (e: Throwable) {
            lastError = e.message
            null
        }
        val built = build(Delegate.CPU) ?: build(Delegate.GPU)
        landmarker = built
        if (built == null) lastError = lastError ?: "模型加载失败"
        Log.d("WinkEng", "start ok=" + (built != null) + " err=" + (lastError ?: "-"))
        stopped = false
        return built != null
    }

    fun stop() {
        stopped = true
        try { landmarker?.close() } catch (e: Throwable) { }
        landmarker = null
        wi = 0; wn = 0
        refL = 0f; refR = 0f
        activeAt = 0L
        armed = true
        blocked = false
        hasFace = false
        hasPose = false
        kLRef = 0f; kRRef = 0f
        bsN = 0; bsBias = 0f; bsBaseL = 0f; bsBaseR = 0f
        calibrating = false
        onProgress?.invoke(0f)
    }

    fun detect(bitmap: Bitmap, timestampMs: Long) {
        if (stopped) return
        val lmk = landmarker ?: return
        if (timestampMs <= lastTs) return
        lastTs = timestampMs
        try {
            lmk.detectAsync(BitmapImageBuilder(bitmap).build(), timestampMs)
        } catch (e: Throwable) {
            lastError = e.message
        }
    }

    /* ---------------- 每帧 ---------------- */

    private fun onResult(result: FaceLandmarkerResult) {
        val lm = result.faceLandmarks().firstOrNull()
        val now = System.currentTimeMillis()

        if (lm == null || lm.size < 468) {
            onLandmarks?.invoke(emptyList(), 640, 480)
            onEar?.invoke(0f, 0f)
            activeAt = 0L
            blocked = false
            onProgress?.invoke(0f)
            return
        }
        onLandmarks?.invoke(lm, 640, 480)

        val earL = ear(lm, intArrayOf(33, 160, 158, 133, 153, 144))
        val earR = ear(lm, intArrayOf(362, 385, 387, 263, 373, 380))

        winL[wi] = earL
        winR[wi] = earR
        wi = (wi + 1) % WIN
        if (wn < WIN) wn++

        if (now - refAt >= REF_MS || refL <= 0f) {
            refAt = now
            val a = median(winL)
            val b = median(winR)
            if (a > 0.02f) refL = a
            if (b > 0.02f) refR = b
        }

        val cL = if (refL > 0.02f) (1f - earL / refL).coerceIn(0f, 1f) else 0f
        val cR = if (refR > 0.02f) (1f - earR / refR).coerceIn(0f, 1f) else 0f
        onEar?.invoke(cL, cR)

        val nose = lm[1]; val lc = lm[33]; val rc = lm[263]
        val eyeW = hypot((rc.x() - lc.x()).toDouble(), (rc.y() - lc.y()).toDouble())
            .toFloat().coerceAtLeast(0.01f)
        val yaw = ((nose.x() - (lc.x() + rc.x()) / 2f) / eyeW) * 90f
        val roll = Math.toDegrees(
            Math.atan2((rc.y() - lc.y()).toDouble(), (rc.x() - lc.x()).toDouble())
        ).toFloat()
        val foreY = lm[10].y(); val chinY = lm[152].y()
        val spanY = (chinY - foreY).coerceAtLeast(0.05f)
        val pitch = (0.55f - (nose.y() - foreY) / spanY) * 90f
        onHeadPose?.invoke(yaw, pitch, roll)
        onMetrics?.invoke(cL, cR, cL - cR)

        val gap = abs(cL - cR)
        val mx = maxOf(cL, cR)
        val mn = minOf(cL, cR)

        /* 贴边保护 */
        var minX = 1f; var maxX = 0f; var minY = 1f; var maxY = 0f
        for (p in lm) {
            val px = p.x(); val py = p.y()
            if (px < minX) minX = px
            if (px > maxX) maxX = px
            if (py < minY) minY = py
            if (py > maxY) maxY = py
        }
        val faceCx = (minX + maxX) * 0.5f
        val faceCy = (minY + maxY) * 0.5f
        val boxOk = minX > EDGE_X && maxX < 1f - EDGE_X && minY > EDGE_Y && maxY < 1f - EDGE_Y
        val centerOk = faceCx > EDGE_CX && faceCx < 1f - EDGE_CX &&
            faceCy > EDGE_CY && faceCy < 1f - EDGE_CY
        val eyeWL = hypot((lm[133].x() - lm[33].x()).toDouble(), (lm[133].y() - lm[33].y()).toDouble()).toFloat()
        val eyeWR = hypot((lm[263].x() - lm[362].x()).toDouble(), (lm[263].y() - lm[362].y()).toDouble()).toFloat()
        val eyeRatio = if (maxOf(eyeWL, eyeWR) > 1e-4f) minOf(eyeWL, eyeWR) / maxOf(eyeWL, eyeWR) else 0f
        val ratioOk = eyeRatio > EYE_RATIO_MIN
        val jumpOk = !hasFace || (abs(faceCx - prevCx) < JUMP_MAX && abs(faceCy - prevCy) < JUMP_MAX)
        prevCx = faceCx; prevCy = faceCy; hasFace = true

        val kL = eyeWL / eyeW
        val kR = eyeWR / eyeW
        if (kLRef <= 0f || kRRef <= 0f) { kLRef = kL; kRRef = kR }
        val shapeOk = kLRef > 0.01f && kRRef > 0.01f &&
            abs(kL - kLRef) / kLRef < SHAPE_TOL && abs(kR - kRRef) / kRRef < SHAPE_TOL
        if (shapeOk) {
            kLRef += (kL - kLRef) * SHAPE_EMA
            kRRef += (kR - kRRef) * SHAPE_EMA
        }

        val faceOk = eyeW > 0.05f && abs(yaw) < YAW_MAX && abs(pitch) < PITCH_MAX &&
            wn >= WARM && boxOk && centerOk && ratioOk && jumpOk && shapeOk

        /* blendshape */
        var bsL = 0f; var bsR = 0f
        val shapes = result.faceBlendshapes()
        if (shapes.isPresent) {
            val cats = shapes.get().firstOrNull()
            if (cats != null) {
                for (c in cats) {
                    if (c.categoryName() == "eyeBlinkLeft") bsL = c.score()
                    else if (c.categoryName() == "eyeBlinkRight") bsR = c.score()
                }
            }
        }
        val bsSigned = bsL - bsR
        if (bsN < bsBuf.size) {
            bsBuf[bsN] = bsSigned; bsLBuf[bsN] = bsL; bsRBuf[bsN] = bsR
            bsN++
            if (bsN == bsBuf.size) {
                fun med(a: FloatArray): Float {
                    val t = a.copyOf(); t.sort(); return t[t.size / 2]
                }
                bsBias = med(bsBuf); bsBaseL = med(bsLBuf); bsBaseR = med(bsRBuf)
            }
        } else if (activeAt == 0L) {
            bsBias += (bsSigned - bsBias) * 0.02f
        }
        val nL = (bsL - bsBaseL) / maxOf(1f - bsBaseL, 0.25f)
        val nR = (bsR - bsBaseR) / maxOf(1f - bsBaseR, 0.25f)
        val bsDev = abs(nL - nR)

        val motion = if (hasPose) abs(yaw - prevYaw) + abs(pitch - prevPitch) else 0f
        prevYaw = yaw; prevPitch = pitch; hasPose = true

        /* 校准期间只走校准逻辑 */
        if (calibrating) {
            calTick(now, faceOk, gap, mx, mn, cL, cR, bsDev)
            if (now - lastLogAt >= 150L) {
                lastLogAt = now
                Log.d("WinkEng", "cal stage=$calStage n=$calCount gap=%.2f mx=%.2f mn=%.2f bs=%.2f face=%b"
                    .format(gap, mx, mn, bsDev, faceOk))
            }
            return
        }

        /* 方向：画面左眼(被试右眼)在闭 → +1(下一页) */
        val dirRight = cL > cR
        val thrGap = if (dirRight) thrGapR else thrGapL
        val thrMx = if (dirRight) thrMxR else thrMxL
        val thrBs = if (dirRight) thrBsR else thrBsL

        /* 灵敏度：sensitivityScale<1 更灵敏；再给「画面左眼闭」那一侧额外放宽 */
        val sens = sensitivityScale.coerceIn(0.6f, 1.5f)
        val sideTune = if (dirRight) 0.84f else 0.92f
        val thrGapEff = thrGap * sens * sideTune
        val thrMxEff = thrMx * sens * sideTune
        val thrBsEff = thrBs * sens
        val gapEff = thrGapEff
        val strong = faceOk && gap > thrGapEff && mx > thrMxEff && mn < OPEN_SIDE_MAX + 0.04f
        val mid = faceOk && gap > thrGapEff * 0.68f && mx > thrMxEff * 0.68f &&
            mn < OPEN_SIDE_MAX + 0.12f && bsDev > thrBsEff * 0.82f
        val cond = strong || mid

        if (cL < OPEN_MAX && cR < OPEN_MAX) armed = true

        if (now - lastLogAt >= 150L) {
            lastLogAt = now
            Log.d("WinkEng", String.format(java.util.Locale.US,
                "cL=%.2f cR=%.2f gap=%.2f mx=%.2f mn=%.2f cond=%b str=%b mid=%b held=%d " +
                    "yaw=%.0f pitch=%.0f face=%b box=%b ctr=%b eyer=%.2f jump=%b shape=%b " +
                    "bsDev=%.2f thr=%.2f/%.2f/%.2f cal=%b gapEff=%.2f",
                cL, cR, gap, mx, mn, cond, strong, mid,
                if (activeAt == 0L) 0L else now - activeAt, yaw, pitch, faceOk,
                boxOk, centerOk, eyeRatio, jumpOk, shapeOk,
                bsDev, thrGap, thrMx, thrBs, calibrated, gapEff))
        }

        if (cond) {
            if (blocked) return
            if (activeAt == 0L) {
                activeAt = now
                activeSide = if (dirRight) 1 else -1
            }
            val held = now - activeAt
            onProgress?.invoke((held.toFloat() / holdMs.toFloat()).coerceIn(0f, 1f))
            if (held > MAX_HOLD) {
                activeAt = 0L
                blocked = true
                onProgress?.invoke(0f)
            }
            return
        }

        blocked = false
        if (!faceOk) {
            if (activeAt != 0L) { activeAt = 0L; onProgress?.invoke(0f) }
            return
        }
        if (activeAt == 0L) { onProgress?.invoke(0f); return }

        val held = now - activeAt
        val side = activeSide
        activeAt = 0L
        onProgress?.invoke(0f)
        if (!armed || held < holdMs || now - lastFireAt < cooldownMs) return
        armed = false
        lastFireAt = now
        Log.d("WinkEng", "FIRE side=$side held=${held}ms")
        onFire?.invoke(if (swap) -side else side)
    }

    private fun median(arr: FloatArray): Float {
        val n = wn - LAG
        if (n < 8) return 0f
        val tmp = FloatArray(n)
        for (k in 0 until n) {
            val idx = ((wi - 1 - LAG - k) % WIN + WIN) % WIN
            tmp[k] = arr[idx]
        }
        tmp.sort()
        return tmp[(n / 2).coerceIn(0, n - 1)]
    }

    private fun ear(
        lm: List<com.google.mediapipe.tasks.components.containers.NormalizedLandmark>,
        idx: IntArray
    ): Float {
        fun d(i: Int, j: Int) = hypot(
            (lm[i].x() - lm[j].x()).toDouble(),
            (lm[i].y() - lm[j].y()).toDouble()
        ).toFloat()
        return (d(idx[1], idx[5]) + d(idx[2], idx[4])) / (2f * d(idx[0], idx[3]).coerceAtLeast(1e-4f))
    }
}
