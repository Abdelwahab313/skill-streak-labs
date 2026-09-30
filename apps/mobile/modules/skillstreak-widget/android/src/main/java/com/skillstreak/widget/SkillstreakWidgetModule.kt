package com.skillstreak.widget

import android.content.Context
import androidx.glance.appwidget.updateAll
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// 008 FR-002, FR-003: the app writes the rendered record; this module stores it and re-renders.
class SkillstreakWidgetModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("SkillstreakWidget")

    AsyncFunction("setWidgetState") Coroutine { json: String ->
      WidgetStore.write(context, json)
      SkillstreakWidget().updateAll(context)
    }

    AsyncFunction("clearWidgetState") Coroutine { ->
      WidgetStore.clear(context)
      SkillstreakWidget().updateAll(context)
    }
  }
}
