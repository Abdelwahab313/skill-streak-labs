package com.skillstreak.widget

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Column
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.padding
import androidx.glance.text.FontFamily
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow

// 008 FR-001, FR-004–FR-009: renders the record the app wrote; computes nothing.
class SkillstreakWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("skillstreak://today")).setPackage(context.packageName)
    val stored = storedRecord(context)
    provideContent {
      // A running session is recomposed, not re-provided: the record must be observable state.
      val json by stored.collectAsState(initial = WidgetStore.read(context))
      val record = WidgetRecord.parse(json) ?: WidgetRecord.placeholder()
      val pending = record.isPending(System.currentTimeMillis())
      val family = if (record.labelFont == "sans") FontFamily.SansSerif else FontFamily.Monospace
      val lineColor = when {
        pending -> Colors.text
        record.state == "done" -> Colors.accent
        record.state == "due" -> Colors.text
        else -> Colors.textMuted
      }
      Column(
        modifier = GlanceModifier
          .fillMaxSize()
          .background(Color(Colors.canvas))
          .padding(12.dp)
          .clickable(actionStartActivity(open)),
      ) {
        Text(record.title, style = TextStyle(color = ColorProvider(Color(Colors.textMuted)), fontSize = 14.sp, fontFamily = family), maxLines = 1)
        Text(if (pending) record.pendingLine else record.line, style = TextStyle(color = ColorProvider(Color(lineColor)), fontSize = 18.sp, fontFamily = family), maxLines = 1)
        record.streakLine?.let {
          Text(it, style = TextStyle(color = ColorProvider(Color(Colors.textMuted)), fontSize = 14.sp, fontFamily = family), maxLines = 1)
        }
      }
    }
  }
}

private fun storedRecord(context: Context): Flow<String?> = callbackFlow {
  val prefs = context.getSharedPreferences(WidgetStore.FILE, Context.MODE_PRIVATE)
  val listener = SharedPreferences.OnSharedPreferenceChangeListener { p, key ->
    if (key == WidgetStore.KEY || key == null) trySend(p.getString(WidgetStore.KEY, null))
  }
  prefs.registerOnSharedPreferenceChangeListener(listener)
  send(prefs.getString(WidgetStore.KEY, null))
  awaitClose { prefs.unregisterOnSharedPreferenceChangeListener(listener) }
}
