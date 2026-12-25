package com.example.model

enum class DiagnosticSeverity(val label: String) {
    LOW("Quick Fix"),
    MEDIUM("Component Check"),
    HIGH("Power / Safety Hazard"),
    CRITICAL("Critical Fault"),
}

data class FaultCategory(
    val id: String,
    val title: String,
    val symptomSummary: String,
    val severity: DiagnosticSeverity,
    val commonCausesCount: Int,
    val startNodeId: String,
    val tags: List<String>,
)

data class DiagnosticOption(
    val label: String,
    val detailHint: String? = null,
    val nextNodeId: String,
)

sealed class DiagnosticNode(val id: String) {
    data class QuestionNode(
        val nodeId: String,
        val prompt: String,
        val inspectHint: String,
        val options: List<DiagnosticOption>,
    ) : DiagnosticNode(nodeId)

    data class DiagnosisNode(
        val nodeId: String,
        val rootCauseTitle: String,
        val faultyComponent: String,
        val probabilityPct: Int,
        val severity: DiagnosticSeverity,
        val safetyWarning: String,
        val multimeterCheck: String,
        val fixSteps: List<String>,
        val requiredTools: List<String>,
        val sparePartNeeded: String,
        val relatedGuideId: String? = null,
    ) : DiagnosticNode(nodeId)
}

enum class MultimeterRailType(
    val label: String,
    val targetVolts: Double,
    val minOk: Double,
    val maxOk: Double,
    val warnLow: Double,
) {
    DC_5V("5.0V Module SMPS Rail", 5.0, 4.85, 5.20, 4.60),
    DC_4_5V("4.5V Energy-Save Rail", 4.5, 4.35, 4.65, 4.10),
    DC_3_8V("3.8V Dual-Voltage Rail", 3.8, 3.65, 3.95, 3.45),
    AC_230V("230V AC Single-Phase", 230.0, 210.0, 245.0, 195.0),
    AC_400V("400V AC 3-Phase L-L", 400.0, 375.0, 430.0, 355.0),
    EARTH_NE("Neutral–Earth Voltage", 0.0, 0.0, 2.0, 0.0),
}

enum class MultimeterStatus(val label: String) {
    PASS("HEALTHY"),
    WARN("MARGINAL"),
    FAIL("FAULT"),
}

data class MultimeterResult(
    val status: MultimeterStatus,
    val headline: String,
    val detail: String,
    val action: String,
)
