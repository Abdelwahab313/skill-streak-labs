package com.skillstreak.widget

import android.content.Context

object WidgetStore {
  const val FILE = "skillstreak_widget"
  const val KEY = "state_v1"

  // commit(), not apply(): the widget must never read a half-written value.
  suspend fun write(context: Context, json: String) {
    context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putString(KEY, json).commit()
  }

  suspend fun clear(context: Context) {
    context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().remove(KEY).commit()
  }

  fun read(context: Context): String? =
    context.getSharedPreferences(FILE, Context.MODE_PRIVATE).getString(KEY, null)
}
