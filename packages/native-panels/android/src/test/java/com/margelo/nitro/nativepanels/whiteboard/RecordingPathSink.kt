package com.margelo.nitro.nativepanels.whiteboard

/** Records path commands as strings, for asserting geometry without Android. */
internal class RecordingPathSink : PathSink {
  val commands = ArrayList<String>()

  override fun moveTo(x: Double, y: Double) {
    commands.add("M $x $y")
  }

  override fun lineTo(x: Double, y: Double) {
    commands.add("L $x $y")
  }

  override fun quadTo(cx: Double, cy: Double, x: Double, y: Double) {
    commands.add("Q $cx $cy $x $y")
  }

  override fun cubicTo(c1x: Double, c1y: Double, c2x: Double, c2y: Double, x: Double, y: Double) {
    commands.add("C $c1x $c1y $c2x $c2y $x $y")
  }

  override fun close() {
    commands.add("Z")
  }

  override fun addOval(left: Double, top: Double, right: Double, bottom: Double) {
    commands.add("O $left $top $right $bottom")
  }
}
