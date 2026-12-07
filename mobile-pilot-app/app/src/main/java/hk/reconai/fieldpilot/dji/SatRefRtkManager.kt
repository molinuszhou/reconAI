package hk.reconai.fieldpilot.dji

import dji.sdk.keyvalue.value.rtkbasestation.RTKReferenceStationSource
import dji.v5.common.callback.CommonCallbacks
import dji.v5.common.error.IDJIError
import dji.v5.manager.aircraft.rtk.RTKCenter
import dji.v5.manager.aircraft.rtk.network.INetworkServiceInfoListener
import dji.v5.manager.aircraft.rtk.network.RTKCustomNetworkSetting
import dji.v5.manager.aircraft.rtk.network.RTKNetworkServiceState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

data class SatRefRtkConfig(
    val enabled: Boolean,
    val host: String,
    val port: Int,
    val mountpoint: String,
    val username: String,
    val password: String,
    val coordinateSystem: String,
    val hkpdGeoidOffsetM: Double
)

data class SatRefLinkState(
    val connected: Boolean = false,
    val mountpoint: String = "HKSC_RTCM32",
    val statusText: String = "SatRef 未连接"
)

/**
 * Hong Kong Lands Department SatRef NTRIP RTK Manager for DJI MSDK v5.
 * Syncs NTRIP Caster parameters from Recon AI (`GET /api/rtk/config`) and applies them
 * directly to DJI Matrice 4E / M350 RTK / M3E via RTKCenter Custom Network RTK.
 */
class SatRefRtkManager {

    private val _state = MutableStateFlow(SatRefLinkState())
    val state: StateFlow<SatRefLinkState> = _state

    private val serviceListener = object : INetworkServiceInfoListener {
        override fun onServiceStateUpdate(state: RTKNetworkServiceState?) {
            val active = state == RTKNetworkServiceState.TRANSMITTING
            _state.value = _state.value.copy(
                connected = active,
                statusText = when (state) {
                    RTKNetworkServiceState.TRANSMITTING -> "SatRef 差分流传输中 (RTK FIX)"
                    RTKNetworkServiceState.CONNECTING -> "正在连接香港 SatRef Caster..."
                    else -> "SatRef 状态: ${state?.name ?: "IDLE"}"
                }
            )
        }

        override fun onErrorCodeUpdate(code: IDJIError?) {
            code?.let {
                _state.value = _state.value.copy(
                    connected = false,
                    statusText = "SatRef 异常: ${it.description()}"
                )
            }
        }
    }

    fun applyAndStartSatRefNtrip(
        config: SatRefRtkConfig,
        onResult: (Boolean, String) -> Unit
    ) {
        val rtkCenter = RTKCenter.getInstance()
        val customManager = rtkCenter.customRTKManager
        customManager.addNetworkRTKServiceInfoListener(serviceListener)

        rtkCenter.setAircraftRTKModuleEnabled(true, object : CommonCallbacks.CompletionCallback {
            override fun onSuccess() {
                rtkCenter.setRTKReferenceStationSource(
                    RTKReferenceStationSource.CUSTOM_NETWORK_SERVICE,
                    object : CommonCallbacks.CompletionCallback {
                        override fun onSuccess() {
                            val settings = RTKCustomNetworkSetting().apply {
                                serverAddress = config.host
                                port = config.port
                                mountPoint = config.mountpoint
                                userName = config.username
                                password = config.password
                            }
                            customManager.customNetworkRTKSettings = settings
                            customManager.startNetworkRTKService(
                                dji.v5.manager.aircraft.rtk.CoordinateSystem.WGS84,
                                object : CommonCallbacks.CompletionCallback {
                                    override fun onSuccess() {
                                        _state.value = SatRefLinkState(
                                            connected = true,
                                            mountpoint = config.mountpoint,
                                            statusText = "已接入 SatRef ${config.mountpoint}"
                                        )
                                        onResult(true, "香港 SatRef NTRIP (${config.mountpoint}) 已连接")
                                    }

                                    override fun onFailure(error: IDJIError) {
                                        onResult(false, "SatRef 连接失败: ${error.description()}")
                                    }
                                }
                            )
                        }

                        override fun onFailure(error: IDJIError) {
                            onResult(false, "切换自定义网络 RTK 失败: ${error.description()}")
                        }
                    }
                )
            }

            override fun onFailure(error: IDJIError) {
                onResult(false, "开启机载 RTK 模块失败: ${error.description()}")
            }
        })
    }

    fun stopSatRefNtrip() {
        RTKCenter.getInstance().customRTKManager.stopNetworkRTKService(null)
        _state.value = _state.value.copy(connected = false, statusText = "SatRef 已断开")
    }
}
