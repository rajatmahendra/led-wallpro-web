package com.example.ui.screens

import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Handyman
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Verified
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Checkbox
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.engine.MaintenanceEngine
import com.example.model.GuidePhase
import com.example.model.GuideTrack
import com.example.model.RepairProcedure
import com.example.ui.components.EngineeringCard
import com.example.ui.components.HeroBannerCard
import com.example.ui.components.SectionHeader
import com.example.ui.components.SegmentedOptionRow
import com.example.ui.components.StatusBadge
import com.example.ui.components.WiringArchitectureCanvas
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic

@Composable
fun MaintenanceScreen(
    activeTrack: GuideTrack,
    selectedRepairId: String?,
    checkedIds: Set<String>,
    onSelectTrack: (GuideTrack) -> Unit,
    onOpenRepair: (String?) -> Unit,
    onToggleCheck: (String) -> Unit,
    onResetPrefix: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    BackHandler(enabled = selectedRepairId != null) {
        onOpenRepair(null)
    }

    var pmOutdoorMode by remember { mutableStateOf(true) }

    val selectedRepair = remember(selectedRepairId) {
        selectedRepairId?.let { MaintenanceEngine.getRepairById(it) }
    }

    if (selectedRepair != null) {
        RepairDetailView(
            procedure = selectedRepair,
            checkedIds = checkedIds,
            onBack = { onOpenRepair(null) },
            onToggleCheck = onToggleCheck,
            modifier = modifier,
        )
        return
    }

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
                    imageRes = R.drawable.img_cabinet_cutaway,
                    eyebrow = "Install, Repair & PM Engine",
                    title = "All-in-One Field Guide",
                    subtitle = "Indoor & outdoor installation, component repairs, wiring diagrams & preventive maintenance.",
                    contentDescription = "Cutaway technical illustration of an outdoor LED video wall cabinet",
                    badgeText = "OFFLINE READY",
                )

                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    GuideTrack.entries.forEach { track ->
                        FilterChip(
                            selected = activeTrack == track,
                            onClick = { onSelectTrack(track) },
                            label = { Text(track.label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primary,
                                selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                            ),
                        )
                    }
                }
            }
        }

        when (activeTrack) {
            GuideTrack.INDOOR_INSTALL, GuideTrack.OUTDOOR_INSTALL -> {
                val isOutdoor = activeTrack == GuideTrack.OUTDOOR_INSTALL
                val phases = MaintenanceEngine.getPhases(isOutdoor)
                val allStepIds = phases.flatMap { it.steps.map { s -> s.id } }
                val completedCount = allStepIds.count { checkedIds.contains(it) }
                val prefix = if (isOutdoor) "out_p" else "in_p"

                item {
                    EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (isOutdoor) "Outdoor IP65 Installation Protocol" else "Indoor Fine-Pitch Installation Protocol",
                                    style = MaterialTheme.typography.titleMedium,
                                )
                                Text(
                                    text = "$completedCount / ${allStepIds.size} steps checked off",
                                    style = MonoMetricSmall,
                                    color = MaterialTheme.semantic.success,
                                )
                            }
                            if (completedCount > 0) {
                                TextButton(onClick = { onResetPrefix(prefix) }) {
                                    Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(16.dp))
                                    Spacer(Modifier.width(4.dp))
                                    Text("Reset")
                                }
                            }
                        }
                        LinearProgressIndicator(
                            progress = { if (allStepIds.isEmpty()) 0f else completedCount.toFloat() / allStepIds.size },
                            color = MaterialTheme.semantic.success,
                            trackColor = MaterialTheme.colorScheme.outlineVariant,
                            modifier = Modifier.fillMaxWidth().height(7.dp).clip(RoundedCornerShape(50)),
                        )
                    }
                }

                item {
                    WiringArchitectureCanvas(modifier = Modifier.widthIn(max = 720.dp))
                }

                items(phases, key = { it.id }) { phase ->
                    InstallPhaseCard(
                        phase = phase,
                        checkedIds = checkedIds,
                        onToggleCheck = onToggleCheck,
                        modifier = Modifier.widthIn(max = 720.dp),
                    )
                }
            }

            GuideTrack.REPAIR_LAB -> {
                items(MaintenanceEngine.repairProcedures, key = { it.id }) { proc ->
                    Surface(
                        modifier = Modifier
                            .widthIn(max = 720.dp)
                            .fillMaxWidth()
                            .clip(MaterialTheme.shapes.large)
                            .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.65f), MaterialTheme.shapes.large)
                            .clickable { onOpenRepair(proc.id) }
                            .testTag("repair_card_${proc.id}"),
                        shape = MaterialTheme.shapes.large,
                        color = MaterialTheme.colorScheme.surfaceContainer,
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
                                    .background(MaterialTheme.colorScheme.primaryContainer)
                                    .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f), RoundedCornerShape(12.dp)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(Icons.Rounded.Build, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(22.dp))
                            }
                            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                Text(proc.title, style = MaterialTheme.typography.titleMedium)
                                Text(proc.appliesTo, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    StatusBadge(
                                        text = proc.difficulty.uppercase(),
                                        color = when (proc.difficulty) {
                                            "Easy" -> MaterialTheme.semantic.success
                                            "Moderate" -> MaterialTheme.semantic.warning
                                            else -> MaterialTheme.semantic.danger
                                        },
                                        containerColor = when (proc.difficulty) {
                                            "Easy" -> MaterialTheme.semantic.successContainer
                                            "Moderate" -> MaterialTheme.semantic.warningContainer
                                            else -> MaterialTheme.semantic.dangerContainer
                                        },
                                    )
                                    Text("~${proc.estMinutes} min • ${proc.steps.size} steps", style = MonoMetricSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                            Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                        }
                    }
                }
            }

            GuideTrack.PREVENTIVE_PM -> {
                item {
                    Column(
                        modifier = Modifier.widthIn(max = 720.dp).fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        SegmentedOptionRow(
                            options = listOf("Outdoor IP65", "Indoor Wall"),
                            selected = if (pmOutdoorMode) "Outdoor IP65" else "Indoor Wall",
                            labelProvider = { it },
                            onSelect = { pmOutdoorMode = it == "Outdoor IP65" },
                        )
                    }
                }
                val grouped = MaintenanceEngine.filterPmTasks(isOutdoor = pmOutdoorMode, isCoastalOrDusty = true)
                grouped.forEach { (freq, tasks) ->
                    item(key = "pm_${freq.name}") {
                        EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                            SectionHeader(
                                icon = Icons.Rounded.CalendarMonth,
                                title = "${freq.label} Maintenance",
                                subtitle = "${tasks.count { checkedIds.contains(it.id) }} / ${tasks.size} completed",
                                accent = MaterialTheme.semantic.warning,
                            )
                            tasks.forEach { task ->
                                val isDone = checkedIds.contains(task.id)
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(MaterialTheme.shapes.small)
                                        .clickable { onToggleCheck(task.id) }
                                        .padding(vertical = 4.dp),
                                    verticalAlignment = Alignment.Top,
                                ) {
                                    Checkbox(
                                        checked = isDone,
                                        onCheckedChange = { onToggleCheck(task.id) },
                                    )
                                    Column(modifier = Modifier.weight(1f).padding(top = 10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                            Text(task.title, style = MaterialTheme.typography.titleSmall, color = if (isDone) MaterialTheme.semantic.success else MaterialTheme.colorScheme.onSurface)
                                            if (task.outdoorOnly) {
                                                StatusBadge("OUTDOOR", MaterialTheme.semantic.warning, MaterialTheme.semantic.warningContainer)
                                            }
                                        }
                                        Text(task.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                }
                            }
                        }
                    }
                }
            }

            GuideTrack.TOOLKIT -> {
                val toolkit = MaintenanceEngine.toolkitItems
                val groupedTools = toolkit.groupBy { it.category }
                groupedTools.forEach { (category, itemsList) ->
                    item(key = "tk_$category") {
                        EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                            SectionHeader(
                                icon = Icons.Rounded.Handyman,
                                title = category,
                                subtitle = "${itemsList.count { checkedIds.contains(it.id) }} / ${itemsList.size} packed",
                            )
                            itemsList.forEach { tool ->
                                val packed = checkedIds.contains(tool.id)
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(MaterialTheme.shapes.small)
                                        .clickable { onToggleCheck(tool.id) }
                                        .padding(vertical = 2.dp),
                                    verticalAlignment = Alignment.Top,
                                ) {
                                    Checkbox(checked = packed, onCheckedChange = { onToggleCheck(tool.id) })
                                    Column(modifier = Modifier.weight(1f).padding(top = 10.dp)) {
                                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                            Text(tool.name, style = MaterialTheme.typography.titleSmall, color = if (packed) MaterialTheme.semantic.success else MaterialTheme.colorScheme.onSurface)
                                            if (tool.essential) {
                                                StatusBadge("MUST", MaterialTheme.colorScheme.primary, MaterialTheme.colorScheme.primaryContainer)
                                            }
                                        }
                                        Text(tool.specNote, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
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
private fun InstallPhaseCard(
    phase: GuidePhase,
    checkedIds: Set<String>,
    onToggleCheck: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var expanded by remember(phase.id) { mutableStateOf(phase.phaseNumber <= 2) }
    val doneCount = phase.steps.count { checkedIds.contains(it.id) }
    val allDone = doneCount == phase.steps.size

    EngineeringCard(
        modifier = modifier,
        accentBorder = if (allDone) MaterialTheme.semantic.success.copy(alpha = 0.6f) else null,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { expanded = !expanded }
                .padding(vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(36.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(if (allDone) MaterialTheme.semantic.successContainer else MaterialTheme.colorScheme.primaryContainer)
                    .border(
                        1.dp,
                        (if (allDone) MaterialTheme.semantic.success else MaterialTheme.colorScheme.primary).copy(alpha = 0.5f),
                        RoundedCornerShape(10.dp),
                    ),
                contentAlignment = Alignment.Center,
            ) {
                if (allDone) {
                    Icon(Icons.Rounded.CheckCircle, null, tint = MaterialTheme.semantic.success, modifier = Modifier.size(20.dp))
                } else {
                    Text("${phase.phaseNumber}", style = MonoMetricSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                }
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(phase.title, style = MaterialTheme.typography.titleMedium)
                Text("${phase.durationLabel} • $doneCount/${phase.steps.size} done", style = MonoMetricSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Icon(
                imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                contentDescription = if (expanded) "Collapse phase" else "Expand phase",
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        AnimatedVisibility(visible = expanded) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (phase.safetyNote != null) {
                    Surface(
                        color = MaterialTheme.semantic.warningContainer.copy(alpha = 0.55f),
                        shape = MaterialTheme.shapes.small,
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Row(modifier = Modifier.padding(10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.WarningAmber, null, tint = MaterialTheme.semantic.warning, modifier = Modifier.size(16.dp))
                            Text(phase.safetyNote, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
                        }
                    }
                }
                Text("Tools: ${phase.tools.joinToString(" • ")}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                phase.steps.forEach { step ->
                    val checked = checkedIds.contains(step.id)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(MaterialTheme.shapes.small)
                            .clickable { onToggleCheck(step.id) }
                            .padding(vertical = 2.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Checkbox(checked = checked, onCheckedChange = { onToggleCheck(step.id) })
                        Column(modifier = Modifier.weight(1f).padding(top = 10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(step.title, style = MaterialTheme.typography.titleSmall, color = if (checked) MaterialTheme.semantic.success else MaterialTheme.colorScheme.onSurface, modifier = Modifier.weight(1f))
                                if (step.specValue != null) {
                                    Text(step.specValue, style = MonoMetricSmall, color = MaterialTheme.semantic.warning)
                                }
                            }
                            Text(step.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            if (step.criticalTip != null) {
                                Text("Pro Tip: ${step.criticalTip}", style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun RepairDetailView(
    procedure: RepairProcedure,
    checkedIds: Set<String>,
    onBack: () -> Unit,
    onToggleCheck: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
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
                OutlinedButton(onClick = onBack, modifier = Modifier.testTag("repair_back_button")) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("All Repair Guides")
                }

                EngineeringCard(accentBorder = MaterialTheme.colorScheme.primary.copy(alpha = 0.5f)) {
                    Text(procedure.title, style = MaterialTheme.typography.headlineSmall)
                    Text("${procedure.appliesTo} • ${procedure.difficulty} • ~${procedure.estMinutes} min", style = MonoMetricSmall, color = MaterialTheme.colorScheme.primary)
                    Surface(
                        color = MaterialTheme.semantic.dangerContainer.copy(alpha = 0.65f),
                        shape = MaterialTheme.shapes.small,
                        modifier = Modifier.fillMaxWidth().border(1.dp, MaterialTheme.semantic.danger.copy(alpha = 0.55f), MaterialTheme.shapes.small),
                    ) {
                        Row(modifier = Modifier.padding(10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.WarningAmber, null, tint = MaterialTheme.semantic.danger, modifier = Modifier.size(18.dp))
                            Text(procedure.safetyWarning, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.semantic.onDangerContainer)
                        }
                    }
                    Text("Tools: ${procedure.tools.joinToString(" • ")}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text("Spares: ${procedure.spareParts.joinToString(" • ")}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.semantic.warning)
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    procedure.steps.forEachIndexed { idx, step ->
                        val isDone = checkedIds.contains(step.id)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(MaterialTheme.shapes.small)
                                .clickable { onToggleCheck(step.id) }
                                .padding(vertical = 2.dp),
                            verticalAlignment = Alignment.Top,
                        ) {
                            Checkbox(checked = isDone, onCheckedChange = { onToggleCheck(step.id) })
                            Column(modifier = Modifier.weight(1f).padding(top = 10.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text("${idx + 1}. ${step.title}", style = MaterialTheme.typography.titleSmall, color = if (isDone) MaterialTheme.semantic.success else MaterialTheme.colorScheme.onSurface)
                                Text(step.detail, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                if (step.specValue != null) {
                                    Text(step.specValue, style = MonoMetricSmall, color = MaterialTheme.semantic.warning)
                                }
                            }
                        }
                    }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Top) {
                        Icon(Icons.Rounded.Verified, null, tint = MaterialTheme.semantic.success, modifier = Modifier.size(20.dp))
                        Column {
                            Text("FINAL VERIFICATION TEST", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.semantic.success)
                            Text(procedure.verificationTest, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurface)
                        }
                    }
                }
                Spacer(Modifier.height(8.dp))
            }
        }
    }
}
