package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

data class SemanticStatusColors(
    val success: Color,
    val successContainer: Color,
    val onSuccessContainer: Color,
    val warning: Color,
    val warningContainer: Color,
    val onWarningContainer: Color,
    val info: Color,
    val infoContainer: Color,
    val danger: Color,
    val dangerContainer: Color,
    val onDangerContainer: Color,
)

private val DarkSemanticColors = SemanticStatusColors(
    success = ServiceGreen,
    successContainer = ServiceGreenContainer,
    onSuccessContainer = OnServiceGreenContainer,
    warning = SafetyAmber,
    warningContainer = SafetyAmberContainer,
    onWarningContainer = OnSafetyAmberContainer,
    info = SignalCyan,
    infoContainer = SignalCyanContainer,
    danger = FaultCrimson,
    dangerContainer = FaultCrimsonContainer,
    onDangerContainer = OnFaultCrimsonContainer,
)

private val LightSemanticColors = SemanticStatusColors(
    success = DaylightGreen,
    successContainer = DaylightGreenContainer,
    onSuccessContainer = Color(0xFF052E16),
    warning = DaylightAmber,
    warningContainer = DaylightAmberContainer,
    onWarningContainer = OnDaylightAmberContainer,
    info = DaylightCyan,
    infoContainer = DaylightCyanContainer,
    danger = DaylightCrimson,
    dangerContainer = DaylightCrimsonContainer,
    onDangerContainer = Color(0xFF450A0A),
)

val LocalSemanticColors = staticCompositionLocalOf { DarkSemanticColors }

val MaterialTheme.semantic: SemanticStatusColors
    @Composable
    @ReadOnlyComposable
    get() = LocalSemanticColors.current

private val DarkColorScheme = darkColorScheme(
    primary = SignalCyan,
    onPrimary = OnSignalCyan,
    primaryContainer = SignalCyanContainer,
    onPrimaryContainer = OnSignalCyanContainer,
    secondary = SafetyAmber,
    onSecondary = OnSafetyAmber,
    secondaryContainer = SafetyAmberContainer,
    onSecondaryContainer = OnSafetyAmberContainer,
    tertiary = ServiceGreen,
    onTertiary = Color(0xFF042610),
    tertiaryContainer = ServiceGreenContainer,
    onTertiaryContainer = OnServiceGreenContainer,
    error = FaultCrimson,
    onError = Color.White,
    errorContainer = FaultCrimsonContainer,
    onErrorContainer = OnFaultCrimsonContainer,
    background = ObsidianBg,
    onBackground = TextPrimaryDark,
    surface = ObsidianBg,
    onSurface = TextPrimaryDark,
    surfaceVariant = CarbonSurface,
    onSurfaceVariant = TextSecondaryDark,
    surfaceContainerLowest = Color(0xFF070A0F),
    surfaceContainerLow = Color(0xFF10151E),
    surfaceContainer = CarbonSurface,
    surfaceContainerHigh = ElevatedCarbon,
    surfaceContainerHighest = HighestCarbon,
    outline = HairlineSlate,
    outlineVariant = Color(0xFF1E2636),
)

private val LightColorScheme = lightColorScheme(
    primary = DaylightCyan,
    onPrimary = Color.White,
    primaryContainer = DaylightCyanContainer,
    onPrimaryContainer = OnDaylightCyanContainer,
    secondary = DaylightAmber,
    onSecondary = Color.White,
    secondaryContainer = DaylightAmberContainer,
    onSecondaryContainer = OnDaylightAmberContainer,
    tertiary = DaylightGreen,
    onTertiary = Color.White,
    tertiaryContainer = DaylightGreenContainer,
    onTertiaryContainer = Color(0xFF052E16),
    error = DaylightCrimson,
    onError = Color.White,
    errorContainer = DaylightCrimsonContainer,
    onErrorContainer = Color(0xFF450A0A),
    background = DaylightBg,
    onBackground = TextPrimaryLight,
    surface = DaylightBg,
    onSurface = TextPrimaryLight,
    surfaceVariant = DaylightElevated,
    onSurfaceVariant = TextSecondaryLight,
    surfaceContainerLowest = DaylightSurface,
    surfaceContainerLow = Color(0xFFF8FAFC),
    surfaceContainer = DaylightSurface,
    surfaceContainerHigh = DaylightElevated,
    surfaceContainerHighest = DaylightHighest,
    outline = DaylightOutline,
    outlineVariant = Color(0xFFD5DFEC),
)

val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(6.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun LEDWallProTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val semanticColors = if (darkTheme) DarkSemanticColors else LightSemanticColors

    CompositionLocalProvider(LocalSemanticColors provides semanticColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = AppTypography,
            shapes = AppShapes,
            content = content,
        )
    }
}
