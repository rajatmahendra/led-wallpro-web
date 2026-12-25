package com.example

import com.example.engine.HardwareCalculatorEngine
import com.example.engine.QuoteAndPdfEngine
import com.example.model.BrandProfile
import com.example.model.LengthUnit
import com.example.model.QuoteCurrency
import com.example.model.QuotePricingInput
import com.example.model.SparesOverride
import com.example.model.SparesPreset
import com.example.model.WallConfigInput
import com.example.model.WallEnvironment
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class EngineeringAuditTest {

    @Test
    fun zeroNanInfinityInputsNeverProduceNaNOrDivisionByZero() {
        val badInput = WallConfigInput(
            useCustomModule = true,
            customModuleWidthMm = 0.0,
            customModuleHeightMm = Double.NaN,
            customModuleResW = 0,
            customModuleResH = -5,
            customModulePowerW = Double.POSITIVE_INFINITY,
            customModuleVoltageV = 0.0,
            widthInput = 0.0,
            heightInput = Double.NaN,
            acCableRunMeters = Double.NEGATIVE_INFINITY,
            dcJumperRunMeters = 0.0,
            dailyOperatingHours = Double.NaN,
            electricityRatePerKwh = -10.0,
        )
        val report = HardwareCalculatorEngine.calculate(badInput)
        assertTrue(report.areaSqMeters.isFinite() && report.areaSqMeters > 0.0)
        assertTrue(report.electricity.peakPowerKw.isFinite() && report.electricity.peakPowerKw > 0.0)
        assertTrue(report.wiring.dcVoltageDropVolts.isFinite())
        assertTrue(report.wiring.mainAcVoltageDropPct.isFinite())
        assertTrue(report.totalModules >= 1)
        assertTrue(report.cabinet.totalCabinets >= 1)
        assertTrue(report.engineeringDisclaimer.contains("Indicative engineering estimate"))
    }

    @Test
    fun extremeAspectRatioAndControllerLimitEmitWarnings() {
        val megaRibbon = WallConfigInput(
            environment = WallEnvironment.INDOOR,
            selectedPitchId = "p1_25_in",
            widthInput = 20.0,
            heightInput = 2.0,
            unit = LengthUnit.METERS,
        )
        val report = HardwareCalculatorEngine.calculate(megaRibbon)
        assertTrue(report.warnings.any { it.contains("Uncommon Aspect Ratio") })
        assertTrue(report.warnings.any { it.contains("Controller Limit Exceeded") })
    }

    @Test
    fun coastalMonsoonHumidityTriggersEnvironmentalWarningsAndSS316() {
        val outdoor = WallConfigInput(
            environment = WallEnvironment.OUTDOOR,
            isCoastalOrHighWind = true,
            isMonsoonExposure = true,
            humidityPercent = 88,
            widthInput = 16.0,
            heightInput = 10.0,
            unit = LengthUnit.FEET,
        )
        val report = HardwareCalculatorEngine.calculate(outdoor)
        assertTrue(report.windSpeedKmh == 150)
        assertTrue(report.windPressureNm2 > 1000.0)
        assertTrue(report.warnings.any { it.contains("Coastal Salt-Spray") })
        assertTrue(report.warnings.any { it.contains("Monsoon Exposure") })
        assertTrue(report.warnings.any { it.contains("High Humidity") })
        assertTrue(report.structure.fastenerSpec.contains("SS316"))
    }

    @Test
    fun sparesKitScalesAndRespectsManualOverride() {
        val input = WallConfigInput(widthInput = 20.0, heightInput = 12.0, unit = LengthUnit.FEET)
        val minReport = HardwareCalculatorEngine.calculate(input, SparesOverride(preset = SparesPreset.MINIMAL))
        val critReport = HardwareCalculatorEngine.calculate(input, SparesOverride(preset = SparesPreset.CRITICAL))
        assertTrue(critReport.spares.spareModules >= minReport.spares.spareModules)

        val manual = HardwareCalculatorEngine.calculate(
            input,
            SparesOverride(useManualCounts = true, spareModules = 9, spareSmps = 4, spareFastenerKits = 3),
        )
        assertTrue(manual.spares.spareModules == 9)
        assertTrue(manual.spares.spareSmps == 4)
        assertTrue(manual.spares.spareFastenerKits == 3)
    }

    @Test
    fun clientViewWhatsAppSummaryHidesInternalMargins() {
        val input = WallConfigInput(widthInput = 12.0, heightInput = 8.0, unit = LengthUnit.FEET)
        val report = HardwareCalculatorEngine.calculate(input)
        val brand = BrandProfile()

        val clientPricing = QuotePricingInput(currency = QuoteCurrency.INR, isInternalView = false, targetMarginPct = 25.0)
        val clientQuote = QuoteAndPdfEngine.calculateQuote(report, clientPricing)
        val clientText = QuoteAndPdfEngine.buildWhatsAppSummary(report, clientPricing, clientQuote, brand)
        assertFalse(clientText.contains("Internal Base Cost"))
        assertFalse(clientText.contains("Target Margin"))
        assertTrue(clientText.contains("Connect Media Solutions", ignoreCase = true))
        assertTrue(clientText.contains("Swipe Billing App"))
        assertTrue(clientText.contains("₹"))

        val internalPricing = clientPricing.copy(isInternalView = true)
        val internalQuote = QuoteAndPdfEngine.calculateQuote(report, internalPricing)
        val internalText = QuoteAndPdfEngine.buildWhatsAppSummary(report, internalPricing, internalQuote, brand)
        assertTrue(internalText.contains("Internal Base Cost"))
        assertTrue(internalText.contains("Target Margin"))
    }
}
