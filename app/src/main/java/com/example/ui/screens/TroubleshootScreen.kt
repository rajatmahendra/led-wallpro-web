package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ElectricBolt
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.engine.TroubleshootingEngine
import com.example.model.DiagnosticNode
import com.example.model.DiagnosticSeverity
import com.example.model.FaultCategory
import com.example.model.MultimeterRailType
import com.example.model.MultimeterResult
import com.example.model.MultimeterStatus
import com.example.ui.components.EngineeringCard
import com.example.ui.components.HeroBannerCard
import com.example.ui.components.SectionHeader
import com.example.ui.components.StatusBadge
import com.example.ui.theme.MonoMetricMedium
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic
import com.example.viewmodel.TroubleshootSessionState

@Composable
fun TroubleshootScreen(
    searchQuery: String,
    session: TroubleshootSessionState,
    selectedMeterRail: MultimeterRailType,
    meterInputText: String,
    meterResult: MultimeterResult,
    onSearchQueryChange: (String) -> Unit,
    onStartFault: (FaultCategory) -> Unit,
    onChooseOption: (String) -> Unit,
    onStepBack: () -> Boolean,
    onCloseDiagnosis: () -> Unit,
    onSelectMeterRail: (MultimeterRailType) -> Unit,
    onMeterInputChange: (String) -> Unit,
    onJumpToRepairGuide: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    // Handle Android back button when inside an interactive fault tree
    BackHandler(enabled = session.activeCategory != null) {
        onStepBack()
    }

    val filteredCategories = remember(searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) TroubleshootingEngine.faultCategories
        else TroubleshootingEngine.faultCategories.filter { cat ->
            cat.title.lowercase().contains(q) ||
                cat.symptomSummary.lowercase().contains(q) ||
                cat.tags.any { it.contains(q) }
        }
    }

    AnimatedContent(
        targetState = session.currentNode,
        label = "diagnostic_tree_transition",
        modifier = modifier.fillMaxSize(),
    ) { activeNode ->
        if (activeNode == null) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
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
                            imageRes = R.drawable.img_troubleshooting_bench,
                            eyebrow = "Interactive Troubleshooting Engine",
                            title = "Root-Cause Diagnostics",
                            subtitle = "Trace flickering, dead modules, color loss, or tripping breakers straight to the core fault.",
                            contentDescription = "Technician probing LED module PCB with multimeter",
                            badgeText = "${TroubleshootingEngine.faultCategories.size} FAULT TREES",
                        )

                        OutlinedTextField(
                            value = searchQuery,
                            onValueChange = onSearchQueryChange,
                            placeholder = { Text("Search flicker, black, pink, MCB, water...") },
                            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                            trailingIcon = {
                                if (searchQuery.isNotEmpty()) {
                                    IconButton(onClick = { onSearchQueryChange("") }) {
                                        Icon(Icons.Rounded.Close, contentDescription = "Clear search")
                                    }
                                }
                            },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth().testTag("troubleshoot_search_input"),
                        )
                    }
                }

                // Fault Category Cards
                items(filteredCategories, key = { it.id }) { cat ->
                    FaultCategoryCard(
                        category = cat,
                        onClick = { onStartFault(cat) },
                        modifier = Modifier.widthIn(max = 720.dp),
                    )
                }

                // Live Multimeter Reading Evaluator
                item {
                    EngineeringCard(
                        modifier = Modifier.widthIn(max = 720.dp),
                        accentBorder = MaterialTheme.semantic.warning.copy(alpha = 0.5f),
                    ) {
                        SectionHeader(
                            icon = Icons.Rounded.Speed,
                            title = "Live Multimeter Evaluator",
                            subtitle = "Enter your measured reading to diagnose the rail",
                            accent = MaterialTheme.semantic.warning,
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            MultimeterRailType.entries.forEach { rail ->
                                FilterChip(
                                    selected = selectedMeterRail == rail,
                                    onClick = { onSelectMeterRail(rail) },
                                    label = { Text(rail.label.substringBefore(" ")) },
                                )
                            }
                        }
                        OutlinedTextField(
                            value = meterInputText,
                            onValueChange = onMeterInputChange,
                            label = { Text("Measured ${selectedMeterRail.label} (V)") },
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                            singleLine = true,
                            textStyle = MonoMetricMedium,
                            modifier = Modifier.fillMaxWidth().testTag("multimeter_input"),
                        )
                        val resultColor = when (meterResult.status) {
                            MultimeterStatus.PASS -> MaterialTheme.semantic.success
                            MultimeterStatus.WARN -> MaterialTheme.semantic.warning
                            MultimeterStatus.FAIL -> MaterialTheme.semantic.danger
                        }
                        val resultBg = when (meterResult.status) {
                            MultimeterStatus.PASS -> MaterialTheme.semantic.successContainer
                            MultimeterStatus.WARN -> MaterialTheme.semantic.warningContainer
                            MultimeterStatus.FAIL -> MaterialTheme.semantic.dangerContainer
                        }
                        Surface(
                            color = resultBg,
                            shape = MaterialTheme.shapes.medium,
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, resultColor.copy(alpha = 0.6f), MaterialTheme.shapes.medium),
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                Row(
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.fillMaxWidth(),
                                ) {
                                    Text(meterResult.headline, style = MaterialTheme.typography.titleSmall, color = resultColor, fontWeight = FontWeight.Bold)
                                    StatusBadge(meterResult.status.label, resultColor, resultBg)
                                }
                                Text(meterResult.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
                                Text("Action: ${meterResult.action}", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                            }
                        }
                    }
                }
            }
        } else {
            // Active Interactive Decision Tree View
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                item {
                    Column(
                        modifier = Modifier.widthIn(max = 720.dp).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            OutlinedButton(
                                onClick = { onStepBack() },
                                modifier = Modifier.testTag("diag_back_button"),
                            ) {
                                Icon(Icons.AutoMirrored.Rounded.ArrowBack, null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(if (session.historyStack.size <= 1) "All Faults" else "Prev Step")
                            }
                            Text(
                                text = "STEP ${session.historyStack.size}",
                                style = MonoMetricSmall,
                                color = MaterialTheme.colorScheme.primary,
                            )
                            IconButton(onClick = onCloseDiagnosis) {
                                Icon(Icons.Rounded.Close, contentDescription = "Exit diagnosis")
                            }
                        }

                        session.activeCategory?.let { cat ->
                            Text(cat.title, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onSurface)
                        }

                        LinearProgressIndicator(
                            progress = {
                                if (activeNode is DiagnosticNode.DiagnosisNode) 1f
                                else (session.historyStack.size * 0.35f).coerceAtMost(0.85f)
                            },
                            color = if (activeNode is DiagnosticNode.DiagnosisNode) MaterialTheme.semantic.success else MaterialTheme.colorScheme.primary,
                            trackColor = MaterialTheme.colorScheme.outlineVariant,
                            modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(50)),
                        )

                        when (activeNode) {
                            is DiagnosticNode.QuestionNode -> {
                                EngineeringCard(accentBorder = MaterialTheme.colorScheme.primary.copy(alpha = 0.6f)) {
                                    Text("INSPECT & SELECT SYMPTOM", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                                    Text(activeNode.prompt, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onSurface)
                                    Surface(
                                        color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                        shape = MaterialTheme.shapes.small,
                                    ) {
                                        Text(
                                            text = "Tip: ${activeNode.inspectHint}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.padding(10.dp),
                                        )
                                    }
                                    Spacer(Modifier.height(4.dp))
                                    activeNode.options.forEachIndexed { idx, opt ->
                                        Surface(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .clip(MaterialTheme.shapes.medium)
                                                .border(1.dp, MaterialTheme.colorScheme.outline, MaterialTheme.shapes.medium)
                                                .clickable { onChooseOption(opt.nextNodeId) }
                                                .testTag("diag_option_$idx"),
                                            shape = MaterialTheme.shapes.medium,
                                            color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                        ) {
                                            Row(
                                                modifier = Modifier.padding(14.dp),
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                            ) {
                                                Box(
                                                    modifier = Modifier
                                                        .size(28.dp)
                                                        .clip(CircleShape)
                                                        .background(MaterialTheme.colorScheme.primaryContainer),
                                                    contentAlignment = Alignment.Center,
                                                ) {
                                                    Text(
                                                        text = ('A' + idx).toString(),
                                                        style = MonoMetricSmall,
                                                        fontWeight = FontWeight.Bold,
                                                        color = MaterialTheme.colorScheme.primary,
                                                    )
                                                }
                                                Column(modifier = Modifier.weight(1f)) {
                                                    Text(opt.label, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurface)
                                                    if (opt.detailHint != null) {
                                                        Text(opt.detailHint, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                    }
                                                }
                                                Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                                            }
                                        }
                                    }
                                }
                            }

                            is DiagnosticNode.DiagnosisNode -> {
                                val sevColor = severityColor(activeNode.severity)
                                val sevBg = severityContainer(activeNode.severity)
                                EngineeringCard(accentBorder = MaterialTheme.semantic.success.copy(alpha = 0.7f)) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically,
                                    ) {
                                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                            Icon(Icons.Rounded.CheckCircle, null, tint = MaterialTheme.semantic.success, modifier = Modifier.size(20.dp))
                                            Text("ROOT CAUSE FOUND", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.semantic.success)
                                        }
                                        StatusBadge("${activeNode.probabilityPct}% MATCH", sevColor, sevBg)
                                    }

                                    Text(activeNode.rootCauseTitle, style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.onSurface)
                                    Text("Faulty Component: ${activeNode.faultyComponent}", style = MonoMetricSmall, color = MaterialTheme.colorScheme.primary)

                                    // Safety Warning Banner
                                    Surface(
                                        color = MaterialTheme.semantic.dangerContainer.copy(alpha = 0.7f),
                                        shape = MaterialTheme.shapes.medium,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .border(1.dp, MaterialTheme.semantic.danger.copy(alpha = 0.6f), MaterialTheme.shapes.medium),
                                    ) {
                                        Row(modifier = Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Icon(Icons.Rounded.WarningAmber, null, tint = MaterialTheme.semantic.danger, modifier = Modifier.size(18.dp))
                                            Text(activeNode.safetyWarning, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.semantic.onDangerContainer)
                                        }
                                    }

                                    // Multimeter Check Target
                                    Surface(
                                        color = MaterialTheme.semantic.warningContainer.copy(alpha = 0.55f),
                                        shape = MaterialTheme.shapes.medium,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .border(1.dp, MaterialTheme.semantic.warning.copy(alpha = 0.5f), MaterialTheme.shapes.medium),
                                    ) {
                                        Row(modifier = Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            Icon(Icons.Rounded.ElectricBolt, null, tint = MaterialTheme.semantic.warning, modifier = Modifier.size(18.dp))
                                            Column {
                                                Text("MULTIMETER CHECK", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.semantic.warning)
                                                Text(activeNode.multimeterCheck, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
                                            }
                                        }
                                    }

                                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                                    Text("STEP-BY-STEP FIX", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                                    activeNode.fixSteps.forEachIndexed { idx, step ->
                                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Top) {
                                            Text("${idx + 1}.", style = MonoMetricSmall, color = MaterialTheme.semantic.success, fontWeight = FontWeight.Bold)
                                            Text(step, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurface)
                                        }
                                    }

                                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                                    Text("Spare Part: ${activeNode.sparePartNeeded}", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.semantic.warning)
                                    Text("Tools: ${activeNode.requiredTools.joinToString(" • ")}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    ) {
                                        if (activeNode.relatedGuideId != null) {
                                            Button(
                                                onClick = { onJumpToRepairGuide(activeNode.relatedGuideId) },
                                                modifier = Modifier.weight(1f).testTag("open_repair_guide_button"),
                                            ) {
                                                Icon(Icons.Rounded.Build, null, modifier = Modifier.size(18.dp))
                                                Spacer(Modifier.width(6.dp))
                                                Text("Open Repair Guide")
                                            }
                                        }
                                        OutlinedButton(
                                            onClick = onCloseDiagnosis,
                                            modifier = if (activeNode.relatedGuideId == null) Modifier.fillMaxWidth() else Modifier,
                                        ) {
                                            Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(18.dp))
                                            Spacer(Modifier.width(6.dp))
                                            Text("New Check")
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun FaultCategoryCard(
    category: FaultCategory,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val sevColor = severityColor(category.severity)
    val sevBg = severityContainer(category.severity)

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.large)
            .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.65f), MaterialTheme.shapes.large)
            .clickable(onClick = onClick)
            .testTag("fault_card_${category.id}"),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surfaceContainer,
        tonalElevation = 1.dp,
    ) {
        Row(
            modifier = Modifier.padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(sevBg)
                    .border(1.dp, sevColor.copy(alpha = 0.5f), RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Icon(Icons.Rounded.ErrorOutline, null, tint = sevColor, modifier = Modifier.size(22.dp))
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(category.title, style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onSurface)
                Text(category.symptomSummary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    StatusBadge(category.severity.label.uppercase(), sevColor, sevBg)
                    Text("${category.commonCausesCount} root causes", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
        }
    }
}

@Composable
private fun severityColor(severity: DiagnosticSeverity) = when (severity) {
    DiagnosticSeverity.LOW -> MaterialTheme.semantic.success
    DiagnosticSeverity.MEDIUM -> MaterialTheme.colorScheme.primary
    DiagnosticSeverity.HIGH -> MaterialTheme.semantic.warning
    DiagnosticSeverity.CRITICAL -> MaterialTheme.semantic.danger
}

@Composable
private fun severityContainer(severity: DiagnosticSeverity) = when (severity) {
    DiagnosticSeverity.LOW -> MaterialTheme.semantic.successContainer
    DiagnosticSeverity.MEDIUM -> MaterialTheme.colorScheme.primaryContainer
    DiagnosticSeverity.HIGH -> MaterialTheme.semantic.warningContainer
    DiagnosticSeverity.CRITICAL -> MaterialTheme.semantic.dangerContainer
}
