package com.viroexternal.metawearables

import android.content.Context
import com.meta.wearable.dat.mockdevice.MockDeviceKit
import com.meta.wearable.dat.mockdevice.api.GlassesModel
import expo.modules.kotlin.Promise

/**
 * Mock Device Kit bridge, compiled only when the app ships `mwdat-mockdevice`
 * (the config plugin's `modules` includes `mockdevice`). The other build has
 * a stub with the same members that rejects, so a release app without the
 * artifact contains no reference to its classes.
 */
internal object MockDeviceSupport {
  fun enable(context: Context, model: String?, promise: Promise) {
    val kit = MockDeviceKit.getInstance(context)
    kit.enable()
    val glassesModel = runCatching {
      GlassesModel.valueOf((model ?: "RAYBAN_META").uppercase())
    }.getOrElse { GlassesModel.RAYBAN_META }
    kit.pairGlasses(glassesModel).fold(
      onSuccess = { promise.resolve(true) },
      onFailure = { e, _ -> promise.reject("ERR_MOCK", e.description, null) }
    )
  }

  fun disable(context: Context) {
    MockDeviceKit.getInstance(context).disable()
  }
}
