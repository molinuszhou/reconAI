package hk.reconai.fieldpilot.ui

import android.annotation.SuppressLint
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import hk.reconai.fieldpilot.dji.DjiLiveStreamManager
import hk.reconai.fieldpilot.dji.LiveStreamStatus
import hk.reconai.fieldpilot.dji.SatRefLinkState

private val HarbourDark = Color(0xFF09131F)
private val HarbourPanel = Color(0xFF0E1B2A)
private val SignalOrange = Color(0xFFD96B27)
private val EmeraldOk = Color(0xFF10B981)
private val SkyAccent = Color(0xFF38BDF8)
private val AlertRed = Color(0xFFE11D48)

/**
 * Landscape Field Pilot Console designed for DJI RC Plus (7" 1920x1200) & Android Tablets:
 * - Supports Dual-View (CesiumJS 3D Reality Globe + Native DJI MSDK v5 FPV Camera Surface PiP/Split)
 * - Top HUD: Live RTK (HK SatRef), Battery, Altitude, Stream Status, and One-Click SatRef Sync
 * - Bottom Dock: Thumb-sized MSDK v5 Preflight, KMZ Push, Execute, Live Stream Push, Override & RTH
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun FieldPilotScreen(
    telemetry: AircraftTelemetryState,
    satRefState: SatRefLinkState,
    streamStatus: LiveStreamStatus,
    liveStreamManager: DjiLiveStreamManager,
    onConnectSatRef: () -> Unit,
    onToggleLivePush: () -> Unit,
    onPreflightCheck: () -> Unit,
    onSyncAndPushKmz: () -> Unit,
    onStartMission: () -> Unit,
    onPauseOrResume: () -> Unit,
    onManualTakeover: () -> Unit,
    onTriggerRth: () -> Unit
) {
    var showNativeFpvPip by remember { mutableStateOf(true) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(HarbourDark)
    ) {
        // 1. Native DJI MSDK v5 Top Telemetry & SatRef Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(HarbourPanel)
                .padding(horizontal = 14.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column {
                Text(
                    text = "RECON AI FIELD PILOT · CESIUM + MSDK v5",
                    color = Color.White,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "${telemetry.productModel} · ${satRefState.statusText} · ${streamStatus.message}",
                    color = Color(0xFF94A3B8),
                    fontSize = 10.sp
                )
            }

            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TelemetryChip(
                    label = satRefState.mountpoint,
                    value = if (telemetry.rtkFixed || satRefState.connected) "RTK FIX" else "GNSS",
                    accent = if (telemetry.rtkFixed || satRefState.connected) EmeraldOk else Color(0xFFF59E0B)
                )
                TelemetryChip(
                    label = "ALT",
                    value = "${"%.1f".format(telemetry.altitudeM)}m",
                    accent = SkyAccent
                )
                TelemetryChip(
                    label = "BAT",
                    value = "${telemetry.batteryPercent}%",
                    accent = if (telemetry.batteryPercent >= 35) EmeraldOk else AlertRed
                )
                OutlinedButton(
                    onClick = onConnectSatRef,
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                    shape = RoundedCornerShape(6.dp)
                ) { Text("同步 SatRef", color = EmeraldOk, fontSize = 11.sp) }

                OutlinedButton(
                    onClick = { showNativeFpvPip = !showNativeFpvPip },
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                    shape = RoundedCornerShape(6.dp)
                ) {
                    Text(
                        if (showNativeFpvPip) "隐藏 FPV" else "显示 FPV",
                        color = SkyAccent,
                        fontSize = 11.sp
                    )
                }
            }
        }

        // 2. Center Full-Bleed CesiumJS 3D Viewport + Floating Native DJI FPV Camera SurfaceView PiP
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

            // Native DJI CameraStreamManager H.264/H.265 FPV PiP Window (Bottom-Left)
            if (showNativeFpvPip) {
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(14.dp)
                        .width(300.dp)
                        .height(175.dp)
                        .background(Color.Black, RoundedCornerShape(8.dp))
                        .border(1.5.dp, SkyAccent, RoundedCornerShape(8.dp))
                ) {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { ctx ->
                            SurfaceView(ctx).apply {
                                holder.addCallback(object : SurfaceHolder.Callback {
                                    override fun surfaceCreated(holder: SurfaceHolder) {
                                        liveStreamManager.bindPrimaryCameraSurface(
                                            holder.surface,
                                            width.coerceAtLeast(640),
                                            height.coerceAtLeast(360)
                                        )
                                    }

                                    override fun surfaceChanged(
                                        holder: SurfaceHolder,
                                        format: Int,
                                        w: Int,
                                        h: Int
                                    ) {
                                        liveStreamManager.bindPrimaryCameraSurface(holder.surface, w, h)
                                    }

                                    override fun surfaceDestroyed(holder: SurfaceHolder) {
                                        liveStreamManager.unbindPrimaryCameraSurface(holder.surface)
                                    }
                                })
                            }
                        }
                    )
                    Text(
                        text = if (streamStatus.isPushing) "● LIVE PUSH · DJI FPV" else "DJI PAYLOAD FPV (MSDK v5)",
                        color = if (streamStatus.isPushing) Color(0xFFF43F5E) else SkyAccent,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .background(Color(0xB309131F), RoundedCornerShape(4.dp))
                            .padding(horizontal = 6.dp, vertical = 2.dp)
                    )
                }
            }
        }

        // 3. Bottom Touch-Optimized Native DJI MSDK v5 Command Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(HarbourPanel)
                .padding(horizontal = 14.dp, vertical = 9.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Button(
                onClick = onPreflightCheck,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B)),
                shape = RoundedCornerShape(6.dp)
            ) { Text("1. 自检", fontSize = 12.sp) }

            Button(
                onClick = onSyncAndPushKmz,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0284C7)),
                shape = RoundedCornerShape(6.dp)
            ) { Text("2. 推送 KMZ", fontSize = 12.sp) }

            Button(
                onClick = onStartMission,
                colors = ButtonDefaults.buttonColors(containerColor = EmeraldOk),
                shape = RoundedCornerShape(6.dp)
            ) { Text("3. 自动执飞", fontSize = 12.sp, fontWeight = FontWeight.Bold) }

            Button(
                onClick = onPauseOrResume,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFD97706)),
                shape = RoundedCornerShape(6.dp)
            ) { Text("暂停/续飞", fontSize = 12.sp) }

            Button(
                onClick = onToggleLivePush,
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (streamStatus.isPushing) Color(0xFFBE123C) else Color(0xFF4F46E5)
                ),
                shape = RoundedCornerShape(6.dp)
            ) {
                Text(
                    if (streamStatus.isPushing) "停止推流" else "开启图传推流",
                    fontSize = 12.sp
                )
            }

            Spacer(modifier = Modifier.weight(1f))

            OutlinedButton(
                onClick = onManualTakeover,
                shape = RoundedCornerShape(6.dp)
            ) { Text("手动接管", color = Color(0xFFFBBF24), fontSize = 12.sp) }

            Button(
                onClick = onTriggerRth,
                colors = ButtonDefaults.buttonColors(containerColor = AlertRed),
                shape = RoundedCornerShape(6.dp)
            ) { Text("一键返航", fontSize = 12.sp, fontWeight = FontWeight.Bold) }
        }
    }
}

@Composable
private fun TelemetryChip(label: String, value: String, accent: Color) {
    Row(
        modifier = Modifier
            .background(Color(0xFF132436), RoundedCornerShape(6.dp))
            .padding(horizontal = 8.dp, vertical = 5.dp),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(text = label, color = Color(0xFF94A3B8), fontSize = 10.sp)
        Text(text = value, color = accent, fontSize = 11.sp, fontWeight = FontWeight.Bold)
    }
}
