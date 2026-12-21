import React, { useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { LOCALE_LABELS, useI18n, type LocaleCode } from "@/lib/i18n";
import { toast } from "sonner";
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
  Globe,
  ShieldCheck,
  Activity,
  RefreshCw,
  LogIn,
  LogOut,
  Cpu,
} from "lucide-react";

const LOGO_HORIZONTAL_DARK = "/brand/reconai-horizontal-dark.png";

const NAV_ITEMS = [
  { path: "/dashboard", key: "nav.dashboard", sub: "Portfolio", icon: LayoutDashboard },
  { path: "/slopes", key: "nav.slopes", sub: "CEDD Register", icon: Mountain },
  { path: "/modeling", key: "nav.modeling", sub: "Rapid 3D · Tiles", icon: Box },
  { path: "/flight-control", key: "nav.flightControl", sub: "Cesium 3D · Pilot", icon: Radar },
  { path: "/missions", key: "nav.missions", sub: "DJI Flight", icon: Plane },
  { path: "/inspections", key: "nav.inspections", sub: "2-Stage Vision", icon: ScanEye },
  { path: "/review", key: "nav.review", sub: "RGE Review", icon: ClipboardCheck },
  { path: "/reports", key: "nav.reports", sub: "Geoguide 5", icon: FileSpreadsheet },
  { path: "/datasets", key: "nav.datasets", sub: "Open Datasets", icon: Database },
  { path: "/ai-edge", key: "nav.aiEdge", sub: "YOLO11 · ONNX Edge", icon: Cpu },
  { path: "/compare", key: "nav.compare", sub: "Longitudinal", icon: GitCompareArrows },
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
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showJobsDrawer, setShowJobsDrawer] = useState(false);
  const [email, setEmail] = useState("rge@reconai.hk");
  const [password, setPassword] = useState("");

  const { locale, setLocale, t } = useI18n();
  const utils = trpc.useUtils();
  const sessionQuery = trpc.auth.session.useQuery(undefined, { staleTime: 30_000 });
  const session = sessionQuery.data;
  const authGateActive = Boolean(session?.requireAuth && !session?.user);
  const jobsQuery = trpc.jobs.list.useQuery(
    { limit: 15 },
    { enabled: !authGateActive, refetchInterval: showJobsDrawer ? 3000 : 15000 }
  );

  const switchRoleMut = trpc.auth.switchRole.useMutation({
    onSuccess: res => {
      toast.success(`已切换工程角色：${res.user.name} (${res.user.engineeringRole.toUpperCase()})`);
      utils.auth.session.invalidate();
      utils.auth.me.invalidate();
      setShowAuthModal(false);
    },
    onError: err => toast.error(err.message),
  });

  const loginMut = trpc.auth.loginLocal.useMutation({
    onSuccess: res => {
      toast.success(`登录成功：${res.user.name} (${res.user.engineeringRole.toUpperCase()})`);
      utils.auth.session.invalidate();
      utils.auth.me.invalidate();
      setShowAuthModal(false);
    },
    onError: err => toast.error(err.message),
  });

  const logoutMut = trpc.auth.logout.useMutation({
    onSuccess: () => {
      toast.info("已退出当前账号会话");
      utils.auth.session.invalidate();
      utils.auth.me.invalidate();
    },
  });

  const retryJobMut = trpc.jobs.retry.useMutation({
    onSuccess: () => {
      toast.success("任务已重新加入后台队列");
      utils.jobs.list.invalidate();
    },
  });

  const isActive = (path: string) => {
    if (path === "/dashboard") return location === "/" || location === "/dashboard";
    return location === path || location.startsWith(`${path}/`);
  };

  const activeRole = session?.activeRole ?? "rge";
  const runningJobsCount = (jobsQuery.data ?? []).filter(
    j => j.status === "queued" || j.status === "running"
  ).length;

  if (!sessionQuery.isLoading && authGateActive) {
    return (
      <div className="min-h-screen bg-[#081224] flex items-center justify-center p-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-[#1E3A63] bg-[#0D1C34] shadow-2xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#1A3154] flex items-center justify-between">
            <img src={LOGO_HORIZONTAL_DARK} alt="Recon AI" className="h-9 w-auto object-contain" />
            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0382F9]/20 text-[#38BDF8] border border-[#0382F9]/40">
              RBAC PROTECTED
            </span>
          </div>
          <form
            onSubmit={e => {
              e.preventDefault();
              loginMut.mutate({ email, password });
            }}
            className="p-6 space-y-4 text-xs"
          >
            <div>
              <h1 className="text-base font-bold text-white">
                {locale === "en" ? "Sign in to Recon AI Console" : "登录 Recon AI 工程控制台"}
              </h1>
              <p className="text-slate-400 mt-1 leading-relaxed">
                {locale === "en"
                  ? "Strict authentication (REQUIRE_AUTH=true) is active for this deployment. Please sign in with your authorized engineering account."
                  : "当前部署已启用强制鉴权（REQUIRE_AUTH=true），请使用授权工程账号登录后访问控制台与导出数据。"}
              </p>
            </div>
            <div className="space-y-1.5">
              <label className="block text-slate-300 font-medium">
                {locale === "en" ? "Work Email" : "账号邮箱"}
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@reconai.hk"
                className="w-full px-3 py-2.5 rounded-lg border border-[#244474] bg-[#081224] text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0382F9]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-slate-300 font-medium">
                {locale === "en" ? "Password" : "登录密码"}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={locale === "en" ? "Enter password" : "请输入密码"}
                className="w-full px-3 py-2.5 rounded-lg border border-[#244474] bg-[#081224] text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0382F9]"
              />
            </div>
            <button
              type="submit"
              disabled={loginMut.isPending}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0382F9] hover:bg-[#026BD6] disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>{loginMut.isPending ? "验证中..." : locale === "en" ? "Sign In" : "安全登录"}</span>
            </button>
            <div className="pt-3 border-t border-[#1A3154] flex items-center justify-between text-[11px] text-slate-400">
              <Link href="/website" className="text-[#38BDF8] hover:underline">
                {locale === "en" ? "← Back to Product Website" : "← 返回三语产品官网"}
              </Link>
              <span className="font-mono">HttpOnly JWT</span>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4F8FC] text-[#081224]">
      {/* Desktop Left Navigation Rail — Midnight Navy */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#081224] text-slate-200 border-r border-[#1A3154] z-30">
        <div className="px-4 py-3.5 border-b border-[#1A3154] flex items-center justify-between gap-2">
          <img
            src={LOGO_HORIZONTAL_DARK}
            alt="Recon AI — Intelligent Slope Inspection System"
            className="h-11 w-auto max-w-[188px] object-contain"
          />
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#0382F9]/20 text-[#38BDF8] border border-[#0382F9]/40 shrink-0">
            v1.0
          </span>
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
                    ? "bg-[#102342] text-white font-medium"
                    : "text-slate-300 hover:bg-[#0E1E38] hover:text-white"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-[#0382F9]" />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-[#38BDF8]" : "text-slate-400 group-hover:text-slate-200"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate leading-tight">{t(item.key)}</div>
                  <div className="font-mono text-[10px] text-slate-400 truncate">{item.sub}</div>
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Compliance Governance Footer inside Rail */}
        <div className="p-3.5 m-3 rounded-md bg-[#0D1C34] border border-[#1D3860] space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#38BDF8]">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>{t("compliance.title")}</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-300/90">
            {t("compliance.body")}
          </p>
          <Link
            href="/field-pilot"
            className="mt-1 w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-[#0382F9]/20 hover:bg-[#0382F9]/30 text-[#38BDF8] border border-[#0382F9]/40 text-[11px] font-medium transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            <span>{t("nav.fieldPilot")}</span>
          </Link>
          <Link
            href="/website"
            className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 rounded bg-[#102342] hover:bg-[#193561] text-slate-100 border border-[#244474] text-[11px] font-medium transition-colors"
          >
            <Globe className="w-3 h-3 text-[#38BDF8]" />
            <span>{locale === "en" ? "Product Website" : locale === "zh-HK" ? "三語產品官網" : "三语产品官网"}</span>
          </Link>
          <div className="pt-1 border-t border-[#1D3860] flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>DJI Enterprise WPML</span>
            <span className="text-emerald-400">{t("status.ready")}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] bg-[#081224] text-slate-200 flex flex-col h-full z-10">
            <div className="px-4 py-4 border-b border-[#1A3154] flex items-center justify-between">
              <img src={LOGO_HORIZONTAL_DARK} alt="Recon AI" className="h-9 w-auto object-contain" />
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
                      active ? "bg-[#102342] text-white font-medium" : "text-slate-300"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t(item.key)}</span>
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
        <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#D8E4F2]">
          <div className="px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-1.5 rounded border border-[#D8E4F2] text-[#081224]"
                aria-label="打开导航菜单"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#081224] truncate">
                    {title}
                  </h1>
                  {badge && (
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#E8F4FF] text-[#0284C7] border border-[#0284C7]/20">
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

            <div className="flex items-center gap-2 flex-wrap">
              {actions}

              {/* Trilingual Switcher (繁 / EN / 简) */}
              <div className="inline-flex items-center rounded-md border border-[#D8E4F2] bg-[#F4F8FC] p-0.5 text-[11px]">
                <Globe className="w-3.5 h-3.5 text-[#0284C7] mx-1.5" />
                {(["zh-HK", "en", "zh-CN"] as LocaleCode[]).map(loc => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocale(loc)}
                    className={`px-1.5 py-0.5 rounded font-medium transition-colors ${
                      locale === loc
                        ? "bg-[#081224] text-white"
                        : "text-[#526275] hover:text-[#081224]"
                    }`}
                  >
                    {LOCALE_LABELS[loc].short}
                  </button>
                ))}
              </div>

              {/* Async Job Queue Monitor Trigger */}
              <button
                type="button"
                onClick={() => setShowJobsDrawer(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#D8E4F2] bg-white hover:bg-[#F4F8FC] text-[#081224] text-[11px] font-medium"
                title={t("jobs.title")}
              >
                <Activity
                  className={`w-3.5 h-3.5 ${
                    runningJobsCount > 0 ? "text-[#0382F9] animate-pulse" : "text-[#526275]"
                  }`}
                />
                <span className="hidden sm:inline">{t("jobs.title")}</span>
                {runningJobsCount > 0 && (
                  <span className="font-mono px-1.5 py-0.2 rounded-full bg-[#0382F9] text-white text-[10px]">
                    {runningJobsCount}
                  </span>
                )}
              </button>

              {/* RBAC Role & Identity Button */}
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#0382F9]/30 bg-[#E8F4FF] hover:bg-[#DCEEFF] text-[#081224] text-[11px] font-medium"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#0382F9]" />
                <span className="font-mono uppercase text-[#0284C7]">{activeRole}</span>
                <span className="hidden md:inline text-[#334155]">
                  {session?.user?.name?.split(" ")[0] || "Demo"}
                </span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1480px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* RBAC Identity & 5-Role Governance Modal */}
      {showAuthModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl border border-[#D8E4F2] shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-5 py-3.5 bg-[#081224] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#38BDF8]" />
                <span className="font-semibold text-sm">
                  多租户 RBAC 身份鉴权与工程角色治理
                </span>
              </div>
              <button
                onClick={() => setShowAuthModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Current Active Session */}
              <div className="p-3 rounded-lg bg-[#F4F8FC] border border-[#D8E4F2] flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-[#526275]">当前有效会话身份</div>
                  <div className="font-semibold text-[#081224] mt-0.5">
                    {session?.user
                      ? `${session.user.name} (${session.user.email})`
                      : "试点演示默认会话 (RGE 权限)"}
                  </div>
                  <div className="font-mono text-[10px] text-[#0284C7] mt-0.5">
                    Role: {activeRole.toUpperCase()} ·{" "}
                    {session?.user?.rgeLicenseNo || "Org #1 · HK-GEOTECH-PILOT"}
                  </div>
                </div>
                {session?.user && (
                  <button
                    type="button"
                    onClick={() => logoutMut.mutate()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    退出
                  </button>
                )}
              </div>

              {/* Instant 5-Role RBAC Verification Switcher (Disabled when REQUIRE_AUTH=true) */}
              {!session?.requireAuth && (
                <div className="space-y-1.5">
                  <div className="font-semibold text-[#081224]">
                    一键切换香港工程 RBAC 角色（演示模式验证接口权限隔离）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(session?.availableRoles ?? []).map(r => (
                      <button
                        key={r.role}
                        type="button"
                        disabled={switchRoleMut.isPending}
                        onClick={() => switchRoleMut.mutate({ role: r.role })}
                        className={`text-left p-2.5 rounded-md border transition-colors ${
                          activeRole === r.role
                            ? "border-[#0382F9] bg-[#E8F4FF]"
                            : "border-[#D8E4F2] hover:bg-[#F4F8FC]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#081224]">{r.labelZh}</span>
                          <span className="font-mono text-[10px] uppercase text-[#0284C7]">
                            {r.role}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#526275] mt-1">
                          {r.canSignOffRge
                            ? "可 RGE 签核 · 复核 · 飞控"
                            : r.canReviewFindings
                              ? "可复核 · 飞控上传（不可 RGE 签核）"
                              : r.canFlyAndUpload
                                ? "可飞控 · 航拍上传（不可审核缺陷）"
                                : "只读视图（禁止写操作）"}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Real Password Sign-in Form */}
              <form
                onSubmit={e => {
                  e.preventDefault();
                  loginMut.mutate({ email, password });
                }}
                className="pt-3 border-t border-[#D8E4F2] space-y-2.5"
              >
                <div className="font-semibold text-[#081224]">
                  本地生产账号登录 (Scrypt + HttpOnly JWT Cookie)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="rge@reconai.hk"
                    className="px-2.5 py-1.5 rounded border border-[#CBD5E1]"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="密码"
                    className="px-2.5 py-1.5 rounded border border-[#CBD5E1]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#526275]">
                    {session?.requireAuth
                      ? "已启用强制鉴权（REQUIRE_AUTH=true）"
                      : "预置测试账号：rge / admin / inspector / pilot / viewer @reconai.hk"}
                  </span>
                  <button
                    type="submit"
                    disabled={loginMut.isPending}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0382F9] hover:bg-[#026BD6] text-white font-medium"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    密码登录
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Async Background Job Queue Drawer */}
      {showJobsDrawer && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#D8E4F2] flex flex-col">
            <div className="px-5 py-3.5 bg-[#081224] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#38BDF8]" />
                <span className="font-semibold text-sm">{t("jobs.title")} (MySQL Worker)</span>
              </div>
              <button
                onClick={() => setShowJobsDrawer(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 text-xs">
              {(jobsQuery.data ?? []).length === 0 ? (
                <div className="p-8 text-center text-[#526275] border border-dashed border-[#CBD5E1] rounded-lg">
                  {t("jobs.empty")}
                </div>
              ) : (
                (jobsQuery.data ?? []).map(job => (
                  <div
                    key={job.jobKey}
                    className="p-3 rounded-lg border border-[#D8E4F2] bg-[#FAFBFD] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#081224]">
                        {job.jobKey}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                          job.status === "completed"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : job.status === "failed"
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-sky-50 text-sky-700 border border-sky-200"
                        }`}
                      >
                        {job.status} ({job.progressPct}%)
                      </span>
                    </div>
                    <div className="text-[11px] text-[#334155]">{job.stageLabel}</div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-[#0382F9] transition-all"
                        style={{ width: `${job.progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                      <span>
                        {job.jobType} · {job.actorName}
                      </span>
                      {job.status === "failed" && (
                        <button
                          type="button"
                          onClick={() => retryJobMut.mutate({ jobKey: job.jobKey })}
                          className="inline-flex items-center gap-1 text-[#0382F9] hover:underline"
                        >
                          <RefreshCw className="w-3 h-3" />
                          重试
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
