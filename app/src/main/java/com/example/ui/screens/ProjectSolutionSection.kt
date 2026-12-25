package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.Cable
import androidx.compose.material.icons.rounded.CloudDone
import androidx.compose.material.icons.rounded.DeveloperBoard
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Router
import androidx.compose.material.icons.rounded.SettingsInputComponent
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.model.BomLineItem
import com.example.model.ControllerBrand
import com.example.model.WallEngineeringReport
import com.example.ui.components.EngineeringCard
import com.example.ui.components.SectionHeader
import com.example.ui.components.SegmentedOptionRow
import com.example.ui.components.SpecRow
import com.example.ui.components.StatusBadge
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic
import java.util.Locale

@Composable
fun ProjectSolutionBomCard(
    report: WallEngineeringReport,
    onSelectControllerBrand: (ControllerBrand) -> Unit,
    modifier: Modifier = Modifier,
) {
    val ps = report.projectSolution
    val ctrlTitle = "${if (ps.controllerQty > 1) "${ps.controllerQty}× " else ""}${ps.controller.brand} ${ps.controller.model}"
    val usedPxM = String.format(Locale.US, "%.2f", report.totalPixels / 1_000_000.0)
    val maxPxM = String.format(Locale.US, "%.2f", ps.controller.maxPixelsTotal / 1_000_000.0)

    EngineeringCard(
        modifier = modifier.testTag("project_solution_bom_card"),
        accentBorder = MaterialTheme.colorScheme.primary.copy(alpha = 0.55f),
    ) {
        SectionHeader(
            icon = Icons.Rounded.DeveloperBoard,
            title = "Project Solution & BOM Details",
            subtitle = "Controller, receiving cards, cabling & software stack",
            trailing = {
                StatusBadge(
                    text = ps.brand.label.uppercase(),
                    color = if (ps.exceedsSingleController) MaterialTheme.semantic.warning else MaterialTheme.semantic.success,
                    containerColor = if (ps.exceedsSingleController) {
                        MaterialTheme.semantic.warning.copy(alpha = 0.14f)
                    } else {
                        MaterialTheme.semantic.success.copy(alpha = 0.14f)
                    },
                )
            },
        )

        SegmentedOptionRow(
            options = ControllerBrand.entries,
            selected = ps.brand,
            labelProvider = { it.label },
            onSelect = onSelectControllerBrand,
        )

        // 1. Controller Recommendation Box
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MaterialTheme.shapes.medium)
                .background(MaterialTheme.colorScheme.surfaceContainerLowest)
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.medium)
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(Icons.Rounded.Router, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                Text(
                    text = "CONTROLLER RECOMMENDATION",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold,
                )
            }
            Text(
                text = ctrlTitle,
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.ExtraBold,
            )
            Text(
                text = "${ps.controller.role} • ${ps.controller.ethernetPorts} ports" +
                    (ps.altController?.let { " • Alt: ${it.model}" } ?: ""),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Load: $usedPxM M / $maxPxM M px${if (ps.controllerQty > 1) " ×${ps.controllerQty}" else ""}",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                    text = "${ps.controllerUtilPct}%",
                    style = MonoMetricSmall,
                    color = if (ps.controllerUtilPct > 90) MaterialTheme.semantic.warning else MaterialTheme.semantic.success,
                )
            }
            LinearProgressIndicator(
                progress = { (ps.controllerUtilPct / 100f).coerceIn(0f, 1f) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(RoundedCornerShape(99.dp)),
                color = if (ps.controllerUtilPct > 90) MaterialTheme.semantic.warning else MaterialTheme.semantic.success,
                trackColor = MaterialTheme.colorScheme.surfaceContainerHighest,
            )
            Text(
                text = "Inputs: ${ps.controller.inputPorts}",
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        // 2. Receiving Cards Box
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(MaterialTheme.shapes.medium)
                .background(MaterialTheme.colorScheme.surfaceContainerLowest)
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.medium)
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(Icons.Rounded.Memory, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                Text(
                    text = "RECEIVING CARDS",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold,
                )
            }
            Text(
                text = "${ps.receivingCardCount}× ${ps.receivingCard.brand} ${ps.receivingCard.model}",
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.ExtraBold,
            )
            SpecRow("Per-Card Capacity", ps.receivingCard.capacityLabel)
            SpecRow("Wiring Groups", "${ps.rxColsGroups}W × ${ps.rxRowsGroups}H (${ps.rxByCapacity} min)")
            SpecRow("HUB75E Port Limit", "${ps.rxByHubPorts} min (${report.totalModules} mods)")
            SpecRow("Calculation Basis", ps.rxBasisNote, useMono = false)
        }

        // 3. Accessories & Cabling BOM Cards (2-column grid)
        Text(
            text = "ACCESSORIES & CABLING BOM",
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            fontWeight = FontWeight.Bold,
        )
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            ps.bomItems.chunked(2).forEach { pair ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    pair.forEach { item ->
                        BomAccessoryTile(
                            item = item,
                            modifier = Modifier.weight(1f),
                        )
                    }
                    if (pair.size == 1) {
                        Box(modifier = Modifier.weight(1f))
                    }
                }
            }
        }

        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

        // 4. Software Stack Badges
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = Icons.Rounded.CloudDone,
                contentDescription = "Compatible software stack",
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(18.dp),
            )
            ps.softwareStack.forEach { sw ->
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f),
                    modifier = Modifier.border(
                        width = 1.dp,
                        color = MaterialTheme.colorScheme.primary.copy(alpha = 0.4f),
                        shape = RoundedCornerShape(999.dp),
                    ),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = sw.name,
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                        )
                        Text(
                            text = sw.role,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun BomAccessoryTile(
    item: BomLineItem,
    modifier: Modifier = Modifier,
) {
    val icon: ImageVector = when (item.key) {
        "long_eth" -> Icons.Rounded.Cable
        "short_eth" -> Icons.Rounded.Link
        "frc" -> Icons.Rounded.SettingsInputComponent
        "magnets" -> Icons.Rounded.PushPin
        else -> Icons.Rounded.Bolt
    }
    Row(
        modifier = modifier
            .clip(MaterialTheme.shapes.medium)
            .background(MaterialTheme.colorScheme.surfaceContainerLowest)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.medium)
            .padding(10.dp),
        horizontalArrangement = Arrangement.spacedBy(9.dp),
        verticalAlignment = Alignment.Top,
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(MaterialTheme.colorScheme.primaryContainer),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = item.label,
                tint = MaterialTheme.colorScheme.onPrimaryContainer,
                modifier = Modifier.size(18.dp),
            )
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(
                text = "${item.quantity} pcs",
                style = MonoMetricSmall,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.ExtraBold,
            )
            Text(
                text = item.label,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = item.note,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}
