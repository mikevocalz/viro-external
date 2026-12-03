package com.margelo.nitro.nativepanels.whiteboard

import android.graphics.Typeface

/**
 * Android stand-ins for QuickDraw's CSS font stacks, at weight 500 like
 * `shapes.js`. QuickDraw 0.3.0 draws `draw` text in Libre Baskerville, which
 * it ships only as WOFF2; Android's serif family is the nearest system face.
 */
internal object BoardTypefaces {
  private const val WEIGHT = 500

  private val faces: Map<BoardFont, Typeface> by lazy {
    mapOf(
      BoardFont.DRAW to Typeface.create(Typeface.SERIF, WEIGHT, false),
      BoardFont.SANS to Typeface.create(Typeface.SANS_SERIF, WEIGHT, false),
      BoardFont.SERIF to Typeface.create(Typeface.SERIF, WEIGHT, false),
      BoardFont.MONO to Typeface.create(Typeface.MONOSPACE, WEIGHT, false),
    )
  }

  fun typeface(font: BoardFont): Typeface = faces.getValue(font)
}
