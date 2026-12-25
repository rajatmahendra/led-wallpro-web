package com.example.model

enum class QuoteCurrency(val label: String, val symbol: String, val usdToInrRate: Double) {
    INR("INR (₹)", "₹", 84.0),
    USD("USD ($)", "$", 1.0),
}

enum class SparesPreset(val label: String, val modulePct: Double, val smpsPct: Double, val rxPct: Double) {
    MINIMAL("Minimal 2%", 0.02, 0.05, 0.03),
    STANDARD("Standard 5%", 0.05, 0.08, 0.05),
    CRITICAL("Critical 8%", 0.08, 0.12, 0.08),
}

data class SparesOverride(
    val preset: SparesPreset = SparesPreset.STANDARD,
    val useManualCounts: Boolean = false,
    val spareModules: Int = 2,
    val spareSmps: Int = 1,
    val spareReceiverCards: Int = 1,
    val spareHub75Ribbons: Int = 4,
    val spareCat6Cables: Int = 2,
    val spareFastenerKits: Int = 1,
)

data class BrandProfile(
    val companyName: String = "Connect Media Solutions",
    val tagline: String = "LED Video Walls • Field Engineering • Turnkey Signage",
    val phone: String = "+91 98XXX XXXXX",
    val email: String = "sales@connectmediasolutions.in",
    val website: String = "calc.connectmediasolutions.in",
    val city: String = "India",
    val gstNote: String = "Attach alongside Swipe Billing App GST Invoice",
    val hsnCode: String = "8528",
    val showQrPlaceholder: Boolean = true,
)

data class QuotePricingInput(
    val clientName: String = "Client Proposal",
    val quoteRef: String = "CMS-LED-2026-01",
    val currency: QuoteCurrency = QuoteCurrency.INR,
    val isInternalView: Boolean = false, // false = Client View (hides cost & margin!)
    val costPerSqFtInr: Double = 4200.0, // internal hardware + cabinet base cost
    val structureCostPerSqFtInr: Double = 650.0, // MS / Alloy frame & fabrication
    val installAndConfigInr: Double = 25000.0, // installation, DB cabling & NovaLCT
    val processorCostInr: Double = 55000.0, // sending card / video processor
    val sparesAllowanceInr: Double = 18000.0,
    val targetMarginPct: Double = 22.0,
    val gstPct: Double = 18.0,
    val validityDays: Int = 15,
    val internalNotes: String = "Confirm site scaffold/crane access & AC feeder point before final dispatch.",
)

data class QuoteBreakdown(
    val currency: QuoteCurrency,
    val isInternalView: Boolean,
    val hardwareBaseCost: Double,
    val structureBaseCost: Double,
    val processorBaseCost: Double,
    val installBaseCost: Double,
    val sparesBaseCost: Double,
    val totalInternalCost: Double,
    val marginPct: Double,
    val marginAmount: Double,
    val clientSubtotalExGst: Double,
    val gstPct: Double,
    val gstAmount: Double,
    val grandTotalIncGst: Double,
    val ratePerSqFtExGst: Double,
    val ratePerSqMExGst: Double,
)
