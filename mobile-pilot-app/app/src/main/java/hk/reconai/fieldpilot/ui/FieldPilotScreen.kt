package hk.reconai.fieldpilot.ui

import android.annotation.SuppressLint
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import hk.reconai.fieldpilot.BuildConfig
import hk.reconai.fieldpilot.dji.AircraftTelemetryState

private val HarbourDark = Color(0xFF09131F)
private val HarbourPanel = Color(0xFF0E1B2A)
private val SignalOrange = Color(0xFFD96B27)
private val EmeraldOk = Color(0xFF10B981)
private val AlertRed = Color(0xFFE11D48)

/**
 * Landscape Field Pilot Console designed for DJI RC Plus (7" 1920x1200) & Android Tablets:
 * - Center: Embedded CesiumJS 3D Field Pilot WebGL Viewport (/field-pilot) synced with Recon AI backend
 * - Top HUD: Native DJI MSDK v5 Live RTK / Battery / Altitude / Obstacle Avoidance Telemetry
 * - Bottom Dock: High-contrast physical-thumb-friendly MSDK v5 Flight Execution Controls
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun FieldPilotScreen(
    telemetry: AircraftTelemetryState,
    onPreflightCheck: () -> Unit,
    onSyncAndPushKmz: () -> Unit,
    onStartMission: () -> Unit,
    onPauseOrResume: () -> Unit,
    onManualTakeover: () -> Unit,
    onTriggerRth: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(HarbourDark)
    ) {
        // 1. Native DJI MSDK v5 Top Telemetry Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(HarbourPanel)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(
                    text = "RECON AI FIELD PILOT · MSDK v5",
                    color = Color.White,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "${telemetry.productModel} · ${telemetry.lastMessage}",
                    color = Color(0xFF94A3B8),
                    fontSize = 11.sp
                )
            }

            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                TelemetryChip(
                    label = if (telemetry.rtkFixed) "RTK FIX" else "GNSS",
                    value = "${telemetry.satelliteCount} SAT",
                    accent = if (telemetry.rtkFixed) EmeraldOk else Color(0xFFF59E0B)
                )
                TelemetryChip(
                    label = "ALT",
                    value = "${"%.1f".format(telemetry.altitudeM)}m",
                    accent = Color(0xFF38BDF8)
                )
                TelemetryChip(
                    label = "BAT",
                    value = "${telemetry.batteryPercent}%",
                    accent = if (telemetry.batteryPercent >= 35) EmeraldOk else AlertRed
                )
                TelemetryChip(
                    label = "STATE",
                    value = telemetry.missionState,
                    accent = SignalOrange
                )
            }
        }

        // 2. Center Full-Bleed CesiumJS 3D Reality-Mesh & Auto-Route Viewport
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
        ) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { context ->
                    WebView(context).apply {
                        webViewClient = WebViewClient()
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.cacheMode = WebSettings.LOAD_DEFAULT
                        settings.allowFileAccess = true
                        loadUrl("${BuildConfig.RECON_AI_BASE_URL.trimEnd('/')}/field-pilot")
                    }
                }
            )
        }

        // 3. Bottom Touch-Optimized Native DJI MSDK v5 Command Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(HarbourPanel)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Button(
                onClick = onPreflightCheck,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B)),
                shape = RoundedCornerShape(6.dp)
            ) { Text("1. 起飞前自检") }

            Button(
                onClick = onSyncAndPushKmz,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0284C7)),
                shape = RoundedCornerShape(6.dp)
            ) { Text("2. 同步并推送 KMZ") }

            Button(
                onClick = onStartMission,
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldOk),
                shape = RoundedCornerShape(6.dp)
            ) { Text("3. 自动执飞", fontWeight = FontWeight.Bold) }

            Button(
                onClick = onPauseOrResume,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFD97706)),
                shape = RoundedCornerShape(6.dp)
            ) { Text("暂停 / 续飞") }

            Spacer(modifier = Modifier.weight(1f))

            OutlinedButton(
                onClick = onManualTakeover,
                shape = RoundedCornerShape(6.dp)
            ) { Text("手动接管", color = Color(0xFFFBBF24)) }

            Button(
                onClick = onTriggerRth,
                colors = ButtonDefaults.buttonColors(containerColor = AlertRed),
                shape = RoundedCornerShape(6.dp)
            ) { Text("一键返航 RTH", fontWeight = FontWeight.Bold) }
        }
    }
}

@Composable
private fun TelemetryChip(label: String, value: String, accent: Color) {
    Row(
        modifier = Modifier
            .background(Color(0xFF132436), RoundedCornerShape(6.dp))
            .padding(horizontal = 10.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, color = Color(0xFF94A3B8), fontSize = 11.sp)
        Text(text = value, color = accent, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}
