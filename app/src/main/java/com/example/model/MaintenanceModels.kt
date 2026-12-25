package com.example.model

enum class GuideTrack(val label: String, val subtitle: String) {
    INDOOR_INSTALL("Indoor Install", "8-phase wall/truss setup & calibration"),
    OUTDOOR_INSTALL("Outdoor Install", "9-phase IP65, wind-load & surge setup"),
    REPAIR_LAB("Repair Manual", "Module, SMPS, IC, LED & cable repairs"),
    PREVENTIVE_PM("PM Scheduler", "Scheduled checks by environment"),
    TOOLKIT("Tools & Spares", "Field van kit & spare checklist"),
}

data class GuideStep(
    val id: String,
    val title: String,
    val detail: String,
    val criticalTip: String? = null,
    val specValue: String? = null,
)

data class GuidePhase(
    val id: String,
    val phaseNumber: Int,
    val title: String,
    val durationLabel: String,
    val environmentTag: String,
    val safetyNote: String? = null,
    val tools: List<String>,
    val steps: List<GuideStep>,
)

data class RepairProcedure(
    val id: String,
    val title: String,
    val difficulty: String,
    val estMinutes: Int,
    val appliesTo: String,
    val safetyWarning: String,
    val tools: List<String>,
    val spareParts: List<String>,
    val steps: List<GuideStep>,
    val verificationTest: String,
)

enum class PmFrequency(val label: String) {
    DAILY("Daily"),
    WEEKLY("Weekly"),
    MONTHLY("Monthly"),
    QUARTERLY("Quarterly"),
    ANNUAL("Annual"),
}

data class PmTask(
    val id: String,
    val frequency: PmFrequency,
    val title: String,
    val description: String,
    val outdoorOnly: Boolean = false,
    val coastalOrDustyPriority: Boolean = false,
)

data class ToolkitItem(
    val id: String,
    val category: String,
    val name: String,
    val specNote: String,
    val essential: Boolean,
)
