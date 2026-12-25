package com.example.engine

import com.example.model.BomLineItem
import com.example.model.CabinetRecommendation
import com.example.model.CabinetSpec
import com.example.model.ControllerBrand
import com.example.model.ElectricityReport
import com.example.model.LengthUnit
import com.example.model.MetalComparisonRow
import com.example.model.MountingType
import com.example.model.PowerResourceReport
import com.example.model.ProjectSolutionBom
import com.example.model.ReceivingCardSpec
import com.example.model.SoftwareBadge
import com.example.model.SparePartsRecommendation
import com.example.model.SparesOverride
import com.example.model.SparesPreset
import com.example.model.StructureRecommendation
import com.example.model.WallConfigInput
import com.example.model.WallEngineeringReport
import com.example.model.WallEnvironment
import com.example.model.WireSizingReport
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sqrt

/**
 * Hardware Calculator Engine (Audited & Hardened):
 * Deterministic electrical, structural, cabinet, cabling, wind-load, and BOM sizing engine.
 * All numeric inputs are strictly sanitized against zero-division, NaN, Infinity, and absurd values.
 */
object HardwareCalculatorEngine {

    const val ENGINEERING_DISCLAIMER =
        "Indicative engineering estimate; verify structural drawings and site load on-site."

    private const val COPPER_RESISTIVITY_OHM_MM2_PER_M = 0.0172
    private const val SAFE_SMPS_LOAD_FACTOR = 0.80 // 80% continuous rating rule
    private const val PIXELS_PER_PORT_8BIT = 650_000.0
    private const val MAX_SINGLE_CONTROLLER_PIXELS = 8_847_360L // 4K@60Hz master controller limit

    private fun sanitize(value: Double, fallback: Double, minVal: Double, maxVal: Double): Double {
        if (!value.isFinite() || value.isNaN()) return fallback
        return value.coerceIn(minVal, maxVal)
    }

    private fun sanitizeInt(value: Int, minVal: Int, maxVal: Int): Int = value.coerceIn(minVal, maxVal)

    fun convertLength(value: Double, from: LengthUnit, to: LengthUnit): Double {
        val safeVal = sanitize(value, 1.0, 0.01, 100_000.0)
        val mm = safeVal * from.toMmFactor
        val result = mm / to.toMmFactor
        return if (result.isFinite()) result else safeVal
    }

    fun calculate(
        input: WallConfigInput,
        sparesOverride: SparesOverride? = null,
    ): WallEngineeringReport {
        val warnings = mutableListOf<String>()

        val pitchSpec = if (!input.useCustomModule) {
            HardwareCoreEngine.getPitchById(input.selectedPitchId)
                ?: HardwareCoreEngine.pixelPitches.first { it.environment == input.environment }
        } else {
            null
        }

        val modW = if (input.useCustomModule) {
            sanitize(input.customModuleWidthMm, 320.0, 64.0, 2000.0)
        } else {
            sanitize((pitchSpec?.moduleWidthMm ?: 320).toDouble(), 320.0, 64.0, 2000.0)
        }
        val modH = if (input.useCustomModule) {
            sanitize(input.customModuleHeightMm, 160.0, 64.0, 2000.0)
        } else {
            sanitize((pitchSpec?.moduleHeightMm ?: 160).toDouble(), 160.0, 64.0, 2000.0)
        }
        val modResW = if (input.useCustomModule) sanitizeInt(input.customModuleResW, 8, 2048)
        else sanitizeInt(pitchSpec?.moduleResW ?: 80, 8, 2048)
        val modResH = if (input.useCustomModule) sanitizeInt(input.customModuleResH, 8, 2048)
        else sanitizeInt(pitchSpec?.moduleResH ?: 40, 8, 2048)
        val modPowerW = if (input.useCustomModule) sanitize(input.customModulePowerW, 35.0, 2.0, 500.0)
        else sanitize(pitchSpec?.moduleMaxPowerW ?: 35.0, 35.0, 2.0, 500.0)
        val modVoltageV = if (input.useCustomModule) sanitize(input.customModuleVoltageV, 5.0, 3.3, 24.0)
        else sanitize(pitchSpec?.moduleVoltageV ?: 5.0, 5.0, 3.3, 24.0)

        // Convert requested target dimensions into mm (clamped to realistic wall sizes 0.3m–100m)
        val safeWInput = sanitize(input.widthInput, 12.0, 0.05, 300_000.0)
        val safeHInput = sanitize(input.heightInput, 8.0, 0.05, 300_000.0)
        val targetWidthMm = (safeWInput * input.unit.toMmFactor).coerceIn(modW, 100_000.0)
        val targetHeightMm = (safeHInput * input.unit.toMmFactor).coerceIn(modH, 60_000.0)

        if (safeWInput * input.unit.toMmFactor > 100_000.0 || safeHInput * input.unit.toMmFactor > 60_000.0) {
            warnings += "Dimension Clamped: Requested size exceeds practical single-wall span (100m × 60m). Calculations capped for safety."
        }

        val modulesCols = max(1, (targetWidthMm / modW).roundToInt())
        val modulesRows = max(1, (targetHeightMm / modH).roundToInt())
        val totalModules = modulesCols * modulesRows

        val exactWidthMm = modulesCols * modW
        val exactHeightMm = modulesRows * modH
        val exactWidthM = exactWidthMm / 1000.0
        val exactHeightM = exactHeightMm / 1000.0
        val exactWidthFt = exactWidthMm / LengthUnit.FEET.toMmFactor
        val exactHeightFt = exactHeightMm / LengthUnit.FEET.toMmFactor
        val exactWidthIn = exactWidthMm / LengthUnit.INCHES.toMmFactor
        val exactHeightIn = exactHeightMm / LengthUnit.INCHES.toMmFactor

        val areaSqM = max(0.01, exactWidthM * exactHeightM)
        val areaSqFt = max(0.1, exactWidthFt * exactHeightFt)
        val diagIn = sqrt(exactWidthIn * exactWidthIn + exactHeightIn * exactHeightIn)

        val totalResW = modulesCols * modResW
        val totalResH = modulesRows * modResH
        val totalPixels = totalResW.toLong() * totalResH.toLong()
        val densityPerSqM = (totalPixels.toDouble() / areaSqM).roundToInt().coerceAtLeast(1)

        val ratio = exactWidthMm / max(1.0, exactHeightMm)
        val aspectRatioText = computeAspectRatio(ratio)
        if (ratio > 4.2 || ratio < 0.28) {
            warnings += "Uncommon Aspect Ratio (${format2(ratio)}:1): Standard 16:9 video content will pillarbox/letterbox. Configure custom EDID scaling in processor."
        }
        if (totalPixels > MAX_SINGLE_CONTROLLER_PIXELS) {
            warnings += "Controller Limit Exceeded (${format1(totalPixels / 1_000_000.0)} MP): Exceeds single 4K master controller (8.85 MP). Plan multi-controller / H-series rack with frame sync."
        }
        if (modW / modH > 4.0 || modH / modW > 4.0) {
            warnings += "Unusual Module Proportions (${format0(modW)}×${format0(modH)}mm): Verify exact cabinet cutout fit before fabrication."
        }

        val derivedPitchMm = (modW / max(1, modResW)).coerceAtLeast(0.5)
        val minViewM = pitchSpec?.minViewDistM ?: (derivedPitchMm * 1.0).coerceAtLeast(0.8)
        val optViewM = pitchSpec?.optViewDistM ?: (derivedPitchMm * 2.2).coerceAtLeast(1.8)
        val maxViewM = pitchSpec?.maxViewDistM ?: (derivedPitchMm * 18.0).coerceAtLeast(10.0)

        if (pitchSpec != null && pitchSpec.environment == WallEnvironment.INDOOR && input.environment == WallEnvironment.OUTDOOR) {
            warnings += "Mismatch Alert: ${pitchSpec.code} is an INDOOR module (low IP/nits). Switch to an Outdoor IP65 pitch for sunlight & rain protection."
        }

        // ── CABINET RECOMMENDATION ────────────────────────────────────────────
        val cabinetRec = recommendCabinet(
            input = input,
            modW = modW,
            modH = modH,
            modulesCols = modulesCols,
            modulesRows = modulesRows,
            pitchSpec = pitchSpec,
        )

        val isMagneticFrame = cabinetRec.isMagneticFrame
        val controlZones = if (isMagneticFrame) max(1, cabinetRec.controlZonesCount) else cabinetRec.totalCabinets

        // Weight & Wind Load (IS 875 Part 3 / dynamic pressure q = 0.613 * v^2)
        val totalWeightKg = if (isMagneticFrame) {
            (totalModules * if (input.environment == WallEnvironment.OUTDOOR) 0.62 else 0.42)
                .coerceAtLeast(areaSqM * if (input.environment == WallEnvironment.OUTDOOR) 24.0 else 16.0)
        } else {
            (cabinetRec.totalCabinets * cabinetRec.recommended.weightKg)
                .coerceAtLeast(areaSqM * (pitchSpec?.panelWeightKgPerSqM ?: 28.0))
        }
        val totalWeightLbs = totalWeightKg * 2.20462

        val windSpeedKmh = when {
            input.environment == WallEnvironment.INDOOR -> 0
            input.isCoastalOrHighWind -> 150
            input.isMonsoonExposure -> 130
            else -> 120
        }
        val windSpeedMs = windSpeedKmh / 3.6
        val windPressureNm2 = if (windSpeedKmh > 0) 0.613 * windSpeedMs * windSpeedMs else 0.0
        val windForceKn = if (windPressureNm2 > 0.0) (areaSqM * windPressureNm2 * 1.3) / 1000.0 else 0.0

        // Magnetic MS Frame Safety Warnings
        if (isMagneticFrame) {
            if (input.environment == WallEnvironment.OUTDOOR) {
                warnings += "Outdoor Magnetic MS Frame Safety: Attach SS304 steel safety tether wires on EVERY module, use IP65 front/rear potted modules, and enclose rear SMPS/RX bays with a waterproof ventilated canopy."
                if (input.isCoastalOrHighWind || windSpeedKmh >= 150) {
                    warnings += "High Wind / Coastal Warning: Magnetic suction alone can dislodge panels in 150 km/h gusts. Use M6 high-pull neodymium magnets + safety screws, or switch to bolted IP65 cabinets."
                }
                if (input.isMonsoonExposure) {
                    warnings += "Outdoor Magnetic Rust Control: Coat welded MS tube joints with zinc-chromate primer + 2-coat epoxy PU so rust does not weaken magnetic grip."
                }
            } else if ((pitchSpec?.pitchMm ?: 4.0) <= 1.53) {
                warnings += "Fine-Pitch Magnetic Alignment: Keep MS hollow-tube frame laser-flat within ±0.8 mm and use a vacuum suction tool only to avoid module seams or crushed SMD beads."
            }
        }

        // Environmental / Coastal / Monsoon Warnings
        val safeHumidity = sanitizeInt(input.humidityPercent, 10, 100)
        if (input.environment == WallEnvironment.OUTDOOR) {
            if (input.isCoastalOrHighWind) {
                warnings += "Coastal Salt-Spray & Wind Alert ($windSpeedKmh km/h, ${format0(windPressureNm2)} N/m²): Use Al Alloy 6061/Mag cabinet + SS316 marine fasteners + conformal PCB coating."
            }
            if (input.isMonsoonExposure) {
                warnings += "Monsoon Exposure Warning: Enforce U-shaped drip loops, neutral-cure UV silicone sealing, 100mA Type-A RCCB & open bottom weep louvers."
            }
            if (safeHumidity >= 80) {
                warnings += "High Humidity Alert (${safeHumidity}% RH): Run periodic dehumidify burn-in (15% white 1 hr/day) & inspect cabinet breather vents for condensation."
            }
        } else if (safeHumidity >= 80) {
            warnings += "High Indoor Humidity (${safeHumidity}% RH): Maintain HVAC dehumidification to prevent SMD oxidation & HUB75 pin tarnish."
        }

        // ── ELECTRICITY & SMPS ────────────────────────────────────────────────
        val smpsSpec = if (!input.useCustomSmps) {
            HardwareCoreEngine.getSmpsById(input.selectedSmpsId) ?: HardwareCoreEngine.smpsUnits[1]
        } else null

        val smpsVoltageV = if (input.useCustomSmps) sanitize(input.customSmpsVoltageV, 5.0, 3.3, 24.0)
        else sanitize(smpsSpec?.outputVoltageV ?: 5.0, 5.0, 3.3, 24.0)
        val smpsAmps = if (input.useCustomSmps) sanitize(input.customSmpsAmps, 60.0, 5.0, 200.0)
        else sanitize(smpsSpec?.ratedCurrentA ?: 60.0, 60.0, 5.0, 200.0)
        val smpsUnitWatts = smpsVoltageV * smpsAmps
        val smpsEfficiency = ((smpsSpec?.efficiencyPercent ?: 87) / 100.0).coerceIn(0.65, 0.96)
        val smpsLabel = if (input.useCustomSmps) "${format1(smpsVoltageV)}V ${format0(smpsAmps)}A (${format0(smpsUnitWatts)}W) Custom"
        else smpsSpec?.label ?: "5V 60A (300W)"

        if (abs(smpsVoltageV - modVoltageV) > 0.6) {
            warnings += "Voltage Warning: SMPS output (${format1(smpsVoltageV)}V) differs from module rail (${format1(modVoltageV)}V). Verify compatibility before energizing."
        }

        val safeAmbient = sanitizeInt(input.ambientTempC, -10, 65)
        val thermalFactor = if (safeAmbient > 40) {
            (1.0 - (safeAmbient - 40) * 0.02).coerceAtLeast(0.65)
        } else 1.0
        val effectiveSmpsWatts = max(10.0, smpsUnitWatts * SAFE_SMPS_LOAD_FACTOR * thermalFactor)
        val modulesPerSmpsMax = max(1, (effectiveSmpsWatts / modPowerW).toInt())
        val smpsCountRequired = if (isMagneticFrame) {
            max(1, ceil(totalModules.toDouble() / modulesPerSmpsMax).toInt())
        } else {
            max(cabinetRec.totalCabinets, ceil(totalModules.toDouble() / modulesPerSmpsMax).toInt())
        }
        val autoSmpsSpare = max(1, ceil(smpsCountRequired * if (input.environment == WallEnvironment.OUTDOOR) 0.08 else 0.05).toInt())

        val smpsDeratingNote = if (safeAmbient > 40) {
            "80% safe load × ${(thermalFactor * 100).roundToInt()}% thermal derating at ${safeAmbient}°C = ${format0(effectiveSmpsWatts)}W usable/unit"
        } else {
            "80% continuous safe load rule applied (${format0(effectiveSmpsWatts)}W usable per ${format0(smpsUnitWatts)}W SMPS)"
        }

        val dcPeakWatts = totalModules * modPowerW
        val overheadWatts = if (isMagneticFrame) {
            controlZones * if (input.environment == WallEnvironment.OUTDOOR) 22.0 else 12.0
        } else {
            cabinetRec.totalCabinets * if (input.environment == WallEnvironment.OUTDOOR) 28.0 else 15.0
        }
        val peakAcWatts = (dcPeakWatts / smpsEfficiency) + overheadWatts
        val peakAcKw = peakAcWatts / 1000.0
        val contentFactor = if (input.environment == WallEnvironment.OUTDOOR) 0.40 else 0.35
        val avgAcKw = peakAcKw * contentFactor
        val powerFactor = if (input.acSupplyType.isThreePhase) 0.90 else 0.85
        val apparentKva = peakAcKw / powerFactor

        val currentPerPhaseAmps = if (input.acSupplyType.isThreePhase) {
            peakAcWatts / (sqrt(3.0) * input.acSupplyType.lineVoltage * powerFactor)
        } else {
            peakAcWatts / (input.acSupplyType.lineVoltage * powerFactor)
        }

        val safeDailyHrs = sanitize(input.dailyOperatingHours, 10.0, 0.5, 24.0)
        val safeRate = sanitize(input.electricityRatePerKwh, 8.5, 0.0, 200.0)
        val dailyKwh = avgAcKw * safeDailyHrs
        val monthlyKwh = dailyKwh * 30.0
        val monthlyCost = monthlyKwh * safeRate

        val electricityReport = ElectricityReport(
            peakPowerWatts = peakAcWatts,
            peakPowerKw = peakAcKw,
            averagePowerKw = avgAcKw,
            apparentPowerKva = apparentKva,
            powerFactor = powerFactor,
            currentPerPhaseAmps = currentPerPhaseAmps,
            dailyKwh = dailyKwh,
            monthlyKwh = monthlyKwh,
            estimatedMonthlyCost = monthlyCost,
        )

        val perPhaseLoadHint = if (input.acSupplyType.isThreePhase) {
            "Balance ~${format1(peakAcKw / 3.0)} kW (${format1(currentPerPhaseAmps)} A) evenly across R, Y, and B phases."
        } else {
            "Single-phase load: ${format1(peakAcKw)} kW (${format1(currentPerPhaseAmps)} A). Split onto dedicated breaker."
        }

        // ── BREAKERS, DB, SPD, GENERATOR ──────────────────────────────────────
        val mainBreakerAmps = pickStandardBreaker(currentPerPhaseAmps * 1.25)
        val branchCircuits = max(1, ceil(currentPerPhaseAmps / 14.0).toInt()).let {
            if (input.acSupplyType.isThreePhase) max(3, ceil(it / 3.0).toInt() * 3) else it
        }
        val branchBreakerAmps = if (peakAcKw > 4.0) 16 else 10

        val generatorKva = pickStandardGeneratorKva(apparentKva * 1.35)
        val stabilizerKva = pickStandardGeneratorKva(apparentKva * 1.25)

        val rccbSpec = if (input.environment == WallEnvironment.OUTDOOR) {
            "4P/2P RCCB 100mA Type-A (reduces outdoor/monsoon nuisance trips)"
        } else {
            "RCCB 30mA Type-AC/A (human shock protection)"
        }
        val spdSpec = if (input.environment == WallEnvironment.OUTDOOR) {
            "Type 2 SPD Surge Arrestor (40kA, Imax) — Mandatory Outdoor"
        } else {
            "Type 2 SPD (20kA) recommended for grid spikes"
        }
        val earthingSpec = if (input.environment == WallEnvironment.OUTDOOR) {
            "Dual copper-bonded earth pit (< 2.0Ω) bonded to frame & DB"
        } else {
            "Dedicated building earth (< 2.0Ω) tied to chassis & DB neutral check"
        }
        val dbSpec = if (input.acSupplyType.isThreePhase) {
            "3Φ IP${if (input.environment == WallEnvironment.OUTDOOR) "65" else "42"} DB • ${branchCircuits}× C${branchBreakerAmps}A MCBs • Stagger-on timer"
        } else {
            "1Φ IP${if (input.environment == WallEnvironment.OUTDOOR) "65" else "42"} DB • ${branchCircuits}× C${branchBreakerAmps}A MCBs"
        }

        val powerResources = PowerResourceReport(
            smpsLabel = smpsLabel,
            smpsUnitWatts = smpsUnitWatts,
            smpsEffectiveWatts = effectiveSmpsWatts,
            smpsDeratingNote = smpsDeratingNote,
            modulesPerSmpsMax = modulesPerSmpsMax,
            smpsCountRequired = smpsCountRequired,
            smpsSpareRecommended = autoSmpsSpare,
            mainBreakerLabel = "${if (input.acSupplyType.isThreePhase) "3P/4P" else "2P"} ${mainBreakerAmps}A ${if (mainBreakerAmps >= 100) "MCCB" else "MCB"} (C-Curve)",
            branchBreakerLabel = "1P/2P ${branchBreakerAmps}A MCB (C-Curve) × $branchCircuits circuits",
            rccbProtectionLabel = rccbSpec,
            spdSurgeLabel = spdSpec,
            earthingSpec = earthingSpec,
            generatorKvaRecommended = generatorKva,
            stabilizerKvaRecommended = stabilizerKva,
            distributionBoxSpec = dbSpec,
        )

        // ── WIRE & DATA CABLING ───────────────────────────────────────────────
        val wiring = calculateWiring(
            input = input,
            currentPerPhaseAmps = currentPerPhaseAmps,
            branchCircuits = branchCircuits,
            modPowerW = modPowerW,
            modVoltageV = modVoltageV,
            totalPixels = totalPixels,
            totalModules = totalModules,
            cabinetCols = cabinetRec.cabinetCols,
            warnings = warnings,
        )

        // ── PROJECT SOLUTION & BOM DETAILS (VNNOX / XIAOHUI STYLE) ────────────
        val preferSync = input.mountingType == MountingType.TRUSS_HANGING || pitchSpec?.isRental == true
        val ctrlList = if (input.controllerBrand == ControllerBrand.HUIDU) {
            HardwareCoreEngine.huiduControllers
        } else {
            HardwareCoreEngine.controllers
        }
        val eligibleCtrls = ctrlList.filter { it.ethernetPorts >= wiring.ethernetPortsPrimary && it.maxPixelsTotal >= totalPixels }
        val pickedCtrl = eligibleCtrls.firstOrNull { ctrl ->
            if (preferSync) ctrl.redundancySupport else true
        } ?: eligibleCtrls.firstOrNull() ?: ctrlList.last()
        val altCtrl = ctrlList.firstOrNull {
            it.id != pickedCtrl.id && it.maxPixelsTotal >= totalPixels && it.ethernetPorts >= wiring.ethernetPortsPrimary && it.redundancySupport != pickedCtrl.redundancySupport
        } ?: ctrlList.firstOrNull { it.id != pickedCtrl.id && it.maxPixelsTotal > pickedCtrl.maxPixelsTotal }
        val exceedsSingle = totalPixels > pickedCtrl.maxPixelsTotal || wiring.ethernetPortsPrimary > pickedCtrl.ethernetPorts
        val ctrlQty = if (exceedsSingle) {
            max(
                ceil(totalPixels.toDouble() / pickedCtrl.maxPixelsTotal.coerceAtLeast(1)).toInt(),
                ceil(wiring.ethernetPortsPrimary.toDouble() / pickedCtrl.ethernetPorts.coerceAtLeast(1)).toInt(),
            )
        } else 1
        val ctrlUtilPct = ((totalPixels.toDouble() / (pickedCtrl.maxPixelsTotal.toLong() * ctrlQty).coerceAtLeast(1L)) * 100.0).roundToInt().coerceIn(0, 100)

        val rxSpec = if (input.controllerBrand == ControllerBrand.HUIDU) {
            ReceivingCardSpec("Huidu", "R512T", 256, 512, 12)
        } else {
            ReceivingCardSpec("NovaStar", "MRV416-N", 160, 640, 16)
        }
        val rxColsGroups = max(1, ceil(totalResW.toDouble() / rxSpec.maxWidthPx).toInt())
        val rxRowsGroups = max(1, ceil(totalResH.toDouble() / rxSpec.maxHeightPx).toInt())
        val rxByCapacity = rxColsGroups * rxRowsGroups
        val rxByHubPorts = max(1, ceil(totalModules.toDouble() / rxSpec.hub75Ports).toInt())
        var rxCount = max(rxByCapacity, rxByHubPorts)
        val rxBasisNote = if (isMagneticFrame) {
            "${rxColsGroups}W×${rxRowsGroups}H cap groups (${rxSpec.maxWidthPx}×${rxSpec.maxHeightPx}px), ${rxSpec.hub75Ports} HUB75/card"
        } else {
            val cabResW = cabinetRec.modulesPerCabinetW * modResW
            val cabResH = cabinetRec.modulesPerCabinetH * modResH
            val cardsPerCab = max(1, ceil(cabResW.toDouble() / rxSpec.maxWidthPx).toInt() * ceil(cabResH.toDouble() / rxSpec.maxHeightPx).toInt())
            rxCount = max(rxCount, cabinetRec.totalCabinets * cardsPerCab)
            "${cabinetRec.totalCabinets} cabs × $cardsPerCab/cab (max ${rxSpec.maxWidthPx}×${rxSpec.maxHeightPx}px/card)"
        }

        val longEthCount = max(1, wiring.ethernetPortsPrimary)
        val shortEthCount = max(0, rxCount - longEthCount)
        val frcCount = totalModules
        val dcPeakWithHeadroomW = (totalModules * modPowerW) * 1.20
        val smpsBomCount = max(1, ceil(dcPeakWithHeadroomW / smpsUnitWatts.coerceAtLeast(1.0)).toInt())
        val swStack = if (input.controllerBrand == ControllerBrand.HUIDU) {
            buildList {
                add(SoftwareBadge("HDPlayer", "Setup & Playlist"))
                add(SoftwareBadge("XiaoHui Cloud", "Cloud Management"))
                if (!pickedCtrl.redundancySupport) add(SoftwareBadge("HDSet", "Screen Config"))
            }
        } else {
            buildList {
                add(SoftwareBadge("NovaLCT", "Setup & Calibration"))
                add(SoftwareBadge("VNNOX", "Cloud Management"))
                if (!pickedCtrl.redundancySupport) add(SoftwareBadge("ViPlex Express", "Async Publishing"))
            }
        }
        val bomItems = buildList {
            add(BomLineItem("long_eth", "Long Ethernet Cables", longEthCount, if (wiring.needsFiberConverter) "Fiber + Cat6 main runs" else "Controller → screen data runs"))
            add(BomLineItem("short_eth", "Short Ethernet Jumpers", shortEthCount, "Receiving card inter-connects"))
            add(BomLineItem("frc", "Flat Ribbon Cables (FRC)", frcCount, "1 × total modules (HUB75)"))
            if (isMagneticFrame) {
                add(BomLineItem("magnets", "Magnetic Pillars", totalModules * 4, "4 × total modules (M4/M6)"))
            }
            add(BomLineItem("smps_bom", "SMPS Power Supplies", smpsBomCount, "${format1(dcPeakWithHeadroomW / 1000.0)} kW w/ +20% headroom (${format0(smpsUnitWatts)}W)"))
        }
        val projectSolution = ProjectSolutionBom(
            brand = input.controllerBrand,
            controller = pickedCtrl,
            controllerQty = ctrlQty,
            controllerUtilPct = ctrlUtilPct,
            exceedsSingleController = exceedsSingle,
            altController = altCtrl,
            receivingCard = rxSpec,
            receivingCardCount = rxCount,
            rxColsGroups = rxColsGroups,
            rxRowsGroups = rxRowsGroups,
            rxByCapacity = rxByCapacity,
            rxByHubPorts = rxByHubPorts,
            rxBasisNote = rxBasisNote,
            longEthernetCount = longEthCount,
            shortEthernetCount = shortEthCount,
            frcCount = frcCount,
            magneticPillarsCount = if (isMagneticFrame) totalModules * 4 else 0,
            smpsBomCount = smpsBomCount,
            peakDcWithHeadroomKw = dcPeakWithHeadroomW / 1000.0,
            softwareStack = swStack,
            bomItems = bomItems,
        )

        // ── STRUCTURAL METALLURGY (SS304/316, AL 6061, AL 6063, MS) ───────────
        val structure = recommendStructure(
            input = input,
            areaSqM = areaSqM,
            totalWeightKg = totalWeightKg,
            windForceKn = windForceKn,
        )

        // ── FIELD-GROUNDED SPARES KIT (SCALABLE / EDITABLE) ───────────────────
        val preset = sparesOverride?.preset ?: SparesPreset.STANDARD
        val envBoost = if (input.environment == WallEnvironment.OUTDOOR) 1.25 else 1.0
        val defaultModSpares = max(2, ceil(totalModules * preset.modulePct * envBoost).toInt())
        val defaultSmpsSpares = max(1, ceil(smpsCountRequired * preset.smpsPct * envBoost).toInt())
        val defaultRxSpares = max(1, ceil(controlZones * preset.rxPct * envBoost).toInt())
        val defaultHub75Spares = max(4, ceil(totalModules * 0.06).toInt())
        val defaultCat6Spares = max(2, wiring.ethernetPortsPrimary + 1)
        val defaultFastenerKits = max(1, ceil(if (isMagneticFrame) totalModules / 24.0 else cabinetRec.totalCabinets / 12.0).toInt())

        val useManual = sparesOverride?.useManualCounts == true
        val scaleTarget = if (isMagneticFrame) {
            "cabinetless magnetic MS frame ($totalModules modules)"
        } else {
            "${cabinetRec.totalCabinets} cabinets"
        }
        val spares = SparePartsRecommendation(
            spareModules = if (useManual) sparesOverride!!.spareModules.coerceAtLeast(0) else defaultModSpares,
            spareSmps = if (useManual) sparesOverride!!.spareSmps.coerceAtLeast(0) else defaultSmpsSpares,
            spareReceiverCards = if (useManual) sparesOverride!!.spareReceiverCards.coerceAtLeast(0) else defaultRxSpares,
            spareHub75Ribbons = if (useManual) sparesOverride!!.spareHub75Ribbons.coerceAtLeast(0) else defaultHub75Spares,
            spareCat6Cables = if (useManual) sparesOverride!!.spareCat6Cables.coerceAtLeast(0) else defaultCat6Spares,
            spareFastenerKits = if (useManual) sparesOverride!!.spareFastenerKits.coerceAtLeast(0) else defaultFastenerKits,
            moduleBinNote = "Order from SAME factory LED bin/batch code (${pitchSpec?.code ?: "Custom"}) to avoid color patchiness.",
            spareFastenerKitNote = if (isMagneticFrame) {
                "Spare M4/M6 neodymium magnetic feet, vacuum suction tool, SS304 safety tethers & 5V jumpers"
            } else if (input.environment == WallEnvironment.OUTDOOR) {
                "SS304/316 bolts, rubber IP65 O-rings, neutral-cure UV silicone & dielectric grease"
            } else {
                "SS304 M6 bolts, magnetic studs, spare 5V DC terminal jumpers & washers"
            },
            environmentScaleNote = "${preset.label} preset scaled for $scaleTarget (${input.environment.label}${if (input.isCoastalOrHighWind) ", coastal" else ""}${if (input.isMonsoonExposure && input.environment == WallEnvironment.OUTDOOR) ", monsoon" else ""})",
        )

        if (input.mountingType == MountingType.UNIPOLE && input.environment == WallEnvironment.OUTDOOR && areaSqM > 15.0) {
            warnings += "Structural Sign-Off Required: Outdoor billboard (${format1(areaSqM)}m²) generates ${format1(windForceKn)} kN wind load at $windSpeedKmh km/h. Obtain PE foundation drawings."
        }
        if (safeAmbient >= 45 && input.environment == WallEnvironment.OUTDOOR) {
            warnings += "Thermal Alert: At ${safeAmbient}°C ambient, add thermostatic exhaust fans or shaded louvers behind cabinets."
        }

        return WallEngineeringReport(
            input = input,
            pitchSpec = pitchSpec,
            moduleWidthMm = modW,
            moduleHeightMm = modH,
            moduleResW = modResW,
            moduleResH = modResH,
            modulePowerW = modPowerW,
            moduleVoltageV = modVoltageV,
            modulesCols = modulesCols,
            modulesRows = modulesRows,
            totalModules = totalModules,
            exactWidthMm = exactWidthMm,
            exactHeightMm = exactHeightMm,
            exactWidthMeters = exactWidthM,
            exactHeightMeters = exactHeightM,
            exactWidthFeet = exactWidthFt,
            exactHeightFeet = exactHeightFt,
            exactWidthInches = exactWidthIn,
            exactHeightInches = exactHeightIn,
            areaSqMeters = areaSqM,
            areaSqFeet = areaSqFt,
            diagonalInches = diagIn,
            aspectRatioText = aspectRatioText,
            totalResW = totalResW,
            totalResH = totalResH,
            totalPixels = totalPixels,
            pixelDensityPerSqM = densityPerSqM,
            minViewDistM = minViewM,
            optViewDistM = optViewM,
            maxViewDistM = maxViewM,
            totalWeightKg = totalWeightKg,
            totalWeightLbs = totalWeightLbs,
            windSpeedKmh = windSpeedKmh,
            windPressureNm2 = windPressureNm2,
            windLoadKn = windForceKn,
            engineeringDisclaimer = ENGINEERING_DISCLAIMER,
            perPhaseLoadHint = perPhaseLoadHint,
            cabinet = cabinetRec,
            wiring = wiring,
            electricity = electricityReport,
            powerResources = powerResources,
            structure = structure,
            spares = spares,
            projectSolution = projectSolution,
            warnings = warnings,
        )
    }

    private fun recommendCabinet(
        input: WallConfigInput,
        modW: Double,
        modH: Double,
        modulesCols: Int,
        modulesRows: Int,
        pitchSpec: com.example.model.PixelPitchSpec?,
    ): CabinetRecommendation {
        val envCabinets = HardwareCoreEngine.cabinets.filter { it.environment == input.environment }

        val recommended: CabinetSpec
        val alternative: CabinetSpec
        val rationale: String

        if (input.mountingType == MountingType.MAGNETIC_FRAME) {
            val magSpec = if (input.environment == WallEnvironment.OUTDOOR) {
                HardwareCoreEngine.getCabinetById("cab_mag_ms_out")!!
            } else {
                HardwareCoreEngine.getCabinetById("cab_mag_ms_in")!!
            }
            val altCab = if (input.environment == WallEnvironment.OUTDOOR) {
                HardwareCoreEngine.getCabinetById("cab_out_mag_960x960")!!
            } else {
                HardwareCoreEngine.getCabinetById("cab_diecast_640x480")!!
            }
            val modsPerCabW = max(1, (magSpec.widthMm.toDouble() / max(1.0, modW)).roundToInt())
            val modsPerCabH = max(1, (magSpec.heightMm.toDouble() / max(1.0, modH)).roundToInt())
            val cabCols = max(1, ceil(modulesCols.toDouble() / modsPerCabW).toInt())
            val cabRows = max(1, ceil(modulesRows.toDouble() / modsPerCabH).toInt())
            val totalMods = modulesCols * modulesRows
            val zones = max(1, ceil(totalMods / if (input.environment == WallEnvironment.OUTDOOR) 6.0 else 8.0).toInt())
            val rat = if (input.environment == WallEnvironment.OUTDOOR) {
                "Cabinetless outdoor magnetic mount: IP65 modules stick directly on 40×40mm epoxy/HDG MS tube rails with M6 neodymium magnets, SS304 safety tethers & rear waterproof canopy."
            } else {
                "Cabinetless indoor magnetic mount: modules stick directly on flat 25×25mm painted MS tube rails via neodymium magnets (~62mm ultra-slim depth, vacuum suction front service)."
            }
            return CabinetRecommendation(
                recommended = magSpec,
                alternative = altCab,
                cabinetCols = cabCols,
                cabinetRows = cabRows,
                totalCabinets = 0,
                modulesPerCabinetW = modsPerCabW,
                modulesPerCabinetH = modsPerCabH,
                estimatedCabinetAreaCoveragePct = 100,
                rationale = rat,
                isMagneticFrame = true,
                magneticPillarsCount = totalMods * 4,
                controlZonesCount = zones,
            )
        }

        if (input.environment == WallEnvironment.INDOOR) {
            when {
                input.mountingType == MountingType.TRUSS_HANGING -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_diecast_500x1000")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_diecast_500x500")!!
                    rationale = "Truss-hanging requires lightweight Die-Cast Aluminum with certified fast-lock latches."
                }
                pitchSpec?.isFinePitch == true -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_diecast_640x480")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_diecast_600x337")!!
                    rationale = "Fine-pitch SMD panels require CNC die-cast aluminum cabinets for flat seams and magnetic front service."
                }
                modW.roundToInt() == 250 && modH.roundToInt() == 250 -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_diecast_500x500")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_diecast_500x1000")!!
                    rationale = "250×250mm modules map natively (2×2) into 500×500mm quick-lock rental die-cast cabinets."
                }
                modW.roundToInt() == 192 && modH.roundToInt() == 192 -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_iron_576x576")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_diecast_960x960")!!
                    rationale = "192×192mm tiles match 576×576mm (3×3) or 960×960mm (5×5) grid with zero cutting."
                }
                else -> {
                    recommended = envCabinets.firstOrNull { it.id == "cab_diecast_640x480" } ?: envCabinets.first()
                    alternative = HardwareCoreEngine.getCabinetById("cab_diecast_960x960")!!
                    rationale = "640×480mm die-cast aluminum delivers exact 2×3 fit for 320×160mm modules with slim 58mm depth."
                }
            }
        } else {
            when {
                input.mountingType == MountingType.TRUSS_HANGING || pitchSpec?.isRental == true -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_out_rental_500x1000")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_out_rental_500x500")!!
                    rationale = "Outdoor hanging/touring demands IP65 Die-Cast Aluminum cabinets with sealed PowerCON/EtherCON locks."
                }
                input.isCoastalOrHighWind || (modW.roundToInt() <= 320 && input.mountingType == MountingType.WALL_MOUNT) -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_out_mag_960x960")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_out_ms_960x960")!!
                    rationale = "Magnesium-Aluminum IP65 960×960mm resists coastal corrosion, cuts wall load ~35%, and seals front & rear."
                }
                modW.roundToInt() == 256 && modH.roundToInt() == 128 -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_out_ms_1024x768")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_out_ms_960x960")!!
                    rationale = "256×128mm DIP modules fit cleanly (4×6) into 1024×768mm hot-dip galvanized billboard cabinets."
                }
                else -> {
                    recommended = HardwareCoreEngine.getCabinetById("cab_out_ms_960x960")!!
                    alternative = HardwareCoreEngine.getCabinetById("cab_out_mag_960x960")!!
                    rationale = "Galvanized MS IP65 960×960mm is the most cost-effective rigid cabinet for outdoor walls and unipoles."
                }
            }
        }

        val modsPerCabW = max(1, (recommended.widthMm.toDouble() / max(1.0, modW)).roundToInt())
        val modsPerCabH = max(1, (recommended.heightMm.toDouble() / max(1.0, modH)).roundToInt())
        val cabCols = max(1, ceil(modulesCols.toDouble() / modsPerCabW).toInt())
        val cabRows = max(1, ceil(modulesRows.toDouble() / modsPerCabH).toInt())
        val totalCabinets = cabCols * cabRows
        val totalCabSlots = max(1, totalCabinets * modsPerCabW * modsPerCabH)
        val coverage = ((modulesCols * modulesRows).toDouble() / totalCabSlots * 100.0)
            .roundToInt().coerceIn(50, 100)

        return CabinetRecommendation(
            recommended = recommended,
            alternative = alternative,
            cabinetCols = cabCols,
            cabinetRows = cabRows,
            totalCabinets = totalCabinets,
            modulesPerCabinetW = modsPerCabW,
            modulesPerCabinetH = modsPerCabH,
            estimatedCabinetAreaCoveragePct = coverage,
            rationale = rationale,
        )
    }

    private fun calculateWiring(
        input: WallConfigInput,
        currentPerPhaseAmps: Double,
        branchCircuits: Int,
        modPowerW: Double,
        modVoltageV: Double,
        totalPixels: Long,
        totalModules: Int,
        cabinetCols: Int,
        warnings: MutableList<String>,
    ): WireSizingReport {
        val safeAcRun = sanitize(input.acCableRunMeters, 25.0, 1.0, 500.0)
        val safeDcRun = sanitize(input.dcJumperRunMeters, 0.8, 0.2, 5.0)
        val designAmps = currentPerPhaseAmps * 1.25
        val (mainMm2, mainAwg) = pickCopperCable(designAmps, safeAcRun, input.acSupplyType.lineVoltage, input.acSupplyType.isThreePhase)
        val coreLabel = if (input.acSupplyType.isThreePhase) "5-Core (R,Y,B,N,E)" else "3-Core (L,N,E)"
        val jacket = if (input.environment == WallEnvironment.OUTDOOR) "Armored SWA / UV Rubber Copper" else "FRLS PVC Insulated Copper"
        val mainAcDropPct = computeAcVoltageDropPct(currentPerPhaseAmps, safeAcRun, mainMm2, input.acSupplyType.lineVoltage, input.acSupplyType.isThreePhase)

        if (mainAcDropPct > 3.5) {
            warnings += "AC Cable Drop High (${format1(mainAcDropPct)}%): Upsize main AC feeder or relocate DB closer to screen."
        }

        val branchMm2 = if (input.acSupplyType.lineVoltage <= 120.0) 4.0 else 2.5
        val branchLabel = "${format1(branchMm2)} mm² 3-Core Copper (${if (input.environment == WallEnvironment.OUTDOOR) "IP65 H07RN-F Rubber" else "FRLS"}) • $branchCircuits runs"

        val moduleCurrentA = modPowerW / max(1.0, modVoltageV)
        val pairCurrentA = moduleCurrentA * 2.0
        var selectedDcMm2 = when {
            pairCurrentA > 18.0 -> 2.5
            pairCurrentA > 11.0 -> 1.5
            else -> 1.0
        }
        var dcDropV = (2.0 * safeDcRun * COPPER_RESISTIVITY_OHM_MM2_PER_M / selectedDcMm2) * pairCurrentA
        if (dcDropV > 0.25 && selectedDcMm2 < 2.5) {
            selectedDcMm2 = 2.5
            dcDropV = (2.0 * safeDcRun * COPPER_RESISTIVITY_OHM_MM2_PER_M / selectedDcMm2) * pairCurrentA
        } else if (dcDropV > 0.30 && selectedDcMm2 < 4.0) {
            selectedDcMm2 = 4.0
            dcDropV = (2.0 * safeDcRun * COPPER_RESISTIVITY_OHM_MM2_PER_M / selectedDcMm2) * pairCurrentA
        }
        val dcDropPct = (dcDropV / max(1.0, modVoltageV)) * 100.0
        val dcAwg = mm2ToAwg(selectedDcMm2)
        val dcWarn = dcDropV > 0.22
        if (dcWarn) {
            warnings += "DC Voltage Drop (${format2(dcDropV)}V): Shorten DC jumper (<1.0m) or thicken wire to prevent pink/red tint & flicker."
        }

        val portsPrimary = max(1, ceil(totalPixels / PIXELS_PER_PORT_8BIT).toInt())
        val portsRedundant = portsPrimary * 2
        val needsFiber = safeAcRun > 75.0 || portsPrimary > 8
        val dataCableSpec = if (needsFiber) {
            "Single-Mode OS2 Duplex Fiber (10G SFP+) + Cat6 STP cabinet jumpers"
        } else if (input.environment == WallEnvironment.OUTDOOR) {
            "Cat6 STP Shielded Outdoor PE UV-Jacket (T568B) • max 80m run"
        } else {
            "Cat6 FTP/STP Shielded Pure Copper (T568B) • max 80m run"
        }

        val controller = HardwareCoreEngine.controllers.firstOrNull {
            it.ethernetPorts >= portsPrimary && it.maxPixelsTotal >= totalPixels
        } ?: HardwareCoreEngine.controllers.last()

        return WireSizingReport(
            mainAcCableMm2 = mainMm2,
            mainAcAwg = mainAwg,
            mainAcSpecLabel = "${format1(mainMm2)} mm² ($mainAwg) $coreLabel • $jacket",
            mainAcVoltageDropPct = mainAcDropPct,
            branchAcCableMm2 = branchMm2,
            branchAcSpecLabel = branchLabel,
            branchCircuitsCount = branchCircuits,
            dcJumperCableMm2 = selectedDcMm2,
            dcJumperAwg = dcAwg,
            dcVoltageDropVolts = dcDropV,
            dcVoltageDropPct = dcDropPct,
            dcWireWarning = dcWarn,
            dataCableSpec = dataCableSpec,
            needsFiberConverter = needsFiber,
            ethernetPortsPrimary = portsPrimary,
            ethernetPortsWithRedundancy = portsRedundant,
            recommendedController = controller,
            hub75RibbonCount = totalModules + max(2, cabinetCols),
        )
    }

    private fun recommendStructure(
        input: WallConfigInput,
        areaSqM: Double,
        totalWeightKg: Double,
        windForceKn: Double,
    ): StructureRecommendation {
        val metals = HardwareCoreEngine.structuralMetals

        val isMag = input.mountingType == MountingType.MAGNETIC_FRAME
        val recommendedId = when {
            isMag -> if (input.environment == WallEnvironment.OUTDOOR) "metal_hdg_ms" else "metal_ms_painted"
            input.mountingType == MountingType.TRUSS_HANGING -> "metal_al6061"
            input.environment == WallEnvironment.INDOOR && totalWeightKg < 280.0 -> "metal_al6063"
            input.environment == WallEnvironment.OUTDOOR && input.isCoastalOrHighWind -> "metal_al6061"
            input.environment == WallEnvironment.OUTDOOR -> "metal_hdg_ms"
            else -> "metal_ms_painted"
        }

        val overrideMetal = input.structureOverrideMetalId?.let { id -> metals.find { it.id == id } }
        val primary = overrideMetal ?: metals.first { it.id == recommendedId }
        val primaryId = primary.id
        val isManualOverride = overrideMetal != null && overrideMetal.id != recommendedId

        val frameProfile = when {
            isMag && input.environment == WallEnvironment.OUTDOOR -> "40×40×2.0mm Epoxy/HDG MS Tube Grid + Rear Waterproof Canopy"
            isMag -> "25×25×1.6mm Painted MS Hollow Tube Grid (Laser Flat ±1.0mm)"
            primaryId == "metal_ss304" -> "SS304 / SS316 Fabricated Sub-Frame & Anchor Brackets"
            input.mountingType == MountingType.UNIPOLE && !isManualOverride -> "75×75×4mm HDG MS SHS sub-frame + ISMB wind bracing"
            input.mountingType == MountingType.TRUSS_HANGING && !isManualOverride -> "290×290mm / 400×400mm Al 6061-T6 Box Truss + steel safety slings"
            primaryId == "metal_al6061" -> "50×50×3mm Aluminum Alloy 6061-T6 Hollow Box"
            primaryId == "metal_al6063" -> "40×40mm / 40×80mm Anodized Al 6063-T5 T-Slot Profile"
            primaryId == "metal_hdg_ms" -> if (areaSqM > 12.0) "50×50×3.2mm HDG MS SHS Pipe Grid" else "40×40×3mm HDG MS SHS Pipe Grid"
            else -> "40×40×2.5mm MS Hollow Pipe Grid (welded & levelled ±1mm)"
        }

        val estStructKg = when {
            primaryId.startsWith("metal_al") -> areaSqM * 11.5
            primaryId == "metal_ss304" -> areaSqM * 26.0
            else -> areaSqM * 24.5
        }

        val fastenerSpec = if (isMag) {
            if (input.environment == WallEnvironment.OUTDOOR) "M6 Neodymium Magnetic Feet (4/mod) + SS304 Safety Tethers"
            else "M4/M6 Neodymium Magnetic Feet (4/mod) + Wall Anchors"
        } else if (input.environment == WallEnvironment.OUTDOOR) {
            if (input.isCoastalOrHighWind) "SS316 Marine-Grade M10/M12 Wedge Anchors + Lock Nuts"
            else "SS304 M10/M12 Expansion Bolts & Spring Washers"
        } else {
            "Grade 8.8 Galvanized M8/M10 Anchor Bolts & SS304 Z-Brackets"
        }

        val coatingSpec = when (primaryId) {
            "metal_ss304" -> "Passivated Stainless Finish (Corrosion-Proof)"
            "metal_hdg_ms" -> "85µm Hot-Dip Galvanized + Zinc-Rich Epoxy Touch-up on welds + 2-Coat PU"
            "metal_ms_painted" -> "1 Coat Red-Oxide Zinc Chromate Primer + 2 Coats Matte Black Epoxy Enamel"
            else -> "Natural Anodized Oxide or Matte Black Outdoor Powder Coat"
        }

        val rationale = if (isManualOverride) {
            val magNote = if (isMag && primaryId in listOf("metal_al6061", "metal_al6063", "metal_ss304")) {
                " Note: Magnets do NOT stick directly to ${primary.shortName} — weld/rivet ferrous MS strips behind module rows."
            } else ""
            "Selected manually (${primary.shortName}) without changing quote price.$magNote Auto-recommended option: ${metals.first { it.id == recommendedId }.shortName}."
        } else if (isMag) {
            if (input.environment == WallEnvironment.OUTDOOR) {
                "Galvanized / epoxy-coated MS tube frame provides strong direct magnetic hold with outdoor rust protection."
            } else {
                "Painted Mild Steel (MS) hollow tube grid is ideal for cabinetless magnetic LED walls — strong magnetic grip at lowest cost."
            }
        } else when (primaryId) {
            "metal_al6061" -> if (input.mountingType == MountingType.TRUSS_HANGING) {
                "Aluminum Alloy 6061-T6 is mandatory for overhead rigging — ~65% lighter than MS steel with high fatigue strength."
            } else {
                "Coastal/salt-spray site: Aluminum Alloy 6061-T6 resists corrosion far better than painted MS steel."
            }
            "metal_al6063" -> "Extruded Al 6063-T5 gives flat tolerances (±0.5mm), zero welding mess, and sleek lightweight indoor mounting."
            "metal_hdg_ms" -> "Hot-Dip Galvanized MS Steel beats alloy for large outdoor walls/unipoles: maximum wind-load rigidity (${format1(windForceKn)} kN) at ~40% lower cost."
            else -> "Painted Mild Steel (MS) SHS delivers high rigidity and lowest cost for dry indoor fixed video walls."
        }

        val comparisonRows = metals.map { metal ->
            val score = if (isMag) {
                when (metal.id) {
                    "metal_ms_painted" -> if (input.environment == WallEnvironment.INDOOR) 98 else 74
                    "metal_hdg_ms" -> if (input.environment == WallEnvironment.OUTDOOR) 97 else 86
                    "metal_ss304" -> if (input.isCoastalOrHighWind) 84 else 72
                    else -> 38
                }
            } else when (metal.id) {
                "metal_al6061" -> when {
                    input.mountingType == MountingType.TRUSS_HANGING -> 98
                    input.isCoastalOrHighWind -> 95
                    input.isMonsoonExposure && input.environment == WallEnvironment.OUTDOOR -> 90
                    input.environment == WallEnvironment.INDOOR -> 88
                    else -> 82
                }
                "metal_al6063" -> when {
                    input.environment == WallEnvironment.INDOOR && input.mountingType == MountingType.WALL_MOUNT -> 95
                    input.environment == WallEnvironment.OUTDOOR -> 56
                    else -> 76
                }
                "metal_hdg_ms" -> when {
                    input.mountingType == MountingType.UNIPOLE -> 97
                    input.environment == WallEnvironment.OUTDOOR && !input.isCoastalOrHighWind -> 95
                    input.environment == WallEnvironment.OUTDOOR -> 83
                    input.mountingType == MountingType.TRUSS_HANGING -> 32
                    else -> 78
                }
                "metal_ms_painted" -> when {
                    input.environment == WallEnvironment.INDOOR && input.mountingType == MountingType.WALL_MOUNT -> 90
                    input.environment == WallEnvironment.OUTDOOR && (input.isCoastalOrHighWind || input.isMonsoonExposure) -> 32
                    input.environment == WallEnvironment.OUTDOOR -> 52
                    else -> 25
                }
                else -> if (input.isCoastalOrHighWind) 96 else 88 // SS304/316 fasteners
            }
            val verdict = if (isMag) {
                when (metal.id) {
                    "metal_ms_painted" -> if (input.environment == WallEnvironment.INDOOR) "Best magnetic direct-mount hold & lowest cost" else "Good hold — needs epoxy anti-rust paint"
                    "metal_hdg_ms" -> if (input.environment == WallEnvironment.OUTDOOR) "Best outdoor MS magnetic grid (rust-resistant)" else "Heavy-duty galvanized magnetic frame"
                    "metal_ss304" -> "For anchors/bolts/safety tethers (weak magnet hold)"
                    else -> "Non-magnetic — needs MS flat strips for magnets"
                }
            } else when (metal.id) {
                "metal_ss304" -> if (input.isCoastalOrHighWind) "Mandatory SS316 marine fasteners & anchors" else "Mandatory SS304 bolts, washers & anchors"
                primaryId -> "Best overall structural choice for this build"
                "metal_al6061" -> if (input.mountingType == MountingType.UNIPOLE) "Superior rust resistance, higher cost" else "Premium lightweight alternative"
                "metal_hdg_ms" -> if (input.mountingType == MountingType.TRUSS_HANGING) "Too heavy for overhead truss rigging" else "Strong outdoor value choice"
                "metal_ms_painted" -> if (input.environment == WallEnvironment.OUTDOOR) "High rust risk in rain/humidity — avoid outside" else "Economical welded indoor frame"
                else -> "Indoor flat-mount architectural specialist"
            }
            MetalComparisonRow(
                metal = metal,
                suitabilityScore = score,
                isRecommended = metal.id == primaryId,
                verdictNote = verdict,
            )
        }.sortedByDescending { it.suitabilityScore }

        return StructureRecommendation(
            bestChoiceTitle = primary.name,
            primaryMetal = primary,
            fastenerSpec = fastenerSpec,
            frameProfileSpec = frameProfile,
            estimatedStructureWeightKg = estStructKg,
            coatingSpec = coatingSpec,
            rationale = rationale,
            comparisonTable = comparisonRows,
        )
    }

    private fun pickCopperCable(
        designAmps: Double,
        runMeters: Double,
        voltageV: Double,
        threePhase: Boolean,
    ): Pair<Double, String> {
        val standardSizes = listOf(
            1.5 to 15.0, 2.5 to 21.0, 4.0 to 28.0, 6.0 to 36.0,
            10.0 to 50.0, 16.0 to 68.0, 25.0 to 89.0, 35.0 to 110.0,
            50.0 to 134.0, 70.0 to 171.0, 95.0 to 207.0, 120.0 to 239.0,
        )
        var picked = standardSizes.last().first
        for ((mm2, ampacity) in standardSizes) {
            if (ampacity >= designAmps) {
                val drop = computeAcVoltageDropPct(designAmps / 1.25, runMeters, mm2, voltageV, threePhase)
                if (drop <= 3.0 || mm2 >= 120.0) {
                    picked = mm2
                    break
                }
            }
        }
        return picked to mm2ToAwg(picked)
    }

    private fun computeAcVoltageDropPct(
        amps: Double,
        runMeters: Double,
        mm2: Double,
        voltageV: Double,
        threePhase: Boolean,
    ): Double {
        val factor = if (threePhase) sqrt(3.0) else 2.0
        val dropV = factor * amps * runMeters * COPPER_RESISTIVITY_OHM_MM2_PER_M / max(0.5, mm2)
        return (dropV / max(1.0, voltageV)) * 100.0
    }

    private fun mm2ToAwg(mm2: Double): String = when {
        mm2 <= 1.0 -> "18 AWG"
        mm2 <= 1.5 -> "16 AWG"
        mm2 <= 2.5 -> "14 AWG"
        mm2 <= 4.0 -> "12 AWG"
        mm2 <= 6.0 -> "10 AWG"
        mm2 <= 10.0 -> "8 AWG"
        mm2 <= 16.0 -> "6 AWG"
        mm2 <= 25.0 -> "4 AWG"
        mm2 <= 35.0 -> "2 AWG"
        mm2 <= 50.0 -> "1 AWG"
        mm2 <= 70.0 -> "2/0 AWG"
        mm2 <= 95.0 -> "3/0 AWG"
        else -> "4/0 AWG"
    }

    private fun pickStandardBreaker(amps: Double): Int {
        val standards = listOf(10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400)
        return standards.firstOrNull { it >= amps } ?: 400
    }

    private fun pickStandardGeneratorKva(kva: Double): Int {
        val standards = listOf(3, 5, 7, 10, 15, 20, 25, 30, 40, 50, 62, 82, 100, 125, 160, 200, 250)
        return standards.firstOrNull { it >= kva } ?: (ceil(kva / 50.0).toInt().coerceAtLeast(1) * 50)
    }

    private fun computeAspectRatio(r: Double): String = when {
        !r.isFinite() || r <= 0.0 -> "1:1"
        abs(r - (16.0 / 9.0)) < 0.08 -> "16:9 (Widescreen)"
        abs(r - (4.0 / 3.0)) < 0.08 -> "4:3 (Standard)"
        abs(r - 1.0) < 0.08 -> "1:1 (Square)"
        abs(r - 2.0) < 0.12 -> "2:1 (Panoramic)"
        abs(r - (21.0 / 9.0)) < 0.12 -> "21:9 (Ultra-Wide)"
        else -> "${format2(r)}:1"
    }

    fun exportSpecSheetText(report: WallEngineeringReport): String {
        val r = report
        return buildString {
            appendLine("=== LED WALLPRO ENGINEERING SPEC SHEET ===")
            appendLine("Project: ${r.input.buildName}")
            appendLine("Environment: ${r.input.environment.label} • ${r.input.mountingType.label}")
            appendLine("Pixel/Module: ${r.pitchSpec?.code ?: "Custom"} (${format0(r.moduleWidthMm)}×${format0(r.moduleHeightMm)}mm, ${r.moduleResW}×${r.moduleResH}px, ${format1(r.modulePowerW)}W @ ${format1(r.moduleVoltageV)}V)")
            appendLine()
            appendLine("[WALL GEOMETRY & RESOLUTION]")
            appendLine("• Matrix: ${r.modulesCols} cols × ${r.modulesRows} rows = ${r.totalModules} modules")
            appendLine("• Exact Size: ${format2(r.exactWidthFeet)} ft × ${format2(r.exactHeightFeet)} ft (${format2(r.exactWidthMeters)}m × ${format2(r.exactHeightMeters)}m)")
            appendLine("• Area: ${format2(r.areaSqMeters)} m² (${format1(r.areaSqFeet)} ft²) • Diag: ${format0(r.diagonalInches)}\"")
            appendLine("• Resolution: ${r.totalResW} × ${r.totalResH} px (${r.totalPixels} px)")
            appendLine("• Total Weight: ${format0(r.totalWeightKg)} kg (${format0(r.totalWeightLbs)} lbs)")
            if (r.windLoadKn > 0) appendLine("• Wind Load @${r.windSpeedKmh}km/h: ${format1(r.windLoadKn)} kN (${format0(r.windPressureNm2)} N/m²)")
            appendLine()
            appendLine("[RECOMMENDED CABINET]")
            appendLine("• ${r.cabinet.recommended.name} (${r.cabinet.recommended.ipRating})")
            appendLine("• Grid: ${r.cabinet.cabinetCols} × ${r.cabinet.cabinetRows} = ${r.cabinet.totalCabinets} cabinets")
            appendLine()
            appendLine("[WIRE, ELECTRICAL & PROTECTION]")
            appendLine("• Peak Power: ${format2(r.electricity.peakPowerKw)} kW (${format2(r.electricity.apparentPowerKva)} kVA) | Avg: ${format2(r.electricity.averagePowerKw)} kW")
            appendLine("• ${r.perPhaseLoadHint}")
            appendLine("• Main Breaker: ${r.powerResources.mainBreakerLabel} | ${r.powerResources.rccbProtectionLabel}")
            appendLine("• Main AC Cable: ${r.wiring.mainAcSpecLabel} (Drop: ${format1(r.wiring.mainAcVoltageDropPct)}%)")
            appendLine("• SMPS: ${r.powerResources.smpsCountRequired}× ${r.powerResources.smpsLabel}")
            appendLine("• Data: ${r.wiring.dataCableSpec} • ${r.wiring.recommendedController.brand} ${r.wiring.recommendedController.model}")
            appendLine()
            val ps = r.projectSolution
            appendLine("[PROJECT SOLUTION & BOM (${ps.brand.label.uppercase()})]")
            appendLine("• Controller: ${if (ps.controllerQty > 1) "${ps.controllerQty}× " else ""}${ps.controller.brand} ${ps.controller.model} (max ${format2(ps.controller.maxPixelsTotal / 1_000_000.0)}M px)")
            appendLine("• Receiving Cards: ${ps.receivingCardCount}× ${ps.receivingCard.brand} ${ps.receivingCard.model} (${ps.rxBasisNote})")
            ps.bomItems.forEach { appendLine("• ${it.quantity}× ${it.label} (${it.note})") }
            appendLine("• Software: ${ps.softwareStack.joinToString(" / ") { it.name }}")
            appendLine()
            appendLine("[STRUCTURAL METAL & SPARES]")
            appendLine("• Best Metal: ${r.structure.bestChoiceTitle} • ${r.structure.frameProfileSpec}")
            appendLine("• Fasteners: ${r.structure.fastenerSpec}")
            appendLine("• Spares: ${r.spares.spareModules} mods, ${r.spares.spareSmps} SMPS, ${r.spares.spareReceiverCards} RX, ${r.spares.spareHub75Ribbons} HUB75, ${r.spares.spareCat6Cables} Cat6, ${r.spares.spareFastenerKits} fastener kits")
            appendLine()
            appendLine("Note: ${r.engineeringDisclaimer}")
        }
    }

    private fun format0(v: Double): String = String.format(java.util.Locale.US, "%.0f", if (v.isFinite()) v else 0.0)
    private fun format1(v: Double): String = String.format(java.util.Locale.US, "%.1f", if (v.isFinite()) v else 0.0)
    private fun format2(v: Double): String = String.format(java.util.Locale.US, "%.2f", if (v.isFinite()) v else 0.0)
}
