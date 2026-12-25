package com.example.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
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
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.CurrencyRupee
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Inventory2
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.PictureAsPdf
import androidx.compose.material.icons.rounded.Print
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.engine.QuoteAndPdfEngine
import com.example.model.BrandProfile
import com.example.model.QuoteBreakdown
import com.example.model.QuoteCurrency
import com.example.model.QuotePricingInput
import com.example.model.SparesOverride
import com.example.model.SparesPreset
import com.example.model.WallEngineeringReport
import com.example.ui.components.EngineeringCard
import com.example.ui.components.SectionHeader
import com.example.ui.components.SegmentedOptionRow
import com.example.ui.components.SpecRow
import com.example.ui.components.StatusBadge
import com.example.ui.theme.MonoMetricMedium
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic
import java.io.File

@Composable
fun EditableSparesSection(
    report: WallEngineeringReport,
    sparesOverride: SparesOverride,
    onSelectPreset: (SparesPreset) -> Unit,
    onAdjustCount: (field: String, delta: Int) -> Unit,
    onResetAuto: () -> Unit,
    modifier: Modifier = Modifier,
) {
    EngineeringCard(modifier = modifier) {
        SectionHeader(
            icon = Icons.Rounded.Inventory2,
            title = "Editable Field Spares Kit",
            subtitle = report.spares.environmentScaleNote,
            trailing = {
                if (sparesOverride.useManualCounts) {
                    TextButton(onClick = onResetAuto) {
                        Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(4.dp))
                        Text("Auto")
                    }
                }
            },
        )

        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            SparesPreset.entries.forEach { preset ->
                FilterChip(
                    selected = !sparesOverride.useManualCounts && sparesOverride.preset == preset,
                    onClick = { onSelectPreset(preset) },
                    label = { Text(preset.label) },
                )
            }
        }

        Surface(
            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f),
            shape = MaterialTheme.shapes.small,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(
                text = report.spares.moduleBinNote,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.padding(10.dp),
            )
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        SpareStepperRow("LED Modules (same bin)", report.spares.spareModules, "modules", onAdjustCount)
        SpareStepperRow("SMPS Power Supplies", report.spares.spareSmps, "smps", onAdjustCount)
        SpareStepperRow("Pre-Flashed RX Cards", report.spares.spareReceiverCards, "rx", onAdjustCount)
        SpareStepperRow("HUB75 Ribbon Cables", report.spares.spareHub75Ribbons, "hub75", onAdjustCount)
        SpareStepperRow("Shielded Cat6 STP Cables", report.spares.spareCat6Cables, "cat6", onAdjustCount)
        SpareStepperRow("SS304 Fastener / Seal Kits", report.spares.spareFastenerKits, "kits", onAdjustCount)
        Text(
            text = "Kit includes: ${report.spares.spareFastenerKitNote}",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
private fun SpareStepperRow(
    label: String,
    count: Int,
    fieldKey: String,
    onAdjust: (String, Int) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(
                onClick = { onAdjust(fieldKey, -1) },
                modifier = Modifier.testTag("spare_dec_$fieldKey"),
            ) {
                Icon(Icons.Rounded.Remove, contentDescription = "Decrease $label", modifier = Modifier.size(18.dp))
            }
            Text(
                text = "$count",
                style = MonoMetricMedium,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.width(36.dp),
                textAlign = androidx.compose.ui.text.style.TextAlign.Center,
            )
            IconButton(
                onClick = { onAdjust(fieldKey, +1) },
                modifier = Modifier.testTag("spare_inc_$fieldKey"),
            ) {
                Icon(Icons.Rounded.Add, contentDescription = "Increase $label", modifier = Modifier.size(18.dp))
            }
        }
    }
}

@Composable
fun ClientQuoteAndExportSection(
    report: WallEngineeringReport,
    pricing: QuotePricingInput,
    quote: QuoteBreakdown,
    brand: BrandProfile,
    onUpdatePricing: ((QuotePricingInput) -> QuotePricingInput) -> Unit,
    onUpdateBrand: ((BrandProfile) -> BrandProfile) -> Unit,
    onSelectStructureMetal: (String?) -> Unit = {},
    onBuildWhatsAppText: () -> String,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    var showBrandEditor by remember { mutableStateOf(false) }
    var pendingPdfFile by remember { mutableStateOf<File?>(null) }
    var pendingPdfName by remember { mutableStateOf<String?>(null) }
    var lastSavedPdfUri by remember { mutableStateOf<Uri?>(null) }
    var lastSavedPdfName by remember { mutableStateOf<String?>(null) }
    var savedLocationHint by remember { mutableStateOf("") }

    val createPdfLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/pdf"),
    ) { targetUri ->
        val file = pendingPdfFile
        val name = pendingPdfName ?: QuoteAndPdfEngine.buildPdfFileName(pricing.quoteRef)
        if (targetUri != null && file != null) {
            if (QuoteAndPdfEngine.copyPdfToUri(context, file, targetUri)) {
                lastSavedPdfUri = targetUri
                lastSavedPdfName = name
                savedLocationHint = "Saved as $name"
                Toast.makeText(context, "PDF saved: $name", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(context, "Could not save PDF to selected location.", Toast.LENGTH_SHORT).show()
            }
        }
        pendingPdfFile = null
    }

    val downloadPdf: () -> Unit = {
        runCatching {
            val fileName = QuoteAndPdfEngine.buildPdfFileName(pricing.quoteRef)
            val file = QuoteAndPdfEngine.generateOnePageQuotePdf(context, report, pricing, quote, brand)
            val savedUri = QuoteAndPdfEngine.savePdfToDownloads(context, file, fileName)
            if (savedUri != null) {
                lastSavedPdfUri = savedUri
                lastSavedPdfName = fileName
                savedLocationHint = "Saved to Downloads/LEDWallPro/$fileName"
                Toast.makeText(context, "Saved to Downloads/LEDWallPro/$fileName", Toast.LENGTH_LONG).show()
            } else {
                pendingPdfFile = file
                pendingPdfName = fileName
                createPdfLauncher.launch(fileName)
            }
        }.onFailure {
            Toast.makeText(context, "PDF export failed: ${it.message}", Toast.LENGTH_SHORT).show()
        }
    }

    var costSqFtText by remember(pricing.costPerSqFtInr) { mutableStateOf(pricing.costPerSqFtInr.toInt().toString()) }
    var sparesAllowanceText by remember { mutableStateOf(formatClean(pricing.sparesAllowanceInr)) }
    androidx.compose.runtime.LaunchedEffect(pricing.sparesAllowanceInr) {
        if (sparesAllowanceText.toDoubleOrNull() != pricing.sparesAllowanceInr) {
            sparesAllowanceText = formatClean(pricing.sparesAllowanceInr)
        }
    }
    var marginText by remember(pricing.targetMarginPct) { mutableStateOf(formatClean(pricing.targetMarginPct)) }
    var gstText by remember(pricing.gstPct) { mutableStateOf(formatClean(pricing.gstPct)) }

    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        EngineeringCard(
            accentBorder = if (pricing.isInternalView) MaterialTheme.semantic.warning.copy(alpha = 0.7f)
            else MaterialTheme.semantic.success.copy(alpha = 0.6f),
        ) {
            SectionHeader(
                icon = Icons.Rounded.CurrencyRupee,
                title = "Client Quote & Export",
                subtitle = "${brand.companyName} • Swipe GST Ready",
                accent = if (pricing.isInternalView) MaterialTheme.semantic.warning else MaterialTheme.semantic.success,
                trailing = {
                    StatusBadge(
                        text = if (pricing.isInternalView) "INTERNAL" else "CLIENT VIEW",
                        color = if (pricing.isInternalView) MaterialTheme.semantic.warning else MaterialTheme.semantic.success,
                        containerColor = if (pricing.isInternalView) MaterialTheme.semantic.warningContainer else MaterialTheme.semantic.successContainer,
                    )
                },
            )

            // Currency Toggle (INR / USD)
            SegmentedOptionRow(
                options = QuoteCurrency.entries,
                selected = pricing.currency,
                labelProvider = { it.label },
                onSelect = { curr -> onUpdatePricing { it.copy(currency = curr) } },
            )

            // Client View vs Internal Cost / Margin Toggle
            Surface(
                color = if (pricing.isInternalView) MaterialTheme.semantic.warningContainer.copy(alpha = 0.45f)
                else MaterialTheme.semantic.successContainer.copy(alpha = 0.35f),
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(
                        1.dp,
                        (if (pricing.isInternalView) MaterialTheme.semantic.warning else MaterialTheme.semantic.success).copy(alpha = 0.5f),
                        MaterialTheme.shapes.medium,
                    ),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.weight(1f)) {
                        Icon(
                            imageVector = if (pricing.isInternalView) Icons.Rounded.Visibility else Icons.Rounded.VisibilityOff,
                            contentDescription = null,
                            tint = if (pricing.isInternalView) MaterialTheme.semantic.warning else MaterialTheme.semantic.success,
                            modifier = Modifier.size(18.dp),
                        )
                        Column {
                            Text(
                                text = if (pricing.isInternalView) "Internal Cost & Margin Visible" else "Client-Safe View (Margins Hidden)",
                                style = MaterialTheme.typography.titleSmall,
                            )
                            Text(
                                text = if (pricing.isInternalView) "Team mode — do not send directly to client" else "Exports & PDF hide base cost and profit %",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                    Switch(
                        checked = pricing.isInternalView,
                        onCheckedChange = { show -> onUpdatePricing { it.copy(isInternalView = show) } },
                        modifier = Modifier.testTag("internal_margin_switch"),
                    )
                }
            }

            // Optional 3D View Angles in PDF Quote
            Surface(
                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.medium),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Include 3D View Angles in PDF (Optional)", style = MaterialTheme.typography.titleSmall)
                        Text(
                            text = "Adds Page 2 with Iso Front, Front, Side & Rear SMPS/RX renders",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(
                        checked = pricing.include3dViewsInQuote,
                        onCheckedChange = { inc -> onUpdatePricing { it.copy(include3dViewsInQuote = inc) } },
                        modifier = Modifier.testTag("include_3d_quote_switch"),
                    )
                }
            }

            // Structure Choice (Price Unchanged)
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = "Quote Structure (${report.structure.primaryMetal.shortName} • Price Unchanged)",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                )
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    FilterChip(
                        selected = report.input.structureOverrideMetalId == null,
                        onClick = { onSelectStructureMetal(null) },
                        label = { Text("Auto") },
                    )
                    report.structure.comparisonTable.forEach { row ->
                        FilterChip(
                            selected = report.input.structureOverrideMetalId == row.metal.id,
                            onClick = { onSelectStructureMetal(row.metal.id) },
                            label = { Text(row.metal.shortName) },
                        )
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = pricing.clientName,
                    onValueChange = { v -> onUpdatePricing { it.copy(clientName = v) } },
                    label = { Text("Client Name") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = pricing.quoteRef,
                    onValueChange = { v -> onUpdatePricing { it.copy(quoteRef = v) } },
                    label = { Text("Quote Ref") },
                    singleLine = true,
                    textStyle = MonoMetricSmall,
                    modifier = Modifier.weight(0.75f),
                )
            }

            if (pricing.isInternalView) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = costSqFtText,
                        onValueChange = { txt ->
                            costSqFtText = txt
                            txt.toDoubleOrNull()?.let { v -> onUpdatePricing { it.copy(costPerSqFtInr = v) } }
                        },
                        label = { Text("Base ₹/ft²") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = marginText,
                        onValueChange = { txt ->
                            marginText = txt
                            txt.toDoubleOrNull()?.let { v -> onUpdatePricing { it.copy(targetMarginPct = v) } }
                        },
                        label = { Text("Margin %") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier.weight(0.8f),
                    )
                    OutlinedTextField(
                        value = gstText,
                        onValueChange = { txt ->
                            gstText = txt
                            txt.toDoubleOrNull()?.let { v -> onUpdatePricing { it.copy(gstPct = v) } }
                        },
                        label = { Text("GST %") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier.weight(0.7f),
                    )
                }
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    OutlinedTextField(
                        value = sparesAllowanceText,
                        onValueChange = { txt ->
                            sparesAllowanceText = txt
                            val parsed = if (txt.isBlank()) 0.0 else txt.toDoubleOrNull()
                            if (parsed != null && parsed >= 0.0) {
                                onUpdatePricing { it.copy(sparesAllowanceInr = parsed) }
                            }
                        },
                        label = { Text("Spares Allowance (₹)") },
                        placeholder = { Text("0 to exclude") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        singleLine = true,
                        textStyle = MonoMetricSmall,
                        modifier = Modifier.weight(1f).testTag("spares_allowance_input"),
                    )
                    if (pricing.sparesAllowanceInr > 0.0) {
                        OutlinedButton(
                            onClick = {
                                sparesAllowanceText = "0"
                                onUpdatePricing { it.copy(sparesAllowanceInr = 0.0) }
                            },
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                            modifier = Modifier.testTag("spares_allowance_zero_button"),
                        ) {
                            Text("Exclude")
                        }
                    } else {
                        OutlinedButton(
                            onClick = {
                                sparesAllowanceText = "18000"
                                onUpdatePricing { it.copy(sparesAllowanceInr = 18000.0) }
                            },
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                            modifier = Modifier.testTag("spares_allowance_reset_button"),
                        ) {
                            Text("₹18k")
                        }
                    }
                }
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

            if (pricing.isInternalView) {
                SpecRow("Hardware & Cabinet Base", QuoteAndPdfEngine.formatMoney(quote.hardwareBaseCost, quote.currency))
                SpecRow("Structure Fabrication", QuoteAndPdfEngine.formatMoney(quote.structureBaseCost, quote.currency))
                SpecRow("Controller / Processor", QuoteAndPdfEngine.formatMoney(quote.processorBaseCost, quote.currency))
                SpecRow("Install & DB Cabling", QuoteAndPdfEngine.formatMoney(quote.installBaseCost, quote.currency))
                SpecRow("Spares Allowance", QuoteAndPdfEngine.formatMoney(quote.sparesBaseCost, quote.currency))
                SpecRow("Total Internal Cost", QuoteAndPdfEngine.formatMoney(quote.totalInternalCost, quote.currency), valueColor = MaterialTheme.colorScheme.onSurface)
                SpecRow("Internal Profit (${formatClean(quote.marginPct)}%)", QuoteAndPdfEngine.formatMoney(quote.marginAmount, quote.currency), valueColor = MaterialTheme.semantic.warning)
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }

            SpecRow("Subtotal (Ex-GST, HSN ${brand.hsnCode})", QuoteAndPdfEngine.formatMoney(quote.clientSubtotalExGst, quote.currency))
            SpecRow("Effective Rate / sq.ft", "${QuoteAndPdfEngine.formatMoney(quote.ratePerSqFtExGst, quote.currency)} / ft²")
            SpecRow("GST (${formatClean(quote.gstPct)}%)", QuoteAndPdfEngine.formatMoney(quote.gstAmount, quote.currency))

            Surface(
                color = MaterialTheme.semantic.successContainer,
                shape = MaterialTheme.shapes.medium,
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, MaterialTheme.semantic.success.copy(alpha = 0.6f), MaterialTheme.shapes.medium),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("TOTAL INC. GST", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.semantic.success)
                        Text(brand.gstNote, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.semantic.onSuccessContainer)
                    }
                    Text(
                        text = QuoteAndPdfEngine.formatMoney(quote.grandTotalIncGst, quote.currency),
                        style = MonoMetricMedium,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.semantic.success,
                    )
                }
            }

            // Export Actions: Download PDF / Copy WhatsApp / Print 1-Page PDF / Share PDF
            Button(
                onClick = downloadPdf,
                modifier = Modifier.fillMaxWidth().testTag("download_pdf_button"),
            ) {
                Icon(Icons.Rounded.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Download PDF Quotation")
            }

            AnimatedVisibility(visible = lastSavedPdfUri != null) {
                val uri = lastSavedPdfUri
                if (uri != null) {
                    Surface(
                        color = MaterialTheme.semantic.successContainer.copy(alpha = 0.7f),
                        shape = MaterialTheme.shapes.medium,
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, MaterialTheme.semantic.success.copy(alpha = 0.6f), MaterialTheme.shapes.medium),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.weight(1f),
                            ) {
                                Icon(
                                    Icons.Rounded.CheckCircle,
                                    contentDescription = null,
                                    tint = MaterialTheme.semantic.success,
                                    modifier = Modifier.size(18.dp),
                                )
                                Text(
                                    text = savedLocationHint.ifBlank { "Saved ${lastSavedPdfName ?: "quotation PDF"}" },
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.semantic.onSuccessContainer,
                                )
                            }
                            TextButton(
                                onClick = {
                                    if (!QuoteAndPdfEngine.openPdfUri(context, uri)) {
                                        Toast.makeText(context, "No PDF viewer app found.", Toast.LENGTH_SHORT).show()
                                    }
                                },
                                modifier = Modifier.testTag("open_saved_pdf_button"),
                            ) {
                                Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(4.dp))
                                Text("Open PDF")
                            }
                        }
                    }
                }
            }

            FilledTonalButton(
                onClick = {
                    val summary = onBuildWhatsAppText()
                    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    clipboard.setPrimaryClip(ClipData.newPlainText("LED WallPro Quote", summary))
                    Toast.makeText(context, "WhatsApp Summary copied!", Toast.LENGTH_SHORT).show()
                },
                modifier = Modifier.fillMaxWidth().testTag("copy_whatsapp_button"),
            ) {
                Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Copy WhatsApp Summary")
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedButton(
                    onClick = {
                        runCatching {
                            val file = QuoteAndPdfEngine.generateOnePageQuotePdf(context, report, pricing, quote, brand)
                            QuoteAndPdfEngine.printPdfFile(context, file, "Quote_${pricing.quoteRef}")
                        }.onFailure {
                            Toast.makeText(context, "Print failed: ${it.message}", Toast.LENGTH_SHORT).show()
                        }
                    },
                    modifier = Modifier.weight(1f).testTag("print_pdf_button"),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                ) {
                    Icon(Icons.Rounded.Print, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Print / PDF")
                }
                OutlinedButton(
                    onClick = {
                        runCatching {
                            val file = QuoteAndPdfEngine.generateOnePageQuotePdf(context, report, pricing, quote, brand)
                            QuoteAndPdfEngine.sharePdfFile(context, file, "${brand.companyName} Quote ${pricing.quoteRef}")
                        }.onFailure {
                            Toast.makeText(context, "Share PDF failed: ${it.message}", Toast.LENGTH_SHORT).show()
                        }
                    },
                    modifier = Modifier.weight(1f).testTag("share_pdf_button"),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                ) {
                    Icon(Icons.Rounded.PictureAsPdf, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Share PDF")
                }
            }

            // Branding & Proprietary Swap Drawer
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(MaterialTheme.shapes.small)
                    .clickable { showBrandEditor = !showBrandEditor }
                    .padding(vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Rounded.Badge, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                    Text("Brand & Footer Settings (${brand.companyName})", style = MaterialTheme.typography.titleSmall)
                }
                Icon(if (showBrandEditor) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, null)
            }

            AnimatedVisibility(visible = showBrandEditor) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = brand.companyName,
                        onValueChange = { v -> onUpdateBrand { it.copy(companyName = v) } },
                        label = { Text("Company / Brand Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth().testTag("brand_name_input"),
                    )
                    OutlinedTextField(
                        value = brand.tagline,
                        onValueChange = { v -> onUpdateBrand { it.copy(tagline = v) } },
                        label = { Text("Tagline") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = brand.phone,
                            onValueChange = { v -> onUpdateBrand { it.copy(phone = v) } },
                            label = { Text("Contact Phone") },
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                        )
                        OutlinedTextField(
                            value = brand.hsnCode,
                            onValueChange = { v -> onUpdateBrand { it.copy(hsnCode = v) } },
                            label = { Text("HSN Code") },
                            singleLine = true,
                            modifier = Modifier.weight(0.55f),
                        )
                    }
                    OutlinedTextField(
                        value = brand.website,
                        onValueChange = { v -> onUpdateBrand { it.copy(website = v) } },
                        label = { Text("Website Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = brand.gstin,
                            onValueChange = { v -> onUpdateBrand { it.copy(gstin = v) } },
                            label = { Text("GSTIN") },
                            singleLine = true,
                            textStyle = MonoMetricSmall,
                            modifier = Modifier.weight(1f),
                        )
                        OutlinedTextField(
                            value = brand.email,
                            onValueChange = { v -> onUpdateBrand { it.copy(email = v) } },
                            label = { Text("Email") },
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    OutlinedTextField(
                        value = brand.address,
                        onValueChange = { v -> onUpdateBrand { it.copy(address = v) } },
                        label = { Text("Corporate Address") },
                        singleLine = false,
                        maxLines = 2,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedTextField(
                        value = brand.gstNote,
                        onValueChange = { v -> onUpdateBrand { it.copy(gstNote = v) } },
                        label = { Text("Billing / GST Footer Note") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            Icon(Icons.Rounded.QrCode2, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                            Text("Show QR Footer Block on PDF", style = MaterialTheme.typography.bodySmall)
                        }
                        Switch(
                            checked = brand.showQrPlaceholder,
                            onCheckedChange = { qr -> onUpdateBrand { it.copy(showQrPlaceholder = qr) } },
                        )
                    }
                }
            }
        }

        // Mandatory Engineering Disclaimer Banner
        Surface(
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            shape = MaterialTheme.shapes.medium,
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, MaterialTheme.semantic.warning.copy(alpha = 0.5f), MaterialTheme.shapes.medium),
        ) {
            Row(
                modifier = Modifier.padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Rounded.WarningAmber, null, tint = MaterialTheme.semantic.warning, modifier = Modifier.size(18.dp))
                Text(
                    text = report.engineeringDisclaimer,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

private fun formatClean(v: Double): String =
    if (v % 1.0 == 0.0) v.toInt().toString() else String.format(java.util.Locale.US, "%.1f", v)
