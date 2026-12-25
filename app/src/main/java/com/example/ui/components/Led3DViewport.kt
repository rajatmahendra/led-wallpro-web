package com.example.ui.components

import android.graphics.Bitmap
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import com.example.engine.Rendering3DEngine
import com.example.model.CabinetSpec
import com.example.model.PixelPitchSpec
import com.example.model.Render3DConfig
import com.example.model.RenderSubject
import com.example.model.ScreenMediaPreset
import com.example.model.Vec2
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

@Composable
fun Led3DViewport(
    config: Render3DConfig,
    pitch: PixelPitchSpec,
    cabinet: CabinetSpec,
    yawDeg: Float,
    pitchDeg: Float,
    zoom: Float,
    clientBitmap: Bitmap?,
    onOrbitGesture: (deltaYaw: Float, deltaPitch: Float, zoomFactor: Float) -> Unit,
    modifier: Modifier = Modifier,
) {
    // Auto turntable smooth frame tick
    LaunchedEffect(config.autoRotate) {
        if (config.autoRotate) {
            var lastNanos = withFrameNanos { it }
            while (true) {
                val now = withFrameNanos { it }
                val dt = ((now - lastNanos) / 1_000_000_000f).coerceIn(0f, 0.05f)
                lastNanos = now
                onOrbitGesture(dt * 28f, 0f, 1f)
            }
        }
    }

    // Smooth exploded-layer separation animation
    val explodeAnim by animateFloatAsState(
        targetValue = if (config.explodedView) 1f else 0f,
        animationSpec = spring(dampingRatio = 0.78f, stiffness = 220f),
        label = "explode_anim",
    )

    // Continuous subtle LED wave / RX heartbeat / fan spin
    val infiniteTransition = rememberInfiniteTransition(label = "led_3d_fx")
    val animPhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (Math.PI * 2.0).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 5200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "wave_phase",
    )
    val heartbeat by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 950, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "rx_heartbeat",
    )
    val blinkOn = heartbeat < 0.45f

    // Determine human-readable facing label
    val normalizedYaw = (((yawDeg % 360f) + 540f) % 360f) - 180f
    val facingLabel = when {
        pitchDeg > 48f -> "TOP VIEW"
        pitchDeg < -48f -> "BOTTOM VIEW"
        abs(normalizedYaw) < 42f -> "FRONT VIEW"
        abs(normalizedYaw) > 138f -> "REAR VIEW"
        normalizedYaw > 0f -> "RIGHT SIDE"
        else -> "LEFT SIDE"
    }

    val cyan = MaterialTheme.colorScheme.primary
    val amber = MaterialTheme.semantic.warning
    val green = MaterialTheme.semantic.success

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(340.dp)
            .clip(MaterialTheme.shapes.large)
            .background(
                Brush.radialGradient(
                    colors = listOf(Color(0xFF182235), Color(0xFF0A0E17), Color(0xFF05070B)),
                ),
            )
            .border(1.dp, cyan.copy(alpha = 0.45f), MaterialTheme.shapes.large)
            .pointerInput(Unit) {
                detectTransformGestures { _, pan, gestureZoom, _ ->
                    onOrbitGesture(pan.x * 0.45f, -pan.y * 0.35f, gestureZoom)
                }
            },
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val boxes = Rendering3DEngine.buildSceneBoxes(
                config = config,
                pitch = pitch,
                cabinet = cabinet,
                explodeProgress = explodeAnim,
                blinkOn = blinkOn,
            )

            val autoScale = Rendering3DEngine.computeAutoFitScale(
                boxes = boxes,
                yawDeg = yawDeg,
                pitchDeg = pitchDeg,
                canvasW = w,
                canvasH = h,
                padding = 0.78f,
            )
            val baseScale = autoScale * zoom.coerceIn(0.65f, 2.2f)

            // Draw subtle studio floor perspective reference grid
            drawStudioFloorGrid(w, h, cyan)

            val quads = Rendering3DEngine.projectBoxesToQuads(
                boxes = boxes,
                yawDeg = yawDeg,
                pitchDeg = pitchDeg,
                canvasW = w,
                canvasH = h,
                scale = baseScale,
            )

            val quadPath = Path()
            for (q in quads) {
                quadPath.reset()
                quadPath.moveTo(q.points[0].x, q.points[0].y)
                quadPath.lineTo(q.points[1].x, q.points[1].y)
                quadPath.lineTo(q.points[2].x, q.points[2].y)
                quadPath.lineTo(q.points[3].x, q.points[3].y)
                quadPath.close()
                drawPath(path = quadPath, color = q.fillColor)

                // Paint custom perspective-mapped textures & electronics details on tagged faces!
                when (q.tag) {
                    "screen_surface" -> drawLedScreenTexture(
                        quadPoints = q.points,
                        config = config,
                        pitch = pitch,
                        cabinet = cabinet,
                        clientBitmap = clientBitmap,
                        animPhase = animPhase,
                        shade = q.shadeFactor,
                        reusablePath = quadPath,
                    )
                    "smps_unit" -> drawSmpsGrilleOverlay(q.points)
                    "rx_card" -> drawReceiverCardOverlay(q.points, blinkOn, green, amber)
                    "cooling_fan" -> drawSpinningFanOverlay(q.points, animPhase, cyan)
                    "hub75_in", "hub75_out" -> drawHub75PinsOverlay(q.points, amber)
                }

                if (q.strokeWidth > 0.2f) {
                    quadPath.reset()
                    quadPath.moveTo(q.points[0].x, q.points[0].y)
                    quadPath.lineTo(q.points[1].x, q.points[1].y)
                    quadPath.lineTo(q.points[2].x, q.points[2].y)
                    quadPath.lineTo(q.points[3].x, q.points[3].y)
                    quadPath.close()
                    drawPath(
                        path = quadPath,
                        color = q.strokeColor.copy(alpha = 0.85f),
                        style = Stroke(width = q.strokeWidth),
                    )
                }
            }
        }

        // Top-Left Facing & Subject Pill
        Surface(
            color = Color(0xFF070B12).copy(alpha = 0.82f),
            shape = RoundedCornerShape(50),
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(12.dp)
                .border(1.dp, cyan.copy(alpha = 0.45f), RoundedCornerShape(50)),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Box(modifier = Modifier.size(7.dp).clip(CircleShape).background(if (blinkOn) green else cyan))
                Text(
                    text = "${config.subject.label.uppercase()} • $facingLabel",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color.White,
                )
            }
        }

        // Top-Right Orbit Readout
        Surface(
            color = Color(0xFF070B12).copy(alpha = 0.78f),
            shape = RoundedCornerShape(8.dp),
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(12.dp),
        ) {
            Text(
                text = "Y ${normalizedYaw.toInt()}°  P ${pitchDeg.toInt()}°",
                style = MonoMetricSmall,
                color = cyan,
                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
            )
        }

        // Bottom Dimension Strip
        if (config.showDimensions) {
            val dimLabel = when (config.subject) {
                RenderSubject.FULL_WALL -> String.format(
                    java.util.Locale.US,
                    "%.1f × %.1f m  •  Depth %d mm  •  %d×%d Cabs",
                    config.wallWidthMm / 1000.0,
                    config.wallHeightMm / 1000.0,
                    cabinet.depthMm,
                    config.wallCols,
                    config.wallRows,
                )
                RenderSubject.CABINET -> "${cabinet.widthMm} × ${cabinet.heightMm} × ${cabinet.depthMm} mm  •  ${cabinet.weightKg} kg  •  ${cabinet.ipRating}"
                RenderSubject.MODULE -> "${pitch.moduleWidthMm} × ${pitch.moduleHeightMm} mm  •  ${pitch.code}  •  ${pitch.moduleResW}×${pitch.moduleResH} px"
            }

            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color.Transparent, Color(0xFF05070B).copy(alpha = 0.90f)),
                        ),
                    )
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(text = dimLabel, style = MonoMetricSmall, color = amber)
                Text(
                    text = "Drag 1 finger to orbit 360° • Pinch to zoom",
                    style = MaterialTheme.typography.labelSmall,
                    color = Color(0xFF94A3B8),
                )
            }
        }
    }
}

private fun DrawScope.drawStudioFloorGrid(w: Float, h: Float, cyan: Color) {
    val horizonY = h * 0.66f
    val floorH = h - horizonY
    for (i in 0..5) {
        val t = i / 5f
        val y = horizonY + t * t * floorH
        drawLine(
            color = cyan.copy(alpha = 0.08f + t * 0.08f),
            start = Offset(0f, y),
            end = Offset(w, y),
            strokeWidth = 1f,
        )
    }
    for (i in -4..4) {
        val topX = w * 0.5f + i * (w * 0.085f)
        val botX = w * 0.5f + i * (w * 0.24f)
        drawLine(
            color = cyan.copy(alpha = 0.09f),
            start = Offset(topX, horizonY),
            end = Offset(botX, h),
            strokeWidth = 1f,
        )
    }
}

/**
 * Perspective bilinear interpolation inside a projected quad (0=TL, 1=TR, 2=BR, 3=BL).
 */
private fun bilerp(pts: List<Vec2>, u: Float, v: Float): Offset {
    val tl = pts[0]
    val tr = pts[1]
    val br = pts[2]
    val bl = pts[3]
    val topX = tl.x + (tr.x - tl.x) * u
    val topY = tl.y + (tr.y - tl.y) * u
    val botX = bl.x + (br.x - bl.x) * u
    val botY = bl.y + (br.y - bl.y) * u
    return Offset(
        x = topX + (botX - topX) * v,
        y = topY + (botY - topY) * v,
    )
}

private fun DrawScope.drawLedScreenTexture(
    quadPoints: List<Vec2>,
    config: Render3DConfig,
    pitch: PixelPitchSpec,
    cabinet: CabinetSpec,
    clientBitmap: Bitmap?,
    animPhase: Float,
    shade: Float,
    reusablePath: Path,
) {
    // Grid density reflects real pixel pitch realism (finer pitch = tighter cell grid)
    val cols = when (config.subject) {
        RenderSubject.MODULE -> when {
            pitch.pitchMm <= 2.0 -> 20
            pitch.pitchMm <= 4.0 -> 16
            pitch.pitchMm <= 8.0 -> 12
            else -> 10
        }
        RenderSubject.CABINET -> 18
        RenderSubject.FULL_WALL -> 24
    }
    val rows = when (config.subject) {
        RenderSubject.MODULE -> (cols * (pitch.moduleHeightMm.toFloat() / pitch.moduleWidthMm.coerceAtLeast(1).toFloat())).toInt().coerceIn(6, 16)
        RenderSubject.CABINET -> (cols * (cabinet.heightMm.toFloat() / cabinet.widthMm.coerceAtLeast(1).toFloat())).toInt().coerceIn(10, 22)
        RenderSubject.FULL_WALL -> (cols * (config.wallHeightMm / config.wallWidthMm.coerceAtLeast(100.0)).toFloat()).toInt().coerceIn(8, 18)
    }

    val useClientBmp = config.screenMedia == ScreenMediaPreset.CLIENT_PHOTO && clientBitmap != null
    val cellGap = if (config.screenMedia == ScreenMediaPreset.POWER_OFF) 0.14f else 0.08f

    for (r in 0 until rows) {
        for (c in 0 until cols) {
            val u0 = (c + cellGap) / cols
            val u1 = (c + 1f - cellGap) / cols
            val v0 = (r + cellGap) / rows
            val v1 = (r + 1f - cellGap) / rows
            val um = (u0 + u1) * 0.5f
            val vm = (v0 + v1) * 0.5f

            val baseColor = if (useClientBmp) {
                val px = (um * (clientBitmap!!.width - 1)).toInt().coerceIn(0, clientBitmap.width - 1)
                val py = (vm * (clientBitmap.height - 1)).toInt().coerceIn(0, clientBitmap.height - 1)
                Color(clientBitmap.getPixel(px, py))
            } else {
                Rendering3DEngine.sampleMediaColor(config.screenMedia, um, vm, animPhase)
            }

            val litColor = Color(
                red = (baseColor.red * (0.78f + shade * 0.25f)).coerceIn(0f, 1f),
                green = (baseColor.green * (0.78f + shade * 0.25f)).coerceIn(0f, 1f),
                blue = (baseColor.blue * (0.78f + shade * 0.25f)).coerceIn(0f, 1f),
                alpha = 1f,
            )

            val p0 = bilerp(quadPoints, u0, v0)
            val p1 = bilerp(quadPoints, u1, v0)
            val p2 = bilerp(quadPoints, u1, v1)
            val p3 = bilerp(quadPoints, u0, v1)

            reusablePath.reset()
            reusablePath.moveTo(p0.x, p0.y)
            reusablePath.lineTo(p1.x, p1.y)
            reusablePath.lineTo(p2.x, p2.y)
            reusablePath.lineTo(p3.x, p3.y)
            reusablePath.close()
            drawPath(path = reusablePath, color = litColor)
        }
    }

    val isMagnetic = config.isMagneticFrame || cabinet.id.startsWith("cab_mag_ms")
    val modsPerCabW = (cabinet.widthMm.toFloat() / pitch.moduleWidthMm.coerceAtLeast(1)).roundToInt().coerceAtLeast(1)
    val modsPerCabH = (cabinet.heightMm.toFloat() / pitch.moduleHeightMm.coerceAtLeast(1)).roundToInt().coerceAtLeast(1)

    val cabCols = when (config.subject) {
        RenderSubject.FULL_WALL -> if (isMagnetic) 1 else config.wallCols.coerceAtLeast(1)
        RenderSubject.CABINET -> 1
        RenderSubject.MODULE -> 1
    }
    val cabRows = when (config.subject) {
        RenderSubject.FULL_WALL -> if (isMagnetic) 1 else config.wallRows.coerceAtLeast(1)
        RenderSubject.CABINET -> 1
        RenderSubject.MODULE -> 1
    }

    // Exact inner module tile grid (zero hardcoded caps!)
    val totalTileCols = when (config.subject) {
        RenderSubject.FULL_WALL -> if (isMagnetic) {
            config.moduleCols.coerceAtLeast(1)
        } else {
            (config.wallWidthMm / pitch.moduleWidthMm.coerceAtLeast(1)).roundToInt().coerceAtLeast(cabCols * modsPerCabW)
        }
        RenderSubject.CABINET -> modsPerCabW
        RenderSubject.MODULE -> 4
    }
    val totalTileRows = when (config.subject) {
        RenderSubject.FULL_WALL -> if (isMagnetic) {
            config.moduleRows.coerceAtLeast(1)
        } else {
            (config.wallHeightMm / pitch.moduleHeightMm.coerceAtLeast(1)).roundToInt().coerceAtLeast(cabRows * modsPerCabH)
        }
        RenderSubject.CABINET -> modsPerCabH
        RenderSubject.MODULE -> 2
    }

    val tileStrokeW = when {
        totalTileCols * totalTileRows > 1000 -> 0.55f
        totalTileCols * totalTileRows > 300 -> 0.75f
        else -> 1.0f
    }
    val tileHighlight = if (config.screenMedia == ScreenMediaPreset.PURE_WHITE) {
        Color(0xFF0F172A).copy(alpha = 0.28f)
    } else {
        Color(0xFF7DD3FC).copy(alpha = if (isMagnetic) 0.42f else 0.34f)
    }
    for (c in 1 until totalTileCols) {
        val u = c.toFloat() / totalTileCols
        drawLine(tileHighlight, bilerp(quadPoints, u, 0f), bilerp(quadPoints, u, 1f), strokeWidth = tileStrokeW)
    }
    for (r in 1 until totalTileRows) {
        val v = r.toFloat() / totalTileRows
        drawLine(tileHighlight, bilerp(quadPoints, 0f, v), bilerp(quadPoints, 1f, v), strokeWidth = tileStrokeW)
    }

    // Strong cabinet bezel seams in Full Wall mode (skipped for cabinetless magnetic MS frame)
    if (config.subject == RenderSubject.FULL_WALL && !isMagnetic) {
        val seamShadow = Color(0xFF000000).copy(alpha = 0.80f)
        val seamAccent = if (config.screenMedia == ScreenMediaPreset.PURE_WHITE) {
            Color(0xFF0284C7).copy(alpha = 0.72f)
        } else {
            Color(0xFF00D1FF).copy(alpha = 0.75f)
        }
        for (c in 1 until cabCols) {
            val u = c.toFloat() / cabCols
            val a = bilerp(quadPoints, u, 0f)
            val b = bilerp(quadPoints, u, 1f)
            drawLine(seamShadow, a, b, strokeWidth = 3.2f)
            drawLine(seamAccent, a, b, strokeWidth = 1.25f)
        }
        for (r in 1 until cabRows) {
            val v = r.toFloat() / cabRows
            val a = bilerp(quadPoints, 0f, v)
            val b = bilerp(quadPoints, 1f, v)
            drawLine(seamShadow, a, b, strokeWidth = 3.2f)
            drawLine(seamAccent, a, b, strokeWidth = 1.25f)
        }
    }
}

private fun DrawScope.drawSmpsGrilleOverlay(pts: List<Vec2>) {
    // Draw horizontal vent slots across the aluminum SMPS brick
    val slotColor = Color(0xFF334155)
    for (i in 1..6) {
        val v = 0.14f + i * 0.095f
        drawLine(slotColor, bilerp(pts, 0.14f, v), bilerp(pts, 0.86f, v), strokeWidth = 1.6f)
    }
}

private fun DrawScope.drawReceiverCardOverlay(pts: List<Vec2>, blinkOn: Boolean, green: Color, amber: Color) {
    // Draw gold HUB75 PCB finger header on edge + blinking heartbeat LED
    drawLine(amber, bilerp(pts, 0.15f, 0.12f), bilerp(pts, 0.85f, 0.12f), strokeWidth = 2.4f)
    val ledPos = bilerp(pts, 0.78f, 0.82f)
    drawCircle(color = if (blinkOn) green else Color(0xFF064E3B), radius = 4.2f, center = ledPos)
    if (blinkOn) {
        drawCircle(color = green.copy(alpha = 0.35f), radius = 9.0f, center = ledPos)
    }
}

private fun DrawScope.drawSpinningFanOverlay(pts: List<Vec2>, animPhase: Float, cyan: Color) {
    val center = bilerp(pts, 0.5f, 0.5f)
    val edge = bilerp(pts, 0.86f, 0.5f)
    val r = (edge - center).getDistance().coerceAtLeast(4f)
    drawCircle(Color(0xFF0F172A), radius = r, center = center)
    drawCircle(cyan.copy(alpha = 0.35f), radius = r, center = center, style = Stroke(width = 1.3f))
    for (i in 0 until 4) {
        val ang = animPhase * 3.0f + i * (Math.PI.toFloat() / 2f)
        val end = Offset(center.x + cos(ang) * r * 0.82f, center.y + sin(ang) * r * 0.82f)
        drawLine(Color(0xFF64748B), center, end, strokeWidth = 2.6f)
    }
    drawCircle(Color(0xFFCBD5E1), radius = r * 0.22f, center = center)
}

private fun DrawScope.drawHub75PinsOverlay(pts: List<Vec2>, gold: Color) {
    // Draw 2x8 gold connector pins inside the HUB75E socket
    for (row in 0 until 8) {
        val v = 0.12f + row * 0.11f
        drawCircle(gold, radius = 1.8f, center = bilerp(pts, 0.35f, v))
        drawCircle(gold, radius = 1.8f, center = bilerp(pts, 0.65f, v))
    }
    // Red Pin-1 indicator
    drawCircle(Color(0xFFEF4444), radius = 2.5f, center = bilerp(pts, 0.18f, 0.12f))
}
