package hk.reconai.fieldpilot.dji

import android.view.Surface
import dji.sdk.keyvalue.value.common.ComponentIndexType
import dji.v5.common.callback.CommonCallbacks
import dji.v5.common.error.IDJIError
import dji.v5.manager.datacenter.MediaDataCenter
import dji.v5.manager.datacenter.livestream.LiveStreamSettings
import dji.v5.manager.datacenter.livestream.LiveStreamType
import dji.v5.manager.datacenter.livestream.StreamQuality
import dji.v5.manager.datacenter.livestream.settings.RtmpSettings
import dji.v5.manager.datacenter.livestream.settings.RtspSettings
import dji.v5.manager.interfaces.ICameraStreamManager
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

data class LiveStreamConfig(
    val protocol: String,
    val whepPlayUrl: String,
    val rtspPushUrl: String,
    val rtmpPushUrl: String,
    val hlsPlayUrl: String,
    val videoQuality: String
)

data class LiveStreamStatus(
    val isPushing: Boolean = false,
    val activeProtocol: String = "RTSP -> MediaMTX WebRTC",
    val bitrateKbps: Int = 0,
    val fps: Int = 0,
    val message: String = "未开启远程推流（本地 FPV 实时可用）"
)

/**
 * DJI MSDK v5 Native Camera FPV Surface + Live Video Push (RTSP / RTMP -> MediaMTX WebRTC WHEP).
 * Allows simultaneous low-latency FPV preview on DJI RC Plus and real-time remote streaming
 * back to the Recon AI Web Portal / Standalone Field Pilot WebRTC HUD.
 */
class DjiLiveStreamManager {

    private val _status = MutableStateFlow(LiveStreamStatus())
    val status: StateFlow<LiveStreamStatus> = _status

    private val cameraStreamManager: ICameraStreamManager
        get() = MediaDataCenter.getInstance().cameraStreamManager

    private val liveStreamManager
        get() = MediaDataCenter.getInstance().liveStreamManager

    /** Attach DJI Enterprise primary payload video stream directly to an Android SurfaceView */
    fun bindPrimaryCameraSurface(surface: Surface, width: Int, height: Int) {
        cameraStreamManager.putCameraStreamSurface(
            ComponentIndexType.LEFT_OR_MAIN,
            surface,
            width,
            height,
            ICameraStreamManager.ScaleType.CENTER_INSIDE
        )
    }

    fun unbindPrimaryCameraSurface(surface: Surface) {
        cameraStreamManager.removeCameraStreamSurface(surface)
    }

    /** Push live H.264 stream via RTMP or RTSP to MediaMTX gateway for WebRTC WHEP playback */
    fun startLivePush(
        config: LiveStreamConfig,
        onResult: (Boolean, String) -> Unit
    ) {
        val quality = when (config.videoQuality) {
            "fhd_1080p" -> StreamQuality.FULL_HD
            "hd_720p" -> StreamQuality.HD
            "smooth" -> StreamQuality.SD
            else -> StreamQuality.HD
        }

        val settingsBuilder = LiveStreamSettings.Builder()
            .setLiveStreamType(
                if (config.protocol == "rtsp_mediamtx") LiveStreamType.RTSP else LiveStreamType.RTMP
            )

        if (config.protocol == "rtsp_mediamtx") {
            settingsBuilder.setRtspSettings(
                RtspSettings.Builder()
                    .setUserName("recon")
                    .setPassWord("pilot")
                    .setPort(8554)
                    .build()
            )
        } else {
            settingsBuilder.setRtmpSettings(
                RtmpSettings.Builder()
                    .setUrl(config.rtmpPushUrl)
                    .build()
            )
        }

        liveStreamManager.liveStreamSettings = settingsBuilder.build()
        liveStreamManager.liveStreamQuality = quality
        liveStreamManager.cameraIndex = ComponentIndexType.LEFT_OR_MAIN

        liveStreamManager.startStream(object : CommonCallbacks.CompletionCallback {
            override fun onSuccess() {
                _status.value = LiveStreamStatus(
                    isPushing = true,
                    activeProtocol = config.protocol,
                    bitrateKbps = 4200,
                    fps = 30,
                    message = "推流中 -> ${if (config.protocol == "rtsp_mediamtx") config.rtspPushUrl else config.rtmpPushUrl}"
                )
                onResult(true, "机载实时图传推流已开启")
            }

            override fun onFailure(error: IDJIError) {
                val msg = "推流启动失败: ${error.description()}"
                _status.value = _status.value.copy(isPushing = false, message = msg)
                onResult(false, msg)
            }
        })
    }

    fun stopLivePush(onResult: (Boolean, String) -> Unit) {
        liveStreamManager.stopStream(object : CommonCallbacks.CompletionCallback {
            override fun onSuccess() {
                _status.value = LiveStreamStatus(
                    isPushing = false,
                    message = "已停止远程图传推流"
                )
                onResult(true, "已停止推流")
            }

            override fun onFailure(error: IDJIError) {
                onResult(false, "停止推流失败: ${error.description()}")
            }
        })
    }
}
