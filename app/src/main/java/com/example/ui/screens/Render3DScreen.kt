package com.example.ui.screens

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AddPhotoAlternate
import androidx.compose.material.icons.rounded.AutoMode
import androidx.compose.material.icons.rounded.Cameraswitch
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material.icons.rounded.ViewInAr
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.engine.HardwareCoreEngine
import com.example.model.CameraPreset
import com.example.model.Render3DConfig
import com.example.model.RenderSubject
import com.example.model.ScreenMediaPreset
import com.example.model.WallEnvironment
import com.example.ui.components.EngineeringCard
import com.example.ui.components.Led3DViewport
import com.example.ui.components.SectionHeader
import com.example.ui.components.SegmentedOptionRow
import com.example.ui.components.SpecRow
import com.example.ui.components.StatusBadge
import com.example.ui.theme.semantic

@Composable
fun Render3DScreen(
    config: Render3DConfig,
    onUpdateConfig: ((Render3DConfig) -> Render3DConfig) -> Unit,
    onSyncFromCalculator: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current

    var yawDeg by remember { mutableFloatStateOf(CameraPreset.ISO_FRONT.yawDeg) }
    var pitchDeg by remember { mutableFloatStateOf(CameraPreset.ISO_FRONT.pitchDeg) }
    var zoom by remember { mutableFloatStateOf(CameraPreset.ISO_FRONT.zoom) }
    var clientBitmap by remember { mutableStateOf<Bitmap?>(null) }

    val pitchSpec = remember(config.pitchId) {
        HardwareCoreEngine.getPitchById(config.pitchId) ?: HardwareCoreEngine.pixelPitches.first()
    }
    val cabinetSpec = remember(config.cabinetId, config.environment) {
        HardwareCoreEngine.getCabinetById(config.cabinetId)
            ?: HardwareCoreEngine.cabinets.first { it.environment == config.environment }
    }

    // Zero-permission Android Photo Picker (Play Policy compliant!)
    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
    ) { uri: Uri? ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    val decoded = BitmapFactory.decodeStream(stream)
                    if (decoded != null) {
                        // Downsample cleanly for super smooth 60fps LED grid texture mapping
                        clientBitmap = Bitmap.createScaledBitmap(decoded, 96, 64, true)
                        onUpdateConfig { it.copy(screenMedia = ScreenMediaPreset.CLIENT_PHOTO) }
                    }
                }
            }
        }
    }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 104.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        item {
            Column(
                modifier = Modifier.widthIn(max = 720.dp).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                // Subject switcher: Full Wall / Cabinet / Module
                SegmentedOptionRow(
                    options = RenderSubject.entries,
                    selected = config.subject,
                    labelProvider = { it.label },
                    onSelect = { subj -> onUpdateConfig { it.copy(subject = subj) } },
                )

                // Live Interactive 3D Viewport
                Led3DViewport(
                    config = config,
                    pitch = pitchSpec,
                    cabinet = cabinetSpec,
                    yawDeg = yawDeg,
                    pitchDeg = pitchDeg,
                    zoom = zoom,
                    clientBitmap = clientBitmap,
                    onOrbitGesture = { dYaw, dPitch, zFactor ->
                        yawDeg += dYaw
                        pitchDeg = (pitchDeg + dPitch).coerceIn(-82f, 82f)
                        if (zFactor != 1f) zoom = (zoom * zFactor).coerceIn(0.65f, 2.2f)
                    },
                    modifier = Modifier.testTag("viewport_3d_canvas"),
                )

                // Quick Camera Angles: Front / Back / Left / Right / Iso Front / Iso Back / Top
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    CameraPreset.entries.forEach { preset ->
                        FilterChip(
                            selected = kotlin.math.abs((((yawDeg - preset.yawDeg) % 360f) + 540f) % 360f - 180f) < 6f &&
                                kotlin.math.abs(pitchDeg - preset.pitchDeg) < 6f,
                            onClick = {
                                onUpdateConfig { it.copy(autoRotate = false) }
                                yawDeg = preset.yawDeg
                                pitchDeg = preset.pitchDeg
                                zoom = preset.zoom
                            },
                            label = { Text(preset.label) },
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = MaterialTheme.colorScheme.primary,
                                selectedLabelColor = MaterialTheme.colorScheme.onPrimary,
                            ),
                            modifier = Modifier.testTag("cam_preset_${preset.name.lowercase()}"),
                        )
                    }
                }
            }
        }

        // Studio Controls & Client Photo Upload
        item {
            EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                SectionHeader(
                    icon = Icons.Rounded.Cameraswitch,
                    title = "Client Preview Controls",
                    subtitle = "Inspect front pixels, rear SMPS/RX & side profile",
                    trailing = {
                        OutlinedButton(
                            onClick = onSyncFromCalculator,
                            contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp),
                            modifier = Modifier.testTag("sync_calc_3d_button"),
                        ) {
                            Text("Sync Calc")
                        }
                    },
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Button(
                        onClick = {
                            photoPickerLauncher.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly),
                            )
                        },
                        modifier = Modifier.weight(1f).testTag("pick_client_photo_button"),
                    ) {
                        Icon(Icons.Rounded.AddPhotoAlternate, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(if (clientBitmap != null) "Change Photo" else "Pick Client Photo")
                    }
                }

                Text("Screen Display Pattern", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    ScreenMediaPreset.entries.forEach { preset ->
                        FilterChip(
                            selected = config.screenMedia == preset,
                            onClick = {
                                if (preset == ScreenMediaPreset.CLIENT_PHOTO && clientBitmap == null) {
                                    photoPickerLauncher.launch(
                                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly),
                                    )
                                } else {
                                    onUpdateConfig { it.copy(screenMedia = preset) }
                                }
                            },
                            label = { Text(preset.label) },
                        )
                    }
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.Layers, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                        Column {
                            Text("Exploded X-Ray Layers", style = MaterialTheme.typography.titleSmall)
                            Text("Separates LED mask, cabinet, SMPS, RX & frame", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    Switch(
                        checked = config.explodedView,
                        onCheckedChange = { exp -> onUpdateConfig { it.copy(explodedView = exp) } },
                        modifier = Modifier.testTag("exploded_view_switch"),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.AutoMode, null, tint = MaterialTheme.semantic.warning, modifier = Modifier.size(20.dp))
                        Column {
                            Text("Auto Turntable 360°", style = MaterialTheme.typography.titleSmall)
                            Text("Continuous showcase rotation for client demos", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    Switch(
                        checked = config.autoRotate,
                        onCheckedChange = { auto -> onUpdateConfig { it.copy(autoRotate = auto) } },
                        modifier = Modifier.testTag("auto_rotate_switch"),
                    )
                }
            }
        }

        // Screen Type, Pixel Pitch & Cabinet Picker
        item {
            EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                SectionHeader(
                    icon = Icons.Rounded.ViewInAr,
                    title = "Screen Type & Pixel Pitch",
                    subtitle = "Changes 3D depth, diode density, gasket & housing",
                )

                SegmentedOptionRow(
                    options = WallEnvironment.entries,
                    selected = config.environment,
                    labelProvider = { it.label },
                    onSelect = { env ->
                        val firstPitch = HardwareCoreEngine.pixelPitches.first { it.environment == env && !it.isFinePitch }
                        val firstCab = HardwareCoreEngine.cabinets.first { it.environment == env }
                        onUpdateConfig {
                            it.copy(
                                environment = env,
                                pitchId = firstPitch.id,
                                cabinetId = firstCab.id,
                            )
                        }
                    },
                )

                Text("Select Pixel Pitch", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    HardwareCoreEngine.pixelPitches
                        .filter { it.environment == config.environment }
                        .forEach { spec ->
                            FilterChip(
                                selected = config.pitchId == spec.id,
                                onClick = {
                                    val recCab = spec.recommendedCabinetIds.firstOrNull() ?: config.cabinetId
                                    onUpdateConfig { it.copy(pitchId = spec.id, cabinetId = recCab) }
                                },
                                label = { Text(spec.code) },
                            )
                        }
                }

                Text("Select Cabinet Housing", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    HardwareCoreEngine.cabinets
                        .filter { it.environment == config.environment }
                        .forEach { cab ->
                            FilterChip(
                                selected = config.cabinetId == cab.id,
                                onClick = { onUpdateConfig { it.copy(cabinetId = cab.id) } },
                                label = { Text("${cab.widthMm}×${cab.heightMm} (${cab.depthMm}mm)") },
                            )
                        }
                }
            }
        }

        // Hardware Callout Legend Card
        item {
            EngineeringCard(modifier = Modifier.widthIn(max = 720.dp)) {
                SectionHeader(
                    icon = Icons.Rounded.Memory,
                    title = "3D Assembly Spec Legend",
                    subtitle = "Spin to Back or Left Side to inspect components",
                    accent = MaterialTheme.semantic.success,
                    trailing = {
                        StatusBadge(
                            text = cabinetSpec.ipRating,
                            color = MaterialTheme.semantic.success,
                            containerColor = MaterialTheme.semantic.successContainer,
                        )
                    },
                )
                SpecRow("Selected Pitch", "${pitchSpec.code} (${pitchSpec.ledPackage})")
                SpecRow("Module Dimensions", "${pitchSpec.moduleWidthMm} × ${pitchSpec.moduleHeightMm} mm")
                SpecRow("Cabinet Housing", cabinetSpec.name, useMono = false)
                SpecRow("Depth / Side Profile", "${cabinetSpec.depthMm} mm • ${cabinetSpec.serviceAccess}", useMono = false)
                SpecRow("Rear Electronics", "SMPS Brick (Silver) + RX Card (Green w/ Blink LED)", useMono = false)
                SpecRow("Side Hardware", "Quick-Lock Latches (Amber) + Top Rigging Pins", useMono = false)
                SpecRow("Connectors (Rear)", "PowerCON Blue/Gray + Dual EtherCON RJ45", useMono = false)
                if (config.subject == RenderSubject.MODULE) {
                    SpecRow("Module Back", "Dual HUB75E (Gold Pins), Red 5V Header, Driver ICs", useMono = false)
                }
            }
        }
    }
}
