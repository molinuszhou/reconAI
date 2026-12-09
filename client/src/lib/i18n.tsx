import React, { createContext, useContext, useEffect, useState } from "react";

export type LocaleCode = "zh-CN" | "zh-HK" | "en";

const STORAGE_KEY = "reconai_locale";

export const LOCALE_LABELS: Record<LocaleCode, { short: string; full: string }> = {
  "zh-HK": { short: "繁體", full: "繁體中文 (香港)" },
  en: { short: "EN", full: "English" },
  "zh-CN": { short: "简体", full: "简体中文" },
};

const DICTIONARY: Record<LocaleCode, Record<string, string>> = {
  "zh-CN": {
    "nav.dashboard": "总览与试点看板",
    "nav.slopes": "香港斜坡台账",
    "nav.modeling": "首次快速建模",
    "nav.flightControl": "三维自动航线飞控",
    "nav.missions": "大疆航线与 WPML",
    "nav.inspections": "巡检与 AI 分析",
    "nav.review": "人工复核工作台",
    "nav.reports": "附录 B 草案报告",
    "nav.datasets": "开源数据集中心",
    "nav.aiEdge": "专属模型与边缘台架",
    "nav.compare": "多次巡检对比",
    "nav.fieldPilot": "独立全屏飞控端 (Field Pilot)",
    "compliance.title": "Geoguide 5 合规边界",
    "compliance.body": "仅限 5 类外部可见排水缺陷筛查与草案记录；不可观测项标注 Not Observable，不替代 RGE 工程师维护巡检。",
    "status.ready": "● 形态一就绪",
    "auth.roleLabel": "工程角色",
    "auth.signIn": "账号登录 / 角色切换",
    "jobs.title": "后台任务队列",
    "jobs.empty": "当前无后台队列任务",
    "reports.downloadPdf": "服务端生成正式 PDF (SHA-256 签核)",
    "slopes.bulkImport": "批量导入 CEDD (CSV / GeoJSON)",
    "compare.curtainTitle": "交互式前后影像卷帘对比 (Before / After Curtain)",
  },
  "zh-HK": {
    "nav.dashboard": "總覽與試點看板",
    "nav.slopes": "香港斜坡台賬",
    "nav.modeling": "首次快速建模",
    "nav.flightControl": "三維自動航線飛控",
    "nav.missions": "大疆航線與 WPML",
    "nav.inspections": "巡檢與 AI 分析",
    "nav.review": "人工覆核工作台",
    "nav.reports": "附錄 B 草案報告",
    "nav.datasets": "開源數據集中心",
    "nav.aiEdge": "專屬模型與邊緣台架",
    "nav.compare": "多次巡檢對比",
    "nav.fieldPilot": "獨立全屏飛控端 (Field Pilot)",
    "compliance.title": "Geoguide 5 合規邊界",
    "compliance.body": "僅限 5 類外部可見排水缺陷篩查與草案記錄；不可觀測項標註 Not Observable，不替代 RGE 工程師維修巡檢。",
    "status.ready": "● 形態一就緒",
    "auth.roleLabel": "工程角色",
    "auth.signIn": "帳號登入 / 角色切換",
    "jobs.title": "後台任務隊列",
    "jobs.empty": "目前無後台隊列任務",
    "reports.downloadPdf": "伺服器生成正式 PDF (SHA-256 簽核)",
    "slopes.bulkImport": "批量匯入 CEDD (CSV / GeoJSON)",
    "compare.curtainTitle": "互動式前後影像捲簾對比 (Before / After Curtain)",
  },
  en: {
    "nav.dashboard": "Portfolio & Pilot KPI",
    "nav.slopes": "HK Slope Register",
    "nav.modeling": "Rapid 3D Modeling",
    "nav.flightControl": "3D Auto-Flight Control",
    "nav.missions": "DJI Missions & WPML",
    "nav.inspections": "Inspections & 2-Stage AI",
    "nav.review": "RGE Review Workbench",
    "nav.reports": "Appendix B Reports",
    "nav.datasets": "Open Datasets Hub",
    "nav.aiEdge": "Vision AI & Edge Lab",
    "nav.compare": "Longitudinal Compare",
    "nav.fieldPilot": "Standalone Field Pilot App",
    "compliance.title": "Geoguide 5 Compliance Boundary",
    "compliance.body": "Visual screening of 5 visible surface drainage defects only. Occluded zones are marked Not Observable; does not replace statutory RGE inspection.",
    "status.ready": "● Mode 1 Ready",
    "auth.roleLabel": "Eng. Role",
    "auth.signIn": "Sign In / Switch Role",
    "jobs.title": "Background Job Queue",
    "jobs.empty": "No queued background jobs",
    "reports.downloadPdf": "Download Official PDF (SHA-256 Sealed)",
    "slopes.bulkImport": "Bulk Import CEDD (CSV / GeoJSON)",
    "compare.curtainTitle": "Interactive Before / After Visual Curtain Slider",
  },
};

interface I18nContextValue {
  locale: LocaleCode;
  setLocale: (loc: LocaleCode) => void;
  t: (key: string, fallback?: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "zh-CN",
  setLocale: () => {},
  t: (k, fb) => fb ?? k,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as LocaleCode | null;
      if (saved && saved in DICTIONARY) return saved;
    } catch {
      // ignore storage errors
    }
    return "zh-CN";
  });

  const setLocale = (loc: LocaleCode) => {
    setLocaleState(loc);
    try {
      localStorage.setItem(STORAGE_KEY, loc);
      document.documentElement.lang = loc;
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const t = (key: string, fallback?: string) =>
    DICTIONARY[locale]?.[key] ?? DICTIONARY["zh-CN"]?.[key] ?? fallback ?? key;

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
