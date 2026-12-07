# Recon AI Field Pilot App (Android · Kotlin · DJI MSDK v5)

本目录为 **Recon AI 实景三维自动航线与大疆飞控系统** 的配套原生 Android 移动端工程源码（适配 **DJI RC Plus / DJI RC Pro Enterprise 带屏遥控器** 及现场 Android 平板/手机）。

> 说明：本工程仅交付完整源码与 Gradle 构建配置（不执行 APK 编译打包），可直接在 Android Studio Ladybug+ 中打开并填入您的 DJI Developer App Key 后运行。

## 核心模块架构

1. **大疆 Mobile SDK v5 航线与飞控桥接 (`dji/DjiWaypointMissionManager.kt`)**
   - 实时监听大疆行业机（Matrice 4E / M350 RTK / M3E 等）电量、三维位置、卫星数、RTK 固定解与全向避障开关。
   - 支持起飞前安全自检、WPML 1.0.2 `.kmz` 航线直推机载（`pushKMZFileToAircraft`）、开始/暂停/断点续飞、飞手遥控器一键手动接管（VLOS Override）及一键智能返航（RTH）。

2. **香港地政总署 SatRef-RTK NTRIP 直连模块 (`dji/SatRefRtkManager.kt`)**
   - 自动从 Recon AI 服务端 `GET /api/rtk/config` 拉取您在 Web 端配置好的香港 SatRef NTRIP Caster 地址、端口、推荐挂载点（`HKSC_RTCM32` / `HKQT_RTCM32` / `HKST_RTCM32` / `VRS_RTCM32`）与账号密码。
   - 调用大疆 MSDK v5 `RTKCenter.customRTKManager.startNetworkRTKService()` 直接注入厘米级差分改正数。

3. **原生相机图传 Surface + RTSP/RTMP 实时推流模块 (`dji/DjiLiveStreamManager.kt`)**
   - 通过 `MediaDataCenter.cameraStreamManager.putCameraStreamSurface()` 在 DJI RC Plus 屏幕左下角叠加零延迟原生 H.264/H.265 相机图传画中画，并与主屏 **CesiumJS 3D 实景地球** 同屏协同。
   - 通过 `MediaDataCenter.liveStreamManager` 将大疆主镜头画面按 RTSP / RTMP 实时推流至现场 **MediaMTX** 网关，自动转封装为 **WebRTC (WHEP)** 低延迟流供 Recon AI 门户与独立飞控端实时监看。

4. **Recon AI 服务端双向同步 (`data/ReconAiApiClient.kt`)**
   - `GET /api/rtk/config` — 同步香港 SatRef NTRIP 配置
   - `GET /api/stream/config` — 同步 WebRTC / RTSP / RTMP 推流地址与画质
   - `GET /api/slopes/{id}/vectors/geojson` — 拉取三维水渠/出水口矢量
   - `GET /api/missions/{id}/kmz` — 拉取法向偏置 WPML `.kmz` 航线包
   - `POST /api/trpc/flightControl.dispatchCommand` — 回传现场自检、执飞与遥测审计日志

## 现场 MediaMTX 低延迟图传链路参考（RTSP → WebRTC WHEP）

```bash
# 在现场笔记本或云端服务器启动 MediaMTX（单文件二进制）
./mediamtx
# 1. Android App (DJI MSDK v5) 推流至: rtsp://<gateway-ip>:8554/dji-m4e 或 rtmp://<gateway-ip>:1935/live/dji-m4e
# 2. Recon AI Web 端 / 独立全屏端填写 WHEP 播放地址: http://<gateway-ip>:8889/dji-m4e/whep
```
