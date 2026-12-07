# Recon AI Field Pilot App (Android · Kotlin · DJI MSDK v5)

本目录为 **Recon AI 实景三维自动航线与大疆飞控系统** 的配套原生 Android 移动端工程源码（适配 **DJI RC Plus / DJI RC Pro Enterprise 带屏遥控器** 及现场 Android 平板/手机）。

> 说明：本工程仅交付完整源码与 Gradle 构建配置（不执行 APK 编译打包），可直接在 Android Studio Ladybug+ 中打开并填入您的 DJI Developer App Key 后运行。

## 核心架构与功能

1. **大疆 Mobile SDK v5 原生飞控桥接 (`dji/DjiWaypointMissionManager.kt`)**
   - 实时监听大疆行业机（Matrice 4E / M350 RTK / M3E 等）电池电量、三维位置、卫星数、香港 SatRef RTK 固定解与全向避障状态。
   - **起飞前安全自检**：核验电池电量（≥35%）、全向避障开关与 RTK 固定解。
   - **WPML 1.0.2 `.kmz` 直推机载**：调用 `WaypointMissionManager.pushKMZFileToAircraft()`，支持启动、暂停悬停、断点续飞、飞手遥控器一键手动接管（VLOS Override）及智能返航（RTH）。

2. **Recon AI 平台实时双向同步 (`data/ReconAiApiClient.kt`)**
   - `GET /api/slopes/{id}/vectors/geojson` — 拉取 Cesium 实景三维模型中自动提取的 3D 水渠/集水井/排水孔口矢量。
   - `GET /api/missions/{id}/kmz` — 拉取法向偏置算法生成的 DJI WPML 1.0.2 航线压缩包。
   - `POST /api/trpc/flightControl.dispatchCommand` — 将现场起飞自检、航线推送、执飞状态、手动接管、RTH 及机载遥测实时回传至 Recon AI 审计日志数据库。

3. **CesiumJS 3D 视口 + 原生大疆触控 HUD 融合界面 (`ui/FieldPilotScreen.kt`)**
   - 顶部：原生 MSDK v5 毫秒级遥测状态条（RTK、高程、电量、任务状态）。
   - 中部：全屏加载 Recon AI 独立全屏飞控端 `/field-pilot`（CesiumJS WGS84 实景三维地球 + 3D Tiles/GLB 边坡模型 + 三维矢量与法向偏置航线可视化）。
   - 底部：面向大疆 RC Plus 横屏优化的实体拇指级触控指令栏。

## 快速配置步骤（Android Studio）

1. 使用 Android Studio 打开 `mobile-pilot-app/` 目录。
2. 打开 `app/build.gradle.kts`：
   - 将 `RECON_AI_BASE_URL` 修改为您的 Recon AI 服务端地址。
   - 将 `DJI_API_KEY` 替换为在大疆开发者中心（developer.dji.com）申请的 MSDK v5 App Key（Package Name: `hk.reconai.fieldpilot`）。
3. 连接 DJI RC Plus 遥控器（开启 USB 调试）即可直接部署真机测试。
