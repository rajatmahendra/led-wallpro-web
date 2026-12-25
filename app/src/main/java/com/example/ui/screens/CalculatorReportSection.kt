package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Cable
import androidx.compose.material.icons.rounded.Construction
import androidx.compose.material.icons.rounded.ElectricMeter
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.Inventory2
import androidx.compose.material.icons.rounded.ViewInAr
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.model.BrandProfile
import com.example.model.QuoteBreakdown
import com.example.model.QuotePricingInput
import com.example.model.SparesOverride
import com.example.model.SparesPreset
import com.example.model.WallEngineeringReport
import com.example.ui.components.CabinetGridSchematic
import com.example.ui.components.EngineeringCard
import com.example.ui.components.MetricTile
import com.example.ui.components.SectionHeader
import com.example.ui.components.SpecRow
import com.example.ui.components.StatusBadge
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic

@Composable
fun CalculatorReportSection(
    report: WallEngineeringReport,
    sparesOverride: SparesOverride = SparesOverride(),
    pricing: QuotePricingInput = QuotePricingInput(),
    quote: QuoteBreakdown? = null,
    brand: BrandProfile = BrandProfile(),
    onSelectSparesPreset: (SparesPreset) -> Unit = {},
    onAdjustSpareCount: (String, Int) -> Unit = { _, _ -> },
    onResetSparesAuto: () -> Unit = {},
    onUpdatePricing: ((QuotePricingInput) -> QuotePricingInput) -> Unit = {},
    onUpdateBrand: ((BrandProfile) -> BrandProfile) -> Unit = {},
    onSelectStructureMetal: (String?) -> Unit = {},
    onSelectControllerBrand: (com.example.model.ControllerBrand) -> Unit = {},
    onBuildWhatsAppText: () -> String = { "" },
    modifier: Modifier = Modifier,
) {
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // 1. MATRIX, GEOMETRY & VISUAL SCHEMATIC
        EngineeringCard(accentBorder = MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)) {
            SectionHeader(
                icon = Icons.Rounded.GridView,
                title = "Wall Matrix & Resolution",
                subtitle = report.aspectRatioText,
            )
            CabinetGridSchematic(report = report)
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MetricTile(
                    label = "Total Pixels",
                    value = "${report.totalResW}×${report.totalResH}",
                    unitNote = "${f1(report.totalPixels / 1_000_000.0)} MP",
                    modifier = Modifier.weight(1f),
                )
                MetricTile(
                    label = "Modules",
                    value = "${report.totalModules} pcs",
                    unitNote = "${report.modulesCols}W × ${report.modulesRows}H",
                    modifier = Modifier.weight(1f),
                )
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MetricTile(
                    label = "Total Area",
                    value = "${f2(report.areaSqMeters)} m²",
                    unitNote = "${f1(report.areaSqFeet)} ft² • ${f0(report.diagonalInches)}\"",
                    accent = MaterialTheme.semantic.warning,
                    modifier = Modifier.weight(1f),
                )
                MetricTile(
                    label = "Est. Weight",
                    value = "${f0(report.totalWeightKg)} kg",
                    unitNote = "${f0(report.totalWeightLbs)} lbs",
                    accent = MaterialTheme.semantic.info,
                    modifier = Modifier.weight(1f),
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SpecRow("Feet (ft)", "${f2(report.exactWidthFeet)} × ${f2(report.exactHeightFeet)} ft")
            SpecRow("Meters (m)", "${f2(report.exactWidthMeters)} × ${f2(report.exactHeightMeters)} m")
            SpecRow("Inches (in)", "${f1(report.exactWidthInches)} × ${f1(report.exactHeightInches)} in")
            SpecRow("Millimeters (mm)", "${f0(report.exactWidthMm)} × ${f0(report.exactHeightMm)} mm")
            SpecRow("Viewing Distance", "Min ${f1(report.minViewDistM)}m • Opt ${f1(report.optViewDistM)}m • Max ${f0(report.maxViewDistM)}m")
            if (report.windLoadKn > 0.0) {
                SpecRow("Wind Load @${report.windSpeedKmh}km/h", "${f2(report.windLoadKn)} kN (${f0(report.windPressureNm2)} N/m²)", valueColor = MaterialTheme.semantic.warning)
            }
        }

        // 2. RECOMMENDED CABINET / MAGNETIC MS FRAME
        EngineeringCard {
            val isMag = report.cabinet.isMagneticFrame
            SectionHeader(
                icon = Icons.Rounded.ViewInAr,
                title = if (isMag) "Magnetic MS Frame (Cabinetless)" else "Recommended Cabinet",
                subtitle = report.cabinet.recommended.ipRating,
                trailing = {
                    StatusBadge(
                        text = if (isMag) "0 CAB • MAG" else "${report.cabinet.totalCabinets} PCS",
                        color = if (isMag) MaterialTheme.semantic.success else MaterialTheme.colorScheme.primary,
                        containerColor = if (isMag) MaterialTheme.semantic.success.copy(alpha = 0.14f) else MaterialTheme.colorScheme.primaryContainer,
                    )
                },
            )
            Text(
                text = report.cabinet.recommended.name,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary,
            )
            Text(
                text = report.cabinet.rationale,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            if (isMag) {
                SpecRow("Mount Method", "Modules stick by magnets on MS frame", useMono = false)
                SpecRow("Module Matrix", "${report.modulesCols} × ${report.modulesRows} = ${report.totalModules} modules")
                SpecRow("Neodymium Magnets", "${report.cabinet.magneticPillarsCount} pcs (4 per module)")
                SpecRow("RX Control Zones", "${report.cabinet.controlZonesCount} zones")
                SpecRow("Frame Depth", "~${report.cabinet.recommended.depthMm} mm slim profile")
                SpecRow("Service Access", report.cabinet.recommended.serviceAccess, useMono = false)
                SpecRow("Cabinet Alternative", report.cabinet.alternative.name, useMono = false)
            } else {
                SpecRow("Material", report.cabinet.recommended.material, useMono = false)
                SpecRow("Cabinet Matrix", "${report.cabinet.cabinetCols} × ${report.cabinet.cabinetRows} = ${report.cabinet.totalCabinets} cabinets")
                SpecRow("Modules per Cabinet", "${report.cabinet.modulesPerCabinetW} × ${report.cabinet.modulesPerCabinetH} pcs")
                SpecRow("Service Access", report.cabinet.recommended.serviceAccess, useMono = false)
                SpecRow("Unit Size / Weight", "${report.cabinet.recommended.widthMm}×${report.cabinet.recommended.heightMm}×${report.cabinet.recommended.depthMm}mm • ${report.cabinet.recommended.weightKg}kg")
                SpecRow("Alternative Option", report.cabinet.alternative.name, useMono = false)
            }
        }

        // 2B. PROJECT SOLUTION & BOM DETAILS (VNNOX / XIAOHUI INSPIRED)
        ProjectSolutionBomCard(
            report = report,
            onSelectControllerBrand = onSelectControllerBrand,
        )

        // 3. WIRE & DATA CABLE SIZING
        EngineeringCard {
            SectionHeader(
                icon = Icons.Rounded.Cable,
                title = "Wire & Data Cable Sizing",
                subtitle = "IEC copper ampacity & voltage drop checked",
                accent = MaterialTheme.semantic.warning,
            )
            SpecRow("Main AC Feeder", report.wiring.mainAcSpecLabel, valueColor = MaterialTheme.semantic.warning, useMono = false)
            SpecRow("Main AC Voltage Drop", "${f2(report.wiring.mainAcVoltageDropPct)}% (Target ≤ 3.0%)", valueColor = if (report.wiring.mainAcVoltageDropPct <= 3.0) MaterialTheme.semantic.success else MaterialTheme.semantic.warning)
            SpecRow("Branch AC Loop", report.wiring.branchAcSpecLabel, useMono = false)
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SpecRow("DC 5V Module Jumper", "${f1(report.wiring.dcJumperCableMm2)} mm² (${report.wiring.dcJumperAwg}) Copper")
            SpecRow(
                "DC Voltage Drop",
                "${f2(report.wiring.dcVoltageDropVolts)}V (${f1(report.wiring.dcVoltageDropPct)}%)",
                valueColor = if (report.wiring.dcWireWarning) MaterialTheme.semantic.danger else MaterialTheme.semantic.success,
            )
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SpecRow("Signal / Data Cable", report.wiring.dataCableSpec, useMono = false)
            SpecRow("Ethernet Ports Needed", "${report.wiring.ethernetPortsPrimary} primary / ${report.wiring.ethernetPortsWithRedundancy} redundant")
            SpecRow("Recommended Controller", "${report.wiring.recommendedController.brand} ${report.wiring.recommendedController.model}", valueColor = MaterialTheme.colorScheme.primary)
            SpecRow("HUB75 Ribbons", "${report.wiring.hub75RibbonCount} pcs (incl. spares)")
        }

        // 4. ELECTRICITY CONSUMPTION
        EngineeringCard {
            SectionHeader(
                icon = Icons.Rounded.ElectricMeter,
                title = "Electricity Consumption",
                subtitle = "${report.input.acSupplyType.phaseLabel} • PF ${f2(report.electricity.powerFactor)}",
                accent = MaterialTheme.semantic.success,
            )
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MetricTile(
                    label = "Peak Load",
                    value = "${f2(report.electricity.peakPowerKw)} kW",
                    unitNote = "${f2(report.electricity.apparentPowerKva)} kVA",
                    accent = MaterialTheme.semantic.warning,
                    modifier = Modifier.weight(1f),
                )
                MetricTile(
                    label = "Avg Draw",
                    value = "${f2(report.electricity.averagePowerKw)} kW",
                    unitNote = "${f1(report.electricity.currentPerPhaseAmps)} A / phase",
                    accent = MaterialTheme.semantic.success,
                    modifier = Modifier.weight(1f),
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SpecRow("Phase Balancing Hint", report.perPhaseLoadHint, useMono = false, valueColor = MaterialTheme.colorScheme.primary)
            SpecRow("Daily Usage (${f0(report.input.dailyOperatingHours)}h)", "${f1(report.electricity.dailyKwh)} kWh / day")
            SpecRow("Monthly Usage (30d)", "${f0(report.electricity.monthlyKwh)} kWh / month")
            SpecRow("Est. Monthly Bill", "₹${f0(report.electricity.estimatedMonthlyCost)} (@ ₹${f2(report.input.electricityRatePerKwh)}/kWh)")
        }

        // 5. POWER RESOURCES & PROTECTION
        EngineeringCard {
            SectionHeader(
                icon = Icons.Rounded.Bolt,
                title = "Power Resources & Protection",
                subtitle = "SMPS, breakers, DB, SPD, earthing & backup",
                accent = MaterialTheme.semantic.warning,
            )
            SpecRow("SMPS Unit Spec", report.powerResources.smpsLabel, useMono = false)
            SpecRow(
                "SMPS Quantity",
                "${report.powerResources.smpsCountRequired} pcs (+${report.powerResources.smpsSpareRecommended} spare)",
                valueColor = MaterialTheme.semantic.warning,
            )
            SpecRow("Max Modules / SMPS", "${report.powerResources.modulesPerSmpsMax} modules safe")
            Text(
                text = report.powerResources.smpsDeratingNote,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SpecRow("Main Breaker", report.powerResources.mainBreakerLabel)
            SpecRow("Branch Breakers", report.powerResources.branchBreakerLabel)
            SpecRow("RCCB / Earth Leakage", report.powerResources.rccbProtectionLabel, useMono = false)
            SpecRow("Surge Protection", report.powerResources.spdSurgeLabel, useMono = false)
            SpecRow("Earthing Spec", report.powerResources.earthingSpec, useMono = false)
            SpecRow("Distribution Box", report.powerResources.distributionBoxSpec, useMono = false)
            SpecRow("DG / Generator Size", "${report.powerResources.generatorKvaRecommended} kVA min", valueColor = MaterialTheme.colorScheme.primary)
            SpecRow("Voltage Stabilizer", "${report.powerResources.stabilizerKvaRecommended} kVA servo")
        }

        // 6. BEST CONNECTING METAL (ALLOY VS MS)
        EngineeringCard(accentBorder = MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)) {
            SectionHeader(
                icon = Icons.Rounded.Construction,
                title = "Best Connecting Metal (Alloy vs MS)",
                subtitle = "Scored for weight, wind load & corrosion",
                trailing = {
                    StatusBadge(
                        text = report.structure.primaryMetal.shortName,
                        color = MaterialTheme.semantic.success,
                        containerColor = MaterialTheme.semantic.successContainer,
                    )
                },
            )
            Text(
                text = report.structure.bestChoiceTitle,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.semantic.success,
            )
            Text(
                text = report.structure.rationale,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            SpecRow("Frame Profile", report.structure.frameProfileSpec, useMono = false)
            SpecRow("Fasteners / Anchors", report.structure.fastenerSpec, useMono = false)
            SpecRow("Anti-Corrosion Finish", report.structure.coatingSpec, useMono = false)
            SpecRow("Est. Structure Weight", "${f0(report.structure.estimatedStructureWeightKg)} kg")

            Text(
                text = "Tap any structure below to switch it on specs, 3D & quote (price stays unchanged):",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.primary,
            )
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                FilterChip(
                    selected = report.input.structureOverrideMetalId == null,
                    onClick = { onSelectStructureMetal(null) },
                    label = { Text("Auto") },
                )
                report.structure.comparisonTable.forEach { row ->
                    val isSel = report.input.structureOverrideMetalId == row.metal.id
                    FilterChip(
                        selected = isSel,
                        onClick = { onSelectStructureMetal(row.metal.id) },
                        label = { Text(row.metal.shortName) },
                    )
                }
            }
            Spacer(Modifier.height(2.dp))
            Text("ALLOY VS MS SUITABILITY RANKING", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                report.structure.comparisonTable.forEach { row ->
                    val isActive = report.structure.primaryMetal.id == row.metal.id
                    Surface(
                        onClick = { onSelectStructureMetal(row.metal.id) },
                        color = if (isActive) MaterialTheme.semantic.successContainer.copy(alpha = 0.35f)
                        else MaterialTheme.colorScheme.surfaceContainerHigh,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(
                                1.dp,
                                if (isActive) MaterialTheme.semantic.success.copy(alpha = 0.7f)
                                else MaterialTheme.colorScheme.outlineVariant,
                                RoundedCornerShape(10.dp),
                            ),
                    ) {
                        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = row.metal.shortName + when {
                                        isActive && report.input.structureOverrideMetalId != null -> " ✓ SELECTED"
                                        row.isRecommended -> " ★ BEST"
                                        else -> ""
                                    },
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = if (isActive || row.isRecommended) FontWeight.Bold else FontWeight.Medium,
                                    color = if (isActive) MaterialTheme.semantic.success else MaterialTheme.colorScheme.onSurface,
                                )
                                Text(
                                    text = "${row.suitabilityScore}/100 • ${row.metal.costIndex}",
                                    style = MonoMetricSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            LinearProgressIndicator(
                                progress = { row.suitabilityScore / 100f },
                                color = if (isActive) MaterialTheme.semantic.success else MaterialTheme.colorScheme.primary,
                                trackColor = MaterialTheme.colorScheme.outlineVariant,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(5.dp)
                                    .clip(RoundedCornerShape(50)),
                            )
                            Text(
                                text = row.verdictNote,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
            }
        }

        // 7. EDITABLE FIELD SPARES KIT
        EditableSparesSection(
            report = report,
            sparesOverride = sparesOverride,
            onSelectPreset = onSelectSparesPreset,
            onAdjustCount = onAdjustSpareCount,
            onResetAuto = onResetSparesAuto,
        )

        // 8. CLIENT-READY QUOTE, INR/MARGIN TOGGLE, WHATSAPP & 1-PAGE PDF EXPORT
        if (quote != null) {
            ClientQuoteAndExportSection(
                report = report,
                pricing = pricing,
                quote = quote,
                brand = brand,
                onUpdatePricing = onUpdatePricing,
                onUpdateBrand = onUpdateBrand,
                onSelectStructureMetal = onSelectStructureMetal,
                onBuildWhatsAppText = onBuildWhatsAppText,
            )
        }
    }
}

private fun f0(v: Double): String = String.format(java.util.Locale.US, "%.0f", v)
private fun f1(v: Double): String = String.format(java.util.Locale.US, "%.1f", v)
private fun f2(v: Double): String = String.format(java.util.Locale.US, "%.2f", v)
