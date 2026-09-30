package com.skillstreak.widget

import org.json.JSONObject

// 008 data-model.md "The widget record": the reader is dumb; anything unreadable is the placeholder.
data class WidgetRecord(
  val state: String,
  val nextDayAt: Long,
  val title: String,
  val line: String,
  val pendingLine: String,
  val labelFont: String,
  val streakLine: String?,
) {
  fun isPending(nowMs: Long): Boolean = state != "none" && nowMs >= nextDayAt

  companion object {
    const val PLACEHOLDER_TITLE = "skillstreak"
    const val PLACEHOLDER_LINE = "not started"

    fun placeholder() = WidgetRecord("none", Long.MAX_VALUE, PLACEHOLDER_TITLE, PLACEHOLDER_LINE, PLACEHOLDER_LINE, "mono", null)

    fun parse(json: String?): WidgetRecord? {
      if (json == null) return null
      return try {
        val o = JSONObject(json)
        if (o.getInt("v") != 1) return null
        WidgetRecord(
          state = o.getString("state"),
          nextDayAt = o.getLong("next_day_at"),
          title = o.getString("title"),
          line = o.getString("line"),
          pendingLine = o.getString("pending_line"),
          labelFont = o.getString("label_font"),
          streakLine = if (o.has("streak_line")) o.getString("streak_line") else null,
        )
      } catch (e: Exception) {
        null
      }
    }
  }
}
