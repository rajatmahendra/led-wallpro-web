package com.example.model

enum class RenderSubject(val label: String) {
    FULL_WALL("Full Wall"),
    CABINET("Cabinet"),
    MODULE("Module"),
}

enum class CameraPreset(
    val label: String,
    val yawDeg: Float,
    val pitchDeg: Float,
    val zoom: Float,
) {
    ISO_FRONT("Iso Front", -32f, 16f, 1.0f),
    FRONT("Front", 0f, 0f, 1.08f),
    BACK("Back", 180f, 0f, 1.08f),
    LEFT_SIDE("Left Side", -90f, 4f, 1.18f),
    RIGHT_SIDE("Right Side", 90f, 4f, 1.18f),
    ISO_BACK("Iso Back", 146f, 18f, 1.0f),
    TOP("Top Edge", -12f, 72f, 1.02f),
}

enum class ScreenMediaPreset(val label: String) {
    SHOWREEL("Studio Wave"),
    COLOR_BARS("Color Bars"),
    CYAN_GRID("Calib Grid"),
    PURE_WHITE("White Check"),
    POWER_OFF("Off / Mask"),
    CLIENT_PHOTO("Client Photo"),
}

data class Render3DConfig(
    val subject: RenderSubject = RenderSubject.CABINET,
    val pitchId: String = "p4_out",
    val environment: WallEnvironment = WallEnvironment.OUTDOOR,
    val cabinetId: String = "cab_out_ms_960x960",
    val metalId: String = "metal_hdg_ms",
    val wallCols: Int = 4,
    val wallRows: Int = 3,
    val wallWidthMm: Double = 3840.0,
    val wallHeightMm: Double = 2880.0,
    val isMagneticFrame: Boolean = false,
    val moduleCols: Int = 12,
    val moduleRows: Int = 12,
    val screenMedia: ScreenMediaPreset = ScreenMediaPreset.SHOWREEL,
    val autoRotate: Boolean = false,
    val explodedView: Boolean = false,
    val showDimensions: Boolean = true,
)

data class Vec3(val x: Float, val y: Float, val z: Float)

data class Vec2(val x: Float, val y: Float)

data class ProjectedQuad(
    val points: List<Vec2>,
    val depth: Float,
    val fillColor: androidx.compose.ui.graphics.Color,
    val strokeColor: androidx.compose.ui.graphics.Color,
    val strokeWidth: Float = 1f,
    val tag: String = "",
    val shadeFactor: Float = 1f,
)
