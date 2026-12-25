package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Build
import androidx.compose.material.icons.outlined.Calculate
import androidx.compose.material.icons.outlined.GridOn
import androidx.compose.material.icons.outlined.Troubleshoot
import androidx.compose.material.icons.outlined.ViewInAr
import androidx.compose.material.icons.rounded.Build
import androidx.compose.material.icons.rounded.Calculate
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.GridOn
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.Troubleshoot
import androidx.compose.material.icons.rounded.ViewInAr
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.ui.screens.CalculatorScreen
import com.example.ui.screens.CoreDatabaseScreen
import com.example.ui.screens.MaintenanceScreen
import com.example.ui.screens.Render3DScreen
import com.example.ui.screens.TroubleshootScreen
import com.example.ui.theme.LEDWallProTheme
import com.example.viewmodel.AppDestination
import com.example.viewmodel.LedWallViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        setContent {
            val viewModel: LedWallViewModel = viewModel()
            val isDarkMode by viewModel.isDarkMode.collectAsStateWithLifecycle()

            LaunchedEffect(isDarkMode) {
                enableEdgeToEdge(
                    statusBarStyle = if (isDarkMode) {
                        SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
                    },
                    navigationBarStyle = if (isDarkMode) {
                        SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
                    },
                )
            }

            LEDWallProTheme(darkTheme = isDarkMode) {
                LEDWallProApp(viewModel = viewModel, isDarkMode = isDarkMode)
            }
        }
    }
}

private data class NavItemSpec(
    val destination: AppDestination,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val engineSubtitle: String,
    val testTag: String,
)

private val navItems = listOf(
    NavItemSpec(AppDestination.CALCULATOR, Icons.Rounded.Calculate, Icons.Outlined.Calculate, "Calculator Engine", "nav_calc"),
    NavItemSpec(AppDestination.CORE_DB, Icons.Rounded.GridOn, Icons.Outlined.GridOn, "Hardware Core Engine", "nav_pixels"),
    NavItemSpec(AppDestination.RENDER_3D, Icons.Rounded.ViewInAr, Icons.Outlined.ViewInAr, "3D Rendering Engine", "nav_3d"),
    NavItemSpec(AppDestination.TROUBLESHOOT, Icons.Rounded.Troubleshoot, Icons.Outlined.Troubleshoot, "Diagnostics Engine", "nav_diagnose"),
    NavItemSpec(AppDestination.MAINTENANCE, Icons.Rounded.Build, Icons.Outlined.Build, "Install & Repair Engine", "nav_guide"),
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LEDWallProApp(
    viewModel: LedWallViewModel,
    isDarkMode: Boolean,
) {
    val currentTab by viewModel.currentTab.collectAsStateWithLifecycle()
    val calcInput by viewModel.calcInput.collectAsStateWithLifecycle()
    val calcReport by viewModel.calcReport.collectAsStateWithLifecycle()
    val savedBuilds by viewModel.savedBuilds.collectAsStateWithLifecycle()
    val savedBanner by viewModel.calculatorSavedBanner.collectAsStateWithLifecycle()

    val filteredPitches by viewModel.filteredPitches.collectAsStateWithLifecycle()
    val pixelCategory by viewModel.pixelCategory.collectAsStateWithLifecycle()
    val pixelQuery by viewModel.pixelSearchQuery.collectAsStateWithLifecycle()
    val selectedPitchDetail by viewModel.selectedPitchDetail.collectAsStateWithLifecycle()

    val tsQuery by viewModel.troubleshootQuery.collectAsStateWithLifecycle()
    val tsSession by viewModel.troubleshootSession.collectAsStateWithLifecycle()
    val meterRail by viewModel.selectedMeterRail.collectAsStateWithLifecycle()
    val meterText by viewModel.meterInputText.collectAsStateWithLifecycle()
    val meterResult by viewModel.meterResult.collectAsStateWithLifecycle()

    val guideTrack by viewModel.activeGuideTrack.collectAsStateWithLifecycle()
    val selectedRepairId by viewModel.selectedRepairId.collectAsStateWithLifecycle()
    val checkedIds by viewModel.checkedChecklistIds.collectAsStateWithLifecycle()
    val render3DConfig by viewModel.render3DConfig.collectAsStateWithLifecycle()
    val sparesOverride by viewModel.sparesOverride.collectAsStateWithLifecycle()
    val quotePricing by viewModel.quotePricing.collectAsStateWithLifecycle()
    val quoteBreakdown by viewModel.quoteBreakdown.collectAsStateWithLifecycle()
    val brandProfile by viewModel.brandProfile.collectAsStateWithLifecycle()

    val activeNavItem = navItems.first { it.destination == currentTab }

    BoxWithConstraints(modifier = Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        val useRail = maxWidth >= 840.dp

        Row(modifier = Modifier.fillMaxSize()) {
            if (useRail) {
                NavigationRail(
                    containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
                    modifier = Modifier.fillMaxHeight().windowInsetsPadding(WindowInsets.safeDrawing),
                    header = {
                        Box(
                            modifier = Modifier
                                .padding(top = 12.dp, bottom = 12.dp)
                                .size(38.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(MaterialTheme.colorScheme.primaryContainer)
                                .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.6f), RoundedCornerShape(10.dp)),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Rounded.GridOn, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                        }
                    },
                ) {
                    navItems.forEach { item ->
                        val selected = currentTab == item.destination
                        NavigationRailItem(
                            selected = selected,
                            onClick = { viewModel.selectTab(item.destination) },
                            icon = { Icon(if (selected) item.selectedIcon else item.unselectedIcon, contentDescription = item.destination.label) },
                            label = { Text(item.destination.label) },
                            modifier = Modifier.testTag(item.testTag),
                        )
                    }
                }
            }

            Scaffold(
                modifier = Modifier.weight(1f).fillMaxSize(),
                containerColor = MaterialTheme.colorScheme.background,
                topBar = {
                    TopAppBar(
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
                            titleContentColor = MaterialTheme.colorScheme.onSurface,
                        ),
                        title = {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(34.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(MaterialTheme.colorScheme.primaryContainer)
                                        .border(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.55f), RoundedCornerShape(10.dp)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.GridOn,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.size(18.dp),
                                    )
                                }
                                Column {
                                    Text(
                                        text = "LED WallPro",
                                        style = MaterialTheme.typography.titleLarge,
                                        fontWeight = FontWeight.Bold,
                                    )
                                    Text(
                                        text = activeNavItem.engineSubtitle,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.primary,
                                    )
                                }
                            }
                        },
                        actions = {
                            IconButton(
                                onClick = viewModel::toggleTheme,
                                modifier = Modifier.testTag("theme_toggle_button"),
                            ) {
                                Icon(
                                    imageVector = if (isDarkMode) Icons.Rounded.LightMode else Icons.Rounded.DarkMode,
                                    contentDescription = if (isDarkMode) "Switch to Daylight Field Mode" else "Switch to Dark Broadcast Mode",
                                    tint = if (isDarkMode) Color(0xFFFFB020) else MaterialTheme.colorScheme.primary,
                                )
                            }
                        },
                    )
                },
                bottomBar = {
                    if (!useRail) {
                        NavigationBar(
                            containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
                            tonalElevation = 4.dp,
                        ) {
                            navItems.forEach { item ->
                                val selected = currentTab == item.destination
                                NavigationBarItem(
                                    selected = selected,
                                    onClick = { viewModel.selectTab(item.destination) },
                                    icon = {
                                        Icon(
                                            imageVector = if (selected) item.selectedIcon else item.unselectedIcon,
                                            contentDescription = item.destination.label,
                                        )
                                    },
                                    label = {
                                        Text(
                                            text = item.destination.label,
                                            style = MaterialTheme.typography.labelSmall,
                                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                        )
                                    },
                                    colors = NavigationBarItemDefaults.colors(
                                        selectedIconColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                        selectedTextColor = MaterialTheme.colorScheme.primary,
                                        indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                                        unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                        unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                    ),
                                    modifier = Modifier.testTag(item.testTag),
                                )
                            }
                        }
                    }
                },
            ) { innerPadding ->
                Crossfade(
                    targetState = currentTab,
                    label = "screen_crossfade",
                    modifier = Modifier.fillMaxSize().padding(innerPadding),
                ) { tab ->
                    when (tab) {
                        AppDestination.CALCULATOR -> CalculatorScreen(
                            input = calcInput,
                            report = calcReport,
                            savedBuilds = savedBuilds,
                            savedBanner = savedBanner,
                            onSetEnvironment = viewModel::setCalcEnvironment,
                            onSwitchUnit = viewModel::switchCalcUnit,
                            onUpdateInput = viewModel::updateCalcInput,
                            onSaveBuild = viewModel::saveCurrentBuild,
                            onClearBanner = viewModel::clearSavedBanner,
                            onDeleteBuild = viewModel::deleteSavedBuild,
                            onExportSpecText = viewModel::exportCurrentSpecText,
                            onOpenIn3D = { viewModel.sync3DFromCalculator(openTab = true) },
                            sparesOverride = sparesOverride,
                            pricing = quotePricing,
                            quote = quoteBreakdown,
                            brand = brandProfile,
                            onSelectSparesPreset = viewModel::setSparesPreset,
                            onAdjustSpareCount = viewModel::adjustSpareCount,
                            onResetSparesAuto = viewModel::resetSparesToAuto,
                            onUpdatePricing = viewModel::updateQuotePricing,
                            onUpdateBrand = viewModel::updateBrandProfile,
                            onSelectStructureMetal = viewModel::selectStructureMetal,
                            onSelectControllerBrand = viewModel::selectControllerBrand,
                            onBuildWhatsAppText = viewModel::buildWhatsAppQuoteText,
                        )

                        AppDestination.CORE_DB -> CoreDatabaseScreen(
                            pitches = filteredPitches,
                            selectedCategory = pixelCategory,
                            searchQuery = pixelQuery,
                            selectedPitchDetail = selectedPitchDetail,
                            onSelectCategory = viewModel::setPixelCategory,
                            onSearchQueryChange = viewModel::setPixelSearchQuery,
                            onOpenPitchDetail = viewModel::openPitchDetail,
                            onUsePitchInCalculator = viewModel::loadPitchIntoCalculator,
                            onPreview3DPitch = viewModel::open3DFromPitch,
                        )

                        AppDestination.RENDER_3D -> Render3DScreen(
                            config = render3DConfig,
                            onUpdateConfig = viewModel::updateRender3DConfig,
                            onSyncFromCalculator = { viewModel.sync3DFromCalculator(openTab = false) },
                        )

                        AppDestination.TROUBLESHOOT -> TroubleshootScreen(
                            searchQuery = tsQuery,
                            session = tsSession,
                            selectedMeterRail = meterRail,
                            meterInputText = meterText,
                            meterResult = meterResult,
                            onSearchQueryChange = viewModel::setTroubleshootQuery,
                            onStartFault = viewModel::startFaultDiagnosis,
                            onChooseOption = viewModel::chooseDiagnosticOption,
                            onStepBack = viewModel::stepBackDiagnosis,
                            onCloseDiagnosis = viewModel::closeDiagnosis,
                            onSelectMeterRail = viewModel::setMeterRail,
                            onMeterInputChange = viewModel::setMeterInputText,
                            onJumpToRepairGuide = viewModel::jumpToRepairGuide,
                        )

                        AppDestination.MAINTENANCE -> MaintenanceScreen(
                            activeTrack = guideTrack,
                            selectedRepairId = selectedRepairId,
                            checkedIds = checkedIds,
                            onSelectTrack = viewModel::selectGuideTrack,
                            onOpenRepair = viewModel::openRepairProcedure,
                            onToggleCheck = viewModel::toggleChecklistItem,
                            onResetPrefix = viewModel::resetChecklistPrefix,
                        )
                    }
                }
            }
        }
    }
}
