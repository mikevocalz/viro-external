package com.margelo.nitro.nativepanels.whiteboard

import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * The local-space paths `drawShape` in `shapes.js` (QuickDraw 0.3.0) traces
 * for each shape type, written to a [PathSink].
 */
internal object ShapeGeometry {
  /** The filled pressure-ink outline: `drawPath` traces it smooth and closed. */
  fun inkOutline(sink: PathSink, outline: DoubleArray) {
    BoardGeometry.traceSmooth(sink, outline, closed = true)
    sink.close()
  }

  /** The smoothed open centerline QuickDraw strokes for highlights and non-ink draw dashes. */
  fun centerline(sink: PathSink, points: DoubleArray) {
    BoardGeometry.traceSmooth(sink, BoardGeometry.xyOfTriplets(points), closed = false)
  }

  /**
   * `geoPath`. Dash `draw` strokes [drawnGeoOutline]; other dashes get the
   * exact outline: an oval, the cloud's cubic segments, or the polygon.
   */
  fun geoOutline(sink: PathSink, shape: GeoShape) {
    val w = shape.w
    val h = shape.h
    if (shape.dash == DashStyle.DRAW) {
      val outline = drawnGeoOutline(shape)
      if (outline.smooth) {
        BoardGeometry.traceSmooth(sink, outline.points, closed = true)
      } else {
        polyline(sink, outline.points)
      }
      sink.close()
      return
    }
    when (shape.geo) {
      GeoKind.ELLIPSE -> {
        val rx = max(0.5, w / 2)
        val ry = max(0.5, h / 2)
        sink.addOval(w / 2 - rx, h / 2 - ry, w / 2 + rx, h / 2 + ry)
      }
      GeoKind.CLOUD -> {
        sink.moveTo(BoardGeometry.CLOUD_START[0] * w, BoardGeometry.CLOUD_START[1] * h)
        for (c in BoardGeometry.CLOUD_CURVES) {
          sink.cubicTo(c[0] * w, c[1] * h, c[2] * w, c[3] * h, c[4] * w, c[5] * h)
        }
        sink.close()
      }
      else -> {
        polyline(sink, BoardGeometry.geoPolygon(shape.geo, w, h))
        sink.close()
      }
    }
  }

  /**
   * `geoOutline` from `shapes.js`: the hand-drawn outline of a dash `draw`
   * geo. Ellipses and clouds are wobbled and traced smooth; the other kinds
   * are bowed polygons joined straight.
   */
  fun drawnGeoOutline(shape: GeoShape): GeoOutline {
    val w = shape.w
    val h = shape.h
    return when (shape.geo) {
      GeoKind.ELLIPSE -> GeoOutline(
        smooth = true,
        points = BoardGeometry.wobblePolyline(
          BoardGeometry.ellipsePolygon(w, h, 48), shape.id, step = 34.0, amp = min(0.9, (w + h) / 400 + 0.3),
        ),
      )
      GeoKind.CLOUD -> GeoOutline(
        smooth = true,
        points = BoardGeometry.wobblePolyline(
          BoardGeometry.cloudPolygon(w, h), shape.id, step = 30.0, amp = min(0.8, (w + h) / 400 + 0.3),
        ),
      )
      else -> GeoOutline(smooth = false, points = BoardGeometry.bowPolygon(BoardGeometry.geoPolygon(shape.geo, w, h), shape.id))
    }
  }

  private fun polyline(sink: PathSink, pts: DoubleArray) {
    sink.moveTo(pts[0], pts[1])
    for (i in 1 until pts.size / 2) sink.lineTo(pts[i * 2], pts[i * 2 + 1])
  }

  /** Control point of a bent connector: `bend * 2` along the chord normal puts the curve at `bend`. */
  fun controlPoint(shape: ConnectorShape): BoardPoint {
    val len = chordLength(shape)
    val nx = -shape.dy / len
    val ny = shape.dx / len
    return BoardPoint(shape.dx / 2 + nx * shape.bend * 2, shape.dy / 2 + ny * shape.bend * 2)
  }

  /** The connector's body: straight, or one quadratic when bent. */
  fun connectorBody(sink: PathSink, shape: ConnectorShape) {
    sink.moveTo(0.0, 0.0)
    if (shape.bend != 0.0) {
      val c = controlPoint(shape)
      sink.quadTo(c.x, c.y, shape.dx, shape.dy)
    } else {
      sink.lineTo(shape.dx, shape.dy)
    }
  }

  /**
   * The arrow's chevron, aligned with the end tangent: flat `[x0, y0, tipX,
   * tipY, x1, y1]`, stroked as an open polyline.
   */
  fun arrowHead(shape: ConnectorShape): DoubleArray {
    val w = shape.size.strokeWidth
    val len = chordLength(shape)
    val angle = if (shape.bend != 0.0) {
      val c = controlPoint(shape)
      atan2(shape.dy - c.y, shape.dx - c.x)
    } else {
      atan2(shape.dy, shape.dx)
    }
    val headLength = min(max(w * 3.2, 12.0), len * 0.4)
    return doubleArrayOf(
      shape.dx - cos(angle - 0.5) * headLength,
      shape.dy - sin(angle - 0.5) * headLength,
      shape.dx,
      shape.dy,
      shape.dx - cos(angle + 0.5) * headLength,
      shape.dy - sin(angle + 0.5) * headLength,
    )
  }

  /** QuickDraw's `Math.hypot(dx, dy) || 1`. */
  private fun chordLength(shape: ConnectorShape): Double {
    val len = hypot(shape.dx, shape.dy)
    return if (len == 0.0) 1.0 else len
  }
}
