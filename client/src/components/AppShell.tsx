import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Mountain,
  Plane,
  ScanEye,
  ClipboardCheck,
  FileSpreadsheet,
  Database,
  GitCompareArrows,
  ShieldAlert,
  Radar,
  Box,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";

const LOGO_URL =
  "https://files.manuscdn.com/user_upload_by_module/session_file/310519663822151156/xgFRHHTTugAnihXP.png";

const NAV_ITEMS = [
  { path: "/", label: "总览与试点看板", sub: "Portfolio", icon: LayoutDashboard },
  { path: "/slopes", label: "香港斜坡台账", sub: "CEDD Register", icon: Mountain },
  { path: "/modeling", label: "首次快速建模", sub: "Rapid 3D · Tiles", icon: Box },
  { path: "/flight-control", label: "三维自动航线飞控", sub: "Cesium 3D · Pilot", icon: Radar },
  { path: "/missions", label: "大疆航线与 WPML", sub: "DJI Flight", icon: Plane },
  { path: "/inspections", label: "巡检与 AI 分析", sub: "2-Stage Vision", icon: ScanEye },
  { path: "/review", label: "人工复核工作台", sub: "RGE Review", icon: ClipboardCheck },
  { path: "/reports", label: "附录 B 草案报告", sub: "Geoguide 5", icon: FileSpreadsheet },
  { path: "/datasets", label: "开源数据集中心", sub: "Open Datasets", icon: Database },
  { path: "/compare", label: "多次巡检对比", sub: "Longitudinal", icon: GitCompareArrows },
];

interface AppShellProps {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({ title, subtitle, badge, actions, children }: AppShellProps) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === "/") return location === "/";
    return location === path || location.startsWith(`${path}/`);
  };

  return (
    <div className="min-h-screen flex bg-[#F5F7F9] text-[#0E1B2A]">
      {/* Desktop Left Navigation Rail — Harbour Slate */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0E1B2A] text-slate-200 border-r border-[#1D324A] z-30">
        <div className="px-5 py-4 border-b border-[#1D324A] flex items-center gap-3">
          <img
            src={LOGO_URL}
            alt="Recon AI"
            className="w-9 h-9 rounded-md object-cover border border-white/15 bg-[#142538]"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[15px] tracking-tight text-white">Recon AI</span>
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#D96B27]/20 text-[#F4A261] border border-[#D96B27]/40">
                v1.5
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">香港智慧边坡排水巡检平台</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors ${
                  active
                    ? "bg-[#172A40] text-white font-medium"
                    : "text-slate-300 hover:bg-[#142538] hover:text-white"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-[#D96B27]" />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-[#F4A261]" : "text-slate-400 group-hover:text-slate-200"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate leading-tight">{item.label}</div>
                  <div className="font-mono text-[10px] text-slate-400 truncate">{item.sub}</div>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Compliance Governance Footer inside Rail */}
        <div className="p-3.5 m-3 rounded-md bg-[#132436] border border-[#223A54] space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#F4A261]">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Geoguide 5 合规边界</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300/90">
            仅限 5 类外部可见排水缺陷筛查与草案记录；不可观测项标注{" "}
            <span className="font-mono text-white">Not Observable</span>，不替代 RGE 工程师维护巡检。
          </p>
          <Link
            href="/field-pilot"
            className="mt-1 w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-[#D96B27]/20 hover:bg-[#D96B27]/30 text-[#F4A261] border border-[#D96B27]/40 text-[11px] font-medium transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            <span>独立全屏飞控端 (Field Pilot)</span>
          </Link>
          <div className="pt-1 border-t border-[#223A54] flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>DJI Enterprise WPML</span>
            <span className="text-emerald-400">● 形态一就绪</span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0E1B2A] text-slate-200 flex flex-col h-full z-10">
            <div className="px-4 py-4 border-b border-[#1D324A] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img src={LOGO_URL} alt="Recon AI" className="w-8 h-8 rounded" />
                <div>
                  <div className="font-semibold text-white text-sm">Recon AI MVP v1.5</div>
                  <div className="text-[11px] text-slate-400">香港智慧边坡排水巡检</div>
                </div>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map(item => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm ${
                      active ? "bg-[#172A40] text-white font-medium" : "text-slate-300"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Top Engineering Status Strip */}
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#DCE3EC]">
          <div className="px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-1.5 rounded border border-[#DCE3EC] text-[#0E1B2A]"
                aria-label="打开导航菜单"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#0E1B2A] truncate">
                    {title}
                  </h1>
                  {badge && (
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#E8F3F3] text-[#0D7A7A] border border-[#0D7A7A]/20">
                      {badge}
                    </span>
                  )}
                </div>
                {subtitle && (
                  <p className="text-xs sm:text-[13px] text-[#526275] mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1480px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
