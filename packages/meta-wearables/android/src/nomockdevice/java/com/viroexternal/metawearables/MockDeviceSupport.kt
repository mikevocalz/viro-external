package com.viroexternal.metawearables

import android.content.Context
import expo.modules.kotlin.Promise

/**
 * Build without `mwdat-mockdevice` (the config plugin's default module set).
 * Mock calls reject instead of loading classes the app does not ship.
 */
internal object MockDeviceSupport {
  private const val UNAVAILABLE =
    "Mock Device Kit is not in this build. Add \"mockdevice\" to the @viro-external/meta-wearables plugin's modules and run prebuild."

  fun enable(context: Context, model: String?, promise: Promise) {
    promise.reject("ERR_MOCK_UNAVAILABLE", UNAVAILABLE, null)
  }

  fun disable(context: Context) {
    // Nothing was enabled in this build.
  }
}
