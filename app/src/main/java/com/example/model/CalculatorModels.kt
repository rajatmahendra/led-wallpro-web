package com.example.model

enum class ControllerBrand(val label: String) {
    NOVASTAR("NovaStar"),
    HUIDU("Huidu"),
}

data class WallConfigInput(
    val buildName: String = "Main Stage LED Wall",
    val environment: WallEnvironment = WallEnvironment.OUTDOOR,
    val mountingType: MountingType = MountingType.WALL_MOUNT,
    val structureOverrideMetalId: String? = null, // null = Auto recommended; switching never changes quote price
    val controllerBrand: ControllerBrand = ControllerBrand.NOVASTAR,
    val selectedPitchId: String = "p4_out",
    val useCustomModule: Boolean = false,
    val customModuleWidthMm: Double = 320.0,
    val customModuleHeightMm: Double = 160.0,
    val customModuleResW: Int = 80,
    val customModuleResH: Int = 40,
    val customModulePowerW: Double = 35.0,
    val customModuleVoltageV: Double = 5.0,
    val widthInput: Double = 12.0,
    val heightInput: Double = 8.0,
    val unit: LengthUnit = LengthUnit.FEET,
    val selectedSmpsId: String = "smps_5v_60a",
    val useCustomSmps: Boolean = false,
    val customSmpsVoltageV: Double = 5.0,
    val customSmpsAmps: Double = 60.0,
    val acSupplyType: AcSupplyType = AcSupplyType.THREE_400V,
    val acCableRunMeters: Double = 25.0,
    val dcJumperRunMeters: Double = 0.8,
    val ambientTempC: Int = 35,
    val humidityPercent: Int = 65,
    val isCoastalOrHighWind: Boolean = false,
    val isMonsoonExposure: Boolean = true,
    val dailyOperatingHours: Double = 10.0,
    val electricityRatePerKwh: Double = 8.5, // INR/kWh typical Indian commercial tariff
)

data class WallEngineeringReport(
    val input: WallConfigInput,
    val pitchSpec: PixelPitchSpec?,
    val moduleWidthMm: Double,
    val moduleHeightMm: Double,
    val moduleResW: Int,
    val moduleResH: Int,
    val modulePowerW: Double,
    val moduleVoltageV: Double,
    // Geometry & Matrix
    val modulesCols: Int,
    val modulesRows: Int,
    val totalModules: Int,
    val exactWidthMm: Double,
    val exactHeightMm: Double,
    val exactWidthMeters: Double,
    val exactHeightMeters: Double,
    val exactWidthFeet: Double,
    val exactHeightFeet: Double,
    val exactWidthInches: Double,
    val exactHeightInches: Double,
    val areaSqMeters: Double,
    val areaSqFeet: Double,
    val diagonalInches: Double,
    val aspectRatioText: String,
    val totalResW: Int,
    val totalResH: Int,
    val totalPixels: Long,
    val pixelDensityPerSqM: Int,
    val minViewDistM: Double,
    val optViewDistM: Double,
    val maxViewDistM: Double,
    val totalWeightKg: Double,
    val totalWeightLbs: Double,
    val windSpeedKmh: Int,
    val windPressureNm2: Double,
    val windLoadKn: Double,
    val engineeringDisclaimer: String,
    val perPhaseLoadHint: String,
    // Sub-reports
    val cabinet: CabinetRecommendation,
    val wiring: WireSizingReport,
    val electricity: ElectricityReport,
    val powerResources: PowerResourceReport,
    val structure: StructureRecommendation,
    val spares: SparePartsRecommendation,
    val projectSolution: ProjectSolutionBom,
    val warnings: List<String>,
)

data class CabinetRecommendation(
    val recommended: CabinetSpec,
    val alternative: CabinetSpec,
    val cabinetCols: Int,
    val cabinetRows: Int,
    val totalCabinets: Int,
    val modulesPerCabinetW: Int,
    val modulesPerCabinetH: Int,
    val estimatedCabinetAreaCoveragePct: Int,
    val rationale: String,
    val isMagneticFrame: Boolean = false,
    val magneticPillarsCount: Int = 0,
    val controlZonesCount: Int = 0,
)

data class WireSizingReport(
    val mainAcCableMm2: Double,
    val mainAcAwg: String,
    val mainAcSpecLabel: String,
    val mainAcVoltageDropPct: Double,
    val branchAcCableMm2: Double,
    val branchAcSpecLabel: String,
    val branchCircuitsCount: Int,
    val dcJumperCableMm2: Double,
    val dcJumperAwg: String,
    val dcVoltageDropVolts: Double,
    val dcVoltageDropPct: Double,
    val dcWireWarning: Boolean,
    val dataCableSpec: String,
    val needsFiberConverter: Boolean,
    val ethernetPortsPrimary: Int,
    val ethernetPortsWithRedundancy: Int,
    val recommendedController: ControllerSpec,
    val hub75RibbonCount: Int,
)

data class ElectricityReport(
    val peakPowerWatts: Double,
    val peakPowerKw: Double,
    val averagePowerKw: Double,
    val apparentPowerKva: Double,
    val powerFactor: Double,
    val currentPerPhaseAmps: Double,
    val dailyKwh: Double,
    val monthlyKwh: Double,
    val estimatedMonthlyCost: Double,
)

data class PowerResourceReport(
    val smpsLabel: String,
    val smpsUnitWatts: Double,
    val smpsEffectiveWatts: Double,
    val smpsDeratingNote: String,
    val modulesPerSmpsMax: Int,
    val smpsCountRequired: Int,
    val smpsSpareRecommended: Int,
    val mainBreakerLabel: String,
    val branchBreakerLabel: String,
    val rccbProtectionLabel: String,
    val spdSurgeLabel: String,
    val earthingSpec: String,
    val generatorKvaRecommended: Int,
    val stabilizerKvaRecommended: Int,
    val distributionBoxSpec: String,
)

data class MetalComparisonRow(
    val metal: MetalAlloySpec,
    val suitabilityScore: Int,
    val isRecommended: Boolean,
    val verdictNote: String,
)

data class StructureRecommendation(
    val bestChoiceTitle: String,
    val primaryMetal: MetalAlloySpec,
    val fastenerSpec: String,
    val frameProfileSpec: String,
    val estimatedStructureWeightKg: Double,
    val coatingSpec: String,
    val rationale: String,
    val comparisonTable: List<MetalComparisonRow>,
)

data class SparePartsRecommendation(
    val spareModules: Int,
    val spareSmps: Int,
    val spareReceiverCards: Int,
    val spareHub75Ribbons: Int,
    val spareCat6Cables: Int,
    val spareFastenerKits: Int,
    val moduleBinNote: String,
    val spareFastenerKitNote: String,
    val environmentScaleNote: String,
)

data class ReceivingCardSpec(
    val brand: String,
    val model: String,
    val maxWidthPx: Int,
    val maxHeightPx: Int,
    val hub75Ports: Int,
) {
    val capacityLabel: String get() = "${maxWidthPx}×${maxHeightPx} px (${hub75Ports}× HUB75E)"
}

data class SoftwareBadge(
    val name: String,
    val role: String,
)

data class BomLineItem(
    val key: String,
    val label: String,
    val quantity: Int,
    val note: String,
)

data class ProjectSolutionBom(
    val brand: ControllerBrand,
    val controller: ControllerSpec,
    val controllerQty: Int,
    val controllerUtilPct: Int,
    val exceedsSingleController: Boolean,
    val altController: ControllerSpec?,
    val receivingCard: ReceivingCardSpec,
    val receivingCardCount: Int,
    val rxColsGroups: Int,
    val rxRowsGroups: Int,
    val rxByCapacity: Int,
    val rxByHubPorts: Int,
    val rxBasisNote: String,
    val longEthernetCount: Int,
    val shortEthernetCount: Int,
    val frcCount: Int,
    val magneticPillarsCount: Int,
    val smpsBomCount: Int,
    val peakDcWithHeadroomKw: Double,
    val softwareStack: List<SoftwareBadge>,
    val bomItems: List<BomLineItem>,
)
