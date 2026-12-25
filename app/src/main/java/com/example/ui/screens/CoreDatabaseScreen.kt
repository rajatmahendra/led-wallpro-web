package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Construction
import androidx.compose.material.icons.rounded.DeveloperBoard
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.SettingsInputHdmi
import androidx.compose.material.icons.rounded.ViewInAr
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.engine.HardwareCoreEngine
import com.example.model.PixelCategory
import com.example.model.PixelPitchSpec
import com.example.model.WallEnvironment
import com.example.ui.components.EngineeringCard
import com.example.ui.components.HeroBannerCard
import com.example.ui.components.MetricTile
import com.example.ui.components.PixelPitchVisualizerCanvas
import com.example.ui.components.SectionHeader
import com.example.ui.components.SpecRow
import com.example.ui.components.StatusBadge
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic

private enum class CoreSubTab(val label: String) {
    PIXELS("Pixels"),
    CABINETS("Cabinets"),
    METALS("Alloy vs MS"),
    CONTROLLERS("Controllers"),
    HUB75("HUB75 & LEDs"),
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CoreDatabaseScreen(
    pitches: List<PixelPitchSpec>,
    selectedCategory: PixelCategory,
    searchQuery: String,
    selectedPitchDetail: PixelPitchSpec?,
    onSelectCategory: (PixelCategory) -> Unit,
    onSearchQueryChange: (String) -> Unit,
    onOpenPitchDetail: (PixelPitchSpec?) -> Unit,
    onUsePitchInCalculator: (PixelPitchSpec) -> Unit,
    onPreview3DPitch: (PixelPitchSpec) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    var activeSubTab by remember { mutableStateOf(CoreSubTab.PIXELS) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        item {
            Column(
                modifier = Modifier.widthIn(max = 720.dp).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                HeroBannerCard(
                    imageRes = R.drawable.img_pixel_macro,
                    eyebrow = "Hardware Core Engine",
                    title = "Pixel & Hardware Catalog",
                    subtitle = "Complete indoor/outdoor pixel pitch specs, cabinets, alloys, controllers & HUB75E pinouts.",
                    contentDescription = "Macro close-up of SMD RGB LED diodes",
                    badgeText = "${HardwareCoreEngine.pixelPitches.size} PITCHES",
                )

                // Sub-module selector
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    CoreSubTab.entries.forEach { tab ->
                        FilterChip(
                            selected = activeSubTab == tab,
                            onClick = { activeSubTab = tab },
                            label = { Text(tab.label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primary,
                                selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                            ),
                        )
                    }
                }
            }
        }

        when (activeSubTab) {
            CoreSubTab.PIXELS -> {
                item {
                    Column(
                        modifier = Modifier.widthIn(max = 720.dp).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        OutlinedTextField(
                            value = searchQuery,
                            onValueChange = onSearchQueryChange,
                            placeholder = { Text("Search P1.86, SMD1921, 320x160, ICN2153...") },
                            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                            trailingIcon = {
                                if (searchQuery.isNotEmpty()) {
                                    IconButton(onClick = { onSearchQueryChange("") }) {
                                        Icon(Icons.Rounded.Close, contentDescription = "Clear search")
                                    }
                                }
                            },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().testTag("pixel_search_input"),
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            PixelCategory.entries.forEach { cat ->
                                FilterChip(
                                    selected = selectedCategory == cat,
                                    onClick = { onSelectCategory(cat) },
                                    label = { Text(cat.label) },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                        selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                    ),
                                )
                            }
                        }
                    }
                }

                if (pitches.isEmpty()) {
                    item {
                        EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                            Column(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(6.dp),
                            ) {
                                Icon(Icons.Rounded.Memory, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(36.dp))
                                Text("No matching pixel pitch", style = MaterialTheme.typography.titleMedium)
                                Text("Try searching 'P2.5', 'Outdoor', 'DIP', or 'SMD'.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                    }
                } else {
                    items(pitches, key = { it.id }) { spec ->
                        PixelPitchCard(
                            spec = spec,
                            onClick = { onOpenPitchDetail(spec) },
                            modifier = Modifier.widthIn(max = 720.dp),
                        )
                    }
                }
            }

            CoreSubTab.CABINETS -> {
                items(HardwareCoreEngine.cabinets, key = { it.id }) { cab ->
                    EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                        SectionHeader(
                            icon = Icons.Rounded.ViewInAr,
                            title = cab.name,
                            subtitle = "${cab.material} • ${cab.ipRating}",
                            accent = if (cab.environment == WallEnvironment.OUTDOOR) MaterialTheme.semantic.warning else MaterialTheme.colorScheme.primary,
                            trailing = {
                                StatusBadge(
                                    text = cab.environment.shortLabel.uppercase(),
                                    color = if (cab.environment == WallEnvironment.OUTDOOR) MaterialTheme.semantic.warning else MaterialTheme.colorScheme.primary,
                                    containerColor = if (cab.environment == WallEnvironment.OUTDOOR) MaterialTheme.semantic.warningContainer else MaterialTheme.colorScheme.primaryContainer,
                                )
                            },
                        )
                        SpecRow("Dimensions", "${cab.widthMm} × ${cab.heightMm} × ${cab.depthMm} mm")
                        SpecRow("Cabinet Weight", "${cab.weightKg} kg")
                        SpecRow("Service Access", cab.serviceAccess, useMono = false)
                        if (cab.windLoadRatingKmh > 0) SpecRow("Wind Rating", "Up to ${cab.windLoadRatingKmh} km/h")
                        if (cab.maxHangingCabinets > 0) SpecRow("Max Hanging", "${cab.maxHangingCabinets} panels high")
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        cab.features.forEach { feat ->
                            Text("• $feat", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }

            CoreSubTab.METALS -> {
                items(HardwareCoreEngine.structuralMetals, key = { it.id }) { metal ->
                    EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                        SectionHeader(
                            icon = Icons.Rounded.Construction,
                            title = metal.name,
                            subtitle = metal.corrosionRating,
                            accent = if (metal.id.contains("al")) MaterialTheme.colorScheme.primary else MaterialTheme.semantic.warning,
                            trailing = {
                                StatusBadge(
                                    text = metal.costIndex,
                                    color = MaterialTheme.semantic.success,
                                    containerColor = MaterialTheme.semantic.successContainer,
                                )
                            },
                        )
                        SpecRow("Density", "${metal.densityKgM3} kg/m³")
                        SpecRow("Tensile Strength", "${metal.tensileStrengthMpa} MPa")
                        SpecRow("Recommended Profile", metal.recommendedProfile, useMono = false)
                        SpecRow("Weldability", metal.weldability, useMono = false)
                        SpecRow("Protection Finish", metal.finishProtection, useMono = false)
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        Text("Best For: ${metal.bestFor}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }

            CoreSubTab.CONTROLLERS -> {
                items(HardwareCoreEngine.controllers, key = { it.id }) { ctrl ->
                    EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                        SectionHeader(
                            icon = Icons.Rounded.DeveloperBoard,
                            title = "${ctrl.brand} ${ctrl.model}",
                            subtitle = ctrl.role,
                            trailing = {
                                StatusBadge(
                                    text = "${ctrl.ethernetPorts} PORTS",
                                    color = MaterialTheme.colorScheme.primary,
                                    containerColor = MaterialTheme.colorScheme.primaryContainer,
                                )
                            },
                        )
                        SpecRow("Max Total Pixels", "${String.format(java.util.Locale.US, "%,d", ctrl.maxPixelsTotal)} px")
                        SpecRow("Per Port (8-bit / 10-bit)", "${ctrl.pixelsPerPort8Bit / 1000}K / ${ctrl.pixelsPerPort10Bit / 1000}K px")
                        SpecRow("Video Inputs", ctrl.inputPorts, useMono = false)
                        SpecRow("Hot Redundancy", if (ctrl.redundancySupport) "Supported (Primary + Backup)" else "Single Path Only", useMono = false, valueColor = if (ctrl.redundancySupport) MaterialTheme.semantic.success else MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(ctrl.notes, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }

            CoreSubTab.HUB75 -> {
                item {
                    EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                        SectionHeader(
                            icon = Icons.Rounded.SettingsInputHdmi,
                            title = "Receiver Card LED Blink Decoder",
                            subtitle = "Identify faults in 3 seconds from status LEDs",
                            accent = MaterialTheme.semantic.success,
                        )
                        HardwareCoreEngine.receiverLedPatterns.forEach { pat ->
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(
                                        1.dp,
                                        (if (pat.isHealthy) MaterialTheme.semantic.success else MaterialTheme.semantic.warning).copy(alpha = 0.45f),
                                        RoundedCornerShape(10.dp),
                                    ),
                            ) {
                                Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(10.dp)
                                                .clip(CircleShape)
                                                .background(
                                                    when {
                                                        pat.isHealthy -> MaterialTheme.semantic.success
                                                        pat.id == "led_no_power" -> MaterialTheme.colorScheme.onSurfaceVariant
                                                        else -> MaterialTheme.semantic.warning
                                                    },
                                                ),
                                        )
                                        Text(pat.patternTitle, style = MaterialTheme.typography.titleSmall, fontWeight = FontWeight.Bold)
                                    }
                                    Text("${pat.ledColor}: ${pat.blinkDescription}", style = MonoMetricSmall, color = MaterialTheme.colorScheme.primary)
                                    Text(pat.meaning, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Text("Action: ${pat.actionStep}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
                                }
                            }
                        }
                    }
                }

                item {
                    EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                        SectionHeader(
                            icon = Icons.Rounded.Memory,
                            title = "HUB75E 16-Pin Ribbon Pinout",
                            subtitle = "Standard IDC 2×8 pin interface (red stripe = Pin 1)",
                        )
                        HardwareCoreEngine.hub75Pinout.forEach { pin ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(
                                        if (pin.pinNumber % 2 == 0) MaterialTheme.colorScheme.surfaceContainerHigh
                                        else MaterialTheme.colorScheme.surfaceContainer,
                                    )
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Text("P${pin.pinNumber}", style = MonoMetricSmall, color = MaterialTheme.colorScheme.primary, modifier = Modifier.width(34.dp))
                                Text(pin.signal, style = MonoMetricSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.semantic.warning, modifier = Modifier.width(74.dp))
                                Text(pin.functionDesc, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }
        }
    }

    if (selectedPitchDetail != null) {
        val spec = selectedPitchDetail
        ModalBottomSheet(
            onDismissRequest = { onOpenPitchDetail(null) },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surfaceContainer,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text(
                            text = "${spec.code} (${spec.environment.label})",
                            style = MaterialTheme.typography.headlineMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Text(spec.usageTag, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
                    }
                    IconButton(onClick = { onOpenPitchDetail(null) }) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close detail")
                    }
                }

                PixelPitchVisualizerCanvas(pitchMm = spec.pitchMm)

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    MetricTile("Density", "${String.format(java.util.Locale.US, "%,d", spec.pixelDensityPerSqM)}", "dots / m²", modifier = Modifier.weight(1f))
                    MetricTile("Brightness", "${spec.brightnessNits}", "nits (cd/m²)", accent = MaterialTheme.semantic.warning, modifier = Modifier.weight(1f))
                }

                EngineeringCard {
                    SpecRow("Pixel Pitch", "${spec.pitchMm} mm")
                    SpecRow("LED Package", spec.ledPackage)
                    SpecRow("Module Size", "${spec.moduleWidthMm} × ${spec.moduleHeightMm} mm")
                    SpecRow("Module Resolution", "${spec.moduleResW} × ${spec.moduleResH} px")
                    SpecRow("Scan Mode", spec.scanMode)
                    SpecRow("Refresh / Grayscale", "${spec.refreshRateHz} Hz • ${spec.grayscaleBits}-bit")
                    SpecRow("Contrast Ratio", spec.contrastRatio)
                    SpecRow("IP Rating", spec.ipRating, valueColor = MaterialTheme.semantic.success)
                    SpecRow("Viewing Angle", "H ${spec.viewingAngleH}° / V ${spec.viewingAngleV}°")
                    SpecRow("Viewing Distance", "Min ${spec.minViewDistM}m • Opt ${spec.optViewDistM}m")
                    SpecRow("Power (Module)", "${spec.moduleMaxPowerW}W @ ${spec.moduleVoltageV}V DC")
                    SpecRow("Power (per m²)", "Max ${spec.maxPowerPerSqMW}W / Avg ${spec.avgPowerPerSqMW}W")
                    SpecRow("Weight (per m²)", "~${spec.panelWeightKgPerSqM} kg/m²")
                    SpecRow("Driver IC Family", spec.driverIcFamily, useMono = false)
                    SpecRow("Operating Temp", spec.operatingTempRange)
                    SpecRow("Rated Lifespan", "${spec.lifespanHours / 1000}K hours")
                }

                Text(spec.notes, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Button(
                        onClick = { onUsePitchInCalculator(spec) },
                        modifier = Modifier.weight(1f).testTag("use_in_calculator_button"),
                    ) {
                        Icon(Icons.Rounded.Calculate, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Use in Calc")
                    }
                    androidx.compose.material3.OutlinedButton(
                        onClick = { onPreview3DPitch(spec) },
                        modifier = Modifier.weight(1f).testTag("preview_3d_pitch_button"),
                    ) {
                        Icon(Icons.Rounded.ViewInAr, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Preview 3D")
                    }
                }
                Spacer(Modifier.height(24.dp))
            }
        }
    }
}

@Composable
private fun PixelPitchCard(
    spec: PixelPitchSpec,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val isOutdoor = spec.environment == WallEnvironment.OUTDOOR
    val accent = if (isOutdoor) MaterialTheme.semantic.warning else MaterialTheme.colorScheme.primary
    val container = if (isOutdoor) MaterialTheme.semantic.warningContainer else MaterialTheme.colorScheme.primaryContainer

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.large)
            .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.65f), MaterialTheme.shapes.large)
            .clickable(onClick = onClick)
            .testTag("pitch_card_${spec.id}"),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surfaceContainer,
        tonalElevation = 1.dp,
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(container)
                            .border(1.dp, accent.copy(alpha = 0.5f), RoundedCornerShape(12.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = "P${if (spec.pitchMm < 2.0) String.format(java.util.Locale.US, "%.2f", spec.pitchMm).trimEnd('0') else String.format(java.util.Locale.US, "%.1f", spec.pitchMm).removeSuffix(".0")}",
                            style = MonoMetricSmall,
                            fontWeight = FontWeight.Bold,
                            color = accent,
                        )
                    }
                    Column {
                        Text(spec.code, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                        Text(spec.usageTag, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                StatusBadge(
                    text = if (isOutdoor) "OUTDOOR" else "INDOOR",
                    color = accent,
                    containerColor = container,
                )
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("${spec.moduleWidthMm}×${spec.moduleHeightMm}mm • ${spec.moduleResW}×${spec.moduleResH}px", style = MonoMetricSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("${spec.brightnessNits} nits", style = MonoMetricSmall, color = accent)
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text("${spec.ledPackage} • ${spec.scanMode}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("${spec.ipRating} • ${spec.refreshRateHz}Hz", style = MonoMetricSmall, color = MaterialTheme.semantic.success)
            }
        }
    }
}
