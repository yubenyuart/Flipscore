package app.flipscore.reader

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * 「更新下载失败」通知里的「重试」按钮：
 * 点通知上的按钮时，直接拉起应用并把重试动作交给网页层。
 */
class UpdateRetryReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val i = Intent(context, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("retry_update", true)
        }
        try {
            context.startActivity(i)
        } catch (e: Throwable) {
            android.util.Log.w("Update", "retry receiver start failed", e)
        }
    }
}
