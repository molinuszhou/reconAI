package hk.reconai.fieldpilot

import android.app.Application
import android.content.Context
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.lifecycleScope
import com.secneo.sdk.Helper
import dji.v5.common.error.IDJIError
import dji.v5.common.register.DJISDKInitEvent
import dji.v5.manager.SDKManager
import dji.v5.manager.interfaces.SDKManagerCallback
import hk.reconai.fieldpilot.data.ReconAiApiClient
import hk.reconai.fieldpilot.data.TelemetryPayload
import hk.reconai.fieldpilot.dji.DjiLiveStreamManager
import hk.reconai.fieldpilot.dji.DjiWaypointMissionManager
import hk.reconai.fieldpilot.dji.SatRefRtkManager
import hk.reconai.fieldpilot.ui.FieldPilotScreen
import kotlinx.coroutines.launch
import java.io.File

class ReconPilotApplication : Application() {
    override fun attachBaseContext(base: Context?) {
        super.attachBaseContext(base)
        Helper.install(this)
    }
}

class MainActivity : ComponentActivity() {

    private val apiClient by lazy { ReconAiApiClient(BuildConfig.RECON_AI_BASE_URL) }
    private val djiManager by lazy { DjiWaypointMissionManager() }
    private val satRefManager by lazy { SatRefRtkManager() }
    private val liveStreamManager by lazy { DjiLiveStreamManager() }

    private var activeSlopeId = 1
    private var activeMissionId = 1

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        initDjiMsdkV5()

        setContent {
            val telemetry by djiManager.telemetry.collectAsState()
            val satRefState by satRefManager.state.collectAsState()
            val streamStatus by liveStreamManager.status.collectAsState()

            FieldPilotScreen(
                telemetry = telemetry,
                satRefState = satRefState,
                streamStatus = streamStatus,
                liveStreamManager = liveStreamManager,
                onConnectSatRef = {
                    lifecycleScope.launch {
                        apiClient.fetchActiveRtkConfig()
                            .onSuccess { cfg ->
                                satRefManager.applyAndStartSatRefNtrip(cfg) { _, msg ->
                                    runOnUiThread { toast(msg) }
                                }
                            }
                            .onFailure { err ->
                                toast("拉取 SatRef 配置失败: ${err.message}")
                            }
                    }
                },
                onToggleLivePush = {
                    if (liveStreamManager.status.value.isPushing) {
                        liveStreamManager.stopLivePush { _, msg ->
                            runOnUiThread { toast(msg) }
                        }
                    } else {
                        lifecycleScope.launch {
                            apiClient.fetchLiveStreamConfig()
                                .onSuccess { cfg ->
                                    liveStreamManager.startLivePush(cfg) { _, msg ->
                                        runOnUiThread { toast(msg) }
                                    }
                                }
                                .onFailure { err ->
                                    toast("拉取推流配置失败: ${err.message}")
                                }
                        }
                    }
                },
                onPreflightCheck = {
                    val (_, msg) = djiManager.runPreflightCheck()
                    toast(msg)
                    syncLog("PREFLIGHT_CHECK", msg)
                },
                onSyncAndPushKmz = {
                    lifecycleScope.launch {
                        val outFile = File(cacheDir, "recon_mission_${activeMissionId}.kmz")
                        val dl = apiClient.downloadMissionKmz(activeMissionId, outFile)
                        dl.onSuccess { file ->
                            djiManager.pushKmzToAircraft(
                                kmzFile = file,
                                onProgress = {},
                                onResult = { ok, msg ->
                                    runOnUiThread { toast(msg) }
                                    if (ok) syncLog("FLIGHTTASK_PREPARE", msg)
                                }
                            )
                        }.onFailure { err ->
                            toast("KMZ 下载失败: ${err.message}")
                        }
                    }
                },
                onStartMission = {
                    djiManager.startMission { ok, msg ->
                        runOnUiThread { toast(msg) }
                        if (ok) syncLog("FLIGHTTASK_EXECUTE", msg)
                    }
                },
                onPauseOrResume = {
                    val isPaused = djiManager.telemetry.value.missionState == "INTERRUPTED"
                    if (isPaused) {
                        djiManager.resumeMission { ok, msg ->
                            runOnUiThread { toast(msg) }
                            if (ok) syncLog("MISSION_RESUME", msg)
                        }
                    } else {
                        djiManager.pauseMission { ok, msg ->
                            runOnUiThread { toast(msg) }
                            if (ok) syncLog("MISSION_PAUSE", msg)
                        }
                    }
                },
                onManualTakeover = {
                    djiManager.stopMissionForManualTakeover { _, msg ->
                        runOnUiThread { toast(msg) }
                        syncLog("MANUAL_TAKEOVER", msg)
                    }
                },
                onTriggerRth = {
                    djiManager.triggerSmartRth { _, msg ->
                        runOnUiThread { toast(msg) }
                        syncLog("RTH_TRIGGERED", msg)
                    }
                }
            )
        }
    }

    private fun initDjiMsdkV5() {
        SDKManager.getInstance().init(this, object : SDKManagerCallback {
            override fun onRegisterSuccess() {
                djiManager.startTelemetryListeners()
                runOnUiThread { toast("DJI MSDK v5 注册成功") }
            }

            override fun onRegisterFailure(error: IDJIError) {
                runOnUiThread { toast("DJI MSDK v5 注册失败: ${error.description()}") }
            }

            override fun onProductConnect(productId: Int) {
                djiManager.startTelemetryListeners()
            }

            override fun onProductDisconnect(productId: Int) {}
            override fun onProductChanged(productId: Int) {}
            override fun onInitProcess(event: DJISDKInitEvent, totalProcess: Int) {}
            override fun onDatabaseDownloadProgress(current: Long, total: Long) {}
        })
    }

    private fun syncLog(command: String, notes: String) {
        val t = djiManager.telemetry.value
        val sat = satRefManager.state.value
        lifecycleScope.launch {
            apiClient.reportFlightCommand(
                missionId = activeMissionId,
                slopeId = activeSlopeId,
                command = command,
                operatorName = "DJI RC Plus 现场飞手",
                telemetry = TelemetryPayload(
                    altM = t.altitudeM,
                    speedMs = t.groundSpeedMs,
                    batteryPct = t.batteryPercent,
                    rtkStatus = if (t.rtkFixed || sat.connected) "SatRef:${sat.mountpoint}" else "GNSS",
                    waypointIdx = t.currentWaypointIndex,
                    photosCaptured = 0
                ),
                notes = notes
            )
        }
    }

    private fun toast(msg: String) {
        Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    }
}
