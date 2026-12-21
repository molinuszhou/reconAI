package hk.reconai.fieldpilot.data

import hk.reconai.fieldpilot.dji.LiveStreamConfig
import hk.reconai.fieldpilot.dji.SatRefRtkConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

data class SlopeSummary(
    val id: Int,
    val slopeNo: String,
    val name: String,
    val district: String,
    val latitude: Double,
    val longitude: Double,
    val slopeHeightM: Double,
    val slopeAngleDeg: Double
)

data class TelemetryPayload(
    val altM: Double,
    val speedMs: Double,
    val batteryPct: Int,
    val rtkStatus: String,
    val waypointIdx: Int,
    val photosCaptured: Int
)

/**
 * HTTP Client syncing the DJI RC Plus / Android Field Pilot App with Recon AI Portal:
 * - POST /api/auth/login                   (Issues signed HS256 JWT for REQUIRE_AUTH=true)
 * - GET  /api/slopes/{id}/vectors/geojson  (3D extracted drainage vectors)
 * - GET  /api/missions/{id}/kmz            (DJI WPML 1.0.2 mission archive)
 * - POST /api/trpc/flightControl.dispatchCommand (Real-time flight control & audit log sync)
 */
class ReconAiApiClient(private val baseUrl: String) {

    @Volatile
    private var bearerToken: String? = null

    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(45, TimeUnit.SECONDS)
        .addInterceptor { chain ->
            val original = chain.request()
            val token = bearerToken
            val req = if (!token.isNullOrBlank() && original.header("Authorization") == null) {
                original.newBuilder()
                    .header("Authorization", "Bearer $token")
                    .build()
            } else {
                original
            }
            chain.proceed(req)
        }
        .build()

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    fun setAuthToken(token: String?) {
        bearerToken = token?.trim()?.takeIf { it.isNotEmpty() }
    }

    /** Authenticate with Recon AI backend and cache the signed Bearer JWT for subsequent requests */
    suspend fun login(email: String, password: String): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val body = JSONObject().apply {
                put("email", email.trim())
                put("password", password)
            }
            val req = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/auth/login")
                .post(body.toString().toRequestBody(jsonMediaType))
                .build()
            client.newCall(req).execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) error("HTTP ${resp.code} login failed: $raw")
                val obj = JSONObject(raw)
                val token = obj.optString("token", "")
                if (token.isBlank()) error("Missing JWT token in /api/auth/login response")
                setAuthToken(token)
                token
            }
        }
    }

    /** Download RFC 7946 3D GeoJSON vectors for overlay or verification */
    suspend fun fetchSlopeVectorsGeoJson(slopeId: Int): Result<String> = withContext(Dispatchers.IO) {
        runCatching {
            val req = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/slopes/$slopeId/vectors/geojson")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) error("HTTP ${resp.code} fetching 3D vectors")
                resp.body?.string() ?: error("Empty 3D GeoJSON response")
            }
        }
    }

    /** Download WPML 1.0.2 .kmz directly to local storage for DJI MSDK v5 WaypointMissionManager */
    suspend fun downloadMissionKmz(missionId: Int, targetFile: File): Result<File> =
        withContext(Dispatchers.IO) {
            runCatching {
                val req = Request.Builder()
                    .url("${baseUrl.trimEnd('/')}/api/missions/$missionId/kmz")
                    .get()
                    .build()
                client.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) error("HTTP ${resp.code} downloading KMZ")
                    val bytes = resp.body?.bytes() ?: error("Empty KMZ payload")
                    targetFile.parentFile?.mkdirs()
                    targetFile.writeBytes(bytes)
                    targetFile
                }
            }
        }

    /** Report MSDK v5 preflight / execution / RTH / manual-override telemetry back to Recon AI */
    suspend fun reportFlightCommand(
        missionId: Int,
        slopeId: Int,
        command: String,
        operatorName: String,
        telemetry: TelemetryPayload,
        notes: String? = null
    ): Result<Unit> = withContext(Dispatchers.IO) {
        runCatching {
            val telemetryJson = JSONObject().apply {
                put("altM", telemetry.altM)
                put("speedMs", telemetry.speedMs)
                put("batteryPct", telemetry.batteryPct)
                put("rtkStatus", telemetry.rtkStatus)
                put("waypointIdx", telemetry.waypointIdx)
                put("photosCaptured", telemetry.photosCaptured)
            }
            val payload = JSONObject().apply {
                put("json", JSONObject().apply {
                    put("missionId", missionId)
                    put("slopeId", slopeId)
                    put("gatewayType", "dji_msdk_v5_app")
                    put("command", command)
                    put("operatorName", operatorName)
                    put("notes", notes ?: "Synced from Recon Field Pilot Android MSDK v5")
                    put("telemetryJson", telemetryJson)
                })
            }

            val req = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/trpc/flightControl.dispatchCommand")
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) error("HTTP ${resp.code} syncing flight command")
            }
        }
    }

    /** Fetch persistent Hong Kong LandsD SatRef NTRIP RTK config from Recon AI backend */
    suspend fun fetchActiveRtkConfig(): Result<SatRefRtkConfig> = withContext(Dispatchers.IO) {
        runCatching {
            val req = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/rtk/config")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) error("HTTP ${resp.code} fetching SatRef RTK config")
                val obj = JSONObject(resp.body?.string() ?: error("Empty RTK config"))
                SatRefRtkConfig(
                    enabled = obj.optBoolean("enabled", true),
                    host = obj.optString("host", "www.geodetic.gov.hk"),
                    port = obj.optInt("port", 2101),
                    mountpoint = obj.optString("mountpoint", "VRS32G"),
                    username = obj.optString("username", ""),
                    password = obj.optString("password", ""),
                    coordinateSystem = obj.optString("coordinateSystem", "WGS84 / HK1980 Grid"),
                    hkpdGeoidOffsetM = obj.optDouble("hkpdGeoidOffsetM", -2.18)
                )
            }
        }
    }

    /** Fetch live video stream push/play configuration (WebRTC WHEP / RTSP / RTMP) */
    suspend fun fetchLiveStreamConfig(): Result<LiveStreamConfig> = withContext(Dispatchers.IO) {
        runCatching {
            val req = Request.Builder()
                .url("${baseUrl.trimEnd('/')}/api/stream/config")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) error("HTTP ${resp.code} fetching stream config")
                val obj = JSONObject(resp.body?.string() ?: error("Empty stream config"))
                LiveStreamConfig(
                    protocol = obj.optString("protocol", "rtsp_mediamtx"),
                    whepPlayUrl = obj.optString("whepPlayUrl", ""),
                    rtspPushUrl = obj.optString("rtspPushUrl", ""),
                    rtmpPushUrl = obj.optString("rtmpPushUrl", ""),
                    hlsPlayUrl = obj.optString("hlsPlayUrl", ""),
                    videoQuality = obj.optString("videoQuality", "fhd_1080p")
                )
            }
        }
    }
}
