import type { LocaleCode } from "@/lib/i18n";

export interface WebsiteLocaleCopy {
  nav: {
    painPoints: string;
    workflow: string;
    showcase: string;
    defects: string;
    formats: string;
    compliance: string;
    openConsole: string;
    bookPilot: string;
  };
  hero: {
    badge: string;
    titleLine1: string;
    titleHighlight: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    videoTitle: string;
    videoSubtitle: string;
    videoDownload: string;
    metrics: Array<{ value: string; label: string; sub: string }>;
  };
  trialStrip: {
    eyebrow: string;
    title: string;
    lead: string;
    parentNote: string;
    parentLinkLabel: string;
    items: Array<{
      code: string;
      title: string;
      desc: string;
      cta: string;
      route: string;
    }>;
  };
  pain: {
    eyebrow: string;
    title: string;
    lead: string;
    stats: Array<{ value: string; label: string; note: string }>;
    compareTitle: string;
    oldTitle: string;
    newTitle: string;
    rows: Array<{ topic: string; oldWay: string; reconWay: string }>;
  };
  showcase: {
    eyebrow: string;
    title: string;
    lead: string;
    openModuleCta: string;
    tabs: Array<{
      id: string;
      badge: string;
      title: string;
      summary: string;
      bullets: string[];
      image: string;
      route: string;
    }>;
  };
  defects: {
    eyebrow: string;
    title: string;
    lead: string;
    stageTitle: string;
    stageBody: string;
    items: Array<{
      code: string;
      title: string;
      desc: string;
      cue: string;
      image: string;
    }>;
  };
  formats: {
    eyebrow: string;
    title: string;
    lead: string;
    items: Array<{
      id: "format1_cloud" | "format2_edge" | "format3_dock" | "format4_mobile";
      tag: string;
      status: string;
      title: string;
      hardware: string;
      desc: string;
      active?: boolean;
    }>;
  };
  compliance: {
    eyebrow: string;
    title: string;
    lead: string;
    pillars: Array<{ code: string; title: string; points: string[] }>;
    disclaimer: string;
  };
  booking: {
    eyebrow: string;
    title: string;
    lead: string;
    companyName: string;
    companySub: string;
    contactPerson: string;
    stepsTitle: string;
    steps: Array<{ step: string; title: string; desc: string }>;
    formTitle: string;
    fields: {
      organizationName: string;
      organizationType: string;
      contactName: string;
      contactTitle: string;
      email: string;
      phone: string;
      district: string;
      slopeCountRange: string;
      preferredFormat: string;
      hasExistingDrone: string;
      slopeRefs: string;
      slopeRefsPlaceholder: string;
      notes: string;
      notesPlaceholder: string;
      submitBtn: string;
      submittingBtn: string;
    };
    orgTypes: Array<{ value: string; label: string }>;
    districts: string[];
    slopeRanges: string[];
    successTitle: string;
    successBody: string;
    codeLabel: string;
    submitAnother: string;
    recentDrawerBtn: string;
  };
  footer: {
    tagline: string;
    copyright: string;
    consoleLink: string;
    fieldPilotLink: string;
  };
}

export const WEBSITE_COPY: Record<LocaleCode, WebsiteLocaleCopy> = {
  "zh-HK": {
    nav: {
      painPoints: "香港痛點",
      workflow: "實景系統",
      showcase: "六大模組",
      defects: "AI 檢測",
      formats: "交付形態",
      compliance: "合規邊界",
      openConsole: "進入控制台",
      bookPilot: "預約香港試點",
    },
    hero: {
      badge: "HKSTP 培育計劃入選企業 (Incubatee) · Geoguide 5 對標大疆無人機平台",
      titleLine1: "香港斜坡排水系統",
      titleHighlight: "無人機智能巡檢與養護平台",
      subtitle:
        "專為大疆行業級無人機（M4E / M3E / M350 RTK）打造，打通「快速實景三維建模 → 三維矢量自動航線 → 私隱脫敏與兩階段 AI 篩查 → 附錄 B 電子簽章報告」全流程數碼閉環，協助業主、物管與工程顧問安全高效地落實日常維護巡檢（RMI）。",
      primaryCta: "免費預約香港斜坡試點",
      secondaryCta: "體驗線上 v1.0 系統",
      videoTitle: "Recon AI 2 分鐘產品功能實景演示",
      videoSubtitle: "涵蓋 3D 快速建模、CesiumJS 飛控、兩階段 AI 檢測與 Geoguide 5 附錄 B 簽章報告",
      videoDownload: "下載 1080p 演示視頻 (MP4)",
      metrics: [
        { value: "61,000+", label: "香港登記人造斜坡", sub: "約 22,000 個屬私人/混合養護責任" },
        { value: "5 類", label: "表面可見排水缺陷", sub: "淤積 / 植被 / 雜物 / 開裂 / 泄水孔堵塞" },
        { value: "±2 cm", label: "SatRef 厘米級複飛", sub: "沿斜坡法向自動生成大疆 WPML 航線" },
        { value: "SHA-256", label: "附錄 B 簽章留痕", sub: "繁 / 英 / 簡三語 PDF 與完整審計日誌" },
      ],
    },
    trialStrip: {
      eyebrow: "INTERACTIVE PRODUCT PORTAL · 即開即用產品試跑入口",
      title: "不同於企業介紹官網，這裏是 Recon AI 在線互動與實測中心",
      lead: "可直接點選以下四個核心工程模組體驗實景三維航線、YOLO11 ONNX 實時檢測與 Geoguide 5 附錄 B 三語簽章樣本。",
      parentNote: "母公司企業資質與其他產品線，請瀏覽：",
      parentLinkLabel: "佳悅亞太有限公司官網 (www.joyelleasia.com)",
      items: [
        {
          code: "TRY-01",
          title: "YOLO11 ONNX 缺陷檢測沙箱",
          desc: "上傳斜坡照片實測 FP32 / INT8 端側推理延遲、負樣本抑製與可視化檢測框。",
          cta: "進入檢測沙箱",
          route: "/ai-edge",
        },
        {
          code: "TRY-02",
          title: "CesiumJS 三維矢量與航線",
          desc: "疊加香港地政總署開放底圖，自動識別水渠矢量並生成大疆 WPML 航線。",
          cta: "體驗三維飛控",
          route: "/flight-control",
        },
        {
          code: "TRY-03",
          title: "零底模快速實景三維重建",
          desc: "首次勘察無 3D 模型時，一鍵規劃五向傾斜航線並發佈 OGC 3D Tiles。",
          cta: "進入快速建模",
          route: "/modeling",
        },
        {
          code: "TRY-04",
          title: "附錄 B 三語簽章報告樣本",
          desc: "查看可視缺陷與 Not Observable 盲區分離結構，以及 SHA-256 簽核存證。",
          cta: "預覽合規報告",
          route: "/reports",
        },
      ],
    },
    pain: {
      eyebrow: "WHY RECON AI · 香港斜坡養護背景",
      title: "面對極端暴雨與高陡斜坡，傳統人工巡檢難以兼顧安全與留痕",
      lead: "2023 年世紀暴雨在全港引發逾 600 宗山泥傾瀉報告；2026 年申訴專員公署報告更進一步強調政府與私人業主對斜坡排水系統日常巡檢與留痕的責任。高空攀爬風險高、密林高位難觸達、歷史變更難對比，是行業最迫切的瓶頸。",
      stats: [
        { value: "61,000+", label: "全港登記人造斜坡", note: "涵蓋削土坡、填土坡與擋土牆" },
        { value: "~22,000", label: "私人及混合責任斜坡", note: "業主立案法團與物管需定期提交 RMI 記錄" },
        { value: "600+", label: "2023 年極端暴雨山泥傾瀉", note: "排水渠道堵塞是誘發滑坡的主要表象因素之一" },
      ],
      compareTitle: "傳統人工攀爬巡檢 vs Recon AI 無人機智能閉環",
      oldTitle: "傳統人工巡檢模式",
      newTitle: "Recon AI 數碼化閉環",
      rows: [
        {
          topic: "高陡斜坡可達性與安全",
          oldWay: "巡檢員須攀爬濕滑護坡或搭設臨時通道，暴雨後作業安全風險高。",
          reconWay: "基於實景三維模型沿法向偏置自動飛控，遠距高精度採集 U 型渠與泄水孔影像。",
        },
        {
          topic: "缺陷篩查與不可觀察記錄",
          oldWay: "依賴肉眼現場手寫勾選，易遺漏細微裂縫且鮮少系統記錄盲區位置。",
          reconWay: "自研定制 YOLO11n ONNX（FP32/INT8 端側加速）+ 多模態大模型兩階段篩查（兼容 YOLOE 開放詞表回退），顯式記錄 Not Observable 盲區。",
        },
        {
          topic: "多期變化與審計合規",
          oldWay: "相片散落本地資料夾，暴雨前後清淤對比困難，撰寫附錄 B 報告耗時數小時。",
          reconWay: "同航線厘米級複飛 + 卷簾前後對比，一鍵導出帶 SHA-256 簽章的三語附錄 B PDF 報告。",
        },
      ],
    },
    showcase: {
      eyebrow: "REAL PRODUCT · 真實系統截圖展示",
      title: "六大核心工程模組，即開即用的 v1.0 生產級平台",
      lead: "所有展示均來自 Recon AI 線上運行平台真實截圖。您可以切換下方標籤了解各環節功能，或點擊直接進入對應模組體驗。",
      openModuleCta: "進入該模組線上體驗",
      tabs: [
        {
          id: "modeling",
          badge: "01 · 零底模快速重建",
          title: "快速實景三維建模與發佈",
          summary:
            "首次巡檢無 3D 底圖時，依據 CEDD 台賬幾何參數一鍵生成五向傾斜攝影航線，服務端自動執行 SfM 空三重建並發佈 OGC 3D Tiles 1.1。",
          bullets: [
            "支援五向交叉傾斜、貼面條帶、環繞快檢三種自動化建模航線",
            "雙軌引擎：內置極速預覽引擎（秒級出模）+ NodeODM GPU 測繪級重建",
            "模型一鍵發佈至斜坡資產並自動觸發點雲排水溝渠分割",
          ],
          image: "/showcase/screen_modeling.png",
          route: "/modeling",
        },
        {
          id: "flight",
          badge: "02 · CesiumJS 三維飛控",
          title: "實景三維矢量提取與大疆航線規劃",
          summary:
            "在 CesiumJS 三維底座疊加香港地政總署開放影像底圖，自動識別坡頂渠、階梯渠、集水井與泄水孔三維矢量，反算貼坡安全航線。",
          bullets: [
            "自動對接香港民航處（CAD）小型無人機禁飛區與高度限值校驗",
            "支持香港 SatRef 免費厘米級 NTRIP RTK 基準站自動推薦",
            "一鍵導出大疆標準 WPML (.kmz) 與 DJI Cloud API v2 MQTT 下發",
          ],
          image: "/showcase/screen_flight.png",
          route: "/flight-control",
        },
        {
          id: "review",
          badge: "03 · 人機協同複核",
          title: "PDPO 自動脫敏與兩階段視覺 AI 複核台",
          summary:
            "航拍影像上傳後即時執行香港《個人資料（私隱）條例》人臉與車牌脫敏，並通過自研 YOLO11n ONNX（FP32/INT8）初檢 + 多模態視覺大模型語義複核（兼容 YOLOE 回退）交付結構化證據。",
          bullets: [
            "每項發現附帶精確邊界框、排水構件歸屬、證據描述與局限提示",
            "工程師可一鍵確認、修正分類、標記誤報或升級至 RGE 跟進",
            "所有修正記錄自動回流訓練集，形成持續迭代的香港斜坡缺陷語料",
          ],
          image: "/showcase/screen_review.png",
          route: "/review",
        },
        {
          id: "reports",
          badge: "04 · 合規簽章交付",
          title: "Geoguide 5 附錄 B 三語 PDF 與審計追蹤",
          summary:
            "服務端 Typst 排版引擎直接輸出符合香港土力工程處附錄 B 結構的繁中、英文、簡中正式 PDF 報告，內置防篡改 SHA-256 簽核摘要。",
          bullets: [
            "強制分離「表面可見觀察項」與「不可觀察 / 遮蔽盲區項」",
            "嚴格執行 5 角色 RBAC 權限，僅 RGE / 管理員可執行最終電子簽核",
            "同步支持 CSV / JSON 數據導出，便於對接物管系統或政府存檔",
          ],
          image: "/showcase/screen_reports.png",
          route: "/reports",
        },
        {
          id: "compare",
          badge: "05 · 多期演變對比",
          title: "暴雨前後與清淤前後卷簾對比",
          summary:
            "基於厘米級複飛航點鎖定同一拍攝視角，透過互動式卷簾滑塊與自動變化明細表，清晰核實清淤完工成效及暴雨後新增異常。",
          bullets: [
            "自動區分「新增觀察」「持續存在」「已清理 / 未檢出」與「不可觀測」",
            "提供同點位滑動對比視圖，方便向業主委員會與法團直觀匯報",
            "支援連結維護完工紀錄，避免漏檢或重複派工",
          ],
          image: "/showcase/screen_compare.png",
          route: "/compare",
        },
        {
          id: "fieldpilot",
          badge: "06 · 離線外業終端",
          title: "Field Pilot 獨立現場飛控 PWA 終端",
          summary:
            "針對香港郊野及山坡弱網環境打造的離線優先平板/手機端，支持航線離線緩存、現場飛行日誌記錄與恢復聯網自動同步。",
          bullets: [
            "可安裝至 iPad / Android 平板主畫面，弱網斷網仍可查看航線與檢核清單",
            "實時監控 SatRef RTK 狀態、圖傳 HUD 與安全返航（RTH）指令",
            "聯網後自動將離線飛行日誌與影像直傳至對象存儲（S3）",
          ],
          image: "/showcase/screen_field_pilot.png",
          route: "/field-pilot",
        },
      ],
    },
    defects: {
      eyebrow: "TWO-STAGE VISION AI · 五大表面可見缺陷",
      title: "專注表面可見排水特徵，透明可控的兩階段視覺 AI",
      lead: "第一階段採用自研定制 YOLO11n ONNX（FP32/INT8 端側加速，兼容 YOLOE 開放詞表回退）高速定位候選區域，第二階段結合多模態視覺大模型進行語義描述與局限性核查，確保輸出可追溯、可複核。",
      stageTitle: "兩階段檢測與語義複核管線",
      stageBody:
        "支持自動剔除高反光與運動模糊廢片，對每張航片自動執行香港 PDPO 隱私打碼，並將所有不可見遮蔽區域顯式標記為 Not Observable，絕不憑空猜測內部結構狀況。",
      items: [
        {
          code: "CAT-01",
          title: "淤積（Siltation）",
          desc: "U 型渠、階梯渠或坡腳排水溝底積存泥沙與沉積物，縮減過水斷面。",
          cue: "建議日常清淤並複查",
          image: "/showcase/siltation_channel_19691d46.jpg",
        },
        {
          code: "CAT-02",
          title: "植被侵入（Vegetation Intrusion）",
          desc: "雜草、藤蔓或灌木延伸覆蓋渠道與集水口，阻礙雨水排放並造成視線遮蔽。",
          cue: "安排除草修剪後補拍",
          image: "/showcase/hk_uchannel_veg_91a147aa.jpg",
        },
        {
          code: "CAT-03",
          title: "雜物堆積（Debris Accumulation）",
          desc: "枯枝落葉、建築碎料或垃圾聚積於集水井格柵與轉角位。",
          cue: "暴雨前優先清理疏通",
          image: "/showcase/debris_catchpit_aa445e3e.jpg",
        },
        {
          code: "CAT-04",
          title: "溝渠開裂（Channel Cracking）",
          desc: "混凝土排水渠壁或底板出現表面裂縫、接縫分離或局部破損。",
          cue: "建議標記升級由 RGE 評估",
          image: "/showcase/channel_crack_8df7c3fc.jpg",
        },
        {
          code: "CAT-05",
          title: "泄水孔口堵塞（Weephole Blockage）",
          desc: "擋土牆或護面泄水孔表面被苔蘚、泥塊或異物封堵，或出現異常滲流漬跡。",
          cue: "結合現場探通核實內部情況",
          image: "/showcase/weephole_moss_53823cd0.jpg",
        },
      ],
    },
    formats: {
      eyebrow: "PRODUCT ROADMAP · 四種規劃交付形態",
      title: "由雲端 SaaS 起步，平滑演進至無人化與邊緣智能",
      lead: "對齊商業計劃書的演進路線，現階段已具備第一形態完整生產交付能力，並預留機載邊緣與自動機場協議接口。",
      items: [
        {
          id: "format1_cloud",
          tag: "形態一 · 當前可試點",
          status: "已上線 (v1.0)",
          title: "雲端 SaaS 巡檢管理平台",
          hardware: "DJI Matrice 4E / M3E / M350 RTK",
          desc: "飛手攜帶行業無人機現場執飛，影像自動上傳雲端完成 PDPO 脫敏、兩階段 AI 篩查、人工複核與附錄 B 簽章報告導出。",
          active: true,
        },
        {
          id: "format2_edge",
          tag: "形態二 · 台架已驗證",
          status: "Edge Runtime 已驗證",
          title: "機載邊緣計算實時篩查",
          hardware: "Recon Edge-Box / DJI Manifold 3 / ONNX INT8",
          desc: "在無人機端實時執行輕量級視覺篩查，飛行中即時提示疑似堵塞點位並自動觸發近距離加密補拍。",
        },
        {
          id: "format3_dock",
          tag: "形態三 · 規模化部署",
          status: "MQTT 協議對接",
          title: "固定式無人機自動機場",
          hardware: "DJI Dock 2 / Dock 3 + FlightHub 2",
          desc: "適用於大型屋苑、校園與高風險斜坡集群，實現定時自動巡檢與颱風暴雨預警前後一鍵無人值守複飛。",
        },
        {
          id: "format4_mobile",
          tag: "形態四 · 跨區機動",
          status: "路線圖規劃",
          title: "車載移動機巢巡檢方案",
          hardware: "移動車載機場 + 衛星/5G 回傳",
          desc: "面向跨區物管集團與工程承建商，支援單車單日高效覆蓋數十處分散斜坡的快速巡查與應急勘察。",
        },
      ],
    },
    compliance: {
      eyebrow: "GOVERNANCE & COMPLIANCE · 嚴守專業合規底線",
      title: "輔助篩查與數碼留痕，絕不越界替代註冊岩土工程師",
      lead: "Recon AI 立足香港工程法規與專業倫理設計，確保每一份報告都能經受業主、工程顧問與監管機構的嚴格檢視。",
      pillars: [
        {
          code: "GEO · Geoguide 5",
          title: "土力工程處《岩土指南第五册》邊界",
          points: [
            "專注於日常維護巡檢（RMI）之表面可見排水缺陷篩查與記錄",
            "明確不替代註冊岩土工程師（RGE）的專業判斷與法定工程檢查（EI）",
            "不輸出斜坡結構安全評級、穩定係數或地下滲流/深層滑坡預測",
          ],
        },
        {
          code: "CAD · Cap. 448G",
          title: "香港民航處小型無人機空域合規",
          points: [
            "內置香港維港、機場、軍事區及主要直升機坪限制飛行區（RFZ）檢核",
            "自動區分標準甲一/甲二類作業與進階許可（AC-002）申請提示",
            "完整保存每次飛控指令、操作員與安全返航記錄以供稽核",
          ],
        },
        {
          code: "PDPO · Cap. 486",
          title: "《個人資料（私隱）條例》自動脫敏",
          points: [
            "針對香港緊密城鄉交界斜坡，入庫即自動識別並模糊人臉與車輛牌照",
            "全系統採用 5 角色多租戶 RBAC 權限隔離與加密會話保護",
            "所有人工修改與報告簽核均寫入不可篡改審計日誌與 SHA-256 摘要",
          ],
        },
      ],
      disclaimer:
        "合規聲明：Recon AI 系統產生之 AI 辨識結果與報告草案僅供斜坡日常維護巡檢（RMI）輔助篩查與文檔記錄之用；如發現異常裂縫、滲水或結構變形跡象，須依據 Geoguide 5 第 3.1.5 條及時通報註冊岩土工程師（RGE）進行現場評估。",
    },
    booking: {
      eyebrow: "HONG KONG PILOT PROGRAMME · 立即展開合作",
      title: "預約香港斜坡免費試點演示",
      lead: "我們正與香港物業管理公司、業主立案法團、工程顧問及註冊岩土工程師團隊展開實地試點。提交表單後，團隊將於 1 個工作日內與您聯繫確認斜坡編號與空域條件。",
      companyName: "佳悅亞太有限公司",
      companySub: "Recon AI 項目研發主體 · 香港科技園培育計劃入選企業 (HKSTP Incubatee)",
      contactPerson: "項目聯絡人：周妙林",
      stepsTitle: "三步開啟香港實地試點",
      steps: [
        {
          step: "01",
          title: "15 分鐘需求與斜坡確認",
          desc: "確認 1–2 處目標斜坡編號（如 11SW-A/C401）與 CAD 空域可行性。",
        },
        {
          step: "02",
          title: "現場大疆試飛與 3D 採集",
          desc: "由認證飛手完成快速實景三維建模、自動貼坡航線演示與影像脫敏。",
        },
        {
          step: "03",
          title: "交付附錄 B 三語樣例報告",
          desc: "在線體驗人機複核工作台，並獲取帶 SHA-256 簽章的標準 PDF 樣例報告。",
        },
      ],
      formTitle: "填寫試點預約申請（實時寫入數據庫）",
      fields: {
        organizationName: "機構 / 物管 / 公司名稱",
        organizationType: "機構類型",
        contactName: "聯絡人姓名",
        contactTitle: "職位 / 頭銜（選填）",
        email: "電郵地址",
        phone: "聯絡電話 / WhatsApp",
        district: "斜坡主要所在分區",
        slopeCountRange: "管轄斜坡數量規模",
        preferredFormat: "感興趣的交付形態",
        hasExistingDrone: "本機構目前已有大疆行業無人機或持證飛手團隊",
        slopeRefs: "擬試點斜坡編號（選填）",
        slopeRefsPlaceholder: "例如：11SW-A/C401、11SE-D/FR18 或屋苑名稱",
        notes: "補充說明或期望演示時間（選填）",
        notesPlaceholder: "例如：希望安排本月下旬實地演示，重點關注暴雨後排水渠清淤對比與附錄 B 報告...",
        submitBtn: "提交香港試點預約",
        submittingBtn: "正在提交申請...",
      },
      orgTypes: [
        { value: "property_management", label: "物業管理公司 / 業主立案法團" },
        { value: "engineering_consultant", label: "工程顧問公司" },
        { value: "rge_firm", label: "註冊岩土工程師（RGE）事務所" },
        { value: "contractor", label: "斜坡維護承建商" },
        { value: "government_ngo", label: "政府部門 / 公營機構 / 院校" },
        { value: "investor_partner", label: "孵化機構 / 投資人 / 生態夥伴" },
        { value: "other", label: "其他機構" },
      ],
      districts: [
        "港島中西區 / 半山",
        "港島南區 / 薄扶林",
        "港島東 / 灣仔",
        "九龍（黃大仙 / 觀塘 / 九龍塘）",
        "新界東（沙田 / 大埔 / 西貢）",
        "新界西（荃灣 / 屯門 / 元朗 / 離島）",
        "全港多區分佈",
      ],
      slopeRanges: ["1–5 個斜坡", "6–20 個斜坡", "21–50 個斜坡", "50 個以上斜坡"],
      successTitle: "已收到您的香港試點預約！",
      successBody: "申請紀錄已安全寫入 Recon AI 業務系統，周妙林及技術團隊將於 1 個工作日內與您聯絡。",
      codeLabel: "預約確認編號",
      submitAnother: "提交另一份預約",
      recentDrawerBtn: "查看已入庫試點預約",
    },
    footer: {
      tagline: "香港斜坡排水系統無人機智能巡檢與養護管理平台",
      copyright: "© 2026 佳悅亞太有限公司. All rights reserved.",
      consoleLink: "進入在線控制台",
      fieldPilotLink: "Field Pilot 外業端",
    },
  },

  en: {
    nav: {
      painPoints: "HK Context",
      workflow: "Live System",
      showcase: "6 Modules",
      defects: "Vision AI",
      formats: "Roadmap",
      compliance: "Compliance",
      openConsole: "Open Console",
      bookPilot: "Book HK Pilot",
    },
    hero: {
      badge: "HKSTP Incubatee · Aligned with HK GEO Geoguide 5 · DJI Enterprise Ready",
      titleLine1: "Intelligent Slope Drainage",
      titleHighlight: "Drone Inspection & Maintenance Platform",
      subtitle:
        "Purpose-built for Hong Kong man-made slopes and DJI Enterprise fleets (M4E / M3E / M350 RTK). Unifies rapid 3D reality modeling, 3D-vector auto-routing, automatic PDPO privacy redaction, two-stage vision AI triage, and SHA-256 sealed Geoguide 5 Appendix B reporting.",
      primaryCta: "Book a Free HK Slope Pilot",
      secondaryCta: "Explore Live v1.0 Console",
      videoTitle: "Recon AI — 2-Minute Product Walkthrough Video",
      videoSubtitle:
        "Real UI showcase: Rapid 3D Modeling, CesiumJS 3D Flight Control, Two-Stage AI Review & Sealed Appendix B PDF",
      videoDownload: "Download 1080p Demo Video (MP4)",
      metrics: [
        { value: "61,000+", label: "Registered HK Slopes", sub: "~22,000 under private or mixed maintenance" },
        { value: "5 Classes", label: "Visible Drainage Defects", sub: "Siltation · Vegetation · Debris · Cracks · Weepholes" },
        { value: "±2 cm", label: "SatRef RTK Repeatability", sub: "Normal-offset DJI WPML flight paths" },
        { value: "SHA-256", label: "Sealed Appendix B PDF", sub: "Trilingual zh-HK / EN / zh-CN + audit trail" },
      ],
    },
    trialStrip: {
      eyebrow: "INTERACTIVE PRODUCT PORTAL · HANDS-ON TRIAL",
      title: "Built as a Live Engineering Sandbox — Distinct from Our Corporate Site",
      lead: "Jump directly into four live modules to test custom YOLO11 ONNX detection, CesiumJS 3D slope routing, rapid 3D reconstruction, and Geoguide 5 Appendix B reporting.",
      parentNote: "For corporate overview & other product lines, visit:",
      parentLinkLabel: "Joyelle Asia Corporate Site (www.joyelleasia.com)",
      items: [
        {
          code: "TRY-01",
          title: "YOLO11 ONNX Detection Sandbox",
          desc: "Upload slope photos to benchmark FP32 / INT8 latency, negative suppression & bounding boxes.",
          cta: "Open AI Sandbox",
          route: "/ai-edge",
        },
        {
          code: "TRY-02",
          title: "CesiumJS 3D Vector & Routing",
          desc: "Overlay HK LandsD open imagery, extract 3D drainage vectors & generate DJI WPML missions.",
          cta: "Launch 3D Control",
          route: "/flight-control",
        },
        {
          code: "TRY-03",
          title: "Zero-Baseline Rapid 3D Modeling",
          desc: "Plan 5-direction oblique flights and publish OGC 3D Tiles 1.1 on first-time slope visits.",
          cta: "Open 3D Modeling",
          route: "/modeling",
        },
        {
          code: "TRY-04",
          title: "Sealed Appendix B Sample Reports",
          desc: "Inspect observable vs. Not Observable separation and SHA-256 cryptographic sign-off.",
          cta: "Preview Reports",
          route: "/reports",
        },
      ],
    },
    pain: {
      eyebrow: "WHY RECON AI · HONG KONG SLOPE CHALLENGE",
      title: "Extreme Rainstorms & Steep Terrain Demand Safer, Auditable Routine Inspections",
      lead: "Hong Kong's 2023 extreme rainstorms triggered over 600 landslide reports, and the 2026 Ombudsman investigation underscored statutory maintenance and record-keeping accountability. Manual climbing faces acute safety risks, inaccessible steep faces, and fragmented evidence.",
      stats: [
        { value: "61,000+", label: "Registered Man-Made Slopes", note: "Cut slopes, fill slopes & retaining walls across HK" },
        { value: "~22,000", label: "Private & Mixed-Responsibility Slopes", note: "Owners' corporations & property managers need auditable RMI" },
        { value: "600+", label: "2023 Extreme-Rain Landslide Reports", note: "Blocked surface drainage is a key visible trigger factor" },
      ],
      compareTitle: "Manual Climbing Inspection vs. Recon AI Digital Workflow",
      oldTitle: "Traditional Manual Inspection",
      newTitle: "Recon AI Drone-Assisted Loop",
      rows: [
        {
          topic: "Access & Field Safety",
          oldWay: "Inspectors climb wet steep slopes or erect access gear with high post-storm exposure.",
          reconWay: "Normal-offset 3D flight paths capture close-up drainage channels & weepholes safely from standoff.",
        },
        {
          topic: "Defect Triage & Blind Spots",
          oldWay: "Manual checklists miss fine cracks and rarely document occluded or unreachable zones.",
          reconWay: "Custom YOLO11n ONNX (FP32/INT8 edge runtime) + VLM two-stage triage (with YOLOE open-vocab fallback) and explicit 'Not Observable' flags.",
        },
        {
          topic: "Longitudinal Audit & Reporting",
          oldWay: "Unstructured photo folders make before/after verification slow and Appendix B drafting tedious.",
          reconWay: "Repeatable RTK waypoints + curtain comparison slider + 1-click SHA-256 sealed trilingual PDF.",
        },
      ],
    },
    showcase: {
      eyebrow: "REAL PRODUCT · LIVE PLATFORM SCREENSHOTS",
      title: "Six Production Engineering Modules Ready in v1.0",
      lead: "Every visual below is captured directly from the live Recon AI v1.0 platform. Switch tabs to inspect each module or launch it directly in the console.",
      openModuleCta: "Launch Live Module",
      tabs: [
        {
          id: "modeling",
          badge: "01 · Zero-Baseline 3D",
          title: "Rapid 3D Reality Modeling & Publishing",
          summary:
            "For first-time visits lacking a 3D mesh, generate 5-direction oblique capture routes from CEDD register geometry, reconstruct on the server, and publish OGC 3D Tiles 1.1.",
          bullets: [
            "3 automated capture templates: 5-way oblique grid, facade strip & rapid perimeter orbit",
            "Dual-tier engine: built-in fast SfM preview + NodeODM GPU survey-grade photogrammetry",
            "1-click slope publishing with automatic 3D drainage point-cloud segmentation",
          ],
          image: "/showcase/screen_modeling.png",
          route: "/modeling",
        },
        {
          id: "flight",
          badge: "02 · CesiumJS 3D Flight",
          title: "3D Vector Extraction & DJI Auto-Routing",
          summary:
            "Overlay HK LandsD open orthoimagery on CesiumJS, auto-extract 3D vectors for crest/berm U-channels, stepped channels, catchpits & weepholes, and compute standoff missions.",
          bullets: [
            "Built-in HK CAD SUA airspace & Restricted Flying Zone (RFZ) preflight validation",
            "Automatic nearest Hong Kong SatRef CORS NTRIP RTK station recommendation",
            "Exports standard DJI WPML (.kmz) and pushes tasks via DJI Cloud API v2 MQTT",
          ],
          image: "/showcase/screen_flight.png",
          route: "/flight-control",
        },
        {
          id: "review",
          badge: "03 · Human-in-the-Loop",
          title: "Auto PDPO Redaction & Two-Stage AI Workbench",
          summary:
            "Uploaded imagery automatically undergoes HK PDPO face & license-plate redaction before custom YOLO11n ONNX (FP32/INT8) screening and VLM semantic verification (with YOLOE open-vocab fallback).",
          bullets: [
            "Structured evidence cards with bounding boxes, drainage elements & explicit limitations",
            "Engineers confirm, reclassify, reject false positives, or escalate to RGE in one click",
            "Reviewed annotations continuously enrich Hong Kong slope defect training corpora",
          ],
          image: "/showcase/screen_review.png",
          route: "/review",
        },
        {
          id: "reports",
          badge: "04 · Sealed Delivery",
          title: "Geoguide 5 Appendix B Trilingual PDF & Audit Trail",
          summary:
            "Server-side Typst PDF engine generates Geoguide 5 Appendix B aligned reports in zh-HK, English, and zh-CN with tamper-evident SHA-256 RGE sign-off seals.",
          bullets: [
            "Clear separation of observable surface findings vs. Not Observable / occluded zones",
            "5-role multi-tenant RBAC ensures only authorized RGE/Admin roles sign off reports",
            "Exports companion CSV & JSON packages for estate management or statutory archives",
          ],
          image: "/showcase/screen_reports.png",
          route: "/reports",
        },
        {
          id: "compare",
          badge: "05 · Change Detection",
          title: "Before / After Rainstorm & Clearance Comparison",
          summary:
            "Lock identical inspection viewpoints via RTK waypoints and inspect post-storm changes or clearance completion using an interactive curtain slider.",
          bullets: [
            "Classifies findings into Newly Observed, Persistent, Cleared/Absent, and Not Observable",
            "Side-by-side & curtain slider comparison tailored for estate committees and consultants",
            "Links visual observations with maintenance records to prevent missed or duplicate work",
          ],
          image: "/showcase/screen_compare.png",
          route: "/compare",
        },
        {
          id: "fieldpilot",
          badge: "06 · Offline Field App",
          title: "Field Pilot Standalone Offline PWA Terminal",
          summary:
            "Offline-first tablet & mobile web app engineered for weak-signal Hong Kong hillside sites, caching missions locally and syncing flight logs automatically.",
          bullets: [
            "Installable PWA for iPad/Android tablets with offline preflight checklists & mission cache",
            "Real-time SatRef RTK telemetry, HUD live-stream overlay, and RTH safety dispatch",
            "Automatic background sync of logs and direct S3 presigned image upload on reconnect",
          ],
          image: "/showcase/screen_field_pilot.png",
          route: "/field-pilot",
        },
      ],
    },
    defects: {
      eyebrow: "TWO-STAGE VISION AI · 5 VISIBLE DRAINAGE CATEGORIES",
      title: "Focused on Externally Visible Drainage Conditions with Transparent Evidence",
      lead: "Stage 1 runs custom YOLO11n ONNX (FP32/INT8 edge-accelerated, with YOLOE open-vocab fallback) to locate candidate regions; Stage 2 invokes multimodal VLM reasoning for verifiable engineering descriptions and explicit observability limits.",
      stageTitle: "Two-Stage Screening & Semantic Verification Pipeline",
      stageBody:
        "Automatically flags motion blur and glare, executes HK PDPO face/plate redaction on ingestion, and explicitly logs occluded zones as Not Observable — never fabricating subsurface claims.",
      items: [
        {
          code: "CAT-01",
          title: "Siltation",
          desc: "Soil and sediment buildup inside U-channels, stepped channels, or toe drains reducing hydraulic flow capacity.",
          cue: "Schedule routine desilting",
          image: "/showcase/siltation_channel_19691d46.jpg",
        },
        {
          code: "CAT-02",
          title: "Vegetation Intrusion",
          desc: "Weeds, vines, or shrubs encroaching into channels and catchpits, obstructing runoff and visual line-of-sight.",
          cue: "Clear vegetation & re-verify",
          image: "/showcase/hk_uchannel_veg_91a147aa.jpg",
        },
        {
          code: "CAT-03",
          title: "Debris Accumulation",
          desc: "Fallen branches, leaf litter, or loose refuse blocking catchpit gratings and drainage bends.",
          cue: "Prioritize clearance pre-storm",
          image: "/showcase/debris_catchpit_aa445e3e.jpg",
        },
        {
          code: "CAT-04",
          title: "Channel Cracking",
          desc: "Visible cracking, joint separation, or spalling along concrete channel linings and walls.",
          cue: "Flag for RGE Section 3.1.5 review",
          image: "/showcase/channel_crack_8df7c3fc.jpg",
        },
        {
          code: "CAT-05",
          title: "Weephole-Mouth Blockage",
          desc: "Moss, mud plugs, or surface obstruction at retaining-wall weephole outlets, plus external staining cues.",
          cue: "Verify internally via field probing",
          image: "/showcase/weephole_moss_53823cd0.jpg",
        },
      ],
    },
    formats: {
      eyebrow: "PRODUCT ROADMAP · 4 PLANNED DELIVERY FORMATS",
      title: "Start with Cloud SaaS Today, Scale Toward Edge AI & Autonomous Docks",
      lead: "Aligned with our HKSTP Business Plan, Format 1 is production-ready for Hong Kong pilots today while hardware/protocol interfaces are prepared for Formats 2–4.",
      items: [
        {
          id: "format1_cloud",
          tag: "Format 1 · Pilot Ready",
          status: "Live (v1.0)",
          title: "Cloud SaaS Inspection Platform",
          hardware: "DJI Matrice 4E / M3E / M350 RTK",
          desc: "Field pilots capture slope imagery with DJI Enterprise drones; the cloud platform runs PDPO redaction, two-stage AI triage, RGE review, and Appendix B PDF export.",
          active: true,
        },
        {
          id: "format2_edge",
          tag: "Format 2 · Bench Verified",
          status: "Edge Runtime Verified",
          title: "Airborne Edge AI Screening",
          hardware: "Recon Edge-Box / DJI Manifold 3 / ONNX INT8",
          desc: "On-drone lightweight detection highlights suspected blockages live mid-flight and triggers automated close-up recapture waypoints.",
        },
        {
          id: "format3_dock",
          tag: "Format 3 · Scaled Ops",
          status: "MQTT Integrated",
          title: "Fixed Automated Drone Dock",
          hardware: "DJI Dock 2 / Dock 3 + FlightHub 2",
          desc: "Designed for large hillside estates, campuses, and critical slope clusters enabling scheduled & post-typhoon unattended re-inspections.",
        },
        {
          id: "format4_mobile",
          tag: "Format 4 · Fleet Scale",
          status: "Planned Roadmap",
          title: "Mobile Vehicle Dock Solution",
          hardware: "Vehicle-Mounted Dock + 5G/Sat Link",
          desc: "Empowers multi-district property portfolios and contractors to cover dozens of dispersed slopes per day with rapid emergency mobilization.",
        },
      ],
    },
    compliance: {
      eyebrow: "GOVERNANCE & COMPLIANCE · CLEAR ENGINEERING BOUNDARIES",
      title: "Designed to Assist — Never Replace — Registered Geotechnical Engineers",
      lead: "Recon AI embeds Hong Kong geotechnical, aviation, and privacy guardrails directly into every workflow step so outputs stand up to institutional scrutiny.",
      pillars: [
        {
          code: "GEO · Geoguide 5",
          title: "HK GEO Geoguide 5 Scope Discipline",
          points: [
            "Strictly scoped to Routine Maintenance Inspection (RMI) visible surface drainage screening",
            "Explicitly does NOT replace Registered Geotechnical Engineers (RGE) or Engineer Inspections (EI)",
            "Never outputs slope structural safety ratings, stability factors, or subsurface seepage claims",
          ],
        },
        {
          code: "CAD · Cap. 448G",
          title: "HK CAD Small Unmanned Aircraft Compliance",
          points: [
            "Built-in screening for Victoria Harbour, Airport, military, and helipad Restricted Flying Zones",
            "Distinguishes Category A1/A2 VLOS flights from Advanced Operations (AC-002) requirements",
            "Logs every flight command, pilot identity, and RTH event in a persistent audit trail",
          ],
        },
        {
          code: "PDPO · Cap. 486",
          title: "HK PDPO Automated Privacy Protection",
          points: [
            "Automatic face & license-plate redaction upon image ingestion for urban-fringe HK slopes",
            "Multi-tenant 5-role RBAC isolation with secure HttpOnly session governance",
            "Immutable audit logs and SHA-256 integrity hashes embedded in every signed Appendix B PDF",
          ],
        },
      ],
      disclaimer:
        "Compliance Notice: AI outputs and draft reports generated by Recon AI serve solely as visual screening and documentation aids for Routine Maintenance Inspections (RMI). Any observed cracking, abnormal seepage, or distress signs must be escalated to a Registered Geotechnical Engineer (RGE) in accordance with Geoguide 5 Section 3.1.5.",
    },
    booking: {
      eyebrow: "HONG KONG PILOT PROGRAMME · PARTNER WITH US",
      title: "Book a Free Hong Kong Slope Pilot Demonstration",
      lead: "We are partnering with Hong Kong property managers, owners' corporations, engineering consultancies, and RGE practices for on-site pilots. Submit your details and our team will respond within 1 business day.",
      companyName: "佳悦亚太有限公司",
      companySub: "Recon AI Project Entity · HKSTP Incubatee",
      contactPerson: "Project Contact: Zhou Miaolin",
      stepsTitle: "3 Steps to Launch Your HK Pilot",
      steps: [
        {
          step: "01",
          title: "15-Min Slope & Airspace Scoping",
          desc: "Select 1–2 target CEDD slope numbers (e.g., 11SW-A/C401) and verify HK CAD airspace readiness.",
        },
        {
          step: "02",
          title: "On-Site DJI Flight & 3D Capture",
          desc: "Certified pilot demonstrates rapid 3D modeling, vector auto-routing, and automatic PDPO redaction.",
        },
        {
          step: "03",
          title: "Trilingual Appendix B Sample Report",
          desc: "Review findings in the live workbench and receive a SHA-256 sealed Geoguide 5 Appendix B PDF.",
        },
      ],
      formTitle: "Pilot Booking Request (Persisted to Database)",
      fields: {
        organizationName: "Organization / Company Name",
        organizationType: "Organization Type",
        contactName: "Contact Name",
        contactTitle: "Job Title (Optional)",
        email: "Work Email",
        phone: "Phone / WhatsApp",
        district: "Primary Slope District(s)",
        slopeCountRange: "Slopes Under Management",
        preferredFormat: "Target Delivery Format",
        hasExistingDrone: "Our organization already operates DJI Enterprise drones or licensed pilots",
        slopeRefs: "Target CEDD Slope Numbers (Optional)",
        slopeRefsPlaceholder: "e.g., 11SW-A/C401, 11SE-D/FR18, or estate name",
        notes: "Additional Notes or Preferred Schedule (Optional)",
        notesPlaceholder: "e.g., Interested in post-rainstorm clearance comparison and Appendix B PDF workflow...",
        submitBtn: "Submit HK Pilot Request",
        submittingBtn: "Submitting Request...",
      },
      orgTypes: [
        { value: "property_management", label: "Property Management / Owners' Corporation" },
        { value: "engineering_consultant", label: "Engineering Consultancy" },
        { value: "rge_firm", label: "Registered Geotechnical Engineer (RGE) Practice" },
        { value: "contractor", label: "Slope Maintenance Contractor" },
        { value: "government_ngo", label: "Government / Public Body / University" },
        { value: "investor_partner", label: "Incubator / Investor / Ecosystem Partner" },
        { value: "other", label: "Other Organization" },
      ],
      districts: [
        "Central & Western / Mid-Levels",
        "Southern District / Pok Fu Lam",
        "Eastern / Wan Chai",
        "Kowloon (Wong Tai Sin / Kwun Tong / Kowloon Tong)",
        "New Territories East (Sha Tin / Tai Po / Sai Kung)",
        "New Territories West (Tsuen Wan / Tuen Mun / Yuen Long)",
        "Territory-Wide Portfolio",
      ],
      slopeRanges: ["1–5 Slopes", "6–20 Slopes", "21–50 Slopes", "50+ Slopes"],
      successTitle: "Hong Kong Pilot Request Received!",
      successBody:
        "Your inquiry has been saved to the Recon AI system. Zhou Miaolin and our engineering team will contact you within 1 business day.",
      codeLabel: "Booking Reference Code",
      submitAnother: "Submit Another Request",
      recentDrawerBtn: "View Recorded Pilot Inquiries",
    },
    footer: {
      tagline: "Hong Kong Intelligent Slope Drainage Drone Inspection & Maintenance Platform",
      copyright: "© 2026 Recon AI · 佳悦亚太有限公司. All rights reserved.",
      consoleLink: "Open Live Console",
      fieldPilotLink: "Field Pilot PWA",
    },
  },

  "zh-CN": {
    nav: {
      painPoints: "香港痛点",
      workflow: "实景系统",
      showcase: "六大模块",
      defects: "AI 检测",
      formats: "交付形态",
      compliance: "合规边界",
      openConsole: "进入控制台",
      bookPilot: "预约香港试点",
    },
    hero: {
      badge: "香港科技园培育企业 (HKSTP Incubatee) · Geoguide 5 对标大疆无人机平台",
      titleLine1: "香港斜坡排水系统",
      titleHighlight: "无人机智能巡检与养护平台",
      subtitle:
        "专为大疆行业级无人机（M4E / M3E / M350 RTK）打造，打通「快速实景三维建模 → 三维矢量自动航线 → 隐私脱敏与两阶段 AI 筛查 → 附录 B 电子签章报告」全流程数字闭环，协助业主、物管与工程顾问安全高效地落实日常维护巡检（RMI）。",
      primaryCta: "免费预约香港斜坡试点",
      secondaryCta: "体验在线 v1.0 系统",
      videoTitle: "Recon AI 2 分钟产品功能实景演示",
      videoSubtitle: "涵盖 3D 快速建模、CesiumJS 飞控、两阶段 AI 检测与 Geoguide 5 附录 B 签章报告",
      videoDownload: "下载 1080p 演示视频 (MP4)",
      metrics: [
        { value: "61,000+", label: "香港登记人造斜坡", sub: "约 22,000 个属私人/混合养护责任" },
        { value: "5 类", label: "表面可见排水缺陷", sub: "淤积 / 植被 / 杂物 / 开裂 / 泄水孔堵塞" },
        { value: "±2 cm", label: "SatRef 厘米级复飞", sub: "沿斜坡法向自动生成大疆 WPML 航线" },
        { value: "SHA-256", label: "附录 B 签章留痕", sub: "繁 / 英 / 简三语 PDF 与完整审计日志" },
      ],
    },
    trialStrip: {
      eyebrow: "INTERACTIVE PRODUCT PORTAL · 即开即用产品试跑入口",
      title: "不同于企业介绍官网，这里是 Recon AI 在线互动与实测中心",
      lead: "可直接点选以下四个核心工程模块体验实景三维航线、YOLO11 ONNX 实时检测与 Geoguide 5 附录 B 三语签章样本。",
      parentNote: "母公司企业资质与其他产品线，请访问：",
      parentLinkLabel: "佳悦亚太有限公司官网 (www.joyelleasia.com)",
      items: [
        {
          code: "TRY-01",
          title: "YOLO11 ONNX 缺陷检测沙箱",
          desc: "上传斜坡照片实测 FP32 / INT8 端侧推理延迟、负样本抑制与可视化检测框。",
          cta: "进入检测沙箱",
          route: "/ai-edge",
        },
        {
          code: "TRY-02",
          title: "CesiumJS 三维矢量与航线",
          desc: "叠加香港地政总署开放底图，自动识别水渠矢量并生成大疆 WPML 航线。",
          cta: "体验三维飞控",
          route: "/flight-control",
        },
        {
          code: "TRY-03",
          title: "零底模快速实景三维重建",
          desc: "首次勘察无 3D 模型时，一键规划五向倾斜航线并发布 OGC 3D Tiles。",
          cta: "进入快速建模",
          route: "/modeling",
        },
        {
          code: "TRY-04",
          title: "附录 B 三语签章报告样本",
          desc: "查看可视缺陷与 Not Observable 盲区分离结构，以及 SHA-256 签核存证。",
          cta: "预览合规报告",
          route: "/reports",
        },
      ],
    },
    pain: {
      eyebrow: "WHY RECON AI · 香港斜坡养护背景",
      title: "面对极端暴雨与高陡斜坡，传统人工巡检难以兼顾安全与留痕",
      lead: "2023 年极端暴雨在全港引发逾 600 宗山泥倾泻报告；2026 年申诉专员公署报告进一步强调政府与私人业主对斜坡排水系统日常巡检与留痕的责任。高空攀爬风险高、密林高位难触达、历史变更难对比，是行业最迫切的瓶颈。",
      stats: [
        { value: "61,000+", label: "全港登记人造斜坡", note: "涵盖削土坡、填土坡与挡土墙" },
        { value: "~22,000", label: "私人及混合责任斜坡", note: "业主立案法团与物管需定期提交 RMI 记录" },
        { value: "600+", label: "2023 年极端暴雨山泥倾泻", note: "排水渠道堵塞是诱发滑坡的主要表象因素之一" },
      ],
      compareTitle: "传统人工攀爬巡检 vs Recon AI 无人机智能闭环",
      oldTitle: "传统人工巡检模式",
      newTitle: "Recon AI 数字化闭环",
      rows: [
        {
          topic: "高陡斜坡可达性与安全",
          oldWay: "巡检员须攀爬湿滑护坡或搭设临时通道，暴雨后作业安全风险高。",
          reconWay: "基于实景三维模型沿法向偏置自动飞控，远距高精度采集 U 型渠与泄水孔影像。",
        },
        {
          topic: "缺陷筛查与不可观察记录",
          oldWay: "依赖肉眼现场手写勾选，易遗漏细微裂缝且鲜少系统记录盲区位置。",
          reconWay: "自研定制 YOLO11n ONNX（FP32/INT8 端侧加速）+ 多模态大模型两阶段筛查（兼容 YOLOE 开放词表回退），显式记录 Not Observable 盲区。",
        },
        {
          topic: "多期变化与审计合规",
          oldWay: "照片散落本地文件夹，暴雨前后清淤对比困难，撰写附录 B 报告耗时数小时。",
          reconWay: "同航线厘米级复飞 + 卷帘前后对比，一键导出带 SHA-256 签章的三语附录 B PDF 报告。",
        },
      ],
    },
    showcase: {
      eyebrow: "REAL PRODUCT · 真实系统截图展示",
      title: "六大核心工程模块，即开即用的 v1.0 生产级平台",
      lead: "所有展示均来自 Recon AI 在线运行平台真实截图。您可以切换下方标签了解各环节功能，或点击直接进入对应模块体验。",
      openModuleCta: "进入该模块在线体验",
      tabs: [
        {
          id: "modeling",
          badge: "01 · 零底模快速重建",
          title: "快速实景三维建模与发布",
          summary:
            "首次巡检无 3D 底图时，依据 CEDD 台账几何参数一键生成五向倾斜摄影航线，服务端自动执行 SfM 空三重建并发布 OGC 3D Tiles 1.1。",
          bullets: [
            "支持五向交叉倾斜、贴面条带、环绕快检三种自动化建模航线",
            "双轨引擎：内置极速预览引擎（秒级出模）+ NodeODM GPU 测绘级重建",
            "模型一键发布至斜坡资产并自动触发点云排水沟渠分割",
          ],
          image: "/showcase/screen_modeling.png",
          route: "/modeling",
        },
        {
          id: "flight",
          badge: "02 · CesiumJS 三维飞控",
          title: "实景三维矢量提取与大疆航线规划",
          summary:
            "在 CesiumJS 三维底座叠加香港地政总署开放影像底图，自动识别坡顶渠、阶梯渠、集水井与泄水孔三维矢量，反算贴坡安全航线。",
          bullets: [
            "自动对接香港民航处（CAD）小型无人机禁飞区与高度限值校验",
            "支持香港 SatRef 免费厘米级 NTRIP RTK 基准站自动推荐",
            "一键导出大疆标准 WPML (.kmz) 与 DJI Cloud API v2 MQTT 下发",
          ],
          image: "/showcase/screen_flight.png",
          route: "/flight-control",
        },
        {
          id: "review",
          badge: "03 · 人机协同复核",
          title: "PDPO 自动脱敏与两阶段视觉 AI 复核台",
          summary:
            "航拍影像上传后即时执行香港《个人资料（私隐）条例》人脸与车牌脱敏，并通过自研 YOLO11n ONNX（FP32/INT8）初检 + 多模态视觉大模型语义复核（兼容 YOLOE 回退）交付结构化证据。",
          bullets: [
            "每项发现附带精确边界框、排水构件归属、证据描述与局限提示",
            "工程师可一键确认、修正分类、标记误报或升级至 RGE 跟进",
            "所有修正记录自动回流训练集，形成持续迭代的香港斜坡缺陷语料",
          ],
          image: "/showcase/screen_review.png",
          route: "/review",
        },
        {
          id: "reports",
          badge: "04 · 合规签章交付",
          title: "Geoguide 5 附录 B 三语 PDF 与审计追踪",
          summary:
            "服务端 Typst 排版引擎直接输出符合香港土力工程处附录 B 结构的繁中、英文、简中正式 PDF 报告，内置防篡改 SHA-256 签核摘要。",
          bullets: [
            "强制分离「表面可见观察项」与「不可观察 / 遮蔽盲区项」",
            "严格执行 5 角色 RBAC 权限，仅 RGE / 管理员可执行最终电子签核",
            "同步支持 CSV / JSON 数据导出，便于对接物管系统或政府存档",
          ],
          image: "/showcase/screen_reports.png",
          route: "/reports",
        },
        {
          id: "compare",
          badge: "05 · 多期演变对比",
          title: "暴雨前后与清淤前后卷帘对比",
          summary:
            "基于厘米级复飞航点锁定同一拍摄视角，通过互动式卷帘滑块与自动变化明细表，清晰核实清淤完工成效及暴雨后新增异常。",
          bullets: [
            "自动区分「新增观察」「持续存在」「已清理 / 未检出」与「不可观测」",
            "提供同点位滑动对比视图，方便向业主委员会与法团直观汇报",
            "支持关联维护完工记录，避免漏检或重复派工",
          ],
          image: "/showcase/screen_compare.png",
          route: "/compare",
        },
        {
          id: "fieldpilot",
          badge: "06 · 离线外业终端",
          title: "Field Pilot 独立现场飞控 PWA 终端",
          summary:
            "针对香港郊野及山坡弱网环境打造的离线优先平板/手机端，支持航线离线缓存、现场飞行日志记录与恢复联网自动同步。",
          bullets: [
            "可安装至 iPad / Android 平板主屏幕，弱网断网仍可查看航线与检核清单",
            "实时监控 SatRef RTK 状态、图传 HUD 与安全返航（RTH）指令",
            "联网后自动将离线飞行日志与影像直传至对象存储（S3）",
          ],
          image: "/showcase/screen_field_pilot.png",
          route: "/field-pilot",
        },
      ],
    },
    defects: {
      eyebrow: "TWO-STAGE VISION AI · 五大表面可见缺陷",
      title: "专注表面可见排水特征，透明可控的两阶段视觉 AI",
      lead: "第一阶段采用自研定制 YOLO11n ONNX（FP32/INT8 端侧加速，兼容 YOLOE 开放词表回退）高速定位候选区域，第二阶段结合多模态视觉大模型进行语义描述与局限性核查，确保输出可追溯、可复核。",
      stageTitle: "两阶段检测与语义复核管线",
      stageBody:
        "支持自动剔除高反光与运动模糊废片，对每张航片自动执行香港 PDPO 隐私打码，并将所有不可见遮蔽区域显式标记为 Not Observable，绝不凭空猜测内部结构状况。",
      items: [
        {
          code: "CAT-01",
          title: "淤积（Siltation）",
          desc: "U 型渠、阶梯渠或坡脚排水沟底积存泥沙与沉积物，缩减过水断面。",
          cue: "建议日常清淤并复查",
          image: "/showcase/siltation_channel_19691d46.jpg",
        },
        {
          code: "CAT-02",
          title: "植被侵入（Vegetation Intrusion）",
          desc: "杂草、藤蔓或灌木延伸覆盖渠道与集水口，阻碍雨水排放并造成视线遮蔽。",
          cue: "安排除草修剪后补拍",
          image: "/showcase/hk_uchannel_veg_91a147aa.jpg",
        },
        {
          code: "CAT-03",
          title: "杂物堆积（Debris Accumulation）",
          desc: "枯枝落叶、建筑碎料或垃圾聚积于集水井格栅与转角位。",
          cue: "暴雨前优先清理疏通",
          image: "/showcase/debris_catchpit_aa445e3e.jpg",
        },
        {
          code: "CAT-04",
          title: "沟渠开裂（Channel Cracking）",
          desc: "混凝土排水渠壁或底板出现表面裂缝、接缝分离或局部破损。",
          cue: "建议标记升级由 RGE 评估",
          image: "/showcase/channel_crack_8df7c3fc.jpg",
        },
        {
          code: "CAT-05",
          title: "泄水孔口堵塞（Weephole Blockage）",
          desc: "挡土墙或护面泄水孔表面被苔藓、泥块或异物封堵，或出现异常渗流渍迹。",
          cue: "结合现场探通核实内部情况",
          image: "/showcase/weephole_moss_53823cd0.jpg",
        },
      ],
    },
    formats: {
      eyebrow: "PRODUCT ROADMAP · 四种规划交付形态",
      title: "由云端 SaaS 起步，平滑演进至无人化与边缘智能",
      lead: "对齐商业计划书的演进路线，现阶段已具备第一形态完整生产交付能力，并预留机载边缘与自动机场协议接口。",
      items: [
        {
          id: "format1_cloud",
          tag: "形态一 · 当前可试点",
          status: "已上线 (v1.0)",
          title: "云端 SaaS 巡检管理平台",
          hardware: "DJI Matrice 4E / M3E / M350 RTK",
          desc: "飞手携带行业无人机现场执飞，影像自动上传云端完成 PDPO 脱敏、两阶段 AI 筛查、人工复核与附录 B 签章报告导出。",
          active: true,
        },
        {
          id: "format2_edge",
          tag: "形态二 · 台架已验证",
          status: "Edge Runtime 已验证",
          title: "机载边缘计算实时筛查",
          hardware: "Recon Edge-Box / DJI Manifold 3 / ONNX INT8",
          desc: "在无人机端实时执行轻量级视觉筛查，飞行中即时提示疑似堵塞点位并自动触发近距离加密补拍。",
        },
        {
          id: "format3_dock",
          tag: "形态三 · 规模化部署",
          status: "MQTT 协议对接",
          title: "固定式无人机自动机场",
          hardware: "DJI Dock 2 / Dock 3 + FlightHub 2",
          desc: "适用于大型屋苑、校园与高风险斜坡集群，实现定时自动巡检与台风暴雨预警前后一键无人值守复飞。",
        },
        {
          id: "format4_mobile",
          tag: "形态四 · 跨区机动",
          status: "路线图规划",
          title: "车载移动机巢巡检方案",
          hardware: "移动车载机场 + 卫星/5G 回传",
          desc: "面向跨区物管集团与工程承建商，支持单车单日高效覆盖数十处分散斜坡的快速巡查与应急勘察。",
        },
      ],
    },
    compliance: {
      eyebrow: "GOVERNANCE & COMPLIANCE · 严守专业合规底线",
      title: "辅助筛查与数字留痕，绝不越界替代注册岩土工程师",
      lead: "Recon AI 立足香港工程法规与专业伦理设计，确保每一份报告都能经受业主、工程顾问与监管机构的严格检视。",
      pillars: [
        {
          code: "GEO · Geoguide 5",
          title: "土力工程处《岩土指南第五册》边界",
          points: [
            "专注于日常维护巡检（RMI）之表面可见排水缺陷筛查与记录",
            "明确不替代注册岩土工程师（RGE）的专业判断与法定工程检查（EI）",
            "不输出斜坡结构安全评级、稳定系数或地下渗流/深层滑坡预测",
          ],
        },
        {
          code: "CAD · Cap. 448G",
          title: "香港民航处小型无人机空域合规",
          points: [
            "内置香港维港、机场、军事区及主要直升机坪限制飞行区（RFZ）检核",
            "自动区分标准甲一/甲二类作业与进阶许可（AC-002）申请提示",
            "完整保存每次飞控指令、操作员与安全返航记录以供稽核",
          ],
        },
        {
          code: "PDPO · Cap. 486",
          title: "《个人资料（私隐）条例》自动脱敏",
          points: [
            "针对香港紧密城乡交界斜坡，入库即自动识别并模糊人脸与车辆牌照",
            "全系统采用 5 角色多租户 RBAC 权限隔离与加密会话保护",
            "所有人工修改与报告签核均写入不可篡改审计日志与 SHA-256 摘要",
          ],
        },
      ],
      disclaimer:
        "合规声明：Recon AI 系统产生之 AI 识别结果与报告草案仅供斜坡日常维护巡检（RMI）辅助筛查与文档记录之用；如发现异常裂缝、渗水或结构变形迹象，须依据 Geoguide 5 第 3.1.5 条及时通报注册岩土工程师（RGE）进行现场评估。",
    },
    booking: {
      eyebrow: "HONG KONG PILOT PROGRAMME · 立即展开合作",
      title: "预约香港斜坡免费试点演示",
      lead: "我们正与香港物业管理公司、业主立案法团、工程顾问及注册岩土工程师团队展开实地试点。提交表单后，团队将于 1 个工作日内与您联系确认斜坡编号与空域条件。",
      companyName: "佳悦亚太有限公司",
      companySub: "Recon AI 项目研发主体 · 香港科技园培育计划入选企业 (HKSTP Incubatee)",
      contactPerson: "项目联系人：周妙林",
      stepsTitle: "三步开启香港实地试点",
      steps: [
        {
          step: "01",
          title: "15 分钟需求与斜坡确认",
          desc: "确认 1–2 处目标斜坡编号（如 11SW-A/C401）与 CAD 空域可行性。",
        },
        {
          step: "02",
          title: "现场大疆试飞与 3D 采集",
          desc: "由认证飞手完成快速实景三维建模、自动贴坡航线演示与影像脱敏。",
        },
        {
          step: "03",
          title: "交付附录 B 三语样例报告",
          desc: "在线体验人机复核工作台，并获取带 SHA-256 签章的标准 PDF 样例报告。",
        },
      ],
      formTitle: "填写试点预约申请（实时写入数据库）",
      fields: {
        organizationName: "机构 / 物管 / 公司名称",
        organizationType: "机构类型",
        contactName: "联系人姓名",
        contactTitle: "职位 / 头衔（选填）",
        email: "邮箱地址",
        phone: "联系电话 / WhatsApp",
        district: "斜坡主要所在分区",
        slopeCountRange: "管辖斜坡数量规模",
        preferredFormat: "感兴趣的交付形态",
        hasExistingDrone: "本机构目前已有大疆行业无人机或持证飞手团队",
        slopeRefs: "拟试点斜坡编号（选填）",
        slopeRefsPlaceholder: "例如：11SW-A/C401、11SE-D/FR18 或屋苑名称",
        notes: "补充说明或期望演示时间（选填）",
        notesPlaceholder: "例如：希望安排本月下旬实地演示，重点关注暴雨后排水渠清淤对比与附录 B 报告...",
        submitBtn: "提交香港试点预约",
        submittingBtn: "正在提交申请...",
      },
      orgTypes: [
        { value: "property_management", label: "物业管理公司 / 业主立案法团" },
        { value: "engineering_consultant", label: "工程顾问公司" },
        { value: "rge_firm", label: "注册岩土工程师（RGE）事务所" },
        { value: "contractor", label: "斜坡维护承建商" },
        { value: "government_ngo", label: "政府部门 / 公营机构 / 院校" },
        { value: "investor_partner", label: "孵化机构 / 投资人 / 生态伙伴" },
        { value: "other", label: "其他机构" },
      ],
      districts: [
        "港岛中西区 / 半山",
        "港岛南区 / 薄扶林",
        "港岛东 / 湾仔",
        "九龙（黄大仙 / 观塘 / 九龙塘）",
        "新界东（沙田 / 大埔 / 西贡）",
        "新界西（荃湾 / 屯门 / 元朗 / 离岛）",
        "全港多区分布",
      ],
      slopeRanges: ["1–5 个斜坡", "6–20 个斜坡", "21–50 个斜坡", "50 个以上斜坡"],
      successTitle: "已收到您的香港试点预约！",
      successBody: "申请记录已安全写入 Recon AI 业务系统，周妙林及技术团队将于 1 个工作日内与您联络。",
      codeLabel: "预约确认编号",
      submitAnother: "提交另一份预约",
      recentDrawerBtn: "查看已入库试点预约",
    },
    footer: {
      tagline: "香港斜坡排水系统无人机智能巡检与养护管理平台",
      copyright: "© 2026 佳悦亚太有限公司. All rights reserved.",
      consoleLink: "进入在线控制台",
      fieldPilotLink: "Field Pilot 外业端",
    },
  },
};
