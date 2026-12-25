package com.example.data

import com.example.engine.HardwareCalculatorEngine
import com.example.engine.HardwareCoreEngine
import com.example.engine.MaintenanceEngine
import com.example.engine.TroubleshootingEngine
import com.example.model.DiagnosticNode
import com.example.model.FaultCategory
import com.example.model.MultimeterRailType
import com.example.model.MultimeterResult
import com.example.model.PixelCategory
import com.example.model.PixelPitchSpec
import com.example.model.SparesOverride
import com.example.model.WallConfigInput
import com.example.model.WallEngineeringReport
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class LedWallRepository(private val dao: LedWallDao) {

    fun observeSavedBuilds(): Flow<List<SavedBuildEntity>> = dao.observeSavedBuilds()

    fun observeCheckedIds(): Flow<Set<String>> = dao.observeCheckedIds().map { it.toSet() }

    suspend fun saveBuildReport(report: WallEngineeringReport) {
        val text = HardwareCalculatorEngine.exportSpecSheetText(report)
        val pitchLabel = report.pitchSpec?.code ?: "Custom ${report.moduleWidthMm.toInt()}×${report.moduleHeightMm.toInt()}mm"
        dao.insertBuild(
            SavedBuildEntity(
                buildName = report.input.buildName.ifBlank { "LED Wall Build" },
                environment = report.input.environment.label,
                mountingType = report.input.mountingType.label,
                pitchId = report.input.selectedPitchId,
                pitchLabel = pitchLabel,
                sizeSummary = String.format(
                    java.util.Locale.US,
                    "%.1f × %.1f ft (%.2f × %.2f m)",
                    report.exactWidthFeet,
                    report.exactHeightFeet,
                    report.exactWidthMeters,
                    report.exactHeightMeters,
                ),
                resolutionSummary = "${report.totalResW} × ${report.totalResH} px",
                cabinetSummary = "${report.cabinet.totalCabinets}× ${report.cabinet.recommended.widthMm}×${report.cabinet.recommended.heightMm}mm",
                peakKw = report.electricity.peakPowerKw,
                smpsCount = report.powerResources.smpsCountRequired,
                metalRecommendation = report.structure.primaryMetal.shortName,
                specSheetText = text,
            ),
        )
    }

    suspend fun deleteSavedBuild(id: Long) = dao.deleteBuild(id)

    suspend fun toggleChecklistItem(itemId: String, currentlyChecked: Boolean) {
        dao.upsertChecklistState(ChecklistStateEntity(itemId = itemId, isChecked = !currentlyChecked))
    }

    suspend fun resetChecklistPrefix(prefix: String) {
        dao.clearChecklistPrefix("$prefix%")
    }

    // Core Engine delegators
    fun filterPitches(category: PixelCategory, query: String): List<PixelPitchSpec> =
        HardwareCoreEngine.filterPitches(category, query)

    fun getPitchById(id: String): PixelPitchSpec? = HardwareCoreEngine.getPitchById(id)

    // Calculator Engine delegator
    fun calculateWall(input: WallConfigInput, sparesOverride: SparesOverride? = null): WallEngineeringReport =
        HardwareCalculatorEngine.calculate(input, sparesOverride)

    fun exportSpecText(report: WallEngineeringReport): String =
        HardwareCalculatorEngine.exportSpecSheetText(report)

    // Troubleshooting Engine delegators
    val faultCategories: List<FaultCategory> get() = TroubleshootingEngine.faultCategories
    fun getDiagnosticNode(id: String): DiagnosticNode? = TroubleshootingEngine.getNode(id)
    fun evaluateMultimeter(rail: MultimeterRailType, volts: Double): MultimeterResult =
        TroubleshootingEngine.evaluateMultimeter(rail, volts)

    // Maintenance Engine delegators
    fun getInstallPhases(isOutdoor: Boolean) = MaintenanceEngine.getPhases(isOutdoor)
    val repairProcedures get() = MaintenanceEngine.repairProcedures
    fun getRepairById(id: String) = MaintenanceEngine.getRepairById(id)
    fun getToolkitItems() = MaintenanceEngine.toolkitItems
}
