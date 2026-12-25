package com.example.engine

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.Shader
import androidx.compose.ui.graphics.toArgb
import com.example.model.Render3DConfig
import com.example.model.RenderSubject
import com.example.model.ScreenMediaPreset
import com.example.model.Vec2
import com.example.model.WallEngineeringReport
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Renders crisp offscreen 3D multi-angle snapshots using Rendering3DEngine geometry
 * directly onto an Android Bitmap/Canvas for embedding into client PDF quotations.
 */
object Quote3DSnapshotRenderer {

    data class AngleSpec(
        val title: String,
        val subtitle: String,
        val yawDeg: Float,
        val pitchDeg: Float,
        val zoom: Float,
        val subject: RenderSubject = RenderSubject.FULL_WALL,
    )

    val DEFAULT_QUOTE_ANGLES = listOf(
        AngleSpec("ISO FRONT VIEW", "3/4 Perspective • Full Wall", -32f, 16f, 1.0f),
        AngleSpec("FRONT ELEVATION", "Display Matrix & Cabinet Grid", 0f, 0f, 1.05f),
        AngleSpec("SIDE PROFILE", "Cabinet Depth & Mounting Frame", -78f, 6f, 1.06f),
        AngleSpec("REAR SERVICE VIEW", "SMPS, RX Card & Truss Rails", 156f, 14f, 1.02f),
    )

    fun renderSnapshot(
        report: WallEngineeringReport,
        angle: AngleSpec,
        widthPx: Int = 640,
        heightPx: Int = 380,
    ): Bitmap {
        val bitmap = Bitmap.createBitmap(widthPx, heightPx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val w = widthPx.toFloat()
        val h = heightPx.toFloat()

        // Dark broadcast studio radial background
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = RadialGradient(
                w * 0.5f, h * 0.45f, w * 0.72f,
                intArrayOf(Color.parseColor("#182235"), Color.parseColor("#0A0E17"), Color.parseColor("#05070B")),
                floatArrayOf(0f, 0.65f, 1f),
                Shader.TileMode.CLAMP,
            )
        }
        canvas.drawRect(0f, 0f, w, h, bgPaint)

        // Subtle floor perspective grid
        val floorPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(42, 0, 209, 255)
            strokeWidth = 1.2f
        }
        val horizonY = h * 0.72f
        for (i in 0..4) {
            val t = i / 4f
            val y = horizonY + t * t * (h - horizonY)
            canvas.drawLine(0f, y, w, y, floorPaint)
        }
        for (i in -4..4) {
            canvas.drawLine(w * 0.5f + i * w * 0.08f, horizonY, w * 0.5f + i * w * 0.24f, h, floorPaint)
        }

        val pitch = report.pitchSpec ?: HardwareCoreEngine.pixelPitches.first()
        val cabinet = report.cabinet.recommended
        val isMagnetic = report.cabinet.isMagneticFrame
        val config = Render3DConfig(
            subject = angle.subject,
            pitchId = pitch.id,
            environment = report.input.environment,
            cabinetId = cabinet.id,
            metalId = report.structure.primaryMetal.id,
            wallCols = report.cabinet.cabinetCols,
            wallRows = report.cabinet.cabinetRows,
            wallWidthMm = report.exactWidthMm,
            wallHeightMm = report.exactHeightMm,
            isMagneticFrame = isMagnetic,
            moduleCols = report.modulesCols,
            moduleRows = report.modulesRows,
            screenMedia = ScreenMediaPreset.SHOWREEL,
        )

        val boxes = Rendering3DEngine.buildSceneBoxes(
            config = config,
            pitch = pitch,
            cabinet = cabinet,
            explodeProgress = 0f,
            blinkOn = true,
        )
        val autoScale = Rendering3DEngine.computeAutoFitScale(
            boxes = boxes,
            yawDeg = angle.yawDeg,
            pitchDeg = angle.pitchDeg,
            canvasW = w,
            canvasH = h,
            padding = 0.80f,
        )
        val scale = autoScale * angle.zoom
        val quads = Rendering3DEngine.projectBoxesToQuads(
            boxes = boxes,
            yawDeg = angle.yawDeg,
            pitchDeg = angle.pitchDeg,
            canvasW = w,
            canvasH = h,
            scale = scale,
        )

        val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
        val path = Path()

        val cabCols = if (isMagnetic) 1 else report.cabinet.cabinetCols.coerceAtLeast(1)
        val cabRows = if (isMagnetic) 1 else report.cabinet.cabinetRows.coerceAtLeast(1)
        val modsPerCabW = (cabinet.widthMm.toDouble() / pitch.moduleWidthMm.coerceAtLeast(1)).roundToInt().coerceAtLeast(1)
        val modsPerCabH = (cabinet.heightMm.toDouble() / pitch.moduleHeightMm.coerceAtLeast(1)).roundToInt().coerceAtLeast(1)
        val tileCols = if (isMagnetic) report.modulesCols.coerceAtLeast(1) else (cabCols * modsPerCabW)
        val tileRows = if (isMagnetic) report.modulesRows.coerceAtLeast(1) else (cabRows * modsPerCabH)

        for (q in quads) {
            if (q.points.size != 4) continue
            path.reset()
            path.moveTo(q.points[0].x, q.points[0].y)
            path.lineTo(q.points[1].x, q.points[1].y)
            path.lineTo(q.points[2].x, q.points[2].y)
            path.lineTo(q.points[3].x, q.points[3].y)
            path.close()

            fill.color = q.fillColor.toArgb()
            canvas.drawPath(path, fill)

            if (q.tag == "screen_surface") {
                val pCols = 20
                val pRows = 12
                val gap = 0.08f
                for (r in 0 until pRows) {
                    for (c in 0 until pCols) {
                        val u0 = (c + gap) / pCols
                        val u1 = (c + 1f - gap) / pCols
                        val v0 = (r + gap) / pRows
                        val v1 = (r + 1f - gap) / pRows
                        val sample = Rendering3DEngine.sampleMediaColor(
                            ScreenMediaPreset.SHOWREEL,
                            (u0 + u1) * 0.5f,
                            (v0 + v1) * 0.5f,
                            0.35f,
                        )
                        val a = bilerp(q.points, u0, v0)
                        val b = bilerp(q.points, u1, v0)
                        val d = bilerp(q.points, u1, v1)
                        val e = bilerp(q.points, u0, v1)
                        path.reset()
                        path.moveTo(a.x, a.y)
                        path.lineTo(b.x, b.y)
                        path.lineTo(d.x, d.y)
                        path.lineTo(e.x, e.y)
                        path.close()
                        fill.color = sample.toArgb()
                        canvas.drawPath(path, fill)
                    }
                }
                // Exact inner module tile grid (zero hardcoded caps)
                val tileAlpha = if (isMagnetic) 128 else 105
                stroke.color = Color.argb(tileAlpha, 125, 211, 252)
                stroke.strokeWidth = when {
                    tileCols * tileRows > 1000 -> 0.5f
                    tileCols * tileRows > 300 -> 0.7f
                    else -> 0.9f
                }
                for (c in 1 until tileCols) {
                    val p0 = bilerp(q.points, c.toFloat() / tileCols, 0f)
                    val p1 = bilerp(q.points, c.toFloat() / tileCols, 1f)
                    canvas.drawLine(p0.x, p0.y, p1.x, p1.y, stroke)
                }
                for (r in 1 until tileRows) {
                    val p0 = bilerp(q.points, 0f, r.toFloat() / tileRows)
                    val p1 = bilerp(q.points, 1f, r.toFloat() / tileRows)
                    canvas.drawLine(p0.x, p0.y, p1.x, p1.y, stroke)
                }
                // Bold cabinet bezel seams (skipped for cabinetless magnetic mount)
                if (!isMagnetic) {
                    for (c in 1 until cabCols) {
                        val p0 = bilerp(q.points, c.toFloat() / cabCols, 0f)
                        val p1 = bilerp(q.points, c.toFloat() / cabCols, 1f)
                        stroke.color = Color.argb(215, 0, 0, 0)
                        stroke.strokeWidth = 3.2f
                        canvas.drawLine(p0.x, p0.y, p1.x, p1.y, stroke)
                        stroke.color = Color.argb(220, 0, 209, 255)
                        stroke.strokeWidth = 1.4f
                        canvas.drawLine(p0.x, p0.y, p1.x, p1.y, stroke)
                    }
                    for (r in 1 until cabRows) {
                        val p0 = bilerp(q.points, 0f, r.toFloat() / cabRows)
                        val p1 = bilerp(q.points, 1f, r.toFloat() / cabRows)
                        stroke.color = Color.argb(215, 0, 0, 0)
                        stroke.strokeWidth = 3.2f
                        canvas.drawLine(p0.x, p0.y, p1.x, p1.y, stroke)
                        stroke.color = Color.argb(220, 0, 209, 255)
                        stroke.strokeWidth = 1.4f
                        canvas.drawLine(p0.x, p0.y, p1.x, p1.y, stroke)
                    }
                }
            }

            if (q.strokeWidth > 0f) {
                path.reset()
                path.moveTo(q.points[0].x, q.points[0].y)
                path.lineTo(q.points[1].x, q.points[1].y)
                path.lineTo(q.points[2].x, q.points[2].y)
                path.lineTo(q.points[3].x, q.points[3].y)
                path.close()
                stroke.color = q.strokeColor.toArgb()
                stroke.strokeWidth = q.strokeWidth
                canvas.drawPath(path, stroke)
            }
        }
        return bitmap
    }

    private fun bilerp(pts: List<Vec2>, u: Float, v: Float): Vec2 {
        val topX = pts[0].x + (pts[1].x - pts[0].x) * u
        val topY = pts[0].y + (pts[1].y - pts[0].y) * u
        val botX = pts[3].x + (pts[2].x - pts[3].x) * u
        val botY = pts[3].y + (pts[2].y - pts[3].y) * u
        return Vec2(topX + (botX - topX) * v, topY + (botY - topY) * v)
    }
}
