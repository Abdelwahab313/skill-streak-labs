package com.skillstreak.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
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

// 008 FR-001, FR-004–FR-009: renders the record the app wrote; computes nothing.
class SkillstreakWidget : GlanceAppWidget() {
  override suspend fun provideGlance(context: Context, id: GlanceId) {
    val record = WidgetRecord.parse(WidgetStore.read(context)) ?: WidgetRecord.placeholder()
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("skillstreak://today")).setPackage(context.packageName)
    provideContent {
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
