package com.example.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.AppDatabase
import com.example.data.LedWallRepository
import com.example.data.SavedBuildEntity
import com.example.engine.HardwareCalculatorEngine
import com.example.engine.HardwareCoreEngine
import com.example.model.DiagnosticNode
import com.example.model.FaultCategory
import com.example.model.GuideTrack
import com.example.model.LengthUnit
import com.example.model.MultimeterRailType
import android.content.Context
import com.example.engine.QuoteAndPdfEngine
import com.example.model.BrandProfile
import com.example.model.MultimeterResult
import com.example.model.PixelCategory
import com.example.model.PixelPitchSpec
import com.example.model.QuoteBreakdown
import com.example.model.QuotePricingInput
import com.example.model.Render3DConfig
import com.example.model.RenderSubject
import com.example.model.SparesOverride
import com.example.model.SparesPreset
import com.example.model.WallConfigInput
import com.example.model.WallEngineeringReport
import com.example.model.WallEnvironment
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class AppDestination(val route: String, val label: String) {
    CALCULATOR("calculator", "Calc"),
    CORE_DB("core_db", "Pixels"),
    RENDER_3D("render_3d", "3D View"),
    TROUBLESHOOT("troubleshoot", "Diagnose"),
    MAINTENANCE("maintenance", "Guide"),
}

data class TroubleshootSessionState(
    val activeCategory: FaultCategory? = null,
    val historyStack: List<String> = emptyList(),
    val currentNode: DiagnosticNode? = null,
)

class LedWallViewModel(application: Application) : AndroidViewModel(application) {

    private val repository = LedWallRepository(AppDatabase.getInstance(application).ledWallDao())

    // Global theme toggle (Dark Broadcast default, Daylight Sun Mode for outdoor roof work)
    private val _isDarkMode = MutableStateFlow(true)
    val isDarkMode: StateFlow<Boolean> = _isDarkMode.asStateFlow()

    // Navigation active tab
    private val _currentTab = MutableStateFlow(AppDestination.CALCULATOR)
    val currentTab: StateFlow<AppDestination> = _currentTab.asStateFlow()

    private val brandPrefs = application.getSharedPreferences("cms_brand_prefs", Context.MODE_PRIVATE)

    // Spares Kit Editable State
    private val _sparesOverride = MutableStateFlow(SparesOverride())
    val sparesOverride: StateFlow<SparesOverride> = _sparesOverride.asStateFlow()

    // Calculator Engine State
    private val _calcInput = MutableStateFlow(WallConfigInput())
    val calcInput: StateFlow<WallConfigInput> = _calcInput.asStateFlow()

    val calcReport: StateFlow<WallEngineeringReport> = combine(
        _calcInput,
        _sparesOverride,
    ) { input, spares ->
        repository.calculateWall(input, spares)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = repository.calculateWall(WallConfigInput(), SparesOverride()),
    )

    // Client Quotation & CMS Brand Profile State
    private val _brandProfile = MutableStateFlow(loadSavedBrandProfile())
    val brandProfile: StateFlow<BrandProfile> = _brandProfile.asStateFlow()

    private val _quotePricing = MutableStateFlow(QuotePricingInput())
    val quotePricing: StateFlow<QuotePricingInput> = _quotePricing.asStateFlow()

    val quoteBreakdown: StateFlow<QuoteBreakdown> = combine(
        calcReport,
        _quotePricing,
    ) { report, pricing ->
        QuoteAndPdfEngine.calculateQuote(report, pricing)
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5_000),
        initialValue = QuoteAndPdfEngine.calculateQuote(
            repository.calculateWall(WallConfigInput(), SparesOverride()),
            QuotePricingInput(),
        ),
    )

    private val _calculatorSavedBanner = MutableStateFlow<String?>(null)
    val calculatorSavedBanner: StateFlow<String?> = _calculatorSavedBanner.asStateFlow()

    val savedBuilds: StateFlow<List<SavedBuildEntity>> = repository.observeSavedBuilds()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    // Hardware Core Engine State (Pixels / Cabinets / SMPS / Alloys / Controllers / HUB75)
    private val _pixelCategory = MutableStateFlow(PixelCategory.ALL)
    val pixelCategory: StateFlow<PixelCategory> = _pixelCategory.asStateFlow()

    private val _pixelSearchQuery = MutableStateFlow("")
    val pixelSearchQuery: StateFlow<String> = _pixelSearchQuery.asStateFlow()

    val filteredPitches: StateFlow<List<PixelPitchSpec>> = combine(
        _pixelCategory,
        _pixelSearchQuery,
    ) { category, query ->
        repository.filterPitches(category, query)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), HardwareCoreEngine.pixelPitches)

    private val _selectedPitchDetail = MutableStateFlow<PixelPitchSpec?>(null)
    val selectedPitchDetail: StateFlow<PixelPitchSpec?> = _selectedPitchDetail.asStateFlow()

    // Troubleshooting Engine State
    private val _troubleshootQuery = MutableStateFlow("")
    val troubleshootQuery: StateFlow<String> = _troubleshootQuery.asStateFlow()

    private val _troubleshootSession = MutableStateFlow(TroubleshootSessionState())
    val troubleshootSession: StateFlow<TroubleshootSessionState> = _troubleshootSession.asStateFlow()

    private val _selectedMeterRail = MutableStateFlow(MultimeterRailType.DC_5V)
    val selectedMeterRail: StateFlow<MultimeterRailType> = _selectedMeterRail.asStateFlow()

    private val _meterInputText = MutableStateFlow("4.72")
    val meterInputText: StateFlow<String> = _meterInputText.asStateFlow()

    val meterResult: StateFlow<MultimeterResult> = combine(
        _selectedMeterRail,
        _meterInputText,
    ) { rail, txt ->
        val parsed = txt.toDoubleOrNull() ?: rail.targetVolts
        repository.evaluateMultimeter(rail, parsed)
    }.stateIn(
        viewModelScope,
        SharingStarted.WhileSubscribed(5_000),
        repository.evaluateMultimeter(MultimeterRailType.DC_5V, 4.72),
    )

    // Maintenance / Repair / Install Engine State
    private val _activeGuideTrack = MutableStateFlow(GuideTrack.OUTDOOR_INSTALL)
    val activeGuideTrack: StateFlow<GuideTrack> = _activeGuideTrack.asStateFlow()

    private val _selectedRepairId = MutableStateFlow<String?>(null)
    val selectedRepairId: StateFlow<String?> = _selectedRepairId.asStateFlow()

    val checkedChecklistIds: StateFlow<Set<String>> = repository.observeCheckedIds()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())

    // 3D Rendering Engine State
    private val _render3DConfig = MutableStateFlow(Render3DConfig())
    val render3DConfig: StateFlow<Render3DConfig> = _render3DConfig.asStateFlow()

    // ── ACTIONS ───────────────────────────────────────────────────────────────

    fun toggleTheme() {
        _isDarkMode.update { !it }
    }

    fun selectTab(dest: AppDestination) {
        _currentTab.value = dest
    }

    fun updateCalcInput(transform: (WallConfigInput) -> WallConfigInput) {
        _calcInput.update(transform)
    }

    fun switchCalcUnit(newUnit: LengthUnit) {
        _calcInput.update { current ->
            val convertedW = HardwareCalculatorEngine.convertLength(current.widthInput, current.unit, newUnit)
            val convertedH = HardwareCalculatorEngine.convertLength(current.heightInput, current.unit, newUnit)
            current.copy(
                unit = newUnit,
                widthInput = roundNice(convertedW),
                heightInput = roundNice(convertedH),
            )
        }
    }

    fun setCalcEnvironment(env: WallEnvironment) {
        _calcInput.update { current ->
            val currentPitch = HardwareCoreEngine.getPitchById(current.selectedPitchId)
            val nextPitchId = if (currentPitch == null || currentPitch.environment != env) {
                HardwareCoreEngine.pixelPitches.first { it.environment == env && !it.isFinePitch }.id
            } else {
                current.selectedPitchId
            }
            val nextPitch = HardwareCoreEngine.getPitchById(nextPitchId)
            if (nextPitch != null) {
                val suggested = QuoteAndPdfEngine.suggestHardwareCostPerSqFtInr(nextPitch.pitchMm, env)
                _quotePricing.update { q -> q.copy(costPerSqFtInr = suggested) }
            }
            current.copy(environment = env, selectedPitchId = nextPitchId)
        }
    }

    fun loadPitchIntoCalculator(spec: PixelPitchSpec) {
        _calcInput.update {
            it.copy(
                environment = spec.environment,
                selectedPitchId = spec.id,
                useCustomModule = false,
            )
        }
        val suggested = QuoteAndPdfEngine.suggestHardwareCostPerSqFtInr(spec.pitchMm, spec.environment)
        _quotePricing.update { q -> q.copy(costPerSqFtInr = suggested) }
        _selectedPitchDetail.value = null
        _currentTab.value = AppDestination.CALCULATOR
    }

    fun saveCurrentBuild() {
        val report = calcReport.value
        viewModelScope.launch {
            repository.saveBuildReport(report)
            _calculatorSavedBanner.value = "Saved \"${report.input.buildName}\" offline"
        }
    }

    fun clearSavedBanner() {
        _calculatorSavedBanner.value = null
    }

    fun deleteSavedBuild(id: Long) {
        viewModelScope.launch {
            repository.deleteSavedBuild(id)
        }
    }

    fun exportCurrentSpecText(): String = repository.exportSpecText(calcReport.value)

    // Core DB actions
    fun setPixelCategory(category: PixelCategory) {
        _pixelCategory.value = category
    }

    fun setPixelSearchQuery(q: String) {
        _pixelSearchQuery.value = q
    }

    fun openPitchDetail(spec: PixelPitchSpec?) {
        _selectedPitchDetail.value = spec
    }

    // Troubleshooting actions
    fun setTroubleshootQuery(q: String) {
        _troubleshootQuery.value = q
    }

    fun startFaultDiagnosis(category: FaultCategory) {
        val start = repository.getDiagnosticNode(category.startNodeId)
        _troubleshootSession.value = TroubleshootSessionState(
            activeCategory = category,
            historyStack = listOf(category.startNodeId),
            currentNode = start,
        )
    }

    fun chooseDiagnosticOption(nextNodeId: String) {
        val next = repository.getDiagnosticNode(nextNodeId) ?: return
        _troubleshootSession.update { state ->
            state.copy(
                historyStack = state.historyStack + nextNodeId,
                currentNode = next,
            )
        }
    }

    fun stepBackDiagnosis(): Boolean {
        val state = _troubleshootSession.value
        if (state.activeCategory == null) return false
        return if (state.historyStack.size <= 1) {
            _troubleshootSession.value = TroubleshootSessionState()
            true
        } else {
            val newHistory = state.historyStack.dropLast(1)
            val prevNode = repository.getDiagnosticNode(newHistory.last())
            _troubleshootSession.value = state.copy(
                historyStack = newHistory,
                currentNode = prevNode,
            )
            true
        }
    }

    fun closeDiagnosis() {
        _troubleshootSession.value = TroubleshootSessionState()
    }

    fun setMeterRail(rail: MultimeterRailType) {
        _selectedMeterRail.value = rail
        _meterInputText.value = when (rail) {
            MultimeterRailType.DC_5V -> "4.72"
            MultimeterRailType.DC_4_5V -> "4.45"
            MultimeterRailType.DC_3_8V -> "3.78"
            MultimeterRailType.AC_230V -> "228"
            MultimeterRailType.AC_400V -> "405"
            MultimeterRailType.EARTH_NE -> "1.2"
        }
    }

    fun setMeterInputText(text: String) {
        _meterInputText.value = text
    }

    fun jumpToRepairGuide(repairId: String) {
        _troubleshootSession.value = TroubleshootSessionState()
        _activeGuideTrack.value = GuideTrack.REPAIR_LAB
        _selectedRepairId.value = repairId
        _currentTab.value = AppDestination.MAINTENANCE
    }

    // Maintenance actions
    fun selectGuideTrack(track: GuideTrack) {
        _activeGuideTrack.value = track
        if (track != GuideTrack.REPAIR_LAB) {
            _selectedRepairId.value = null
        }
    }

    fun openRepairProcedure(id: String?) {
        _selectedRepairId.value = id
    }

    fun toggleChecklistItem(itemId: String) {
        val current = checkedChecklistIds.value.contains(itemId)
        viewModelScope.launch {
            repository.toggleChecklistItem(itemId, current)
        }
    }

    fun resetChecklistPrefix(prefix: String) {
        viewModelScope.launch {
            repository.resetChecklistPrefix(prefix)
        }
    }

    // 3D Rendering Engine actions
    fun updateRender3DConfig(transform: (Render3DConfig) -> Render3DConfig) {
        _render3DConfig.update(transform)
    }

    fun sync3DFromCalculator(openTab: Boolean = false) {
        val report = calcReport.value
        _render3DConfig.update { current ->
            current.copy(
                subject = if (openTab) RenderSubject.FULL_WALL else current.subject,
                pitchId = report.pitchSpec?.id ?: current.pitchId,
                environment = report.input.environment,
                cabinetId = report.cabinet.recommended.id,
                metalId = report.structure.primaryMetal.id,
                wallCols = report.cabinet.cabinetCols,
                wallRows = report.cabinet.cabinetRows,
                wallWidthMm = report.exactWidthMm,
                wallHeightMm = report.exactHeightMm,
                isMagneticFrame = report.cabinet.isMagneticFrame,
                moduleCols = report.modulesCols,
                moduleRows = report.modulesRows,
            )
        }
        if (openTab) {
            _currentTab.value = AppDestination.RENDER_3D
        }
    }

    fun open3DFromPitch(spec: PixelPitchSpec) {
        val recCab = spec.recommendedCabinetIds.firstOrNull()
            ?: HardwareCoreEngine.cabinets.first { it.environment == spec.environment }.id
        _render3DConfig.update { current ->
            current.copy(
                subject = RenderSubject.MODULE,
                pitchId = spec.id,
                environment = spec.environment,
                cabinetId = recCab,
            )
        }
        _selectedPitchDetail.value = null
        _currentTab.value = AppDestination.RENDER_3D
    }

    // Spares Kit Override actions
    fun setSparesPreset(preset: SparesPreset) {
        _sparesOverride.value = SparesOverride(preset = preset, useManualCounts = false)
    }

    fun adjustSpareCount(field: String, delta: Int) {
        val currentSpares = calcReport.value.spares
        _sparesOverride.update { ov ->
            val base = if (ov.useManualCounts) ov else ov.copy(
                useManualCounts = true,
                spareModules = currentSpares.spareModules,
                spareSmps = currentSpares.spareSmps,
                spareReceiverCards = currentSpares.spareReceiverCards,
                spareHub75Ribbons = currentSpares.spareHub75Ribbons,
                spareCat6Cables = currentSpares.spareCat6Cables,
                spareFastenerKits = currentSpares.spareFastenerKits,
            )
            when (field) {
                "modules" -> base.copy(spareModules = (base.spareModules + delta).coerceAtLeast(0))
                "smps" -> base.copy(spareSmps = (base.spareSmps + delta).coerceAtLeast(0))
                "rx" -> base.copy(spareReceiverCards = (base.spareReceiverCards + delta).coerceAtLeast(0))
                "hub75" -> base.copy(spareHub75Ribbons = (base.spareHub75Ribbons + delta).coerceAtLeast(0))
                "cat6" -> base.copy(spareCat6Cables = (base.spareCat6Cables + delta).coerceAtLeast(0))
                "kits" -> base.copy(spareFastenerKits = (base.spareFastenerKits + delta).coerceAtLeast(0))
                else -> base
            }
        }
    }

    fun resetSparesToAuto() {
        _sparesOverride.update { SparesOverride(preset = it.preset, useManualCounts = false) }
    }

    // Quote & Brand Profile actions
    fun updateQuotePricing(transform: (QuotePricingInput) -> QuotePricingInput) {
        _quotePricing.update(transform)
    }

    fun updateBrandProfile(transform: (BrandProfile) -> BrandProfile) {
        _brandProfile.update { current ->
            val updated = transform(current)
            brandPrefs.edit()
                .putString("company_name", updated.companyName)
                .putString("tagline", updated.tagline)
                .putString("phone", updated.phone)
                .putString("email", updated.email)
                .putString("website", updated.website)
                .putString("portal_url", updated.portalUrl)
                .putString("address", updated.address)
                .putString("gstin", updated.gstin)
                .putString("gst_note", updated.gstNote)
                .putString("hsn_code", updated.hsnCode)
                .putBoolean("show_qr", updated.showQrPlaceholder)
                .apply()
            updated
        }
    }

    fun selectStructureMetal(metalId: String?) {
        _calcInput.update { it.copy(structureOverrideMetalId = metalId) }
    }

    fun selectControllerBrand(brand: com.example.model.ControllerBrand) {
        _calcInput.update { it.copy(controllerBrand = brand) }
    }

    fun buildWhatsAppQuoteText(): String = QuoteAndPdfEngine.buildWhatsAppSummary(
        report = calcReport.value,
        pricing = _quotePricing.value,
        quote = quoteBreakdown.value,
        brand = _brandProfile.value,
    )

    private fun loadSavedBrandProfile(): BrandProfile {
        val d = BrandProfile()
        val savedPhone = brandPrefs.getString("phone", d.phone) ?: d.phone
        val savedEmail = brandPrefs.getString("email", d.email) ?: d.email
        val savedWebsite = brandPrefs.getString("website", d.website) ?: d.website
        return BrandProfile(
            companyName = brandPrefs.getString("company_name", d.companyName) ?: d.companyName,
            tagline = brandPrefs.getString("tagline", d.tagline) ?: d.tagline,
            phone = if (savedPhone.contains("98XXX")) d.phone else savedPhone,
            email = if (savedEmail == "sales@connectmediasolutions.in") d.email else savedEmail,
            website = if (savedWebsite == "calc.connectmediasolutions.in") d.website else savedWebsite,
            portalUrl = brandPrefs.getString("portal_url", d.portalUrl) ?: d.portalUrl,
            address = brandPrefs.getString("address", d.address) ?: d.address,
            gstin = brandPrefs.getString("gstin", d.gstin) ?: d.gstin,
            gstNote = brandPrefs.getString("gst_note", d.gstNote) ?: d.gstNote,
            hsnCode = brandPrefs.getString("hsn_code", d.hsnCode) ?: d.hsnCode,
            showQrPlaceholder = brandPrefs.getBoolean("show_qr", d.showQrPlaceholder),
        )
    }

    private fun roundNice(v: Double): Double = kotlin.math.round(v * 100.0) / 100.0
}
