package app.flipscore.reader

import android.graphics.Bitmap

/**
 * 眼镜反光处理。
 *
 * 单帧图像里，镜片上的高光是**已经丢失的信息**，任何修补都是"猜"。所以这里只做两件事：
 *   1) 判断眼部区域被反光破坏到什么程度（ratio），用来决定"要不要降级"；
 *   2) 把高光点用邻域均值反复扩散掉（clean），让送进模型的图不至于有一块死白。
 *
 * 真正的鲁棒性靠上层：反光严重时，虹膜视线那一项自动降权，判据交给
 * 「全脸肌肉模板 + 头姿」——眉毛、脸颊、嘴角并不被镜片遮挡。
 */
object Glare {

    /** 高光判定：够亮且接近中性色（镜片反光通常是白/蓝白，饱和度低） */
    private fun isBlown(c: Int): Boolean {
        val r = (c shr 16) and 0xFF
        val g = (c shr 8) and 0xFF
        val b = c and 0xFF
        val mx = maxOf(r, g, b)
        if (mx < 238) return false
        val mn = minOf(r, g, b)
        return mx - mn < 30
    }

    /**
     * 统计眼部区域（按高度比例 yFrom..yTo、宽度 20%~80%）的高光占比。
     * 隔行隔列采样，640x480 上一帧约 2 万次取点，20fps 下开销可忽略。
     */
    fun ratio(bmp: Bitmap, yFrom: Float = 0.22f, yTo: Float = 0.58f): Float {
        val w = bmp.width
        val h = bmp.height
        if (w < 8 || h < 8) return 0f
        val x0 = (w * 0.18f).toInt()
        val x1 = (w * 0.82f).toInt().coerceAtMost(w - 1)
        val y0 = (h * yFrom).toInt().coerceIn(0, h - 1)
        val y1 = (h * yTo).toInt().coerceIn(y0 + 1, h)
        val row = IntArray(w)
        var blown = 0
        var total = 0
        var y = y0
        while (y < y1) {
            bmp.getPixels(row, 0, w, 0, y, w, 1)
            var x = x0
            while (x <= x1) {
                if (isBlown(row[x])) blown++
                total++
                x += 3
            }
            y += 3
        }
        return if (total == 0) 0f else blown.toFloat() / total.toFloat()
    }

    /**
     * 反光修补：在眼部区域内，把所有高光点替换成「上下左右近邻」的均值，重复两轮。
     * 不做复杂修复——镜片后的真实纹理由模型自己按上下文去补，这里只要不留死白。
     */
    fun clean(bmp: Bitmap, yFrom: Float = 0.20f, yTo: Float = 0.60f, rounds: Int = 2) {
        val w = bmp.width
        val h = bmp.height
        if (w < 8 || h < 8) return
        val x0 = (w * 0.15f).toInt().coerceAtLeast(1)
        val x1 = (w * 0.85f).toInt().coerceAtMost(w - 2)
        val y0 = (h * yFrom).toInt().coerceAtLeast(1)
        val y1 = (h * yTo).toInt().coerceAtMost(h - 2)
        val row = IntArray(w)
        repeat(rounds) {
            for (y in y0..y1) {
                bmp.getPixels(row, 0, w, 0, y, w, 1)
                var changed = false
                for (x in x0..x1) {
                    if (!isBlown(row[x])) continue
                    val up = row[x] // 同一行左右先做，逐轮扩散
                    val left = average(row, x - 1, x + 1)
                    val right = average(row, x + 1, x + 1)
                    val mid = (left + right) / 2
                    row[x] = blend(mid, up.toLong().toInt())
                    changed = true
                }
                if (changed) bmp.setPixels(row, 0, w, 0, y, w, 1)
            }
        }
    }

    private fun average(row: IntArray, from: Int, to: Int): Int {
        var r = 0L; var g = 0L; var b = 0L; var n = 0
        val a = from.coerceAtLeast(0)
        val t = to.coerceAtMost(row.size - 1)
        var i = a
        while (i <= t) {
            val c = row[i]
            val brightness = ((c shr 16 and 0xFF) + (c shr 8 and 0xFF) + (c and 0xFF)) / 3
            if (brightness < 238) {
                r += (c shr 16) and 0xFF
                g += (c shr 8) and 0xFF
                b += c and 0xFF
                n++
            }
            i++
        }
        if (n == 0) return row[from.coerceIn(0, row.size - 1)]
        return (0xFF shl 24) or ((r / n).toInt() shl 16) or ((g / n).toInt() shl 8) or (b / n).toInt()
    }

    private fun blend(neighbor: Int, orig: Int): Int {
        // 七成取邻域、三成保留原值：既有去高光的效果，又不至于把镜框边缘糊成一片
        val r = ((neighbor shr 16 and 0xFF) * 7 + (orig shr 16 and 0xFF) * 3) / 10
        val g = ((neighbor shr 8 and 0xFF) * 7 + (orig shr 8 and 0xFF) * 3) / 10
        val b = ((neighbor and 0xFF) * 7 + (orig and 0xFF) * 3) / 10
        return (0xFF shl 24) or (r shl 16) or (g shl 8) or b
    }
}
