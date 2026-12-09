#import "brochure_template.typ": render-brochure

#render-brochure((
  meta_title: "Recon AI — 香港智慧斜坡排水巡檢與維護管理平台產品宣傳冊（繁體中文版）",
  lang: "zh",
  fonts: ("Noto Sans", "Noto Sans CJK HK", "Noto Sans CJK TC"),
  header_sub: "香港智慧斜坡排水巡檢與維護管理平台",
  footer_left: "Recon AI · 面向大疆行業無人機與香港《岩土指南第五冊》Geoguide 5 日常維護巡檢",

  // Page 1 Cover
  cover_edition_badge: "繁體中文版 · 香港工程專業版",
  cover_eyebrow: "HONG KONG INTELLIGENT SLOPE DRAINAGE INSPECTION PLATFORM",
  cover_title: "讓全港斜坡排水巡檢\n邁向三維自動化與 AI 閉環",
  cover_subtitle: "專為香港逾六萬個登記人造斜坡打造。深度融合零底模快速實景三維重建、CesiumJS 貼坡自動航線飛控、兩階段視覺 AI 篩查及《岩土指南第五冊》Geoguide 5 合規報告工作流。",
  cover_hero_tag: "實景三維自動航線與大疆飛控中心 (/flight-control)",
  cover_hero_cap: "系統真實介面：CesiumJS 實景地球 + 真實 .las/.ply 點雲分割排水矢量 + 34 航點法向偏置貼坡軌跡與港政航拍底圖切換。",
  cover_sub1_tag: "RGE 人工複核與三維上下文 (/review)",
  cover_sub1_cap: "原圖檢測框 + 三維斜坡定位 + Sec 3.1.5 緊急上報。",
  cover_sub2_tag: "首次快速實景三維建模 (/modeling)",
  cover_sub2_cap: "零底模傾斜規劃 + OGC 3D Tiles 1.1 實時發布。",
  cover_pillars: (
    (tag: "ZERO-MODEL 3D", title: "首飛快速三維建模", desc: "無底模自動規劃傾斜攝影，伺服器端秒級發布 OGC 3D Tiles 1.1。"),
    (tag: "CESIUMJS PILOT", title: "實景三維自動飛控", desc: "點雲分割六類排水設施，法向偏置貼坡航線直出大疆 WPML .kmz。"),
    (tag: "DUAL-STAGE AI", title: "YOLO11 → VLM 雙引擎", desc: "快速定位與語義證據核驗聯動，嚴守 Not Observable 誠實邊界。"),
    (tag: "GEOGUIDE 5", title: "附錄 B 合規閉環", desc: "RGE 人機協同複核、Sec 3.1.5 上報預警、PDPO 私隱脫敏留痕。"),
  ),
  cover_footer_left: "全面兼容 DJI Enterprise 行業無人機生態 · 香港地政總署 LandsD 底圖 · SatRef-RTK",
  cover_footer_right: "PRODUCT BROCHURE · 2026",

  // Page 2 Overview
  p2_tag: "01 · 平台概覽",
  p2_title: "破解香港斜坡日常維護痛點，構建端到端數字化閉環",
  p2_lead: "香港山多坡陡、雨量集中，排水渠淤塞與滲漏往往是山泥傾瀉的先兆。Recon AI 以大疆行業無人機與實景三維空間智能，將高危、低效、依賴經驗的人工巡檢，升級為標準化、可量化、可審計的現代工程作業流。",
  p2_kpis: (
    (value: "60,000+", label: "全港登記人造斜坡", sub: "全面對接 CEDD 斜坡編號與 HK80/WGS84 坐標", accent: "#081224"),
    (value: "5 + 1", label: "排水缺陷與誠實邊界", sub: "聚焦 5 類外部可見缺陷 + Not Observable 機制", accent: "#0382F9"),
    (value: "3 – 5 s", label: "快速三維建模發布", sub: "首飛影像自動重建 .glb 與 OGC 3D Tiles 1.1", accent: "#0284C7"),
    (value: "100%", label: "Geoguide 5 審計留痕", sub: "人機複核意見、時間戳與歷史軌跡不可篡改", accent: "#0EA5E9"),
  ),
  p2_dash_tag: "香港智慧斜坡排水巡檢總覽看板 (/)",
  p2_dash_caption: "平台真實運行截圖：實時匯總全港 CEDD 登記斜坡地理分佈（HK80/WGS84）、五類可見缺陷與不可觀測統計、近期巡檢批次及不可篡改審計日誌。",
  p2_pain_heading: "香港斜坡維護現場的四大核心挑戰",
  p2_pains: (
    (title: "高空高危作業", body: "陡峭削土坡與高聳擋土牆需搭設棚架或由巡檢員攀爬馬道，風險與保險成本極高。"),
    (title: "巡檢死角盲區", body: "坡頂截水渠、階梯式急流槽與高位排水孔口視野受限，傳統目視極易漏查早期淤塞。"),
    (title: "極端暴雨響應", body: "黑色暴雨及八號風球前後需於數小時內搶檢數百幅斜坡，純人手排程捉襟見肘。"),
    (title: "記錄難以追溯", body: "紙本附錄 B 表格與散落相片缺乏統一三維空間錨點，難以進行跨年度惡化趨勢對比。"),
  ),
  p2_photo_caption: "香港典型多級混凝土削土坡實景——Recon AI 已內置多幅本地斜坡與排水設施基準影像資產。",
  p2_loop_heading: "Recon AI 六大端到端全業務閉環",
  p2_steps: (
    (num: "01", color: "#081224", title: "首飛零底模快速建模", desc: "憑 CEDD 幾何台賬自動規劃傾斜航線，伺服器端重建並發布 3D Tiles 1.1。"),
    (num: "02", color: "#0284C7", title: "三維排水設施自動矢量化", desc: "解析 .las/.ply 點雲或實景網格，自動分割坡頂/馬道/坡腳渠、集水井及排水孔口。"),
    (num: "03", color: "#0382F9", title: "貼坡法向偏置自動執飛", desc: "依表面法向與安全包絡生成 WPML .kmz，對接大疆 Pilot 2、PWA 及 Android 飛控。"),
    (num: "04", color: "#2563EB", title: "兩階段視覺 AI 精準篩查", desc: "第一階段 YOLO11/YOLOE 毫秒定位，第二階段 VLM 結合《岩土指南》語義複核。"),
    (num: "05", color: "#0F766E", title: "RGE 工程師協同複核與飛輪", desc: "三維上下文工作台快速確認/修正/標註不可觀測，一鍵導出 YOLO11/COCO 訓練集。"),
    (num: "06", color: "#1D4ED8", title: "附錄 B 報告與縱向趨勢追蹤", desc: "自動生成 Geoguide 5 附錄 B 草案與 Sec 3.1.5 緊急上報，留存跨批次演變曲線。"),
  ),

  // Page 3 3D & Flight
  p3_tag: "02 · 實景三維與大疆飛控",
  p3_title: "從零底模快速建模到 CesiumJS 三維自動飛控",
  p3_lead: "針對首次到訪斜坡缺乏現有實景模型的工程常態，Recon AI 首創「零底模首飛建模 → 伺服器極速重建 → 三維自動巡檢」一體化引擎，徹底打通從空間採集到精準執飛的最後一公里。",
  p3_img1_tag: "首次快速建模",
  p3_img1_cap: "零底模傾斜規劃 + OGC 3D Tiles 1.1 發布",
  p3_img2_tag: "CesiumJS 飛控中心",
  p3_img2_cap: "點雲分割、34 航點貼坡與港政底圖切換",
  p3_img3_tag: "獨立全屏飛控端 /field-pilot",
  p3_img3_cap: "專為 iPad 與大疆 RC Plus 優化的現場 PWA",
  p3_cards: (
    (
      badge: "RAPID 3D PHOTOGRAMMETRY",
      title: "零底模首飛自動規劃與三維發布",
      accent: "#0382F9",
      bullets: (
        "僅需 CEDD 斜坡高度、傾角與邊界即可自動生成五向井字傾斜、仿坡面分層貼近或應急雙圈環繞航線，直接導出標準大疆 WPML .kmz。",
        "內置 OpenCV ORB+RANSAC 多視角 SfM 引擎與 1024×1024 實景紋理烘焙，數秒內輸出 .glb、OGC 3D Tiles 1.1 tileset.json 及密集 .ply 點雲。",
        "一鍵綁定斜坡資產，下游 CesiumJS 飛控中心即時自動載入實景模型並觸發排水矢量提取。"
      )
    ),
    (
      badge: "3D VECTOR & NORMAL-OFFSET",
      title: "點雲實測分割與毫米級貼坡航線",
      accent: "#0284C7",
      bullets: (
        "支援直接上傳大疆禪思 L2/L1 導出的標準 ASPRS .las/.ply 點雲，伺服器端自動完成高程與法向幾何分割，輸出 GeoJSON 與 3D KML。",
        "涵蓋 6 類香港排水核心構件：坡頂截水渠、馬道 U 型渠、階梯式急流槽、坡腳明渠、集水井格柵及擋土牆排水孔口群。",
        "自動反算貼坡安全包絡、雲台俯仰/偏航角及地面解析度（GSD ≈ 0.25 cm/px），確保高清拍攝無死角。"
      )
    ),
    (
      badge: "HK LANDSD & DUAL RTK",
      title: "香港官方多底圖與雙制式高精度 RTK",
      accent: "#081224",
      bullets: (
        "內置 5 套實時可切換專業底圖：香港地政總署 LandsD 航拍影像、地政總署電子矢量圖、Esri 全球衛星、暗色地形圖與 OSM，並支援 CSDI 3D Tiles 接入。",
        "預設雙區域厘米級 RTK 參數：香港作業一鍵選用免費官方地政總署 SatRef-RTK（VRS32G，HK80 基準）；大灣區/內地自動對接千尋位置 FindCM。",
        "支援 DJI Cloud API MQTT 遙測、WebRTC/RTSP 實時圖傳疊加 OSD 飛行儀表與一鍵返航保護。"
      )
    ),
    (
      badge: "MULTI-TERMINAL FIELD PILOT",
      title: "多終端一體化現場作業體系",
      accent: "#0EA5E9",
      bullets: (
        "除 Web 門戶內嵌飛控外，提供無側邊欄的獨立全屏觸控端 /field-pilot（支援 PWA 離線安裝），專為 iPad 與大疆 RC Plus 遙控器戶外強光環境優化。",
        "同步交付原生 Android Kotlin 工程源碼（mobile-pilot-app），完整對接大疆 Mobile SDK v5，涵蓋 WaypointMissionManager、NTRIP RTK 與實時圖傳。",
        "飛手現場無需複雜桌面軟件，即可完成航線載入、安全複核、實時執飛與影像回傳。"
      )
    ),
  ),
  p3_spec_title: "三維飛控核心技術指標",
  p3_specs: (
    (k: "支援大疆主力行業機型", v: "Matrice 350/300 RTK（禪思 H30T / P1 / L2）、Matrice 4E / 4T、Mavic 3 Enterprise、DJI Dock 2 / Dock 3。"),
    (k: "標準空間與航線開放格式", v: "大疆 WPML 1.0.2 (.kmz)、OGC 3D Tiles 1.1、glTF 2.0 (.glb)、ASPRS .las / .ply、GeoJSON、Google Earth 3D KML。"),
    (k: "定位與影像覆蓋精度", v: "RTK 水平精度 ±1–2 cm；傾斜攝影航向/旁向重疊 80%/70%；排水溝渠近距巡檢 GSD 達 0.25–0.30 cm/px。"),
  ),

  // Page 4 Vision AI
  p4_tag: "03 · 兩階段視覺 AI 引擎",
  p4_title: "YOLO11/YOLOE 與約束型 VLM 聯動，兼顧高召回與工程證據",
  p4_lead: "Recon AI 摒棄單一黑盒模型，創新採用「第一階段輕量目標檢測 + 第二階段約束型視覺大模型複核」雙層串聯架構，在控制算力成本的同時大幅壓降誤報率，並為每項發現提供符合香港《岩土指南》術語的結構化證據。",
  p4_pipeline: (
    (stage: "STEP 01 · INPUT", title: "無人機巡檢影像", desc: "高解析度實景相片 + RTK 地理坐標 + 構件類型上下文", bg: "#F4F8FC", border: "#D8E4F2", accent: "#081224"),
    (stage: "STEP 02 · STAGE-1", title: "YOLOE-11s / YOLO11", desc: "毫秒級全圖掃描提取候選框，兼顧零樣本召回與微調加速", bg: "#EBF5FF", border: "#BFDBFE", accent: "#0382F9"),
    (stage: "STEP 03 · STAGE-2", title: "約束型 VLM 語義複核", desc: "逐框裁切核驗，過濾陰影落葉誤報，輸出 Geoguide 5 證據鏈", bg: "#ECFEFF", border: "#BAE6FD", accent: "#0284C7"),
    (stage: "STEP 04 · FLYWHEEL", title: "RGE 複核 → 數據飛輪", desc: "人工核驗沉澱黃金標註，一鍵導出 YOLO11 / COCO 持續微調", bg: "#EFF6FF", border: "#C7D2FE", accent: "#0EA5E9"),
  ),
  p4_gallery_title: "香港真實斜坡混凝土排水五類核心可見缺陷篩查圖譜（MVP v1.5 嚴格範圍）",
  p4_defects: (
    (img: "assets_opt/siltation_channel_19691d46.jpg", code: "CLASS 01", color: "#B85D19", name: "渠道淤積", desc: "U 型渠或截水溝底部泥沙淤積與過水斷面收窄。"),
    (img: "assets_opt/hk_uchannel_veg_91a147aa.jpg", code: "CLASS 02", color: "#1B7F5C", name: "植被入侵", desc: "雜草、藤蔓或灌木根系侵入明渠、階梯槽或孔口。"),
    (img: "assets_opt/debris_catchpit_aa445e3e.jpg", code: "CLASS 03", color: "#6C4AB6", name: "雜物堆積", desc: "枯枝落葉、石塊或建築雜物阻塞集水井及格柵。"),
    (img: "assets_opt/channel_crack_8df7c3fc.jpg", code: "CLASS 04", color: "#C0392B", name: "渠道裂縫", desc: "混凝土渠壁開裂、接縫脫開或結構局部破損滲水。"),
    (img: "assets_opt/weephole_stain_d42815d2.jpg", code: "CLASS 05", color: "#0D7A7A", name: "排水孔口堵塞", desc: "擋土牆排水孔口雜物堵塞、泥垢結殼或異常滲漬。"),
  ),
  p4_bench_caption: "真實香港排水樣本實測對比：橙色虛線框為第一階段 Ultralytics YOLOE-11s 零樣本候選檢測，翠綠實線框為第二階段 VLM 複核確認及 Sec 3.1.5 嚴重度標記結果。",
  p4_side_cards: (
    (color: "#0382F9", title: "為何必須兩階段串聯？", body: "實測驗證表明，純零樣本目標檢測在複雜斜坡陰影中易漏檢或混淆淤積與雜物；引入第二階段 VLM 後，不僅補全漏檢目標、剔除建築背景誤報，更能精準判定裂縫與嚴重阻塞並觸發 Sec 3.1.5 上報。"),
    (color: "#081224", title: "誠實不可觀測邊界（Not Observable）", body: "當藤蔓枯枝完全覆蓋排水孔或渠底處於深陰影無法成像時，系統強制標註為「不可觀測（需人工現場核查）」，絕不猜測遮蔽物下方是否暢通，杜絕虛假安全結論。"),
    (color: "#0F766E", title: "複核即沉澱訓練數據飛輪", body: "RGE 與日常巡檢員於工作台修正的每一條標註，均自動入庫並可一鍵導出標準 Ultralytics YOLO11 (.zip) 及 MS COCO 1.0 (.json)，讓專屬香港斜坡檢測權重愈用愈準。"),
  ),

  // Page 5 RGE Review & Compliance
  p5_tag: "04 · RGE 協同複核與合規治理",
  p5_title: "人機協同工作台、縱向趨勢追蹤與 Geoguide 5 合規體系",
  p5_lead: "Recon AI 定位為註冊土力工程師（RGE）與承建商的數碼輔助工具，以結構化複核界面、三維空間定位上下文及不可篡改的審計日誌，全面賦能日常維護巡檢（RMI）合規交付。",
  p5_img1_tag: "RGE 人工複核工作台",
  p5_img1_cap: "原圖檢測框 + 三維斜坡上下文錨點 + 一鍵觸發 Sec 3.1.5",
  p5_img2_tag: "Geoguide 5 附錄 B 草案編譯器 (/reports)",
  p5_img2_cap: "自動彙編附錄 B 表面排水檢查表，支援 PDF / CSV / JSON 導出",
  p5_table_title: "傳統人手巡檢 vs. Recon AI 智慧斜坡平台成效對比",
  p5_th1: "作業維度",
  p5_th2: "傳統人手巡檢模式",
  p5_th3: "Recon AI 數碼化閉環平台",
  p5_rows: (
    (dim: "作業安全與成本", trad: "需攀爬高陡坡面或搭設臨時通道，高空安全風險與現場人手成本居高不下。", recon: "無人機遙控自動貼坡採集，人員全程於安全區域監控，大幅壓降高空暴露風險。"),
    (dim: "首次進場建模", trad: "缺乏三維底模時需額外聘請專業測繪團隊，外業與內業耗時數日至數週。", recon: "首飛自動生成傾斜航線，伺服器端數秒完成快速三維重建並即刻投入自動巡檢。"),
    (dim: "缺陷篩查與複核", trad: "人工逐張翻查數百張相片，易受疲勞與主觀經驗影響，漏檢風險難以量化。", recon: "YOLO11 → VLM 兩階段自動預篩與證據排序，RGE 專注核驗高風險與不可觀測項。"),
    (dim: "合規報告交付", trad: "手工填報紙本附錄 B 表格與剪貼相片，耗時繁瑣且難以核對原始拍攝位置。", recon: "自動彙編 Geoguide 5 附錄 B 草案，附帶三維構件坐標、AI 依據與人工簽核軌跡。"),
    (dim: "跨年度趨勢追蹤", trad: "歷次巡檢影像孤立存檔，難以直觀比對同一溝渠於旱季與暴雨後的惡化速率。", recon: "固定三維航線確保視角一致，支援同位置多批次對比與植被/淤積復發監測。"),
  ),
  p5_gov_title: "嚴格堅守香港法規與土力工程專業邊界",
  p5_gov_items: (
    (k: "法定職責不替代：", v: "明確定位為輔助篩查與草案記錄工具，絕不替代 RGE 或合資格工程師之現場維護判斷與法定簽署。"),
    (k: "Section 3.1.5 緊急上報：", v: "遇渠道結構裂縫、持續滲流或嚴重阻塞時，自動高亮標記並引導轉介 RGE 現場核查。"),
    (k: "PDPO 私隱合規設計：", v: "內置私隱保護機制，支援拍攝範圍界定及民居窗戶、車牌與行人面部脫敏處理。"),
    (k: "全鏈路不可篡改審計：", v: "完整記錄每次建圖、飛控、AI 推論、人工修改類別及報告導出之操作者與時間戳。"),
  ),

  // Page 6 DJI Formats & AWS Cloud
  p6_tag: "05 · 形態演進與雲端部署",
  p6_title: "四大交付形態平滑演進，支援 AWS 雲端與私有化一鍵部署",
  p6_lead: "面向香港政府部門、顧問公司、大型物業管理及基建承建商的不同作業階段，Recon AI 與大疆行業硬件體系深度協同，提供從純雲端首發到全自動無人值守機場的完整演進路線。",
  p6_img1_tag: "大疆行業航線庫與 WPML .kmz 導出 (/missions)",
  p6_img1_cap: "內置 M350 / M4E / M4T / Dock 2 機型枚舉、GSD 估算與民航處 CAD 合規門禁。",
  p6_img2_tag: "Stage-1 YOLOE 引擎與開源數據集中心 (/datasets)",
  p6_img2_cap: "實時顯示 Python 推理服務狀態、一鍵導出 YOLO11/COCO 訓練集與 8 套基準數據集。",
  p6_formats_title: "大疆行業生態四大產品交付形態",
  p6_formats: (
    (badge: "形態一 · 已上線", title: "純雲端 SaaS 平台", color: "#0382F9", active: true, desc: "現有 M350 / M4E / M4T 零改裝接入；Pilot 2 執行 WPML 航線，影像回傳雲端完成建圖、AI 篩查與附錄 B 交付。"),
    (badge: "形態二 · 機載邊緣", title: "機載 AI 實時告警", color: "#0284C7", active: false, desc: "搭載 DJI Manifold 3 邊緣算力與 TensorRT INT8 專屬權重，飛行途中實時識別堵塞並推送近距補拍指引。"),
    (badge: "形態三 · 無人值守", title: "大疆機場自動巡航", color: "#081224", active: false, desc: "對接 DJI Dock 2 / Dock 3 與司空 2，於高風險斜坡群實現定時週期巡檢與黑雨前後全自動應急覆蓋。"),
    (badge: "形態四 · 移動車載", title: "車載機場跨區機動", color: "#2563EB", active: false, desc: "結合移動巡檢工程車與車載機場，突破定點半徑限制，滿足跨區大量零散私人與政府斜坡快速巡檢。"),
  ),
  p6_aws_title: "AWS 香港區（ap-east-1）Docker 一鍵生產部署與數據主權保障",
  p6_aws_cols: (
    (h: "全棧容器化架構", b: "提供開箱即用 docker-compose.aws.yml：Web/API 服務（Node 22）、Python CV/SfM 微服務（FastAPI + YOLOE-11s）、MediaMTX WebRTC 流媒體與 Caddy 自動 HTTPS 反代。"),
    (h: "AWS 原生雲資源對接", b: "無縫對接 AWS S3 儲存桶（支援 EC2 IAM Role 免密授權與影像持久化）、Amazon RDS MySQL 8.0 託管數據庫，所有業務數據留存香港區域，合乎數據主權要求。"),
    (h: "靈活私有化與擴展", b: "原生支援自有 OpenAI / Gemini 兼容大模型 API 密鑰及私有 VPC 離線部署；提供完整部署手冊與自動化腳本，最快 30 分鐘完成企業生產環境上線。"),
  ),
  p6_cta_badge: "開啟香港智慧斜坡試點合作",
  p6_cta_body: "歡迎預約實景系統演示或免費試點評估——僅需提供 1 至 3 幅目標斜坡 CEDD 編號及首批巡檢相片，我們即可為貴團隊完成首飛三維建模、兩階段 AI 缺陷篩查與 Geoguide 5 附錄 B 樣本報告驗證。",
  p6_targets: "適用客戶：香港政府工務部門（CEDD / GEO / HyD / ArchSD） · 註冊土力工程顧問（RGE） · 大型物業及屋苑管理 · 基礎設施承建商",
  p6_contact_title: "項目資訊與技術支援",
  p6_contact_lines: (
    "項目代碼庫：github.com/molinuszhou/reconAI",
    "當前版本：Recon AI MVP v1.5（AWS Docker 就緒）",
    "部署區域：AWS Hong Kong (ap-east-1) / 私有雲",
    "合規標準：GEO Geoguide 5 · HK PDPO · OGC 3D Tiles"
  ),
))
