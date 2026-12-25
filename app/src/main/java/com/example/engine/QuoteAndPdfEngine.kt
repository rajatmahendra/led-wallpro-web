package com.example.engine

import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import com.example.R
import android.net.Uri
import android.os.Build
import android.os.CancellationSignal
import android.os.Environment
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import android.print.PrintManager
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.example.model.BrandProfile
import com.example.model.QuoteBreakdown
import com.example.model.QuoteCurrency
import com.example.model.QuotePricingInput
import com.example.model.WallEngineeringReport
import com.example.model.WallEnvironment
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToLong

object QuoteAndPdfEngine {

    /**
     * Suggests realistic base hardware + cabinet cost per sq.ft in INR
     * based on environment and pixel pitch.
     */
    fun suggestHardwareCostPerSqFtInr(pitchMm: Double, environment: WallEnvironment): Double {
        return if (environment == WallEnvironment.INDOOR) {
            when {
                pitchMm <= 1.0 -> 19500.0
                pitchMm <= 1.3 -> 13500.0
                pitchMm <= 1.6 -> 9800.0
                pitchMm <= 1.9 -> 7200.0
                pitchMm <= 2.1 -> 6100.0
                pitchMm <= 2.6 -> 4600.0
                pitchMm <= 3.1 -> 3900.0
                else -> 3400.0
            }
        } else {
            when {
                pitchMm <= 2.6 -> 7400.0
                pitchMm <= 3.2 -> 6400.0
                pitchMm <= 4.1 -> 5200.0
                pitchMm <= 5.1 -> 4400.0
                pitchMm <= 6.8 -> 3600.0
                pitchMm <= 8.2 -> 3100.0
                else -> 2650.0
            }
        }
    }

    fun calculateQuote(
        report: WallEngineeringReport,
        pricing: QuotePricingInput,
    ): QuoteBreakdown {
        val divisor = if (pricing.currency == QuoteCurrency.USD) pricing.currency.usdToInrRate else 1.0
        val areaFt2 = max(1.0, report.areaSqFeet)
        val areaM2 = max(0.1, report.areaSqMeters)

        val hwBaseInr = areaFt2 * pricing.costPerSqFtInr.coerceAtLeast(0.0)
        val structBaseInr = areaFt2 * pricing.structureCostPerSqFtInr.coerceAtLeast(0.0)
        val procBaseInr = pricing.processorCostInr.coerceAtLeast(0.0)
        val installBaseInr = pricing.installAndConfigInr.coerceAtLeast(0.0)
        val sparesBaseInr = pricing.sparesAllowanceInr.coerceAtLeast(0.0)

        val totalInternalInr = hwBaseInr + structBaseInr + procBaseInr + installBaseInr + sparesBaseInr
        val safeMarginPct = pricing.targetMarginPct.coerceIn(0.0, 150.0)
        val marginInr = totalInternalInr * (safeMarginPct / 100.0)
        val subtotalInr = totalInternalInr + marginInr
        val safeGstPct = pricing.gstPct.coerceIn(0.0, 28.0)
        val gstInr = subtotalInr * (safeGstPct / 100.0)
        val grandInr = subtotalInr + gstInr

        val hw = hwBaseInr / divisor
        val struct = structBaseInr / divisor
        val proc = procBaseInr / divisor
        val inst = installBaseInr / divisor
        val spr = sparesBaseInr / divisor
        val internal = totalInternalInr / divisor
        val margin = marginInr / divisor
        val subtotal = subtotalInr / divisor
        val gst = gstInr / divisor
        val grand = grandInr / divisor

        return QuoteBreakdown(
            currency = pricing.currency,
            isInternalView = pricing.isInternalView,
            hardwareBaseCost = hw,
            structureBaseCost = struct,
            processorBaseCost = proc,
            installBaseCost = inst,
            sparesBaseCost = spr,
            totalInternalCost = internal,
            marginPct = safeMarginPct,
            marginAmount = margin,
            clientSubtotalExGst = subtotal,
            gstPct = safeGstPct,
            gstAmount = gst,
            grandTotalIncGst = grand,
            ratePerSqFtExGst = subtotal / areaFt2,
            ratePerSqMExGst = subtotal / areaM2,
        )
    }

    fun formatMoney(amount: Double, currency: QuoteCurrency): String {
        val safe = if (amount.isFinite()) amount else 0.0
        return if (currency == QuoteCurrency.INR) {
            val nf = NumberFormat.getIntegerInstance(Locale("en", "IN"))
            "₹${nf.format(safe.roundToLong())}"
        } else {
            val nf = NumberFormat.getIntegerInstance(Locale.US)
            "$${nf.format(safe.roundToLong())}"
        }
    }

    /**
     * Generates a crisp WhatsApp-formatted summary designed to attach cleanly
     * alongside Swipe Billing App GST invoices. Strictly hides internal cost & margin
     * when pricing.isInternalView == false.
     */
    fun buildWhatsAppSummary(
        report: WallEngineeringReport,
        pricing: QuotePricingInput,
        quote: QuoteBreakdown,
        brand: BrandProfile,
    ): String {
        val pitchLabel = report.pitchSpec?.code ?: "Custom ${report.moduleWidthMm.toInt()}×${report.moduleHeightMm.toInt()}mm"
        val dateStr = SimpleDateFormat("dd MMM yyyy", Locale.US).format(Date())
        return buildString {
            appendLine("*${brand.companyName.uppercase()}* — LED Video Wall Estimate")
            if (pricing.isInternalView) {
                appendLine("_INTERNAL COST & MARGIN SHEET (Do Not Forward to Client)_")
            }
            appendLine("Ref: ${pricing.quoteRef} • $dateStr")
            appendLine("Client/Site: ${pricing.clientName} (${report.input.buildName})")
            appendLine()
            appendLine("*1. Display Specifications*")
            appendLine("• Type: ${report.input.environment.label} • ${report.input.mountingType.label}")
            appendLine("• Pixel Pitch: *$pitchLabel* (${report.pitchSpec?.ledPackage ?: "SMD"})")
            appendLine("• Wall Size: *${f2(report.exactWidthFeet)} × ${f2(report.exactHeightFeet)} ft* (${f2(report.exactWidthMeters)} × ${f2(report.exactHeightMeters)} m)")
            appendLine("• Area: ${f1(report.areaSqFeet)} ft² (${f2(report.areaSqMeters)} m²) • ${report.aspectRatioText}")
            appendLine("• Resolution: *${report.totalResW} × ${report.totalResH} px* (${f1(report.totalPixels / 1_000_000.0)} MP)")
            if (report.cabinet.isMagneticFrame) {
                appendLine("• Mount: *0 Cabinets* — ${report.totalModules} modules by ${report.cabinet.magneticPillarsCount}× magnets on MS Frame")
                appendLine("• MS Frame: ${report.structure.frameProfileSpec}")
            } else {
                appendLine("• Cabinet: ${report.cabinet.totalCabinets}× ${report.cabinet.recommended.name} (${report.cabinet.recommended.ipRating})")
            }
            appendLine("• Structure Metal: *${report.structure.primaryMetal.shortName}* (${report.structure.fastenerSpec})")
            appendLine()
            appendLine("*2. Power & Electrical Estimate*")
            appendLine("• Peak Load: *${f2(report.electricity.peakPowerKw)} kW* (${f2(report.electricity.apparentPowerKva)} kVA) | Avg: ${f2(report.electricity.averagePowerKw)} kW")
            appendLine("• ${report.perPhaseLoadHint}")
            appendLine("• Breaker: ${report.powerResources.mainBreakerLabel}")
            appendLine("• SMPS: ${report.powerResources.smpsCountRequired}× ${report.powerResources.smpsLabel}")
            if (report.windLoadKn > 0) {
                appendLine("• Wind Load @${report.windSpeedKmh}km/h: ${f1(report.windLoadKn)} kN (${f0(report.windPressureNm2)} N/m²)")
            }
            appendLine()
            val ps = report.projectSolution
            appendLine("*3. Project Solution & BOM (${ps.brand.label})*")
            appendLine("• Controller: *${if (ps.controllerQty > 1) "${ps.controllerQty}× " else ""}${ps.controller.brand} ${ps.controller.model}* (max ${f2(ps.controller.maxPixelsTotal / 1_000_000.0)}M px)")
            appendLine("• Receiving Cards: *${ps.receivingCardCount}× ${ps.receivingCard.model}* (${ps.rxBasisNote})")
            ps.bomItems.forEach { appendLine("• ${it.quantity}× ${it.label} (${it.note})") }
            appendLine("• Software: ${ps.softwareStack.joinToString(" / ") { it.name }}")
            appendLine()
            appendLine("*4. Field Spares Kit Included*")
            appendLine("• ${report.spares.spareModules}× LED Modules (same bin/batch)")
            appendLine("• ${report.spares.spareSmps}× SMPS • ${report.spares.spareReceiverCards}× Pre-flashed RX Cards")
            appendLine("• ${report.spares.spareHub75Ribbons}× HUB75 Ribbons • ${report.spares.spareCat6Cables}× Cat6 STP • ${report.spares.spareFastenerKits}× SS304/Sealant Kit")
            appendLine()
            appendLine("*5. Commercial Summary (${quote.currency.label})*")
            if (pricing.isInternalView) {
                appendLine("• Internal Base Cost: ${formatMoney(quote.totalInternalCost, quote.currency)}")
                appendLine("• Target Margin (${f1(quote.marginPct)}%): ${formatMoney(quote.marginAmount, quote.currency)}")
            }
            appendLine("• Subtotal (Ex-GST, HSN ${brand.hsnCode}): ${formatMoney(quote.clientSubtotalExGst, quote.currency)}")
            appendLine("• Rate: ~${formatMoney(quote.ratePerSqFtExGst, quote.currency)}/ft²")
            appendLine("• GST (${f0(quote.gstPct)}%): ${formatMoney(quote.gstAmount, quote.currency)}")
            appendLine("• *Total Inc. GST: ${formatMoney(quote.grandTotalIncGst, quote.currency)}*")
            appendLine("_${brand.gstNote} • Valid ${pricing.validityDays} days_")
            appendLine()
            appendLine("_${report.engineeringDisclaimer}_")
            appendLine("GSTIN: ${brand.gstin} • ${brand.phone} • ${brand.website}")
            appendLine("${brand.address}")
        }
    }

    /**
     * Mandatory, immutable watermark identity for Connect Media Solutions.
     * Deliberately decoupled from editable BrandProfile / white-label fields.
     */
    private object LockedCmsWatermark {
        const val COMPANY = "CONNECT MEDIA SOLUTIONS"
        const val GSTIN = "GSTIN: 09AOXPR4212G1ZI"
        const val ADDRESS = "CK 15/13, Sudiya, Varanasi, UP — 221001"
        const val CONTACT = "+91 8299883006 • info@connectmediasolutions.in"
        const val WEBSITE = "connectmediasolutions.in"
        const val ANGLE_DEG = -28f
    }

    /**
     * Draws a high-DPI tiled diagonal (-28 deg) dual-tone watermark across the full page.
     * Light + dark subtle passes ensure legibility on both light cards and dark header/3D regions.
     */
    private fun drawLockedWatermarkOverlay(canvas: Canvas, pageW: Float, pageH: Float) {
        val saveCount = canvas.save()
        canvas.clipRect(0f, 0f, pageW, pageH)

        // Subtle dual-tone paints so watermark stays readable on both white cards & dark 3D/header areas
        val titleDark = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(24, 15, 23, 42)
            textSize = 11.2f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
            letterSpacing = 0.06f
        }
        val titleLight = Paint(titleDark).apply {
            color = Color.argb(30, 255, 255, 255)
        }
        val lineDark = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(22, 15, 23, 42)
            textSize = 6.5f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
        val lineLight = Paint(lineDark).apply {
            color = Color.argb(28, 255, 255, 255)
        }
        val subDark = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(20, 15, 23, 42)
            textSize = 5.9f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
            textAlign = Paint.Align.CENTER
        }
        val subLight = Paint(subDark).apply {
            color = Color.argb(26, 255, 255, 255)
        }
        val borderDark = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = Color.argb(14, 15, 23, 42)
            strokeWidth = 0.7f
        }
        val borderLight = Paint(borderDark).apply {
            color = Color.argb(18, 255, 255, 255)
        }

        // Rotate around page center so every corner stays covered by the diagonal grid
        canvas.translate(pageW * 0.5f, pageH * 0.5f)
        canvas.rotate(LockedCmsWatermark.ANGLE_DEG)

        val tileW = 248f
        val tileH = 126f
        val halfSpan = 820f
        var rowIdx = 0
        var cy = -halfSpan
        while (cy <= halfSpan) {
            val rowOffset = if (rowIdx % 2 == 0) 0f else tileW * 0.5f
            var cx = -halfSpan - tileW * 0.5f + rowOffset
            while (cx <= halfSpan + tileW * 0.5f) {
                val frame = RectF(cx - 102f, cy - 28f, cx + 102f, cy + 31f)
                val lightFrame = RectF(frame.left + 0.8f, frame.top + 0.8f, frame.right + 0.8f, frame.bottom + 0.8f)
                canvas.drawRoundRect(lightFrame, 5f, 5f, borderLight)
                canvas.drawRoundRect(frame, 5f, 5f, borderDark)

                // Light halo pass (slightly offset) for dark headers & 3D renders
                canvas.drawText(LockedCmsWatermark.COMPANY, cx + 0.8f, cy - 11.2f, titleLight)
                canvas.drawText(LockedCmsWatermark.GSTIN, cx + 0.8f, cy - 0.8f, lineLight)
                canvas.drawText(LockedCmsWatermark.ADDRESS, cx + 0.8f, cy + 8.6f, subLight)
                canvas.drawText(LockedCmsWatermark.CONTACT, cx + 0.8f, cy + 17.4f, subLight)
                canvas.drawText(LockedCmsWatermark.WEBSITE, cx + 0.8f, cy + 25.8f, lineLight)

                // Dark slate pass for crisp subtle contrast on white/light cards
                canvas.drawText(LockedCmsWatermark.COMPANY, cx, cy - 12f, titleDark)
                canvas.drawText(LockedCmsWatermark.GSTIN, cx, cy - 1.6f, lineDark)
                canvas.drawText(LockedCmsWatermark.ADDRESS, cx, cy + 7.8f, subDark)
                canvas.drawText(LockedCmsWatermark.CONTACT, cx, cy + 16.6f, subDark)
                canvas.drawText(LockedCmsWatermark.WEBSITE, cx, cy + 25f, lineDark)

                cx += tileW
            }
            cy += tileH
            rowIdx++
        }
        canvas.restoreToCount(saveCount)
    }

    /**
     * Generates a flattened, high-DPI rasterized A4 PDF quotation (595 × 842 pt).
     * Every page is rendered offscreen with the locked Connect Media Solutions watermark
     * composited directly into the bitmap so text/watermark cannot be selected, edited, or deleted.
     */
    fun generateOnePageQuotePdf(
        context: Context,
        report: WallEngineeringReport,
        pricing: QuotePricingInput,
        quote: QuoteBreakdown,
        brand: BrandProfile,
    ): File {
        val pageW = 595
        val pageH = 842
        // 2.5x A4 = 1488 x 2105 px (~180 DPI) — sharp text while safe for low-RAM Android devices
        val rasterScale = 2.5f
        val rasterW = (pageW * rasterScale).toInt()
        val rasterH = (pageH * rasterScale).toInt()

        val doc = PdfDocument()
        val logoBmp = runCatching {
            BitmapFactory.decodeResource(context.resources, R.drawable.cms_logo)
        }.getOrNull()

        val darkBg = Color.parseColor("#0B111E")
        val cyan = Color.parseColor("#00A8CC")
        val amber = Color.parseColor("#D97706")
        val slateText = Color.parseColor("#1E293B")
        val mutedText = Color.parseColor("#64748B")
        val boxBg = Color.parseColor("#F1F5F9")
        val borderCol = Color.parseColor("#CBD5E1")
        val greenBg = Color.parseColor("#ECFDF5")
        val greenText = Color.parseColor("#065F46")
        val footerTop = 742f
        val pitchLabel = report.pitchSpec?.code ?: "Custom Module"
        val dateStr = SimpleDateFormat("dd MMM yyyy", Locale.US).format(Date())

        val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            color = borderCol
            strokeWidth = 0.8f
        }
        val titleP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 16f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        val subP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#CBD5E1")
            textSize = 8.5f
        }
        val headP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = darkBg
            textSize = 9.5f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        val bodyP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = slateText
            textSize = 8.2f
        }
        val bodyBoldP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = slateText
            textSize = 8.2f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        val mutedP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = mutedText
            textSize = 7.4f
        }
        val refP = Paint(subP).apply { textAlign = Paint.Align.RIGHT }
        val bmpPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

        // ── PAGE 1 (OFFSCREEN RASTER + LOCKED WATERMARK) ─────────────────────
        val p1Bmp = Bitmap.createBitmap(rasterW, rasterH, Bitmap.Config.ARGB_8888)
        val c = Canvas(p1Bmp)
        c.drawColor(Color.WHITE)
        c.scale(rasterScale, rasterScale)

        // Header Bar (allows custom white-label brand alongside locked CMS watermark)
        fill.color = darkBg
        c.drawRect(0f, 0f, pageW.toFloat(), 88f, fill)
        fill.color = cyan
        c.drawRect(0f, 84f, pageW.toFloat(), 88f, fill)

        val textStartX = if (logoBmp != null) {
            val dest = RectF(26f, 18f, 76f, 68f)
            c.drawBitmap(logoBmp, null, dest, bmpPaint)
            86f
        } else {
            28f
        }

        c.drawText(brand.companyName.ifBlank { "Connect Media Solutions" }, textStartX, 33f, titleP)
        c.drawText(brand.tagline, textStartX, 47f, subP)
        c.drawText("${brand.phone}  |  ${brand.website}  |  GSTIN: ${brand.gstin}", textStartX, 61f, subP)
        c.drawText(brand.address.take(64), textStartX, 74f, Paint(subP).apply { textSize = 7.1f })

        val badgeText = if (pricing.isInternalView) "INTERNAL ESTIMATE" else "CLIENT QUOTATION"
        fill.color = if (pricing.isInternalView) amber else cyan
        c.drawRoundRect(RectF(435f, 20f, 567f, 42f), 11f, 11f, fill)
        val badgeP = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 8f
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
            textAlign = Paint.Align.CENTER
        }
        c.drawText(badgeText, 501f, 34f, badgeP)
        c.drawText("Ref: ${pricing.quoteRef}", 567f, 56f, refP)
        c.drawText("Date: $dateStr", 567f, 69f, refP)

        var y = 104f
        // Client & Project Meta
        fill.color = boxBg
        c.drawRoundRect(RectF(28f, y, 567f, y + 40f), 6f, 6f, fill)
        c.drawRoundRect(RectF(28f, y, 567f, y + 40f), 6f, 6f, stroke)
        c.drawText("CLIENT / SITE:", 38f, y + 15f, mutedP)
        c.drawText("${pricing.clientName} — ${report.input.buildName}", 38f, y + 29f, headP)
        c.drawText("SCREEN TYPE & PITCH:", 350f, y + 15f, mutedP)
        c.drawText("${report.input.environment.label} • $pitchLabel • ${report.input.mountingType.label}", 350f, y + 29f, bodyBoldP)
        y += 54f

        // 2-Column Engineering Specs
        fun drawSectionBox(x: Float, top: Float, width: Float, h: Float, heading: String, rows: List<Pair<String, String>>) {
            fill.color = Color.WHITE
            c.drawRoundRect(RectF(x, top, x + width, top + h), 6f, 6f, fill)
            c.drawRoundRect(RectF(x, top, x + width, top + h), 6f, 6f, stroke)
            fill.color = boxBg
            c.drawRoundRect(RectF(x, top, x + width, top + 20f), 6f, 6f, fill)
            c.drawText(heading, x + 10f, top + 13.5f, headP)
            var ry = top + 31f
            rows.forEach { (k, v) ->
                c.drawText(k, x + 10f, ry, mutedP)
                val vp = Paint(bodyBoldP).apply { textAlign = Paint.Align.RIGHT }
                c.drawText(v.take(36), x + width - 10f, ry, vp)
                ry += 13.0f
            }
        }

        drawSectionBox(
            28f, y, 262f, 128f, if (report.cabinet.isMagneticFrame) "DISPLAY MATRIX & MAGNETIC MS FRAME" else "DISPLAY MATRIX, CABINET & VIEWING",
            listOf(
                "Wall Size (ft)" to "${f2(report.exactWidthFeet)} × ${f2(report.exactHeightFeet)} ft",
                "Wall Size (m)" to "${f2(report.exactWidthMeters)} × ${f2(report.exactHeightMeters)} m",
                "Area / Ratio" to "${f1(report.areaSqFeet)} ft² (${report.aspectRatioText})",
                (if (report.cabinet.isMagneticFrame) "Mag Module Grid" else "Matrix (Mod / Cab)") to (if (report.cabinet.isMagneticFrame) "${report.modulesCols}×${report.modulesRows} mod (0 cab)" else "${report.modulesCols}×${report.modulesRows} mod • ${report.cabinet.cabinetCols}×${report.cabinet.cabinetRows} cab"),
                "Resolution" to "${report.totalResW} × ${report.totalResH} px (${f1(report.totalPixels / 1_000_000.0)} MP)",
                "Viewing Dist." to "Min ${f1(report.minViewDistM)}m • Opt ${f1(report.optViewDistM)}m",
                (if (report.cabinet.isMagneticFrame) "Magnets / Weight" else "Cabinet / Weight") to (if (report.cabinet.isMagneticFrame) "${report.cabinet.magneticPillarsCount}× mag • ${f0(report.totalWeightKg)} kg" else "${report.cabinet.recommended.ipRating} • ${f0(report.totalWeightKg)} kg"),
            ),
        )
        drawSectionBox(
            305f, y, 262f, 128f, "ELECTRICAL, WIRING & METAL",
            listOf(
                "Peak / Avg Load" to "${f2(report.electricity.peakPowerKw)} kW / ${f2(report.electricity.averagePowerKw)} kW",
                "Main / Branch MCB" to "${report.powerResources.mainBreakerLabel.take(20)} / ${report.wiring.branchCircuitsCount}×",
                "SMPS Units" to "${report.powerResources.smpsCountRequired}× ${report.powerResources.smpsLabel.substringBefore(" ")}A (${report.powerResources.generatorKvaRecommended}kVA DG)",
                "Main AC Feeder" to "${f1(report.wiring.mainAcCableMm2)}mm² (${report.wiring.mainAcAwg}) Cu",
                "DC 5V / Drop" to "${f1(report.wiring.dcJumperCableMm2)}mm² • ΔV ${f2(report.wiring.dcVoltageDropVolts)}V",
                "Data / Controller" to "${report.wiring.ethernetPortsPrimary} port • ${report.projectSolution.controller.model}",
                "Frame Metal" to "${report.structure.primaryMetal.shortName} • ${if (report.cabinet.isMagneticFrame) "Magnets" else if (report.input.isCoastalOrHighWind) "SS316" else "SS304"}",
            ),
        )
        y += 136f

        // Mini Cabinet / Magnetic Matrix Visual & Wind Strip
        fill.color = Color.parseColor("#FFFBEB")
        c.drawRoundRect(RectF(28f, y, 567f, y + 38f), 6f, 6f, fill)
        val warnStroke = Paint(stroke).apply { color = Color.parseColor("#F59E0B") }
        c.drawRoundRect(RectF(28f, y, 567f, y + 38f), 6f, 6f, warnStroke)
        val envSummary = if (report.windLoadKn > 0) {
            "Wind @${report.windSpeedKmh} km/h: ${f1(report.windLoadKn)} kN (${f0(report.windPressureNm2)} N/m²) • RH ${report.input.humidityPercent}% • ${report.perPhaseLoadHint}"
        } else {
            "Indoor: ${report.input.ambientTempC}°C ambient, ${report.input.humidityPercent}% RH • ${report.perPhaseLoadHint}"
        }
        c.drawText(if (report.cabinet.isMagneticFrame) "MAGNETIC MS FRAME (CABINETLESS) & ENVIRONMENT" else "CABINET LAYOUT & ENVIRONMENT", 38f, y + 13f, Paint(headP).apply { color = amber; textSize = 7.4f })
        c.drawText(envSummary.take(80), 38f, y + 26f, bodyP)
        val gCols = (if (report.cabinet.isMagneticFrame) report.modulesCols else report.cabinet.cabinetCols).coerceAtLeast(1)
        val gRows = (if (report.cabinet.isMagneticFrame) report.modulesRows else report.cabinet.cabinetRows).coerceAtLeast(1)
        val cellWmm = if (report.cabinet.isMagneticFrame) {
            (report.pitchSpec?.moduleWidthMm ?: 320).coerceAtLeast(1).toFloat()
        } else {
            report.cabinet.recommended.widthMm.coerceAtLeast(1).toFloat()
        }
        val cellHmm = if (report.cabinet.isMagneticFrame) {
            (report.pitchSpec?.moduleHeightMm ?: 160).coerceAtLeast(1).toFloat()
        } else {
            report.cabinet.recommended.heightMm.coerceAtLeast(1).toFloat()
        }
        val boxMaxW = 64f
        val boxMaxH = 28f
        val gridAspect = (gCols * cellWmm) / (gRows * cellHmm)
        val gw: Float
        val gh: Float
        if (gridAspect >= boxMaxW / boxMaxH) {
            gw = boxMaxW
            gh = (boxMaxW / gridAspect).coerceAtLeast(8f)
        } else {
            gh = boxMaxH
            gw = (boxMaxH * gridAspect).coerceAtLeast(8f)
        }
        val gx0 = 492f + (boxMaxW - gw) * 0.5f
        val gy0 = y + 6f + (boxMaxH - gh) * 0.5f
        val cellW = gw / gCols
        val cellH = gh / gRows
        fill.color = Color.parseColor("#0B111E")
        c.drawRect(gx0, gy0, gx0 + gw, gy0 + gh, fill)
        val lineW = (minOf(cellW, cellH) * 0.14f).coerceIn(0.18f, 0.7f)
        val gridStroke = Paint(stroke).apply { color = cyan; strokeWidth = lineW }
        for (gc in 0..gCols) {
            val lx = gx0 + gc * cellW
            c.drawLine(lx, gy0, lx, gy0 + gh, gridStroke)
        }
        for (gr in 0..gRows) {
            val ly = gy0 + gr * cellH
            c.drawLine(gx0, ly, gx0 + gw, ly, gridStroke)
        }
        y += 45f

        // Project Solution & BOM Details Box
        val ps = report.projectSolution
        val bomH = 68f
        fill.color = Color.WHITE
        c.drawRoundRect(RectF(28f, y, 567f, y + bomH), 6f, 6f, fill)
        c.drawRoundRect(RectF(28f, y, 567f, y + bomH), 6f, 6f, stroke)
        fill.color = boxBg
        c.drawRoundRect(RectF(28f, y, 567f, y + 18f), 6f, 6f, fill)
        val swNames = ps.softwareStack.joinToString(" / ") { it.name }
        c.drawText("PROJECT SOLUTION & BOM (${ps.brand.label.uppercase()} • $swNames)", 38f, y + 12.2f, headP)
        val ctrlLabel = "${if (ps.controllerQty > 1) "${ps.controllerQty}× " else ""}${ps.controller.brand} ${ps.controller.model} (max ${f2(ps.controller.maxPixelsTotal / 1_000_000.0)}M px)"
        c.drawText("Controller: $ctrlLabel", 38f, y + 30.5f, bodyBoldP)
        c.drawText("RX Cards: ${ps.receivingCardCount}× ${ps.receivingCard.model} (${ps.receivingCard.capacityLabel})", 305f, y + 30.5f, bodyBoldP)

        val bomLine1 = ps.bomItems.take(3).joinToString("   •   ") { "${it.quantity}× ${it.label}" }
        val bomLine2 = ps.bomItems.drop(3).joinToString("   •   ") { "${it.quantity}× ${it.label} (${it.note.take(28)})" }
        c.drawText(bomLine1.take(98), 38f, y + 45.5f, Paint(bodyP).apply { textSize = 7.4f })
        if (bomLine2.isNotBlank()) {
            c.drawText(bomLine2.take(102), 38f, y + 58.5f, Paint(mutedP).apply { textSize = 7.0f })
        }
        y += bomH + 8f

        // Spares Kit Box
        fill.color = Color.WHITE
        c.drawRoundRect(RectF(28f, y, 567f, y + 66f), 6f, 6f, fill)
        c.drawRoundRect(RectF(28f, y, 567f, y + 66f), 6f, 6f, stroke)
        fill.color = boxBg
        c.drawRoundRect(RectF(28f, y, 567f, y + 18f), 6f, 6f, fill)
        c.drawText("RECOMMENDED FIELD SPARES KIT (${report.spares.environmentScaleNote})", 38f, y + 12.2f, headP)

        c.drawText("• ${report.spares.spareModules}× LED Modules (same bin/batch)", 38f, y + 30f, bodyBoldP)
        c.drawText("• ${report.spares.spareSmps}× SMPS Power Supplies", 240f, y + 30f, bodyBoldP)
        c.drawText("• ${report.spares.spareReceiverCards}× Pre-flashed RX Cards", 405f, y + 30f, bodyBoldP)
        c.drawText("• ${report.spares.spareHub75Ribbons}× HUB75 Ribbon Cables", 38f, y + 43.5f, bodyP)
        c.drawText("• ${report.spares.spareCat6Cables}× Shielded Cat6 STP Cables", 240f, y + 43.5f, bodyP)
        c.drawText("• ${report.spares.spareFastenerKits}× SS304 Fastener / Sealant Kit", 405f, y + 43.5f, bodyP)
        c.drawText(report.spares.moduleBinNote, 38f, y + 57f, mutedP)
        y += 74f

        // Pricing Table
        val pricingHeight = if (pricing.isInternalView) 186f else 144f
        fill.color = Color.WHITE
        c.drawRoundRect(RectF(28f, y, 567f, y + pricingHeight), 6f, 6f, fill)
        c.drawRoundRect(RectF(28f, y, 567f, y + pricingHeight), 6f, 6f, stroke)
        fill.color = boxBg
        c.drawRoundRect(RectF(28f, y, 567f, y + 20f), 6f, 6f, fill)
        c.drawText("COMMERCIAL QUOTATION (${quote.currency.label} • HSN ${brand.hsnCode})", 38f, y + 13.5f, headP)

        var py = y + 34f
        fun priceRow(label: String, valStr: String, bold: Boolean = false, colorOverride: Int? = null) {
            val lp = if (bold) Paint(bodyBoldP) else Paint(bodyP)
            val vp = Paint(lp).apply { textAlign = Paint.Align.RIGHT }
            if (colorOverride != null) {
                lp.color = colorOverride
                vp.color = colorOverride
            }
            c.drawText(label, 38f, py, lp)
            c.drawText(valStr, 555f, py, vp)
            py += 14.5f
        }

        if (pricing.isInternalView) {
            priceRow("Internal Hardware & Cabinet Base (${f1(report.areaSqFeet)} ft²)", formatMoney(quote.hardwareBaseCost, quote.currency))
            priceRow("Structure Fabrication (${report.structure.primaryMetal.shortName})", formatMoney(quote.structureBaseCost, quote.currency))
            priceRow("Processor / Controller (${report.wiring.recommendedController.model})", formatMoney(quote.processorBaseCost, quote.currency))
            priceRow("Installation, DB Cabling & Commissioning", formatMoney(quote.installBaseCost, quote.currency))
            priceRow("Field Spares Allowance", formatMoney(quote.sparesBaseCost, quote.currency))
            c.drawLine(38f, py - 9f, 555f, py - 9f, stroke)
            priceRow("Total Internal Cost", formatMoney(quote.totalInternalCost, quote.currency), bold = true)
            priceRow("Internal Margin (${f1(quote.marginPct)}%)", formatMoney(quote.marginAmount, quote.currency), bold = true, colorOverride = amber)
        } else {
            priceRow("LED Video Wall Turnkey Display System (${f1(report.areaSqFeet)} ft² • $pitchLabel)", formatMoney(quote.hardwareBaseCost + quote.structureBaseCost + (quote.marginAmount * 0.72), quote.currency))
            priceRow("Video Processor (${report.wiring.recommendedController.brand} ${report.wiring.recommendedController.model})", formatMoney(quote.processorBaseCost + (quote.marginAmount * 0.14), quote.currency))
            priceRow("Installation, Structural Mounting & Calibration", formatMoney(quote.installBaseCost + (quote.marginAmount * 0.10), quote.currency))
            priceRow("Recommended Field Spares Kit (same bin/batch)", formatMoney(quote.sparesBaseCost + (quote.marginAmount * 0.04), quote.currency))
        }

        c.drawLine(38f, py - 9f, 555f, py - 9f, stroke)
        priceRow("Subtotal (Ex-GST)  •  ~${formatMoney(quote.ratePerSqFtExGst, quote.currency)}/ft²", formatMoney(quote.clientSubtotalExGst, quote.currency), bold = true)
        priceRow("GST (${f0(quote.gstPct)}% — ${brand.gstNote})", formatMoney(quote.gstAmount, quote.currency))

        fill.color = greenBg
        c.drawRoundRect(RectF(36f, py - 11f, 559f, py + 15f), 4f, 4f, fill)
        val totalP = Paint(headP).apply { color = greenText; textSize = 11f }
        val totalVP = Paint(totalP).apply { textAlign = Paint.Align.RIGHT }
        c.drawText("TOTAL PAYABLE (INC. GST)", 46f, py + 6f, totalP)
        c.drawText(formatMoney(quote.grandTotalIncGst, quote.currency), 551f, py + 6f, totalVP)
        y += pricingHeight + 16f

        if (pricing.isInternalView && pricing.internalNotes.isNotBlank()) {
            c.drawText("Internal Note: ${pricing.internalNotes.take(96)}", 28f, y + 6f, Paint(mutedP).apply { color = amber })
        }

        // Footer, Branding, QR Slot & Mandatory Locked Attribution
        c.drawLine(28f, footerTop, 567f, footerTop, stroke)
        c.drawText("Terms: Quote valid ${pricing.validityDays} days • ${brand.gstNote} • Subject to site survey verification.", 28f, footerTop + 15f, bodyP)
        c.drawText(report.engineeringDisclaimer, 28f, footerTop + 29f, Paint(bodyBoldP).apply { color = amber })
        c.drawText("${brand.companyName}  •  GSTIN: ${brand.gstin}  •  ${brand.phone}  •  ${brand.website}", 28f, footerTop + 43f, mutedP)
        c.drawText(brand.address.take(86), 28f, footerTop + 54f, Paint(mutedP).apply { textSize = 6.8f })
        c.drawText(
            "Generated via Connect Media Solutions • ${LockedCmsWatermark.GSTIN} • ${LockedCmsWatermark.WEBSITE}",
            28f,
            footerTop + 65f,
            Paint(mutedP).apply { textSize = 6.2f; color = Color.parseColor("#475569") },
        )
        c.drawText("Authorized Signatory: _______________________", 28f, footerTop + 78f, mutedP)

        if (brand.showQrPlaceholder) {
            fill.color = boxBg
            c.drawRoundRect(RectF(492f, footerTop + 10f, 567f, footerTop + 82f), 5f, 5f, fill)
            c.drawRoundRect(RectF(492f, footerTop + 10f, 567f, footerTop + 82f), 5f, 5f, stroke)
            fill.color = darkBg
            listOf(500f to footerTop + 18f, 541f to footerTop + 18f, 500f to footerTop + 56f).forEach { (qx, qy) ->
                c.drawRect(qx, qy, qx + 18f, qy + 18f, fill)
                fill.color = Color.WHITE
                c.drawRect(qx + 3f, qy + 3f, qx + 15f, qy + 15f, fill)
                fill.color = darkBg
                c.drawRect(qx + 6f, qy + 6f, qx + 12f, qy + 12f, fill)
            }
            c.drawText("SCAN / PORTAL", 529.5f, footerTop + 92f, Paint(mutedP).apply { textAlign = Paint.Align.CENTER; textSize = 5.5f })
        }

        // Composite mandatory locked Connect Media Solutions watermark directly into Page 1 raster
        drawLockedWatermarkOverlay(c, pageW.toFloat(), pageH.toFloat())

        val pageInfo = PdfDocument.PageInfo.Builder(pageW, pageH, 1).create()
        val page = doc.startPage(pageInfo)
        page.canvas.drawBitmap(p1Bmp, null, RectF(0f, 0f, pageW.toFloat(), pageH.toFloat()), bmpPaint)
        doc.finishPage(page)
        p1Bmp.recycle()

        // ── OPTIONAL PAGE 2: MULTI-ANGLE 3D PREVIEW (RASTER + LOCKED WATERMARK) ──
        if (pricing.include3dViewsInQuote) {
            val p2Bmp = Bitmap.createBitmap(rasterW, rasterH, Bitmap.Config.ARGB_8888)
            val c2 = Canvas(p2Bmp)
            c2.drawColor(Color.WHITE)
            c2.scale(rasterScale, rasterScale)

            fill.color = darkBg
            c2.drawRect(0f, 0f, pageW.toFloat(), 68f, fill)
            fill.color = cyan
            c2.drawRect(0f, 64f, pageW.toFloat(), 68f, fill)
            val p2TitleX = if (logoBmp != null) {
                c2.drawBitmap(logoBmp, null, RectF(26f, 12f, 68f, 54f), bmpPaint)
                78f
            } else {
                28f
            }
            c2.drawText("3D VISUAL PREVIEW — MULTI-ANGLE LAYOUT", p2TitleX, 32f, Paint(titleP).apply { textSize = 14f })
            val layoutSummary = if (report.cabinet.isMagneticFrame) {
                "${report.totalModules} mag mods (0 cab)"
            } else {
                "${report.cabinet.cabinetCols}×${report.cabinet.cabinetRows} cabs"
            }
            c2.drawText(
                "${pricing.clientName} • ${f2(report.exactWidthFeet)}×${f2(report.exactHeightFeet)} ft • $layoutSummary • ${report.structure.primaryMetal.shortName}",
                p2TitleX, 49f, subP,
            )
            c2.drawText("Ref: ${pricing.quoteRef}", 567f, 34f, Paint(refP))
            c2.drawText("Page 2 of 2", 567f, 49f, Paint(refP))

            val angles = Quote3DSnapshotRenderer.DEFAULT_QUOTE_ANGLES
            val cardW = 262f
            val cardH = 224f
            val positions = listOf(
                28f to 96f,
                305f to 96f,
                28f to 338f,
                305f to 338f,
            )
            angles.forEachIndexed { idx, angle ->
                val (bx, by) = positions[idx]
                fill.color = Color.WHITE
                c2.drawRoundRect(RectF(bx, by, bx + cardW, by + cardH), 8f, 8f, fill)
                c2.drawRoundRect(RectF(bx, by, bx + cardW, by + cardH), 8f, 8f, stroke)

                val bmp: Bitmap = Quote3DSnapshotRenderer.renderSnapshot(report, angle, 640, 380)
                c2.drawBitmap(bmp, null, RectF(bx + 8f, by + 8f, bx + cardW - 8f, by + 168f), bmpPaint)
                bmp.recycle()

                c2.drawText(angle.title, bx + 12f, by + 188f, headP)
                c2.drawText(angle.subtitle, bx + 12f, by + 203f, mutedP)
                val degP = Paint(mutedP).apply { textAlign = Paint.Align.RIGHT; color = cyan }
                c2.drawText("${angle.yawDeg.toInt()}° / ${angle.pitchDeg.toInt()}°", bx + cardW - 12f, by + 188f, degP)
            }

            // Summary spec strip + BOM recap under 2x2 grid
            val stripTop = 582f
            fill.color = boxBg
            c2.drawRoundRect(RectF(28f, stripTop, 567f, stripTop + 88f), 6f, 6f, fill)
            c2.drawRoundRect(RectF(28f, stripTop, 567f, stripTop + 88f), 6f, 6f, stroke)
            c2.drawText("3D CONFIGURATION & BOM NOTES", 40f, stripTop + 18f, headP)
            val mountDesc = if (report.cabinet.isMagneticFrame) {
                "Magnetic MS Frame • 0 Cab • ${report.totalModules} mods (${report.cabinet.magneticPillarsCount}× magnets)"
            } else {
                "Cabinets: ${report.cabinet.totalCabinets}× ${report.cabinet.recommended.name}"
            }
            c2.drawText(
                "• Display: ${report.input.environment.label} $pitchLabel (${report.totalResW}×${report.totalResH} px)  •  $mountDesc",
                40f, stripTop + 36f, bodyP,
            )
            c2.drawText(
                "• Controller: $ctrlLabel  •  RX: ${ps.receivingCardCount}× ${ps.receivingCard.model}",
                40f, stripTop + 52f, bodyP,
            )
            c2.drawText(
                "• Structure Metal: ${report.structure.primaryMetal.shortName} (${report.structure.frameProfileSpec.take(40)})  •  Est. Weight: ${f0(report.totalWeightKg)} kg",
                40f, stripTop + 68f, bodyP,
            )

            // Footer on Page 2
            c2.drawLine(28f, footerTop, 567f, footerTop, stroke)
            c2.drawText(report.engineeringDisclaimer, 28f, footerTop + 18f, Paint(bodyBoldP).apply { color = amber })
            c2.drawText("3D preview is indicative for client visualization; final bezel, cable routing & brackets follow approved shop drawings.", 28f, footerTop + 34f, mutedP)
            c2.drawText("${brand.companyName}  •  GSTIN: ${brand.gstin}  •  ${brand.phone}  •  ${brand.website}", 28f, footerTop + 50f, mutedP)
            c2.drawText(
                "Generated via Connect Media Solutions • ${LockedCmsWatermark.GSTIN} • ${LockedCmsWatermark.WEBSITE}",
                28f,
                footerTop + 64f,
                Paint(mutedP).apply { textSize = 6.2f; color = Color.parseColor("#475569") },
            )

            // Composite mandatory locked Connect Media Solutions watermark directly over Page 2 3D & BOM sheet
            drawLockedWatermarkOverlay(c2, pageW.toFloat(), pageH.toFloat())

            val p2Info = PdfDocument.PageInfo.Builder(pageW, pageH, 2).create()
            val p2 = doc.startPage(p2Info)
            p2.canvas.drawBitmap(p2Bmp, null, RectF(0f, 0f, pageW.toFloat(), pageH.toFloat()), bmpPaint)
            doc.finishPage(p2)
            p2Bmp.recycle()
        }
        logoBmp?.recycle()

        val dir = File(context.cacheDir, "quotes").apply { mkdirs() }
        val safeName = pricing.quoteRef.replace(Regex("[^A-Za-z0-9_-]"), "_")
        val file = File(dir, "${safeName}.pdf")
        FileOutputStream(file).use { out -> doc.writeTo(out) }
        doc.close()
        return file
    }

    fun printPdfFile(context: Context, pdfFile: File, jobName: String) {
        val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager ?: return
        val adapter = object : PrintDocumentAdapter() {
            override fun onLayout(
                oldAttributes: PrintAttributes?,
                newAttributes: PrintAttributes?,
                cancellationSignal: CancellationSignal?,
                callback: LayoutResultCallback?,
                extras: android.os.Bundle?,
            ) {
                if (cancellationSignal?.isCanceled == true) {
                    callback?.onLayoutCancelled()
                    return
                }
                val info = PrintDocumentInfo.Builder(pdfFile.name)
                    .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                    .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
                    .build()
                callback?.onLayoutFinished(info, true)
            }

            override fun onWrite(
                pages: Array<out PageRange>?,
                destination: ParcelFileDescriptor?,
                cancellationSignal: CancellationSignal?,
                callback: WriteResultCallback?,
            ) {
                try {
                    FileInputStream(pdfFile).use { input ->
                        FileOutputStream(destination!!.fileDescriptor).use { output ->
                            input.copyTo(output)
                        }
                    }
                    callback?.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
                } catch (e: Exception) {
                    callback?.onWriteFailed(e.message)
                }
            }
        }
        printManager.print(jobName, adapter, PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build())
    }

    fun sharePdfFile(context: Context, pdfFile: File, subject: String) {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", pdfFile)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "application/pdf"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_SUBJECT, subject)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(intent, "Share Quote PDF"))
    }

    /**
     * Saves the generated PDF cleanly into the device Downloads/LEDWallPro folder
     * using zero-permission MediaStore.Downloads (API 29+). Returns the saved Uri, or null
     * on API < 29 so the UI can launch the Storage Access Framework CreateDocument picker.
     */
    fun savePdfToDownloads(context: Context, pdfFile: File, fileName: String): Uri? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
        val safeFileName = if (fileName.endsWith(".pdf", ignoreCase = true)) fileName else "$fileName.pdf"
        val resolver = context.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, safeFileName)
            put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
            put(MediaStore.Downloads.RELATIVE_PATH, "${Environment.DIRECTORY_DOWNLOADS}/LEDWallPro")
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: return null
        return try {
            resolver.openOutputStream(uri)?.use { out ->
                FileInputStream(pdfFile).use { input -> input.copyTo(out) }
            }
            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            resolver.update(uri, values, null, null)
            uri
        } catch (_: Exception) {
            resolver.delete(uri, null, null)
            null
        }
    }

    fun buildPdfFileName(quoteRef: String): String {
        val safeName = quoteRef.replace(Regex("[^A-Za-z0-9_-]"), "_").ifBlank { "LED_Quote" }
        return "${safeName}_LED_Quote.pdf"
    }

    fun copyPdfToUri(context: Context, pdfFile: File, targetUri: Uri): Boolean {
        return runCatching {
            val out = context.contentResolver.openOutputStream(targetUri) ?: return false
            out.use { stream ->
                FileInputStream(pdfFile).use { input -> input.copyTo(stream) }
            }
            true
        }.getOrDefault(false)
    }

    fun openPdfUri(context: Context, uri: Uri): Boolean {
        return runCatching {
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/pdf")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(Intent.createChooser(intent, "Open Quotation PDF"))
            true
        }.getOrDefault(false)
    }

    private fun f0(v: Double): String = String.format(Locale.US, "%.0f", if (v.isFinite()) v else 0.0)
    private fun f1(v: Double): String = String.format(Locale.US, "%.1f", if (v.isFinite()) v else 0.0)
    private fun f2(v: Double): String = String.format(Locale.US, "%.2f", if (v.isFinite()) v else 0.0)
}
