package com.margelo.nitro.nativepanels.whiteboard

/**
 * A dash `draw` geo outline in local space, flat `[x, y, ...]`. [smooth]
 * outlines are traced with midpoint quadratics, the rest joined straight.
 */
internal class GeoOutline(val smooth: Boolean, val points: DoubleArray)
