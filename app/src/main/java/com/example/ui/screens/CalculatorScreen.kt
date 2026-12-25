package com.example.ui.screens

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material.icons.rounded.BookmarkAdd
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Straighten
import androidx.compose.material.icons.rounded.Tungsten
import androidx.compose.material.icons.rounded.ViewInAr
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.data.SavedBuildEntity
import com.example.engine.HardwareCoreEngine
import com.example.engine.QuoteAndPdfEngine
import com.example.model.AcSupplyType
import com.example.model.BrandProfile
import com.example.model.LengthUnit
import com.example.model.MountingType
import com.example.model.QuoteBreakdown
import com.example.model.QuotePricingInput
import com.example.model.SparesOverride
import com.example.model.SparesPreset
import com.example.model.WallConfigInput
import com.example.model.WallEngineeringReport
import com.example.model.WallEnvironment
import com.example.ui.components.EngineeringCard
import com.example.ui.components.HeroBannerCard
import com.example.ui.components.SectionHeader
import com.example.ui.components.SegmentedOptionRow
import com.example.ui.components.StatusBadge
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic
import java.io.File
import kotlinx.coroutines.delay

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CalculatorScreen(
    input: WallConfigInput,
    report: WallEngineeringReport,
    savedBuilds: List<SavedBuildEntity>,
    savedBanner: String?,
    onSetEnvironment: (WallEnvironment) -> Unit,
    onSwitchUnit: (LengthUnit) -> Unit,
    onUpdateInput: ((WallConfigInput) -> WallConfigInput) -> Unit,
    onSaveBuild: () -> Unit,
    onClearBanner: () -> Unit,
    onDeleteBuild: (Long) -> Unit,
    onExportSpecText: () -> String,
    onOpenIn3D: () -> Unit = {},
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
    val context = LocalContext.current
    var showSavedSheet by remember { mutableStateOf(false) }
    var pendingPdfFile by remember { mutableStateOf<File?>(null) }
    var pendingPdfName by remember { mutableStateOf<String?>(null) }
    var quickSavedPdfUri by remember { mutableStateOf<Uri?>(null) }
    var quickSavedHint by remember { mutableStateOf("") }

    val quickCreatePdfLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/pdf"),
    ) { targetUri ->
        val file = pendingPdfFile
        val name = pendingPdfName ?: QuoteAndPdfEngine.buildPdfFileName(pricing.quoteRef)
        if (targetUri != null && file != null) {
            if (QuoteAndPdfEngine.copyPdfToUri(context, file, targetUri)) {
                quickSavedPdfUri = targetUri
                quickSavedHint = "Saved $name"
                Toast.makeText(context, "PDF saved: $name", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(context, "Could not save PDF to selected location.", Toast.LENGTH_SHORT).show()
            }
        }
        pendingPdfFile = null
    }

    val quickDownloadPdf: () -> Unit = {
        val currentQuote = quote
        if (currentQuote != null) {
            runCatching {
                val fileName = QuoteAndPdfEngine.buildPdfFileName(pricing.quoteRef)
                val file = QuoteAndPdfEngine.generateOnePageQuotePdf(context, report, pricing, currentQuote, brand)
                val savedUri = QuoteAndPdfEngine.savePdfToDownloads(context, file, fileName)
                if (savedUri != null) {
                    quickSavedPdfUri = savedUri
                    quickSavedHint = "Saved to Downloads/LEDWallPro/$fileName"
                    Toast.makeText(context, "Saved to Downloads/LEDWallPro/$fileName", Toast.LENGTH_LONG).show()
                } else {
                    pendingPdfFile = file
                    pendingPdfName = fileName
                    quickCreatePdfLauncher.launch(fileName)
                }
            }.onFailure {
                Toast.makeText(context, "PDF export failed: ${it.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    var widthText by remember(input.unit) { mutableStateOf(formatNum(input.widthInput)) }
    var heightText by remember(input.unit) { mutableStateOf(formatNum(input.heightInput)) }

    var customModW by remember { mutableStateOf(input.customModuleWidthMm.toInt().toString()) }
    var customModH by remember { mutableStateOf(input.customModuleHeightMm.toInt().toString()) }
    var customResW by remember { mutableStateOf(input.customModuleResW.toString()) }
    var customResH by remember { mutableStateOf(input.customModuleResH.toString()) }
    var customModPwr by remember { mutableStateOf(formatNum(input.customModulePowerW)) }

    LaunchedEffect(savedBanner) {
        if (savedBanner != null) {
            delay(2500)
            onClearBanner()
        }
    }

    val shareSpec: () -> Unit = {
        val text = onExportSpecText()
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "LED WallPro Spec: ${input.buildName}")
            putExtra(Intent.EXTRA_TEXT, text)
        }
        context.startActivity(Intent.createChooser(intent, "Share Engineering Spec Sheet"))
    }

    Box(modifier = modifier.fillMaxSize()) {
        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item {
                Column(
                    modifier = Modifier.widthIn(max = 720.dp).fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    HeroBannerCard(
                        imageRes = R.drawable.img_hero_led_wall,
                        eyebrow = "Hardware Calculator Engine",
                        title = "LED Video Wall Designer",
                        subtitle = "Enter module, SMPS & size in ft / m / in / mm for instant cabinet, cable, power & alloy specs.",
                        contentDescription = "LED video wall calibration grid banner",
                        badgeText = "${report.modulesCols}×${report.modulesRows} MODS",
                    )

                    if (savedBanner != null) {
                        Surface(
                            color = MaterialTheme.semantic.successContainer,
                            shape = MaterialTheme.shapes.medium,
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, MaterialTheme.semantic.success.copy(alpha = 0.5f), MaterialTheme.shapes.medium),
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Icon(Icons.Rounded.CheckCircle, null, tint = MaterialTheme.semantic.success, modifier = Modifier.size(18.dp))
                                Text(savedBanner, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.semantic.onSuccessContainer)
                            }
                        }
                    }

                    // Quick Action Bar (Save / PDF / Share / 3D / History)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Button(
                            onClick = onSaveBuild,
                            modifier = Modifier.testTag("save_build_button"),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        ) {
                            Icon(Icons.Rounded.BookmarkAdd, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Save Spec")
                        }
                        if (quote != null) {
                            OutlinedButton(
                                onClick = quickDownloadPdf,
                                modifier = Modifier.testTag("quick_download_pdf_button"),
                                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                            ) {
                                Icon(Icons.Rounded.Download, contentDescription = "Download PDF", modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("PDF")
                            }
                        }
                        OutlinedButton(
                            onClick = shareSpec,
                            modifier = Modifier.testTag("share_spec_button"),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        ) {
                            Icon(Icons.Outlined.Share, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Share")
                        }
                        OutlinedButton(
                            onClick = onOpenIn3D,
                            modifier = Modifier.testTag("open_3d_calc_button"),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        ) {
                            Icon(Icons.Rounded.ViewInAr, contentDescription = "View 3D", modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("3D")
                        }
                        OutlinedButton(
                            onClick = { showSavedSheet = true },
                            modifier = Modifier.testTag("saved_builds_button"),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                        ) {
                            Icon(Icons.Rounded.History, contentDescription = "Saved Builds", modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("${savedBuilds.size}")
                        }
                    }

                    AnimatedVisibility(visible = quickSavedPdfUri != null) {
                        val uri = quickSavedPdfUri
                        if (uri != null) {
                            Surface(
                                color = MaterialTheme.semantic.successContainer.copy(alpha = 0.7f),
                                shape = MaterialTheme.shapes.medium,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(1.dp, MaterialTheme.semantic.success.copy(alpha = 0.6f), MaterialTheme.shapes.medium),
                            ) {
                                Row(
                                    modifier = Modifier.padding(start = 12.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                ) {
                                    Icon(
                                        Icons.Rounded.CheckCircle,
                                        contentDescription = null,
                                        tint = MaterialTheme.semantic.success,
                                        modifier = Modifier.size(18.dp),
                                    )
                                    Text(
                                        text = quickSavedHint,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.semantic.onSuccessContainer,
                                        modifier = Modifier.weight(1f),
                                    )
                                    TextButton(
                                        onClick = {
                                            if (!QuoteAndPdfEngine.openPdfUri(context, uri)) {
                                                Toast.makeText(context, "No PDF viewer app found.", Toast.LENGTH_SHORT).show()
                                            }
                                        },
                                        modifier = Modifier.testTag("quick_open_pdf_button"),
                                    ) {
                                        Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(4.dp))
                                        Text("Open PDF")
                                    }
                                    IconButton(
                                        onClick = { quickSavedPdfUri = null },
                                        modifier = Modifier.testTag("quick_dismiss_pdf_banner"),
                                    ) {
                                        Icon(
                                            Icons.Rounded.Close,
                                            contentDescription = "Dismiss PDF saved banner",
                                            modifier = Modifier.size(18.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // ── INPUT PANEL ───────────────────────────────────────────────────
            item {
                EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                    SectionHeader(
                        icon = Icons.Outlined.Tune,
                        title = "Project Parameters",
                        subtitle = "All outputs recalculate live as you type",
                    )

                    OutlinedTextField(
                        value = input.buildName,
                        onValueChange = { name -> onUpdateInput { it.copy(buildName = name) } },
                        label = { Text("Project / Site Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("build_name_input"),
                    )

                    Text("Environment", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    SegmentedOptionRow(
                        options = WallEnvironment.entries,
                        selected = input.environment,
                        labelProvider = { it.label },
                        onSelect = onSetEnvironment,
                    )

                    Text("Mounting Structure", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        MountingType.entries.forEach { mount ->
                            FilterChip(
                                selected = input.mountingType == mount,
                                onClick = { onUpdateInput { it.copy(mountingType = mount) } },
                                label = { Text(mount.label) },
                                colors = FilterChipDefaults.filterChipColors(
                                    selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                    selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                ),
                            )
                        }
                    }

                    // ── WALL SIZE & UNIT CONVERTER ────────────────────────────
                    Spacer(Modifier.height(2.dp))
                    SectionHeader(
                        icon = Icons.Rounded.Straighten,
                        title = "Target Wall Size",
                        subtitle = "Switch units anytime — values auto-convert",
                        accent = MaterialTheme.semantic.warning,
                    )
                    SegmentedOptionRow(
                        options = LengthUnit.entries,
                        selected = input.unit,
                        labelProvider = { it.symbol.uppercase() },
                        onSelect = onSwitchUnit,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        OutlinedTextField(
                            value = widthText,
                            onValueChange = { txt ->
                                widthText = txt
                                txt.toDoubleOrNull()?.let { v -> if (v > 0) onUpdateInput { it.copy(widthInput = v) } }
                            },
                            label = { Text("Width (${input.unit.symbol})") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            singleLine = true,
                            textStyle = MonoMetricSmall,
                            modifier = Modifier.weight(1f).testTag("wall_width_input"),
                        )
                        OutlinedTextField(
                            value = heightText,
                            onValueChange = { txt ->
                                heightText = txt
                                txt.toDoubleOrNull()?.let { v -> if (v > 0) onUpdateInput { it.copy(heightInput = v) } }
                            },
                            label = { Text("Height (${input.unit.symbol})") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            singleLine = true,
                            textStyle = MonoMetricSmall,
                            modifier = Modifier.weight(1f).testTag("wall_height_input"),
                        )
                    }

                    // ── MODULE SELECTION ──────────────────────────────────────
                    Spacer(Modifier.height(2.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = "Module / Pixel Pitch",
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onSurface,
                        )
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Custom", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Switch(
                                checked = input.useCustomModule,
                                onCheckedChange = { custom -> onUpdateInput { it.copy(useCustomModule = custom) } },
                                modifier = Modifier.testTag("custom_module_switch"),
                            )
                        }
                    }

                    if (!input.useCustomModule) {
                        val relevantPitches = remember(input.environment) {
                            HardwareCoreEngine.pixelPitches.filter { it.environment == input.environment }
                        }
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            relevantPitches.forEach { spec ->
                                FilterChip(
                                    selected = input.selectedPitchId == spec.id,
                                    onClick = { onUpdateInput { it.copy(selectedPitchId = spec.id) } },
                                    label = { Text("${spec.code} (${spec.moduleWidthMm}×${spec.moduleHeightMm})") },
                                    colors = FilterChipDefaults.filterChipColors(
                                        selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                                        selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                    ),
                                )
                            }
                        }
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = customModW,
                                onValueChange = {
                                    customModW = it
                                    it.toDoubleOrNull()?.let { v -> onUpdateInput { c -> c.copy(customModuleWidthMm = v) } }
                                },
                                label = { Text("Mod W (mm)") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            OutlinedTextField(
                                value = customModH,
                                onValueChange = {
                                    customModH = it
                                    it.toDoubleOrNull()?.let { v -> onUpdateInput { c -> c.copy(customModuleHeightMm = v) } }
                                },
                                label = { Text("Mod H (mm)") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(
                                value = customResW,
                                onValueChange = {
                                    customResW = it
                                    it.toIntOrNull()?.let { v -> onUpdateInput { c -> c.copy(customModuleResW = v) } }
                                },
                                label = { Text("Res W (px)") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            OutlinedTextField(
                                value = customResH,
                                onValueChange = {
                                    customResH = it
                                    it.toIntOrNull()?.let { v -> onUpdateInput { c -> c.copy(customModuleResH = v) } }
                                },
                                label = { Text("Res H (px)") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            OutlinedTextField(
                                value = customModPwr,
                                onValueChange = {
                                    customModPwr = it
                                    it.toDoubleOrNull()?.let { v -> onUpdateInput { c -> c.copy(customModulePowerW = v) } }
                                },
                                label = { Text("Max W") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }

                    // ── SMPS & AC SUPPLY ──────────────────────────────────────
                    Spacer(Modifier.height(2.dp))
                    SectionHeader(
                        icon = Icons.Rounded.Tungsten,
                        title = "SMPS & Grid Power",
                        subtitle = "Configure DC power supply & AC phase feeder",
                        accent = MaterialTheme.semantic.warning,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        HardwareCoreEngine.smpsUnits.forEach { smps ->
                            FilterChip(
                                selected = !input.useCustomSmps && input.selectedSmpsId == smps.id,
                                onClick = { onUpdateInput { it.copy(selectedSmpsId = smps.id, useCustomSmps = false) } },
                                label = { Text("${smps.outputVoltageV.toInt()}V ${smps.ratedCurrentA.toInt()}A") },
                            )
                        }
                    }
                    Text("AC Mains Supply", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Row(
                        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        AcSupplyType.entries.forEach { ac ->
                            FilterChip(
                                selected = input.acSupplyType == ac,
                                onClick = { onUpdateInput { it.copy(acSupplyType = ac) } },
                                label = { Text(ac.label) },
                            )
                        }
                    }

                    // Site Run Distance & Ambient sliders
                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Main AC / Data Run Distance", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("${input.acCableRunMeters.toInt()} m", style = MonoMetricSmall, color = MaterialTheme.colorScheme.primary)
                        }
                        Slider(
                            value = input.acCableRunMeters.toFloat(),
                            onValueChange = { v -> onUpdateInput { it.copy(acCableRunMeters = v.toDouble()) } },
                            valueRange = 5f..120f,
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Peak Ambient Temperature", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("${input.ambientTempC}°C", style = MonoMetricSmall, color = if (input.ambientTempC >= 45) MaterialTheme.semantic.warning else MaterialTheme.colorScheme.primary)
                        }
                        Slider(
                            value = input.ambientTempC.toFloat(),
                            onValueChange = { v -> onUpdateInput { it.copy(ambientTempC = v.toInt()) } },
                            valueRange = 15f..55f,
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Coastal / High-Wind Site", style = MaterialTheme.typography.titleSmall)
                            Text("150 km/h gust load, Al 6061 & SS316 marine bolts", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Switch(
                            checked = input.isCoastalOrHighWind,
                            onCheckedChange = { c -> onUpdateInput { it.copy(isCoastalOrHighWind = c) } },
                            modifier = Modifier.testTag("coastal_switch"),
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Monsoon / Heavy Rain Exposure", style = MaterialTheme.typography.titleSmall)
                            Text("130 km/h wind, drip loops, 100mA RCCB & silicone seal", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Switch(
                            checked = input.isMonsoonExposure,
                            onCheckedChange = { m -> onUpdateInput { it.copy(isMonsoonExposure = m) } },
                            modifier = Modifier.testTag("monsoon_switch"),
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Site Relative Humidity", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text("${input.humidityPercent}% RH", style = MonoMetricSmall, color = if (input.humidityPercent >= 80) MaterialTheme.semantic.warning else MaterialTheme.colorScheme.primary)
                        }
                        Slider(
                            value = input.humidityPercent.toFloat(),
                            onValueChange = { v -> onUpdateInput { it.copy(humidityPercent = v.toInt()) } },
                            valueRange = 20f..100f,
                        )
                    }
                }
            }

            // ── WARNINGS ──────────────────────────────────────────────────────
            if (report.warnings.isNotEmpty()) {
                item {
                    Column(
                        modifier = Modifier.widthIn(max = 720.dp).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        report.warnings.forEach { warn ->
                            Surface(
                                color = MaterialTheme.semantic.warningContainer,
                                shape = MaterialTheme.shapes.medium,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .border(1.dp, MaterialTheme.semantic.warning.copy(alpha = 0.6f), MaterialTheme.shapes.medium),
                            ) {
                                Row(
                                    modifier = Modifier.padding(12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalAlignment = Alignment.Top,
                                ) {
                                    Icon(Icons.Rounded.WarningAmber, null, tint = MaterialTheme.semantic.warning, modifier = Modifier.size(20.dp))
                                    Text(warn, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.semantic.onWarningContainer)
                                }
                            }
                        }
                    }
                }
            }

            // ── ENGINEERING OUTPUT REPORT ─────────────────────────────────────
            item {
                CalculatorReportSection(
                    report = report,
                    sparesOverride = sparesOverride,
                    pricing = pricing,
                    quote = quote,
                    brand = brand,
                    onSelectSparesPreset = onSelectSparesPreset,
                    onAdjustSpareCount = onAdjustSpareCount,
                    onResetSparesAuto = onResetSparesAuto,
                    onUpdatePricing = onUpdatePricing,
                    onUpdateBrand = onUpdateBrand,
                    onSelectStructureMetal = onSelectStructureMetal,
                    onSelectControllerBrand = onSelectControllerBrand,
                    onBuildWhatsAppText = onBuildWhatsAppText,
                    modifier = Modifier.widthIn(max = 720.dp),
                )
            }
        }
    }

    if (showSavedSheet) {
        ModalBottomSheet(
            onDismissRequest = { showSavedSheet = false },
            sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
            containerColor = MaterialTheme.colorScheme.surfaceContainer,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Saved Offline Build Specs", style = MaterialTheme.typography.titleLarge)
                    IconButton(onClick = { showSavedSheet = false }) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close")
                    }
                }

                if (savedBuilds.isEmpty()) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(vertical = 32.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Icon(Icons.Outlined.BookmarkBorder, null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(40.dp))
                        Text("No saved specs yet", style = MaterialTheme.typography.titleMedium)
                        Text("Tap 'Save Spec' to keep site quotes offline.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                } else {
                    savedBuilds.forEach { build ->
                        Surface(
                            shape = MaterialTheme.shapes.medium,
                            color = MaterialTheme.colorScheme.surfaceContainerHigh,
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f), MaterialTheme.shapes.medium),
                        ) {
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(build.buildName, style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                                    StatusBadge(
                                        text = build.environment,
                                        color = MaterialTheme.colorScheme.primary,
                                        containerColor = MaterialTheme.colorScheme.primaryContainer,
                                    )
                                }
                                Text("${build.pitchLabel} • ${build.sizeSummary}", style = MonoMetricSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text("${build.cabinetSummary} • ${build.smpsCount} SMPS • ${String.format(java.util.Locale.US, "%.1f", build.peakKw)} kW • ${build.metalRecommendation}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    OutlinedButton(
                                        onClick = {
                                            val intent = Intent(Intent.ACTION_SEND).apply {
                                                type = "text/plain"
                                                putExtra(Intent.EXTRA_TEXT, build.specSheetText)
                                            }
                                            context.startActivity(Intent.createChooser(intent, "Share Spec"))
                                        },
                                    ) {
                                        Icon(Icons.Outlined.Share, null, modifier = Modifier.size(16.dp))
                                        Spacer(Modifier.width(6.dp))
                                        Text("Share")
                                    }
                                    IconButton(onClick = { onDeleteBuild(build.id) }) {
                                        Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete saved build", tint = MaterialTheme.semantic.danger)
                                    }
                                }
                            }
                        }
                    }
                }
                Spacer(Modifier.height(24.dp))
            }
        }
    }
}

private fun formatNum(v: Double): String {
    return if (v % 1.0 == 0.0) v.toInt().toString()
    else String.format(java.util.Locale.US, "%.2f", v).trimEnd('0').trimEnd('.')
}
