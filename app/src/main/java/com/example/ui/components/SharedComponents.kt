package com.example.ui.components

import androidx.annotation.DrawableRes
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.model.WallEngineeringReport
import com.example.ui.theme.MonoMetricMedium
import com.example.ui.theme.MonoMetricSmall
import com.example.ui.theme.semantic

@Composable
fun HeroBannerCard(
    @DrawableRes imageRes: Int,
    eyebrow: String,
    title: String,
    subtitle: String,
    contentDescription: String,
    modifier: Modifier = Modifier,
    badgeText: String? = null,
    aspectRatio: Float = 16f / 7.8f,
) {
    val previewPainter = if (LocalInspectionMode.current) painterResource(imageRes) else null

    Box(
        modifier = modifier
            .fillMaxWidth()
            .aspectRatio(aspectRatio)
            .clip(MaterialTheme.shapes.large)
            .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f), MaterialTheme.shapes.large),
    ) {
        AsyncImage(
            model = imageRes,
            contentDescription = contentDescription,
            placeholder = previewPainter,
            error = previewPainter,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize(),
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0xFF070A0F).copy(alpha = 0.25f),
                            Color(0xFF070A0F).copy(alpha = 0.72f),
                            Color(0xFF070A0F).copy(alpha = 0.94f),
                        ),
                    ),
                ),
        )
        if (badgeText != null) {
            Surface(
                color = MaterialTheme.colorScheme.primary.copy(alpha = 0.20f),
                shape = RoundedCornerShape(50),
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(12.dp)
                    .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.65f), RoundedCornerShape(50)),
            ) {
                Text(
                    text = badgeText,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                )
            }
        }
        Column(
            modifier = Modifier
                .align(Alignment.BottomStart)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(2.dp),
        ) {
            Text(
                text = eyebrow.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.primary,
                letterSpacing = MaterialTheme.typography.labelSmall.letterSpacing,
            )
            Text(
                text = title,
                style = MaterialTheme.typography.headlineMedium,
                color = Color.White,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = Color(0xFFCBD5E1),
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
fun SectionHeader(
    icon: ImageVector,
    title: String,
    subtitle: String? = null,
    accent: Color = MaterialTheme.colorScheme.primary,
    modifier: Modifier = Modifier,
    trailing: @Composable (() -> Unit)? = null,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier
                .size(34.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(accent.copy(alpha = 0.14f))
                .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(10.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accent,
                modifier = Modifier.size(18.dp),
            )
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleLarge,
                color = MaterialTheme.colorScheme.onSurface,
            )
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        if (trailing != null) trailing()
    }
}

@Composable
fun EngineeringCard(
    modifier: Modifier = Modifier,
    accentBorder: Color? = null,
    content: @Composable () -> Unit,
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .border(
                width = 1.dp,
                color = accentBorder ?: MaterialTheme.colorScheme.outline.copy(alpha = 0.7f),
                shape = MaterialTheme.shapes.large,
            ),
        shape = MaterialTheme.shapes.large,
        color = MaterialTheme.colorScheme.surfaceContainer,
        tonalElevation = 2.dp,
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            content()
        }
    }
}

@Composable
fun SpecRow(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    valueColor: Color = MaterialTheme.colorScheme.onSurface,
    useMono: Boolean = true,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top,
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier
                .weight(0.46f)
                .padding(end = 8.dp),
        )
        Text(
            text = value,
            style = if (useMono) MonoMetricSmall else MaterialTheme.typography.titleSmall,
            color = valueColor,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.weight(0.54f),
            textAlign = androidx.compose.ui.text.style.TextAlign.End,
        )
    }
}

@Composable
fun MetricTile(
    label: String,
    value: String,
    unitNote: String? = null,
    accent: Color = MaterialTheme.colorScheme.primary,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier
            .border(1.dp, accent.copy(alpha = 0.3f), MaterialTheme.shapes.medium),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainerHigh,
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(3.dp),
        ) {
            Text(
                text = label.uppercase(),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = value,
                style = MonoMetricMedium,
                color = accent,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (unitNote != null) {
                Text(
                    text = unitNote,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun StatusBadge(
    text: String,
    color: Color,
    containerColor: Color,
    modifier: Modifier = Modifier,
) {
    Surface(
        modifier = modifier.border(1.dp, color.copy(alpha = 0.45f), RoundedCornerShape(50)),
        shape = RoundedCornerShape(50),
        color = containerColor,
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelSmall,
            color = color,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
            maxLines = 1,
        )
    }
}

@Composable
fun <T> SegmentedOptionRow(
    options: List<T>,
    selected: T,
    labelProvider: (T) -> String,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(MaterialTheme.colorScheme.surfaceContainerHigh)
            .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.6f), RoundedCornerShape(14.dp))
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        options.forEach { option ->
            val isSelected = option == selected
            Box(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 44.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(
                        if (isSelected) MaterialTheme.colorScheme.primary
                        else Color.Transparent,
                    )
                    .clickable { onSelect(option) }
                    .padding(horizontal = 6.dp, vertical = 8.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = labelProvider(option),
                    style = MaterialTheme.typography.labelLarge,
                    color = if (isSelected) MaterialTheme.colorScheme.onPrimary
                    else MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
fun CabinetGridSchematic(
    report: WallEngineeringReport,
    modifier: Modifier = Modifier,
) {
    val primaryColor = MaterialTheme.colorScheme.primary
    val amberColor = MaterialTheme.semantic.warning
    val outlineColor = MaterialTheme.colorScheme.outline
    val bgColor = MaterialTheme.colorScheme.surfaceContainerLowest

    val isMagnetic = report.cabinet.isMagneticFrame
    val gridCols = (if (isMagnetic) report.modulesCols else report.cabinet.cabinetCols).coerceAtLeast(1)
    val gridRows = (if (isMagnetic) report.modulesRows else report.cabinet.cabinetRows).coerceAtLeast(1)
    val totalW = report.exactWidthMm.toFloat().coerceAtLeast(1f)
    val totalH = report.exactHeightMm.toFloat().coerceAtLeast(1f)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.medium)
            .background(bgColor)
            .border(1.dp, outlineColor.copy(alpha = 0.65f), MaterialTheme.shapes.medium)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = if (isMagnetic) "MAGNETIC MS FRAME MODULE MATRIX" else "CABINET MATRIX & DATA SERPENTINE",
                style = MaterialTheme.typography.labelSmall,
                color = primaryColor,
            )
            Text(
                text = if (isMagnetic) {
                    "${report.modulesCols}×${report.modulesRows} = ${report.totalModules} mods (0 cabs)"
                } else {
                    "${report.cabinet.cabinetCols}×${report.cabinet.cabinetRows} cabs (${report.modulesCols}×${report.modulesRows} mods)"
                },
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(148.dp),
        ) {
            val pad = 16f
            val availW = size.width - pad * 2
            val availH = size.height - pad * 2
            val wallAspect = totalW / totalH
            val drawW: Float
            val drawH: Float
            if (wallAspect > availW / availH) {
                drawW = availW
                drawH = (availW / wallAspect).coerceAtLeast(48f)
            } else {
                drawH = availH
                drawW = (availH * wallAspect).coerceAtLeast(64f)
            }
            val startX = (size.width - drawW) / 2f
            val startY = (size.height - drawH) / 2f

            // Outer frame glow
            drawRoundRect(
                color = amberColor.copy(alpha = 0.25f),
                topLeft = Offset(startX - 5f, startY - 5f),
                size = Size(drawW + 10f, drawH + 10f),
                cornerRadius = CornerRadius(8f, 8f),
                style = Stroke(width = 2.5f),
            )

            val cellW = drawW / gridCols
            val cellH = drawH / gridRows
            val minCell = minOf(cellW, cellH)
            val gap = (minCell * 0.08f).coerceIn(0f, 1.5f)
            val lineW = (minCell * 0.11f).coerceIn(0.4f, 1.2f)

            // Draw exact cells (modules for magnetic MS frame, cabinets otherwise)
            if (isMagnetic && gridCols * gridRows > 200) {
                drawRect(
                    color = primaryColor.copy(alpha = 0.11f),
                    topLeft = Offset(startX, startY),
                    size = Size(drawW, drawH),
                )
                for (c in 0..gridCols) {
                    val lx = startX + c * cellW
                    drawLine(primaryColor.copy(alpha = 0.52f), Offset(lx, startY), Offset(lx, startY + drawH), strokeWidth = lineW)
                }
                for (r in 0..gridRows) {
                    val ly = startY + r * cellH
                    drawLine(primaryColor.copy(alpha = 0.52f), Offset(startX, ly), Offset(startX + drawW, ly), strokeWidth = lineW)
                }
            } else {
                for (r in 0 until gridRows) {
                    for (c in 0 until gridCols) {
                        val x = startX + c * cellW
                        val y = startY + r * cellH
                        val modBand = (c + r) % 2 == 0
                        drawRect(
                            color = if (modBand) primaryColor.copy(alpha = 0.14f) else primaryColor.copy(alpha = 0.08f),
                            topLeft = Offset(x + gap, y + gap),
                            size = Size((cellW - gap * 2f).coerceAtLeast(1f), (cellH - gap * 2f).coerceAtLeast(1f)),
                        )
                        drawRect(
                            color = primaryColor.copy(alpha = 0.55f),
                            topLeft = Offset(x + gap, y + gap),
                            size = Size((cellW - gap * 2f).coerceAtLeast(1f), (cellH - gap * 2f).coerceAtLeast(1f)),
                            style = Stroke(width = lineW),
                        )
                    }
                }
            }

            // Draw Cat6 serpentine data flow path (grouped into manageable lanes for dense magnetic arrays)
            val routeCols = gridCols.coerceAtMost(12)
            val routeRows = gridRows.coerceAtMost(10)
            val routeCellW = drawW / routeCols
            val routeCellH = drawH / routeRows
            val path = Path()
            var first = true
            for (r in routeRows - 1 downTo 0) {
                val leftToRight = (routeRows - 1 - r) % 2 == 0
                val colsRange = if (leftToRight) (0 until routeCols) else (routeCols - 1 downTo 0)
                for (c in colsRange) {
                    val cx = startX + c * routeCellW + routeCellW / 2f
                    val cy = startY + r * routeCellH + routeCellH / 2f
                    if (first) {
                        path.moveTo(cx, cy)
                        first = false
                    } else {
                        path.lineTo(cx, cy)
                    }
                }
            }
            drawPath(
                path = path,
                color = amberColor.copy(alpha = if (isMagnetic && gridCols * gridRows > 200) 0.72f else 1f),
                style = Stroke(width = if (isMagnetic && gridCols * gridRows > 200) 1.8f else 2.6f, cap = StrokeCap.Round),
            )
            // Start dot (Sending card Port 1)
            val entryX = startX + routeCellW / 2f
            val entryY = startY + (routeRows - 1) * routeCellH + routeCellH / 2f
            drawCircle(color = amberColor, radius = 5.5f, center = Offset(entryX, entryY))
            drawCircle(color = Color.White, radius = 2.2f, center = Offset(entryX, entryY))
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(modifier = Modifier.size(8.dp).clip(CircleShape).background(amberColor))
                Text(
                    text = "Cat6 Port Path (${report.wiring.ethernetPortsPrimary} port${if (report.wiring.ethernetPortsPrimary > 1) "s" else ""})",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Text(
                text = String.format(java.util.Locale.US, "%.2f ft × %.2f ft", report.exactWidthFeet, report.exactHeightFeet),
                style = MaterialTheme.typography.labelSmall,
                color = primaryColor,
            )
        }
    }
}

@Composable
fun PixelPitchVisualizerCanvas(
    pitchMm: Double,
    modifier: Modifier = Modifier,
) {
    val bgColor = MaterialTheme.colorScheme.surfaceContainerLowest
    val cyanColor = MaterialTheme.colorScheme.primary
    val greenColor = MaterialTheme.semantic.success
    val redColor = MaterialTheme.semantic.danger
    val outlineColor = MaterialTheme.colorScheme.outline

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.medium)
            .background(bgColor)
            .border(1.dp, outlineColor.copy(alpha = 0.6f), MaterialTheme.shapes.medium)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(
            text = "RELATIVE DIODE DENSITY (P${pitchMm} MM)",
            style = MaterialTheme.typography.labelSmall,
            color = cyanColor,
        )
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(92.dp),
        ) {
            // Scale dot spacing proportionally to pitchMm across a simulated window
            val spacing = (pitchMm.toFloat() * 4.4f).coerceIn(10f, 44f)
            val radius = (spacing * 0.28f).coerceIn(2.2f, 8.5f)
            val cols = (size.width / spacing).toInt().coerceAtLeast(3)
            val rows = (size.height / spacing).toInt().coerceAtLeast(2)
            val offX = (size.width - (cols - 1) * spacing) / 2f
            val offY = (size.height - (rows - 1) * spacing) / 2f

            for (r in 0 until rows) {
                for (c in 0 until cols) {
                    val cx = offX + c * spacing
                    val cy = offY + r * spacing
                    // Outer dark SMD mask ring
                    drawCircle(
                        color = Color(0xFF1F2937),
                        radius = radius * 1.25f,
                        center = Offset(cx, cy),
                    )
                    // Sub-pixel micro dots R, G, B
                    val subR = (radius * 0.42f).coerceAtLeast(1.1f)
                    drawCircle(color = redColor, radius = subR, center = Offset(cx - subR * 1.1f, cy - subR * 0.5f))
                    drawCircle(color = greenColor, radius = subR, center = Offset(cx + subR * 1.1f, cy - subR * 0.5f))
                    drawCircle(color = cyanColor, radius = subR, center = Offset(cx, cy + subR * 0.95f))
                }
            }
        }
        Text(
            text = "Tighter pitch = higher pixel density per m² & closer viewing distance",
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@Composable
fun WiringArchitectureCanvas(
    modifier: Modifier = Modifier,
) {
    val bgColor = MaterialTheme.colorScheme.surfaceContainerLowest
    val cyan = MaterialTheme.colorScheme.primary
    val amber = MaterialTheme.semantic.warning
    val green = MaterialTheme.semantic.success
    val border = MaterialTheme.colorScheme.outline

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(MaterialTheme.shapes.medium)
            .background(bgColor)
            .border(1.dp, border.copy(alpha = 0.65f), MaterialTheme.shapes.medium)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            text = "SIGNAL & POWER ARCHITECTURE BLOCK DIAGRAM",
            style = MaterialTheme.typography.labelSmall,
            color = cyan,
        )
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(150.dp),
        ) {
            val w = size.width
            val h = size.height
            val boxH = h * 0.28f
            val topY = h * 0.10f
            val botY = h * 0.60f

            fun drawNode(x: Float, y: Float, bw: Float, color: Color) {
                drawRoundRect(
                    color = color.copy(alpha = 0.14f),
                    topLeft = Offset(x, y),
                    size = Size(bw, boxH),
                    cornerRadius = CornerRadius(10f, 10f),
                )
                drawRoundRect(
                    color = color,
                    topLeft = Offset(x, y),
                    size = Size(bw, boxH),
                    cornerRadius = CornerRadius(10f, 10f),
                    style = Stroke(width = 2f),
                )
            }

            // Signal Row (Top): Source -> Processor -> RX Card -> Modules
            val bw = w * 0.21f
            val gap = (w - bw * 4) / 5f
            val sx1 = gap
            val sx2 = gap * 2 + bw
            val sx3 = gap * 3 + bw * 2
            val sx4 = gap * 4 + bw * 3

            drawNode(sx1, topY, bw, cyan)
            drawNode(sx2, topY, bw, cyan)
            drawNode(sx3, topY, bw, green)
            drawNode(sx4, topY, bw, green)

            // Signal connectors
            listOf(sx1 + bw to sx2, sx2 + bw to sx3, sx3 + bw to sx4).forEach { (a, b) ->
                drawLine(cyan, Offset(a, topY + boxH / 2), Offset(b, topY + boxH / 2), strokeWidth = 3f)
            }

            // Power Row (Bottom): Mains DB -> RCCB/SPD -> SMPS 5V -> Modules
            drawNode(sx1, botY, bw, amber)
            drawNode(sx2, botY, bw, amber)
            drawNode(sx3, botY, bw, amber)
            drawNode(sx4, botY, bw, green)

            listOf(sx1 + bw to sx2, sx2 + bw to sx3, sx3 + bw to sx4).forEach { (a, b) ->
                drawLine(amber, Offset(a, botY + boxH / 2), Offset(b, botY + boxH / 2), strokeWidth = 3f)
            }

            // Vertical earth / ground tie
            drawLine(
                color = green.copy(alpha = 0.7f),
                start = Offset(sx4 + bw / 2, topY + boxH),
                end = Offset(sx4 + bw / 2, botY),
                strokeWidth = 2f,
            )
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Column(horizontalAlignment = Alignment.Start) {
                Text("TOP — DATA CHAIN", style = MaterialTheme.typography.labelSmall, color = cyan)
                Text("HDMI → Processor → Cat6 → RX → HUB75", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Column(horizontalAlignment = Alignment.End) {
                Text("BOTTOM — POWER", style = MaterialTheme.typography.labelSmall, color = amber)
                Text("DB → RCCB/SPD → SMPS → 5V DC", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Spacer(modifier = Modifier.width(1.dp))
    }
}
