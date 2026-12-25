package com.example.model

enum class WallEnvironment(val label: String, val shortLabel: String) {
    INDOOR("Indoor", "Indoor"),
    OUTDOOR("Outdoor", "Outdoor"),
}

enum class MountingType(val label: String, val description: String) {
    WALL_MOUNT("Wall Mount", "Flat bracket or MS frame anchored to masonry/concrete wall"),
    MAGNETIC_FRAME("Magnetic (MS Frame)", "Cabinetless — LED modules stick directly onto MS tube frame by magnets"),
    TRUSS_HANGING("Truss / Hanging", "Overhead rigging with flying bars and safety chains"),
    UNIPOLE("Unipole / Billboard", "Freestanding steel pole structure exposed to wind load"),
    FLOOR_STACK("Floor Stack", "Ground-supported base frame with rear ballast or bracing"),
}

enum class LengthUnit(val label: String, val symbol: String, val toMmFactor: Double) {
    FEET("Feet", "ft", 304.8),
    METERS("Meters", "m", 1000.0),
    INCHES("Inches", "in", 25.4),
    MILLIMETERS("Millimeters", "mm", 1.0),
}

enum class AcSupplyType(
    val label: String,
    val lineVoltage: Double,
    val isThreePhase: Boolean,
    val phaseLabel: String,
) {
    SINGLE_110V("110V AC (1-Phase)", 110.0, false, "1Φ 110V/120V"),
    SINGLE_230V("230V AC (1-Phase)", 230.0, false, "1Φ 220V–240V"),
    THREE_400V("400V AC (3-Phase)", 400.0, true, "3Φ 380V–415V"),
}

enum class PixelCategory(val label: String) {
    ALL("All"),
    INDOOR("Indoor"),
    OUTDOOR("Outdoor"),
    FINE_PITCH("Fine Pitch"),
    RENTAL("Rental"),
    FIXED("Fixed"),
}

data class PixelPitchSpec(
    val id: String,
    val code: String,
    val pitchMm: Double,
    val environment: WallEnvironment,
    val usageTag: String,
    val isFinePitch: Boolean,
    val isRental: Boolean,
    val ledPackage: String,
    val pixelConfig: String,
    val pixelDensityPerSqM: Int,
    val moduleWidthMm: Int,
    val moduleHeightMm: Int,
    val moduleResW: Int,
    val moduleResH: Int,
    val moduleMaxPowerW: Double,
    val moduleVoltageV: Double,
    val scanMode: String,
    val refreshRateHz: Int,
    val grayscaleBits: Int,
    val brightnessNits: Int,
    val contrastRatio: String,
    val ipRating: String,
    val viewingAngleH: Int,
    val viewingAngleV: Int,
    val minViewDistM: Double,
    val optViewDistM: Double,
    val maxViewDistM: Double,
    val maxPowerPerSqMW: Int,
    val avgPowerPerSqMW: Int,
    val panelWeightKgPerSqM: Double,
    val recommendedCabinetIds: List<String>,
    val driverIcFamily: String,
    val operatingTempRange: String,
    val lifespanHours: Int,
    val notes: String,
)

data class CabinetSpec(
    val id: String,
    val name: String,
    val material: String,
    val widthMm: Int,
    val heightMm: Int,
    val depthMm: Int,
    val weightKg: Double,
    val ipRating: String,
    val serviceAccess: String,
    val environment: WallEnvironment,
    val isRental: Boolean,
    val windLoadRatingKmh: Int,
    val maxHangingCabinets: Int,
    val features: List<String>,
)

data class SmpsSpec(
    val id: String,
    val label: String,
    val outputVoltageV: Double,
    val ratedCurrentA: Double,
    val ratedWatts: Double,
    val efficiencyPercent: Int,
    val coolingType: String,
    val environmentNote: String,
)

data class ControllerSpec(
    val id: String,
    val brand: String,
    val model: String,
    val role: String,
    val maxPixelsTotal: Int,
    val ethernetPorts: Int,
    val pixelsPerPort8Bit: Int,
    val pixelsPerPort10Bit: Int,
    val inputPorts: String,
    val redundancySupport: Boolean,
    val notes: String,
)

data class MetalAlloySpec(
    val id: String,
    val name: String,
    val shortName: String,
    val densityKgM3: Int,
    val tensileStrengthMpa: Int,
    val corrosionRating: String,
    val corrosionScore: Int,
    val weightScore: Int,
    val strengthScore: Int,
    val costIndex: String,
    val weldability: String,
    val recommendedProfile: String,
    val bestFor: String,
    val finishProtection: String,
)

data class ReceiverLedPattern(
    val id: String,
    val patternTitle: String,
    val ledColor: String,
    val blinkDescription: String,
    val meaning: String,
    val actionStep: String,
    val isHealthy: Boolean,
)

data class Hub75Pin(
    val pinNumber: Int,
    val signal: String,
    val functionDesc: String,
    val side: String,
)
