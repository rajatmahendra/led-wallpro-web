package com.example.engine

import androidx.compose.ui.graphics.Color
import com.example.model.CabinetSpec
import com.example.model.PixelPitchSpec
import com.example.model.ProjectedQuad
import com.example.model.Render3DConfig
import com.example.model.RenderSubject
import com.example.model.ScreenMediaPreset
import com.example.model.Vec2
import com.example.model.Vec3
import com.example.model.WallEnvironment
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * Real-time 3D Rendering Engine:
 * Projects 3D geometry of a full LED video wall, cabinet housing, or close-up module
 * with accurate front/back/side faces, internal electronics (SMPS, RX card, HUB75E, ICs),
 * directional lighting, perspective foreshortening, and painter's depth sorting.
 */
object Rendering3DEngine {

    private val lightDir = normalize(Vec3(0.45f, -0.52f, -0.72f))

    fun normalize(v: Vec3): Vec3 {
        val len = kotlin.math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z).coerceAtLeast(1e-5f)
        return Vec3(v.x / len, v.y / len, v.z / len)
    }

    fun dot(a: Vec3, b: Vec3): Float = a.x * b.x + a.y * b.y + a.z * b.z

    fun cross(a: Vec3, b: Vec3): Vec3 = Vec3(
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x,
    )

    fun rotatePoint(p: Vec3, yawDeg: Float, pitchDeg: Float): Vec3 {
        val yaw = (yawDeg * PI / 180.0).toFloat()
        val pitch = (pitchDeg * PI / 180.0).toFloat()

        // Rotate around Y axis (horizontal orbit)
        val cosY = cos(yaw)
        val sinY = sin(yaw)
        val x1 = p.x * cosY + p.z * sinY
        val z1 = -p.x * sinY + p.z * cosY

        // Rotate around X axis (vertical tilt)
        val cosP = cos(pitch)
        val sinP = sin(pitch)
        val y2 = p.y * cosP - z1 * sinP
        val z2 = p.y * sinP + z1 * cosP

        return Vec3(x1, y2, z2)
    }

    fun projectPoint(
        p: Vec3,
        width: Float,
        height: Float,
        scale: Float,
        cameraDist: Float = 5.4f,
    ): Vec2 {
        val zPersp = (cameraDist + p.z).coerceAtLeast(1.1f)
        val factor = (scale * cameraDist) / zPersp
        return Vec2(
            x = width * 0.5f + p.x * factor,
            y = height * 0.5f + p.y * factor,
        )
    }

    fun computeAutoFitScale(
        boxes: List<Box3D>,
        yawDeg: Float,
        pitchDeg: Float,
        canvasW: Float,
        canvasH: Float,
        padding: Float = 0.80f,
        cameraDist: Float = 5.4f,
    ): Float {
        if (boxes.isEmpty() || canvasW <= 1f || canvasH <= 1f) {
            return min(canvasW, canvasH) * 0.255f
        }
        var maxNormX = 0.001f
        var maxNormY = 0.001f
        for (b in boxes) {
            val hx = b.sx * 0.5f
            val hy = b.sy * 0.5f
            val hz = b.sz * 0.5f
            val xs = floatArrayOf(b.cx - hx, b.cx + hx)
            val ys = floatArrayOf(b.cy - hy, b.cy + hy)
            val zs = floatArrayOf(b.cz - hz, b.cz + hz)
            for (x in xs) {
                for (y in ys) {
                    for (z in zs) {
                        val r = rotatePoint(Vec3(x, y, z), yawDeg, pitchDeg)
                        val zPersp = (cameraDist + r.z).coerceAtLeast(1.1f)
                        val persp = cameraDist / zPersp
                        val nx = kotlin.math.abs(r.x * persp)
                        val ny = kotlin.math.abs(r.y * persp)
                        if (nx > maxNormX) maxNormX = nx
                        if (ny > maxNormY) maxNormY = ny
                    }
                }
            }
        }
        val fitX = (canvasW * 0.5f * padding) / maxNormX
        val fitY = (canvasH * 0.5f * padding) / maxNormY
        return min(fitX, fitY).coerceAtLeast(1f)
    }

    data class Box3D(
        val cx: Float,
        val cy: Float,
        val cz: Float,
        val sx: Float,
        val sy: Float,
        val sz: Float,
        val frontColor: Color,
        val backColor: Color,
        val sideColor: Color,
        val topBottomColor: Color = sideColor,
        val strokeColor: Color = Color(0xFF334155),
        val strokeWidth: Float = 1.1f,
        val frontTag: String = "",
        val backTag: String = "",
        val allowBackfaceCull: Boolean = true,
    )

    fun buildSceneBoxes(
        config: Render3DConfig,
        pitch: PixelPitchSpec,
        cabinet: CabinetSpec,
        explodeProgress: Float,
        blinkOn: Boolean,
    ): List<Box3D> {
        val isOutdoor = config.environment == WallEnvironment.OUTDOOR
        val isAlloy = config.metalId.contains("al") || cabinet.material.lowercase().contains("aluminum") || cabinet.material.lowercase().contains("magnesium")

        val frameMetal = if (isAlloy) Color(0xFF475569) else Color(0xFF2E3744)
        val frameTrim = if (isAlloy) Color(0xFF64748B) else Color(0xFF1F2937)
        val frameSide = if (isAlloy) Color(0xFF334155) else Color(0xFF1E293B)
        val structColor = if (isAlloy) Color(0xFF94A3B8) else Color(0xFF525E6D)
        val pcbGreen = Color(0xFF0F5132)
        val rxBlueGreen = Color(0xFF0B6E4F)
        val smpsSilver = Color(0xFFB4BDC9)
        val smpsDark = Color(0xFF6B7785)
        val copperAccent = Color(0xFFFFB020)
        val cyanAccent = Color(0xFF00D1FF)
        val gasketColor = Color(0xFF111827)

        val boxes = mutableListOf<Box3D>()
        val exp = explodeProgress.coerceIn(0f, 1f)

        when (config.subject) {
            RenderSubject.FULL_WALL -> {
                val isMagnetic = config.isMagneticFrame || cabinet.id.startsWith("cab_mag_ms")
                val safeW = config.wallWidthMm.coerceAtLeast(100.0)
                val safeH = config.wallHeightMm.coerceAtLeast(100.0)
                val aspect = (safeW / safeH).toFloat()
                val maxSide = 2.55f
                val wallW = if (aspect >= 1f) maxSide else maxSide * aspect
                val wallH = if (aspect >= 1f) maxSide / aspect else maxSide
                val wallD = if (isMagnetic) 0.14f else (cabinet.depthMm / 1000f * 2.2f).coerceIn(0.14f, 0.34f)
                val cabCols = if (isMagnetic) 1 else config.wallCols.coerceIn(1, 8)
                val cabRows = if (isMagnetic) 1 else config.wallRows.coerceIn(1, 6)

                // Structural rear steel/alloy mounting truss / MS tube frame
                val strutZ = wallD * 0.5f + 0.14f + exp * 0.55f
                val beamThick = 0.055f
                val hRailCount = if (isMagnetic) config.moduleRows.coerceIn(2, 16) else (cabRows.coerceAtMost(3) + 1)
                for (r in 0 until hRailCount) {
                    val t = if (hRailCount <= 1) 0.5f else r.toFloat() / (hRailCount - 1).toFloat()
                    val ry = -wallH * 0.46f + t * (wallH * 0.92f)
                    val railThick = if (isMagnetic) (wallH / hRailCount * 0.22f).coerceIn(0.018f, 0.045f) else beamThick
                    boxes += Box3D(0f, ry, strutZ, wallW * 1.02f, railThick, beamThick, structColor, structColor.darken(0.8f), structColor.darken(0.88f), strokeColor = Color(0xFF1E293B), strokeWidth = 0.7f)
                }
                // Vertical stanchions
                val vCount = if (isMagnetic) max(2, min(6, (config.moduleCols / 3).coerceAtLeast(2))) else max(2, min(4, cabCols))
                for (c in 0 until vCount) {
                    val t = c.toFloat() / (vCount - 1).toFloat()
                    val cx = -wallW * 0.45f + t * (wallW * 0.9f)
                    boxes += Box3D(cx, 0f, strutZ + 0.045f, beamThick, wallH * 1.04f, beamThick * 1.1f, structColor.darken(0.9f), structColor.darken(0.75f), structColor.darken(0.85f), strokeColor = Color(0xFF1E293B), strokeWidth = 0.7f)
                }

                // Individual Cabinets or bounded rear power/data bays for magnetic frame
                val bayCols = if (isMagnetic) max(2, min(5, config.moduleCols / 4)) else cabCols
                val bayRows = if (isMagnetic) max(2, min(5, config.moduleRows / 6)) else cabRows
                val cw = wallW / bayCols
                val ch = wallH / bayRows
                for (r in 0 until bayRows) {
                    for (c in 0 until bayCols) {
                        val cx = -wallW * 0.5f + (c + 0.5f) * cw
                        val cy = -wallH * 0.5f + (r + 0.5f) * ch
                        // Main cabinet / backing plate box
                        boxes += Box3D(
                            cx = cx,
                            cy = cy,
                            cz = 0f,
                            sx = cw - if (isMagnetic) 0.004f else 0.012f,
                            sy = ch - if (isMagnetic) 0.004f else 0.012f,
                            sz = wallD,
                            frontColor = Color(0xFF0A0D12),
                            backColor = frameMetal,
                            sideColor = frameSide,
                            topBottomColor = frameTrim,
                            strokeColor = Color(0xFF4F6482),
                            strokeWidth = 1.15f,
                            frontTag = "wall_screen_cab",
                            backTag = "wall_cab_back",
                        )
                        // Small rear SMPS & RX silhouette on back of each cabinet
                        boxes += Box3D(
                            cx = cx - cw * 0.16f,
                            cy = cy - ch * 0.05f,
                            cz = wallD * 0.5f + 0.028f + exp * 0.25f,
                            sx = cw * 0.36f,
                            sy = ch * 0.46f,
                            sz = 0.032f,
                            frontColor = smpsSilver,
                            backColor = smpsSilver,
                            sideColor = smpsDark,
                            strokeColor = Color(0xFF334155),
                            strokeWidth = 0.7f,
                        )
                        boxes += Box3D(
                            cx = cx + cw * 0.20f,
                            cy = cy + ch * 0.05f,
                            cz = wallD * 0.5f + 0.028f + exp * 0.25f,
                            sx = cw * 0.28f,
                            sy = ch * 0.34f,
                            sz = 0.028f,
                            frontColor = rxBlueGreen,
                            backColor = rxBlueGreen,
                            sideColor = Color(0xFF064E3B),
                            strokeColor = if (blinkOn) Color(0xFF22C55E) else Color(0xFF065F46),
                            strokeWidth = 0.9f,
                        )
                    }
                }
                // Full front screen emissive plane cleanly forward (prevents painter-sort z-fighting)
                boxes += Box3D(
                    cx = 0f,
                    cy = 0f,
                    cz = -wallD * 0.5f - 0.024f - exp * 0.52f,
                    sx = wallW - 0.02f,
                    sy = wallH - 0.02f,
                    sz = 0.016f,
                    frontColor = Color(0xFF090D14),
                    backColor = Color(0xFF1E293B),
                    sideColor = Color(0xFF0F172A),
                    strokeColor = cyanAccent.copy(alpha = 0.75f),
                    strokeWidth = 1.6f,
                    frontTag = "screen_surface",
                )
            }

            RenderSubject.CABINET -> {
                val aspect = (cabinet.widthMm.toFloat() / cabinet.heightMm.toFloat()).coerceIn(0.48f, 1.85f)
                val cabW = if (aspect >= 1f) 1.95f else 1.95f * aspect
                val cabH = cabW / aspect
                val cabD = (cabinet.depthMm / 260f).coerceIn(0.28f, 0.62f)

                // Outer waterproof/die-cast cabinet shell
                boxes += Box3D(
                    cx = 0f,
                    cy = 0f,
                    cz = 0f,
                    sx = cabW,
                    sy = cabH,
                    sz = cabD,
                    frontColor = Color(0xFF10151E),
                    backColor = frameMetal,
                    sideColor = frameSide,
                    topBottomColor = frameTrim,
                    strokeColor = Color(0xFF475569),
                    strokeWidth = 1.3f,
                    backTag = "cab_rear_shell",
                )

                // IP65 Silicone Gasket Rim on Outdoor cabinets
                if (isOutdoor) {
                    boxes += Box3D(
                        cx = 0f,
                        cy = 0f,
                        cz = -cabD * 0.5f - 0.012f,
                        sx = cabW * 1.01f,
                        sy = cabH * 1.01f,
                        sz = 0.024f,
                        frontColor = gasketColor,
                        backColor = gasketColor,
                        sideColor = Color(0xFF0B0E14),
                        strokeColor = copperAccent.copy(alpha = 0.4f),
                        strokeWidth = 0.8f,
                    )
                }

                // Side Quick-Lock Latches & Alignment Handles (left & right profiles!)
                val latchPositions = listOf(-cabH * 0.28f, cabH * 0.28f)
                latchPositions.forEach { ly ->
                    // Left latches
                    boxes += Box3D(-cabW * 0.5f - 0.032f, ly, 0f, 0.064f, 0.16f, cabD * 0.38f, copperAccent.darken(0.85f), copperAccent.darken(0.75f), copperAccent, strokeColor = Color(0xFF1E293B))
                    // Right latches
                    boxes += Box3D(cabW * 0.5f + 0.032f, ly, 0f, 0.064f, 0.16f, cabD * 0.38f, copperAccent.darken(0.85f), copperAccent.darken(0.75f), copperAccent, strokeColor = Color(0xFF1E293B))
                }
                // Top rigging handles / locating pins
                boxes += Box3D(-cabW * 0.28f, -cabH * 0.5f - 0.035f, 0f, 0.16f, 0.07f, 0.09f, structColor, structColor, structColor.darken(0.8f))
                boxes += Box3D(cabW * 0.28f, -cabH * 0.5f - 0.035f, 0f, 0.16f, 0.07f, 0.09f, structColor, structColor, structColor.darken(0.8f))

                // Front LED Matrix Surface (exploded forward when active!)
                boxes += Box3D(
                    cx = 0f,
                    cy = 0f,
                    cz = -cabD * 0.5f - 0.025f - exp * 0.58f,
                    sx = cabW * 0.96f,
                    sy = cabH * 0.96f,
                    sz = 0.032f,
                    frontColor = Color(0xFF0A0D12),
                    backColor = pcbGreen,
                    sideColor = Color(0xFF1E293B),
                    strokeColor = cyanAccent.copy(alpha = 0.6f),
                    strokeWidth = 1.4f,
                    frontTag = "screen_surface",
                )

                // Internal Rear Control Box / Backplate electronics (exploded backward!)
                val elecZ = cabD * 0.5f + 0.045f + exp * 0.55f
                // SMPS Power Supply 1 (Aluminum perforated brick)
                boxes += Box3D(
                    cx = -cabW * 0.20f,
                    cy = -cabH * 0.06f,
                    cz = elecZ,
                    sx = cabW * 0.34f,
                    sy = cabH * 0.52f,
                    sz = 0.085f,
                    frontColor = smpsSilver,
                    backColor = smpsSilver,
                    sideColor = smpsDark,
                    topBottomColor = Color(0xFFCBD5E1),
                    strokeColor = Color(0xFF334155),
                    strokeWidth = 1.2f,
                    backTag = "smps_unit",
                )
                // SMPS amber terminal strip
                boxes += Box3D(
                    cx = -cabW * 0.20f,
                    cy = cabH * 0.16f,
                    cz = elecZ + 0.048f,
                    sx = cabW * 0.28f,
                    sy = 0.065f,
                    sz = 0.024f,
                    frontColor = copperAccent,
                    backColor = copperAccent,
                    sideColor = copperAccent.darken(0.75f),
                )
                // Receiver Card PCB (NovaStar/Colorlight green card)
                boxes += Box3D(
                    cx = cabW * 0.22f,
                    cy = -cabH * 0.10f,
                    cz = elecZ + 0.006f,
                    sx = cabW * 0.30f,
                    sy = cabH * 0.36f,
                    sz = 0.055f,
                    frontColor = rxBlueGreen,
                    backColor = rxBlueGreen,
                    sideColor = Color(0xFF064E3B),
                    strokeColor = if (blinkOn) Color(0xFF22C55E) else Color(0xFF0F766E),
                    strokeWidth = 1.4f,
                    backTag = "rx_card",
                )
                // Receiver Card FPGA chip + blinking status indicator
                boxes += Box3D(
                    cx = cabW * 0.22f,
                    cy = -cabH * 0.12f,
                    cz = elecZ + 0.04f,
                    sx = cabW * 0.12f,
                    sy = cabH * 0.14f,
                    sz = 0.018f,
                    frontColor = Color(0xFF111827),
                    backColor = Color(0xFF111827),
                    sideColor = Color(0xFF090D14),
                    strokeColor = cyanAccent.copy(alpha = 0.5f),
                )
                // PowerCON In/Out sockets (bottom-left)
                boxes += Box3D(
                    cx = -cabW * 0.24f,
                    cy = cabH * 0.34f,
                    cz = elecZ + 0.022f,
                    sx = 0.14f,
                    sy = 0.10f,
                    sz = 0.06f,
                    frontColor = Color(0xFF0284C7), // Blue PowerCON IN
                    backColor = Color(0xFF0284C7),
                    sideColor = Color(0xFF0369A1),
                    backTag = "powercon_in",
                )
                boxes += Box3D(
                    cx = -cabW * 0.04f,
                    cy = cabH * 0.34f,
                    cz = elecZ + 0.022f,
                    sx = 0.14f,
                    sy = 0.10f,
                    sz = 0.06f,
                    frontColor = Color(0xFFCBD5E1), // Gray PowerCON OUT
                    backColor = Color(0xFFCBD5E1),
                    sideColor = Color(0xFF64748B),
                )
                // EtherCON RJ45 ports (bottom-right)
                boxes += Box3D(
                    cx = cabW * 0.16f,
                    cy = cabH * 0.34f,
                    cz = elecZ + 0.022f,
                    sx = 0.12f,
                    sy = 0.10f,
                    sz = 0.055f,
                    frontColor = cyanAccent.darken(0.85f),
                    backColor = cyanAccent.darken(0.85f),
                    sideColor = Color(0xFF0369A1),
                    backTag = "ethercon_port",
                )
                boxes += Box3D(
                    cx = cabW * 0.32f,
                    cy = cabH * 0.34f,
                    cz = elecZ + 0.022f,
                    sx = 0.12f,
                    sy = 0.10f,
                    sz = 0.055f,
                    frontColor = cyanAccent.darken(0.85f),
                    backColor = cyanAccent.darken(0.85f),
                    sideColor = Color(0xFF0369A1),
                )
                // Cooling louvers / fan housing on outdoor rear
                if (isOutdoor) {
                    boxes += Box3D(
                        cx = cabW * 0.22f,
                        cy = cabH * 0.16f,
                        cz = elecZ + 0.026f,
                        sx = cabW * 0.28f,
                        sy = 0.14f,
                        sz = 0.045f,
                        frontColor = Color(0xFF1F2937),
                        backColor = Color(0xFF1F2937),
                        sideColor = Color(0xFF0F172A),
                        strokeColor = cyanAccent.copy(alpha = 0.35f),
                        backTag = "cooling_fan",
                    )
                }
            }

            RenderSubject.MODULE -> {
                val aspect = (pitch.moduleWidthMm.toFloat() / pitch.moduleHeightMm.toFloat()).coerceIn(0.85f, 2.2f)
                val modW = 2.20f
                val modH = modW / aspect
                val modD = if (isOutdoor) 0.16f else 0.11f

                // Fiberglass PCB Substrate
                boxes += Box3D(
                    cx = 0f,
                    cy = 0f,
                    cz = 0f,
                    sx = modW,
                    sy = modH,
                    sz = 0.055f,
                    frontColor = Color(0xFF0A0D12),
                    backColor = pcbGreen,
                    sideColor = Color(0xFF16A34A).darken(0.62f),
                    strokeColor = Color(0xFF22C55E).copy(alpha = 0.55f),
                    strokeWidth = 1.2f,
                    backTag = "module_pcb",
                )

                // Front Matte Anti-Glare Plastic Mask / Louver Shader
                boxes += Box3D(
                    cx = 0f,
                    cy = 0f,
                    cz = -modD * 0.48f - exp * 0.45f,
                    sx = modW * 1.01f,
                    sy = modH * 1.01f,
                    sz = if (isOutdoor) 0.068f else 0.036f,
                    frontColor = Color(0xFF0A0D12),
                    backColor = Color(0xFF1E293B),
                    sideColor = Color(0xFF111827),
                    strokeColor = cyanAccent.copy(alpha = 0.55f),
                    strokeWidth = 1.3f,
                    frontTag = "screen_surface",
                )

                // Rear Plastic Frame Stiffeners & Magnet/Screw Posts
                val postZ = 0.068f + exp * 0.42f
                listOf(
                    -modW * 0.42f to -modH * 0.36f,
                    modW * 0.42f to -modH * 0.36f,
                    -modW * 0.42f to modH * 0.36f,
                    modW * 0.42f to modH * 0.36f,
                    0f to 0f,
                ).forEach { (px, py) ->
                    boxes += Box3D(
                        cx = px,
                        cy = py,
                        cz = postZ,
                        sx = 0.085f,
                        sy = 0.085f,
                        sz = 0.095f,
                        frontColor = Color(0xFFCBD5E1),
                        backColor = Color(0xFFE2E8F0),
                        sideColor = Color(0xFF64748B),
                        strokeColor = Color(0xFF1E293B),
                    )
                }

                // HUB75E 16-Pin Connector Sockets (Left IN & Right OUT)
                listOf(-modW * 0.28f, modW * 0.28f).forEachIndexed { idx, hx ->
                    boxes += Box3D(
                        cx = hx,
                        cy = 0f,
                        cz = 0.062f + exp * 0.25f,
                        sx = 0.14f,
                        sy = 0.36f,
                        sz = 0.082f,
                        frontColor = Color(0xFF111827),
                        backColor = Color(0xFF1F2937),
                        sideColor = Color(0xFF0B0E14),
                        strokeColor = copperAccent,
                        strokeWidth = 1.3f,
                        backTag = if (idx == 0) "hub75_in" else "hub75_out",
                    )
                }

                // 5V DC Power Header (Top center — Red/Black)
                boxes += Box3D(
                    cx = 0f,
                    cy = -modH * 0.27f,
                    cz = 0.062f + exp * 0.25f,
                    sx = 0.26f,
                    sy = 0.12f,
                    sz = 0.075f,
                    frontColor = Color(0xFFEF4444),
                    backColor = Color(0xFFDC2626),
                    sideColor = Color(0xFF991B1B),
                    strokeColor = Color.White.copy(alpha = 0.5f),
                    backTag = "dc_5v_header",
                )

                // Driver IC Chip Arrays (2 rows of dark silicon constant-current ICs)
                val icCols = 5
                val icRows = 2
                for (r in 0 until icRows) {
                    for (c in 0 until icCols) {
                        val ix = -modW * 0.34f + c * (modW * 0.17f)
                        val iy = if (r == 0) modH * 0.24f else -modH * 0.12f
                        if (kotlin.math.abs(ix) < 0.16f && r == 1) continue
                        boxes += Box3D(
                            cx = ix,
                            cy = iy,
                            cz = 0.036f + exp * 0.10f,
                            sx = 0.11f,
                            sy = 0.085f,
                            sz = 0.022f,
                            frontColor = Color(0xFF111827),
                            backColor = Color(0xFF1E293B),
                            sideColor = Color(0xFF090D14),
                            strokeColor = Color(0xFF64748B).copy(alpha = 0.6f),
                            strokeWidth = 0.7f,
                        )
                    }
                }
            }
        }
        return boxes
    }

    fun projectBoxesToQuads(
        boxes: List<Box3D>,
        yawDeg: Float,
        pitchDeg: Float,
        canvasW: Float,
        canvasH: Float,
        scale: Float,
    ): List<ProjectedQuad> {
        val quads = ArrayList<ProjectedQuad>(boxes.size * 6)

        for (b in boxes) {
            val hx = b.sx * 0.5f
            val hy = b.sy * 0.5f
            val hz = b.sz * 0.5f

            val cornersLocal = arrayOf(
                Vec3(b.cx - hx, b.cy - hy, b.cz - hz), // 0 front top-left
                Vec3(b.cx + hx, b.cy - hy, b.cz - hz), // 1 front top-right
                Vec3(b.cx + hx, b.cy + hy, b.cz - hz), // 2 front bot-right
                Vec3(b.cx - hx, b.cy + hy, b.cz - hz), // 3 front bot-left
                Vec3(b.cx - hx, b.cy - hy, b.cz + hz), // 4 back top-left
                Vec3(b.cx + hx, b.cy - hy, b.cz + hz), // 5 back top-right
                Vec3(b.cx + hx, b.cy + hy, b.cz + hz), // 6 back bot-right
                Vec3(b.cx - hx, b.cy + hy, b.cz + hz), // 7 back bot-left
            )

            val rot = cornersLocal.map { rotatePoint(it, yawDeg, pitchDeg) }
            val proj = rot.map { projectPoint(it, canvasW, canvasH, scale) }

            data class FaceDef(
                val idx: IntArray,
                val baseColor: Color,
                val tag: String,
            )

            val faces = arrayOf(
                FaceDef(intArrayOf(0, 1, 2, 3), b.frontColor, b.frontTag),      // Front (-Z)
                FaceDef(intArrayOf(5, 4, 7, 6), b.backColor, b.backTag),        // Back (+Z)
                FaceDef(intArrayOf(4, 0, 3, 7), b.sideColor, ""),               // Left (-X)
                FaceDef(intArrayOf(1, 5, 6, 2), b.sideColor, ""),               // Right (+X)
                FaceDef(intArrayOf(4, 5, 1, 0), b.topBottomColor, ""),          // Top (-Y)
                FaceDef(intArrayOf(3, 2, 6, 7), b.topBottomColor, ""),          // Bottom (+Y)
            )

            for (f in faces) {
                val p0 = rot[f.idx[0]]
                val p1 = rot[f.idx[1]]
                val p2 = rot[f.idx[2]]
                val p3 = rot[f.idx[3]]

                // Compute outward normal in camera space (Y-down, +Z into screen):
                // clockwise face winding yields outward normal via edge2 x edge1.
                val edge1 = Vec3(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z)
                val edge2 = Vec3(p2.x - p0.x, p2.y - p0.y, p2.z - p0.z)
                val normal = normalize(cross(edge2, edge1))

                // Backface cull when outward normal points away from camera (Z > 0)
                if (b.allowBackfaceCull && normal.z > 0.08f) continue

                val avgDepth = (p0.z + p1.z + p2.z + p3.z) * 0.25f
                val lambert = max(0f, dot(normal, lightDir))
                val shade = (0.58f + lambert * 0.42f).coerceIn(0.45f, 1.05f)
                val shadedColor = f.baseColor.multiplyRgb(shade)

                quads += ProjectedQuad(
                    points = listOf(proj[f.idx[0]], proj[f.idx[1]], proj[f.idx[2]], proj[f.idx[3]]),
                    depth = avgDepth,
                    fillColor = shadedColor,
                    strokeColor = b.strokeColor,
                    strokeWidth = b.strokeWidth,
                    tag = f.tag,
                    shadeFactor = shade,
                )
            }
        }

        // Sort farthest to nearest (painter's algorithm)
        quads.sortByDescending { it.depth }
        return quads
    }

    fun sampleMediaColor(
        preset: ScreenMediaPreset,
        u: Float,
        v: Float,
        animPhase: Float,
    ): Color = when (preset) {
        ScreenMediaPreset.POWER_OFF -> Color(0xFF0E131B)
        ScreenMediaPreset.PURE_WHITE -> Color(0xFFF1F5F9)
        ScreenMediaPreset.COLOR_BARS -> when ((u * 7f).toInt().coerceIn(0, 6)) {
            0 -> Color(0xFFE2E8F0)
            1 -> Color(0xFFFACC15)
            2 -> Color(0xFF06B6D4)
            3 -> Color(0xFF22C55E)
            4 -> Color(0xFFD946EF)
            5 -> Color(0xFFEF4444)
            else -> Color(0xFF2563EB)
        }
        ScreenMediaPreset.CYAN_GRID -> {
            val onMajor = (u * 8f) % 1f < 0.08f || (v * 6f) % 1f < 0.10f
            val onCenter = kotlin.math.abs(u - 0.5f) < 0.018f || kotlin.math.abs(v - 0.5f) < 0.022f
            when {
                onCenter -> Color(0xFFFFB020)
                onMajor -> Color(0xFF00D1FF)
                else -> Color(0xFF0B1C2B)
            }
        }
        ScreenMediaPreset.SHOWREEL, ScreenMediaPreset.CLIENT_PHOTO -> {
            val wave = sin((u * 5.2f + animPhase * 0.9f).toDouble()).toFloat() * 0.5f + 0.5f
            val vert = cos((v * 4.0f - animPhase * 0.6f).toDouble()).toFloat() * 0.5f + 0.5f
            val r = (0.04f + wave * 0.25f + (1f - v) * 0.15f).coerceIn(0f, 1f)
            val g = (0.28f + vert * 0.54f).coerceIn(0f, 1f)
            val bl = (0.58f + (1f - wave) * 0.40f).coerceIn(0f, 1f)
            Color(red = r, green = g, blue = bl, alpha = 1f)
        }
    }

    private fun Color.darken(factor: Float): Color = multiplyRgb(factor)

    private fun Color.multiplyRgb(factor: Float): Color = Color(
        red = (red * factor).coerceIn(0f, 1f),
        green = (green * factor).coerceIn(0f, 1f),
        blue = (blue * factor).coerceIn(0f, 1f),
        alpha = alpha,
    )
}
