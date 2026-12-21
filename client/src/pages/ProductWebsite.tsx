import React, { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { LOCALE_LABELS, useI18n, type LocaleCode } from "@/lib/i18n";
import { WEBSITE_COPY } from "@/data/websiteCopy";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  PlayCircle,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

const LOGO_DARK = "/brand/reconai-horizontal-dark.png";
const DEMO_VIDEO_URL = "/manus-storage/public/ReconAI_Product_Demo_2min_web_82960655.mp4";
const DEFAULT_WEB3FORMS_KEY = "0f058306-b4dc-4fc3-8a00-0a19944f6767";

function getWeb3FormsKey(): string {
  const cfg = (window as unknown as { __MANUS_CONFIG__?: { web3formsAccessKey?: string } })
    .__MANUS_CONFIG__;
  return (cfg?.web3formsAccessKey ?? DEFAULT_WEB3FORMS_KEY).trim();
}

const ORG_TYPE_LABELS: Record<string, string> = {
  property_management: "物业管理 / 屋苑管理",
  engineering_consultant: "工程顾问公司",
  rge_firm: "注册岩土工程师 (RGE) 事务所",
  contractor: "斜坡维修承建商",
  government_ngo: "政府部门 / 公营机构",
  investor_partner: "投资机构 / 合作伙伴",
  other: "其他机构",
};

const FORMAT_LABELS: Record<string, string> = {
  format1_cloud: "形态一：云端 SaaS 巡检管理平台",
  format2_edge: "形态二：Edge 边缘巡检盒子",
  format3_dock: "形态三：机场无人值守全自动巡检",
  format4_mobile: "形态四：Recon Field Pilot 移动端",
};

export default function ProductWebsite() {
  const { locale, setLocale } = useI18n();
  const copy = WEBSITE_COPY[locale];

  const [activeTabId, setActiveTabId] = useState(copy.showcase.tabs[0].id);
  const [showInquiriesDrawer, setShowInquiriesDrawer] = useState(false);

  // Pilot Booking Form State
  const [organizationName, setOrganizationName] = useState("");
  const [organizationType, setOrganizationType] = useState<
    | "property_management"
    | "engineering_consultant"
    | "rge_firm"
    | "contractor"
    | "government_ngo"
    | "investor_partner"
    | "other"
  >("property_management");
  const [contactName, setContactName] = useState("");
  const [contactTitle, setContactTitle] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState(copy.booking.districts[0]);
  const [slopeCountRange, setSlopeCountRange] = useState(copy.booking.slopeRanges[1]);
  const [preferredFormat, setPreferredFormat] = useState<
    "format1_cloud" | "format2_edge" | "format3_dock" | "format4_mobile"
  >("format1_cloud");
  const [hasExistingDrone, setHasExistingDrone] = useState(false);
  const [slopeRefs, setSlopeRefs] = useState("");
  const [notes, setNotes] = useState("");
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const sessionQuery = trpc.auth.session.useQuery(undefined, { staleTime: 30_000 });
  const isPublicDomain =
    typeof window !== "undefined" &&
    (window.location.hostname === "www.reconaigeo.com" ||
      window.location.hostname === "reconaigeo.com");
  const canViewInquiries = Boolean(
    (sessionQuery.data?.user && sessionQuery.data.permissions.canReviewFindings) ||
      (!sessionQuery.data?.requireAuth && !isPublicDomain)
  );

  const inquiriesQuery = trpc.inquiries.list.useQuery(
    { limit: 15 },
    { enabled: showInquiriesDrawer && canViewInquiries, staleTime: 10_000 }
  );

  const submitMutation = trpc.inquiries.submit.useMutation({
    onSuccess: (data, variables) => {
      if (data?.inquiryCode) {
        setSubmittedCode(data.inquiryCode);
        toast.success(`${copy.booking.successTitle} (${data.inquiryCode})`);
        if (canViewInquiries) {
          inquiriesQuery.refetch();
        }

        const accessKey = getWeb3FormsKey();
        if (accessKey) {
          const orgTypeLabel =
            ORG_TYPE_LABELS[variables.organizationType] ?? variables.organizationType;
          const fmtKey = variables.preferredFormat ?? "format1_cloud";
          const formatLabel = FORMAT_LABELS[fmtKey] ?? fmtKey;
          const detailLines = [
            `预约编号：${data.inquiryCode}`,
            `机构名称：${variables.organizationName}（${orgTypeLabel}）`,
            `联系人：${variables.contactName}${variables.contactTitle ? `（${variables.contactTitle}）` : ""}`,
            `联系邮箱：${variables.email}`,
            `联系电话：${variables.phone}`,
            `斜坡分区：${variables.district}`,
            `斜坡规模：${variables.slopeCountRange}`,
            `意向产品形态：${formatLabel}`,
            `已有大疆无人机/飞手：${variables.hasExistingDrone ? "是" : "否"}`,
            variables.slopeRefs ? `目标斜坡编号：${variables.slopeRefs}` : null,
            variables.notes ? `补充说明：${variables.notes}` : null,
            `提交语言：${variables.locale}`,
            `来源页面：${window.location.href}`,
          ].filter((line): line is string => line !== null);

          const fd = new FormData();
          fd.append("access_key", accessKey);
          fd.append(
            "subject",
            `[Recon AI 试点预约] ${variables.organizationName} - ${variables.contactName} (${data.inquiryCode})`
          );
          fd.append("from_name", "Recon AI 官网预约系统");
          fd.append("replyto", variables.email);
          fd.append("name", variables.contactName);
          fd.append("email", variables.email);
          fd.append("phone", variables.phone);
          fd.append("message", detailLines.join("\n"));

          void fetch("https://api.web3forms.com/submit", {
            method: "POST",
            body: fd,
          })
            .then(async res => {
              const body = await res.json().catch(() => null);
              if (!res.ok || !body?.success) {
                console.warn("[Web3Forms] Notification response:", res.status, body);
              }
            })
            .catch(err => {
              console.warn("[Web3Forms] Notification skipped:", err);
            });
        }
      }
    },
    onError: err => {
      toast.error(err.message || "Submission failed");
    },
  });

  const activeTab =
    copy.showcase.tabs.find(t => t.id === activeTabId) ?? copy.showcase.tabs[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationName.trim() || !contactName.trim() || !email.trim() || !phone.trim()) {
      toast.error(
        locale === "en"
          ? "Please complete required organization and contact fields."
          : "请完整填写机构名称、联系人、邮箱与联系电话。"
      );
      return;
    }
    submitMutation.mutate({
      organizationName,
      organizationType,
      contactName,
      contactTitle: contactTitle || undefined,
      email,
      phone,
      district: district || copy.booking.districts[0],
      slopeCountRange: slopeCountRange || copy.booking.slopeRanges[0],
      preferredFormat,
      hasExistingDrone,
      slopeRefs: slopeRefs || undefined,
      notes: notes || undefined,
      locale,
    });
  };

  const resetForm = () => {
    setSubmittedCode(null);
    setOrganizationName("");
    setContactName("");
    setContactTitle("");
    setEmail("");
    setPhone("");
    setSlopeRefs("");
    setNotes("");
    setHasExistingDrone(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F8FC] text-[#081224] selection:bg-[#0382F9]/20">
      {/* Sticky Top Marketing Header */}
      <header className="sticky top-0 z-40 bg-[#081224]/95 backdrop-blur border-b border-[#1A3154] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <a href="#top" className="flex items-center gap-2.5 shrink-0">
              <img
                src={LOGO_DARK}
                alt="Recon AI"
                className="h-9 sm:h-10 w-auto object-contain"
              />
            </a>
            <nav className="hidden xl:flex items-center gap-5 text-xs font-medium text-slate-300">
              <a href="#pain" className="hover:text-[#38BDF8] transition-colors">
                {copy.nav.painPoints}
              </a>
              <a href="#showcase" className="hover:text-[#38BDF8] transition-colors">
                {copy.nav.showcase}
              </a>
              <a href="#defects" className="hover:text-[#38BDF8] transition-colors">
                {copy.nav.defects}
              </a>
              <a href="#formats" className="hover:text-[#38BDF8] transition-colors">
                {copy.nav.formats}
              </a>
              <a href="#compliance" className="hover:text-[#38BDF8] transition-colors">
                {copy.nav.compliance}
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Trilingual Switcher */}
            <div className="inline-flex items-center rounded-md border border-[#1E3A63] bg-[#0D1C34] p-0.5 text-[11px]">
              <Globe className="w-3.5 h-3.5 text-[#38BDF8] mx-1.5 hidden sm:block" />
              {(["zh-HK", "en", "zh-CN"] as LocaleCode[]).map(loc => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    setLocale(loc);
                    setDistrict(WEBSITE_COPY[loc].booking.districts[0]);
                    setSlopeCountRange(WEBSITE_COPY[loc].booking.slopeRanges[1]);
                  }}
                  className={`px-2 py-1 rounded font-medium transition-colors ${
                    locale === loc
                      ? "bg-[#0382F9] text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {LOCALE_LABELS[loc].short}
                </button>
              ))}
            </div>

            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#1E3A63] bg-[#102342] hover:bg-[#16305A] text-slate-100 text-xs font-medium transition-colors"
            >
              <Radar className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>{copy.nav.openConsole}</span>
            </Link>

            <a
              href="#pilot-booking"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#0382F9] hover:bg-[#026BD6] text-white text-xs font-semibold shadow-sm transition-colors"
            >
              <span>{copy.nav.bookPilot}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section — Midnight Navy Engineering Showcase */}
      <section
        id="top"
        className="relative overflow-hidden bg-[#081224] text-white border-b border-[#1A3154]"
      >
        <div
          className="absolute inset-0 opacity-20 bg-cover bg-center pointer-events-none"
          style={{ backgroundImage: "url('/showcase/cover_hero.png')" }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#081224]/95 via-[#081224]/88 to-[#102342]/92 pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0382F9]/15 border border-[#38BDF8]/30 text-[#38BDF8] text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{copy.hero.badge}</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.15]">
                <span className="block text-white">{copy.hero.titleLine1}</span>
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#38BDF8] to-[#0382F9] mt-1">
                  {copy.hero.titleHighlight}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                {copy.hero.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#pilot-booking"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#0382F9] hover:bg-[#026BD6] text-white font-semibold text-sm shadow-lg shadow-[#0382F9]/25 transition-colors"
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  <span>{copy.hero.primaryCta}</span>
                </a>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#102342] hover:bg-[#16305A] border border-[#244474] text-white font-medium text-sm transition-colors"
                >
                  <span>{copy.hero.secondaryCta}</span>
                  <ExternalLink className="w-4 h-4 text-[#38BDF8]" />
                </Link>
              </div>
            </div>

            {/* Embedded 2-Minute Product Demo Video Card */}
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden bg-[#0D1C34] border border-[#1E3A63] shadow-2xl">
                <div className="px-4 py-2.5 bg-[#0A162B] border-b border-[#1A3154] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <PlayCircle className="w-4 h-4 text-[#38BDF8] shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">
                      {copy.hero.videoTitle}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0382F9]/20 text-[#38BDF8] border border-[#0382F9]/40 shrink-0">
                    1080p · 02:00
                  </span>
                </div>
                <div className="relative bg-black aspect-video">
                  <video
                    controls
                    preload="metadata"
                    poster="/showcase/cover_hero.png"
                    className="w-full h-full object-cover"
                  >
                    <source src={DEMO_VIDEO_URL} type="video/mp4" />
                  </video>
                </div>
                <div className="px-4 py-3 flex items-center justify-between gap-3 bg-[#0D1C34]">
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {copy.hero.videoSubtitle}
                  </p>
                  <a
                    href={DEMO_VIDEO_URL}
                    download="ReconAI_Product_Demo_2min.mp4"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#102342] hover:bg-[#193561] border border-[#254779] text-[#38BDF8] text-[11px] font-medium shrink-0 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">MP4</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Headline Metrics Strip */}
          <div className="mt-12 pt-8 border-t border-[#1A3154] grid grid-cols-2 lg:grid-cols-4 gap-4">
            {copy.hero.metrics.map(m => (
              <div
                key={m.label}
                className="rounded-lg bg-[#0D1C34]/85 border border-[#1D3860] px-4 py-3.5"
              >
                <div className="font-mono text-2xl sm:text-3xl font-bold text-[#38BDF8]">
                  {m.value}
                </div>
                <div className="text-xs sm:text-sm font-semibold text-white mt-1">
                  {m.label}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{m.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Interactive Trial Strip — differentiates reconaigeo.com from corporate joyelleasia.com */}
      <section className="py-10 bg-gradient-to-b from-[#0D1C34] to-[#102342] text-white border-b border-[#1A3154]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
            <div className="max-w-3xl">
              <div className="font-mono text-[11px] font-semibold tracking-wider text-[#38BDF8] uppercase">
                {copy.trialStrip.eyebrow}
              </div>
              <h2 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight">
                {copy.trialStrip.title}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {copy.trialStrip.lead}
              </p>
            </div>
            <div className="text-xs text-slate-300 shrink-0">
              <span>{copy.trialStrip.parentNote}</span>
              <a
                href="https://www.joyelleasia.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#38BDF8] hover:underline font-medium inline-flex items-center gap-1"
              >
                <span>{copy.trialStrip.parentLinkLabel}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {copy.trialStrip.items.map(item => (
              <Link
                key={item.code}
                href={item.route}
                className="group rounded-xl p-4 bg-[#081224]/80 border border-[#1E3A63] hover:border-[#38BDF8] transition-all flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#38BDF8] font-bold">{item.code}</span>
                    <span className="text-slate-400">{item.route}</span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-white group-hover:text-[#38BDF8] transition-colors">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8]">
                  <span>{item.cta}</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: Hong Kong Pain Points & Before/After Workflow Comparison */}
      <section id="pain" className="py-16 lg:py-20 bg-white border-b border-[#D8E4F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <div className="font-mono text-xs font-semibold tracking-wider text-[#0284C7] uppercase">
              {copy.pain.eyebrow}
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#081224]">
              {copy.pain.title}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
              {copy.pain.lead}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {copy.pain.stats.map(st => (
              <div
                key={st.label}
                className="rounded-xl p-6 bg-[#F4F8FC] border border-[#D8E4F2] flex flex-col justify-between"
              >
                <div className="font-mono text-3xl sm:text-4xl font-bold text-[#0382F9]">
                  {st.value}
                </div>
                <div className="mt-3 text-base font-semibold text-[#081224]">{st.label}</div>
                <div className="mt-1 text-xs text-[#526275] leading-relaxed">{st.note}</div>
              </div>
            ))}
          </div>

          {/* Workflow Comparison Table */}
          <div className="mt-12 rounded-xl overflow-hidden border border-[#D8E4F2] bg-white shadow-sm">
            <div className="px-6 py-4 bg-[#081224] text-white flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-semibold">{copy.pain.compareTitle}</h3>
              <span className="font-mono text-[11px] text-[#38BDF8]">
                Geoguide 5 RMI · DJI Enterprise
              </span>
            </div>
            <div className="divide-y divide-[#E2ECF7]">
              <div className="hidden md:grid md:grid-cols-12 bg-[#F4F8FC] px-6 py-3 text-xs font-semibold text-[#526275]">
                <div className="col-span-3">{locale === "en" ? "Dimension" : "对比维度"}</div>
                <div className="col-span-4">{copy.pain.oldTitle}</div>
                <div className="col-span-5 text-[#0284C7]">{copy.pain.newTitle}</div>
              </div>
              {copy.pain.rows.map(r => (
                <div
                  key={r.topic}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 px-6 py-4 text-sm items-start"
                >
                  <div className="md:col-span-3 font-semibold text-[#081224]">{r.topic}</div>
                  <div className="md:col-span-4 text-xs sm:text-sm text-[#64748B] leading-relaxed">
                    {r.oldWay}
                  </div>
                  <div className="md:col-span-5 text-xs sm:text-sm text-[#081224] font-medium leading-relaxed flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#0382F9] shrink-0 mt-0.5" />
                    <span>{r.reconWay}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Interactive 6-Module Real System Screenshot Showcase */}
      <section id="showcase" className="py-16 lg:py-20 bg-[#F4F8FC] border-b border-[#D8E4F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <div className="font-mono text-xs font-semibold tracking-wider text-[#0284C7] uppercase">
              {copy.showcase.eyebrow}
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#081224]">
              {copy.showcase.title}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
              {copy.showcase.lead}
            </p>
          </div>

          {/* Module Selector Tabs */}
          <div className="mt-8 flex flex-wrap gap-2">
            {copy.showcase.tabs.map(tab => {
              const isSelected = tab.id === activeTab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all ${
                    isSelected
                      ? "bg-[#081224] text-white border-[#081224] shadow-md"
                      : "bg-white text-[#334155] border-[#D8E4F2] hover:border-[#0382F9] hover:text-[#0382F9]"
                  }`}
                >
                  {tab.badge}
                </button>
              );
            })}
          </div>

          {/* Active Screenshot + Engineering Spec Card */}
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 rounded-xl overflow-hidden bg-[#081224] border border-[#1D3860] shadow-xl flex flex-col">
              <div className="px-4 py-2.5 bg-[#0D1C34] border-b border-[#1A3154] flex items-center justify-between text-[11px] font-mono text-slate-300">
                <span>Recon AI v1.0 · {activeTab.route}</span>
                <span className="text-[#38BDF8]">LIVE SCREENSHOT</span>
              </div>
              <div className="flex-1 bg-[#0A162B] p-2 sm:p-3 flex items-center justify-center">
                <img
                  src={activeTab.image}
                  alt={activeTab.title}
                  className="w-full h-auto rounded-lg border border-[#1E3A63] object-contain"
                />
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-white border border-[#D8E4F2] p-6 sm:p-7 flex flex-col justify-between shadow-sm">
              <div className="space-y-4">
                <span className="inline-block font-mono text-[11px] font-semibold px-2.5 py-1 rounded bg-[#E8F4FF] text-[#0284C7] border border-[#0284C7]/20">
                  {activeTab.badge}
                </span>
                <h3 className="text-xl font-bold text-[#081224]">{activeTab.title}</h3>
                <p className="text-sm text-[#475569] leading-relaxed">{activeTab.summary}</p>
                <ul className="space-y-2.5 pt-2">
                  {activeTab.bullets.map(b => (
                    <li key={b} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#1E293B]">
                      <CheckCircle2 className="w-4 h-4 text-[#0382F9] shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 mt-6 border-t border-[#E2ECF7] flex items-center justify-between gap-3">
                <Link
                  href={activeTab.route}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0382F9] hover:bg-[#026BD6] text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  <span>{copy.showcase.openModuleCta}</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
                <span className="font-mono text-[11px] text-[#64748B]">{activeTab.route}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: 5 Visible Surface Drainage Defects + Two-Stage Vision AI */}
      <section id="defects" className="py-16 lg:py-20 bg-white border-b border-[#D8E4F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3">
              <div className="font-mono text-xs font-semibold tracking-wider text-[#0284C7] uppercase">
                {copy.defects.eyebrow}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#081224]">
                {copy.defects.title}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                {copy.defects.lead}
              </p>
              <div className="p-4 rounded-xl bg-[#F4F8FC] border border-[#D8E4F2] mt-4">
                <div className="text-xs font-bold text-[#081224]">{copy.defects.stageTitle}</div>
                <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                  {copy.defects.stageBody}
                </p>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-[#D8E4F2] shadow-md bg-[#081224]">
                <img
                  src="/showcase/yoloe11_vlm_benchmark.png"
                  alt="YOLO11n ONNX + Multimodal VLM Two-Stage Pipeline"
                  className="w-full h-auto object-cover"
                />
              </div>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {copy.defects.items.map(item => (
              <div
                key={item.code}
                className="rounded-xl overflow-hidden border border-[#D8E4F2] bg-[#FAFBFD] flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#081224] overflow-hidden relative">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2 left-2 font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#081224]/85 text-[#38BDF8] border border-[#38BDF8]/30">
                    {item.code}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#081224]">{item.title}</h3>
                    <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">{item.desc}</p>
                  </div>
                  <div className="pt-2 border-t border-[#E2ECF7] text-[11px] font-medium text-[#0284C7]">
                    {item.cue}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 5: 4 Planned Delivery Formats (BP Roadmap) */}
      <section id="formats" className="py-16 lg:py-20 bg-[#081224] text-white border-b border-[#1A3154]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7">
              <div className="font-mono text-xs font-semibold tracking-wider text-[#38BDF8] uppercase">
                {copy.formats.eyebrow}
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
                {copy.formats.title}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
                {copy.formats.lead}
              </p>
            </div>
            <div className="lg:col-span-5">
              <div className="rounded-xl overflow-hidden border border-[#1E3A63] bg-[#0D1C34]">
                <img
                  src="/showcase/dji_fleet_scene.png"
                  alt="DJI Enterprise Drone Fleet for Hong Kong Slope Inspection"
                  className="w-full h-40 object-cover"
                />
              </div>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {copy.formats.items.map(fmt => (
              <div
                key={fmt.id}
                className={`rounded-xl p-5 border flex flex-col justify-between ${
                  fmt.active
                    ? "bg-[#102342] border-[#0382F9] shadow-lg shadow-[#0382F9]/15"
                    : "bg-[#0D1C34] border-[#1D3860]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] text-[#38BDF8] uppercase">
                      {fmt.tag}
                    </span>
                    <span
                      className={`font-mono text-[10px] px-2 py-0.5 rounded ${
                        fmt.active
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                          : "bg-slate-800 text-slate-300 border border-slate-700"
                      }`}
                    >
                      {fmt.status}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white">{fmt.title}</h3>
                  <div className="font-mono text-[11px] text-[#38BDF8]/90">{fmt.hardware}</div>
                  <p className="text-xs text-slate-300 leading-relaxed">{fmt.desc}</p>
                </div>
                <a
                  href="#pilot-booking"
                  onClick={() => setPreferredFormat(fmt.id)}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-white transition-colors"
                >
                  <span>{copy.nav.bookPilot}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 6: Compliance & Governance Boundaries */}
      <section id="compliance" className="py-16 lg:py-20 bg-white border-b border-[#D8E4F2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <div className="font-mono text-xs font-semibold tracking-wider text-[#0284C7] uppercase">
              {copy.compliance.eyebrow}
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#081224]">
              {copy.compliance.title}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
              {copy.compliance.lead}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {copy.compliance.pillars.map(p => (
              <div
                key={p.code}
                className="rounded-xl p-6 bg-[#F4F8FC] border border-[#D8E4F2] space-y-4"
              >
                <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#0284C7]">
                  <ShieldCheck className="w-4 h-4 text-[#0382F9]" />
                  <span>{p.code}</span>
                </div>
                <h3 className="text-base font-bold text-[#081224]">{p.title}</h3>
                <ul className="space-y-2.5">
                  {p.points.map(pt => (
                    <li key={pt} className="flex items-start gap-2 text-xs sm:text-sm text-[#334155]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0382F9] mt-1.5 shrink-0" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-8 p-5 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
              {copy.compliance.disclaimer}
            </p>
          </div>
        </div>
      </section>

      {/* Section 7: Hong Kong Pilot Booking Form (Persisted in MySQL) */}
      <section id="pilot-booking" className="py-16 lg:py-20 bg-[#F4F8FC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Left: Contact Card & 3-Step Pilot Onboarding */}
            <div className="lg:col-span-5 space-y-6">
              <div>
                <div className="font-mono text-xs font-semibold tracking-wider text-[#0284C7] uppercase">
                  {copy.booking.eyebrow}
                </div>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#081224]">
                  {copy.booking.title}
                </h2>
                <p className="mt-3 text-sm text-[#475569] leading-relaxed">
                  {copy.booking.lead}
                </p>
              </div>

              {/* Official Joyelle Asia Contact Card from BP */}
              <div className="rounded-xl p-6 bg-[#081224] text-white border border-[#1D3860] space-y-3">
                <div className="flex items-center gap-2 text-[#38BDF8] text-xs font-semibold">
                  <Building2 className="w-4 h-4" />
                  <span>{copy.booking.companySub}</span>
                </div>
                <div className="text-lg font-bold">{copy.booking.companyName}</div>
                <div className="text-xs text-slate-300">{copy.booking.contactPerson}</div>
                <div className="pt-2 border-t border-[#1A3154] space-y-2 text-xs text-slate-200">
                  <div className="flex items-center gap-2">
                    <Mail className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <a
                      href="mailto:molinus@joyelleasia.com"
                      className="hover:text-[#38BDF8] transition-colors"
                    >
                      molinus@joyelleasia.com
                    </a>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#38BDF8]" />
                    <span>Hong Kong SAR · HKSTP Incubatee</span>
                  </div>
                </div>
              </div>

              {/* 3 Steps */}
              <div className="rounded-xl p-6 bg-white border border-[#D8E4F2] space-y-4">
                <h3 className="text-sm font-bold text-[#081224]">{copy.booking.stepsTitle}</h3>
                <div className="space-y-4">
                  {copy.booking.steps.map(st => (
                    <div key={st.step} className="flex items-start gap-3">
                      <span className="font-mono text-xs font-bold px-2 py-1 rounded bg-[#E8F4FF] text-[#0284C7] shrink-0">
                        {st.step}
                      </span>
                      <div>
                        <div className="text-xs sm:text-sm font-semibold text-[#081224]">
                          {st.title}
                        </div>
                        <div className="text-xs text-[#526275] mt-0.5 leading-relaxed">
                          {st.desc}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {canViewInquiries && (
                  <button
                    type="button"
                    onClick={() => setShowInquiriesDrawer(true)}
                    className="w-full mt-2 py-2 px-3 rounded-lg border border-[#D8E4F2] bg-[#F4F8FC] hover:bg-[#E8F4FF] text-xs font-medium text-[#0284C7] transition-colors"
                  >
                    {copy.booking.recentDrawerBtn}
                  </button>
                )}
              </div>
            </div>

            {/* Right: Persistent Pilot Booking Form */}
            <div className="lg:col-span-7">
              <div className="rounded-2xl bg-white border border-[#D8E4F2] shadow-lg overflow-hidden">
                <div className="px-6 py-4 bg-[#102342] text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CalendarCheck2 className="w-4 h-4 text-[#38BDF8]" />
                    <span className="text-sm font-semibold">{copy.booking.formTitle}</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#38BDF8]">MySQL LIVE</span>
                </div>

                {submittedCode ? (
                  <div className="p-8 sm:p-10 text-center space-y-5">
                    <div className="w-14 h-14 mx-auto rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-600" />
                    </div>
                    <h3 className="text-xl font-bold text-[#081224]">
                      {copy.booking.successTitle}
                    </h3>
                    <p className="text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                      {copy.booking.successBody}
                    </p>
                    <div className="inline-block px-5 py-3 rounded-xl bg-[#F4F8FC] border border-[#D8E4F2]">
                      <div className="text-[11px] text-[#64748B]">{copy.booking.codeLabel}</div>
                      <div className="font-mono text-lg font-bold text-[#0382F9] mt-0.5">
                        {submittedCode}
                      </div>
                    </div>
                    <div className="pt-2 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={resetForm}
                        className="px-4 py-2 rounded-lg border border-[#D8E4F2] bg-white hover:bg-[#F4F8FC] text-xs font-semibold text-[#081224]"
                      >
                        {copy.booking.submitAnother}
                      </button>
                      <Link
                        href="/dashboard"
                        className="px-4 py-2 rounded-lg bg-[#0382F9] hover:bg-[#026BD6] text-xs font-semibold text-white"
                      >
                        {copy.nav.openConsole}
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5 text-xs sm:text-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.organizationName} *
                        </label>
                        <input
                          type="text"
                          required
                          value={organizationName}
                          onChange={e => setOrganizationName(e.target.value)}
                          placeholder="e.g. Pacific Estates Management Ltd."
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.organizationType} *
                        </label>
                        <select
                          value={organizationType}
                          onChange={e =>
                            setOrganizationType(e.target.value as typeof organizationType)
                          }
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        >
                          {copy.booking.orgTypes.map(o => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.contactName} *
                        </label>
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={e => setContactName(e.target.value)}
                          placeholder={locale === "en" ? "Ir. David Chan" : "陈先生 / 陈工程师"}
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.contactTitle}
                        </label>
                        <input
                          type="text"
                          value={contactTitle}
                          onChange={e => setContactTitle(e.target.value)}
                          placeholder={
                            locale === "en" ? "Property Manager / RGE" : "物业经理 / 注册岩土工程师"
                          }
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.email} *
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          placeholder="name@company.com.hk"
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.phone} *
                        </label>
                        <input
                          type="tel"
                          required
                          value={phone}
                          onChange={e => setPhone(e.target.value)}
                          placeholder="+852 9XXX XXXX"
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.district}
                        </label>
                        <select
                          value={district}
                          onChange={e => setDistrict(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        >
                          {copy.booking.districts.map(d => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.slopeCountRange}
                        </label>
                        <select
                          value={slopeCountRange}
                          onChange={e => setSlopeCountRange(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        >
                          {copy.booking.slopeRanges.map(r => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block font-semibold text-[#081224]">
                          {copy.booking.fields.preferredFormat}
                        </label>
                        <select
                          value={preferredFormat}
                          onChange={e =>
                            setPreferredFormat(e.target.value as typeof preferredFormat)
                          }
                          className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] bg-white focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                        >
                          {copy.formats.items.map(f => (
                            <option key={f.id} value={f.id}>
                              {f.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-semibold text-[#081224]">
                        {copy.booking.fields.slopeRefs}
                      </label>
                      <input
                        type="text"
                        value={slopeRefs}
                        onChange={e => setSlopeRefs(e.target.value)}
                        placeholder={copy.booking.fields.slopeRefsPlaceholder}
                        className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block font-semibold text-[#081224]">
                        {copy.booking.fields.notes}
                      </label>
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={e => setNotes(e.target.value)}
                        placeholder={copy.booking.fields.notesPlaceholder}
                        className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-[#0382F9]/30 focus:border-[#0382F9]"
                      />
                    </div>

                    <label className="flex items-center gap-2.5 text-xs text-[#334155] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hasExistingDrone}
                        onChange={e => setHasExistingDrone(e.target.checked)}
                        className="rounded border-[#CBD5E1] text-[#0382F9] focus:ring-[#0382F9]"
                      />
                      <span>{copy.booking.fields.hasExistingDrone}</span>
                    </label>

                    <button
                      type="submit"
                      disabled={submitMutation.isPending}
                      className="w-full py-3 px-5 rounded-lg bg-[#0382F9] hover:bg-[#026BD6] disabled:opacity-60 text-white font-semibold text-sm shadow-md shadow-[#0382F9]/20 transition-colors flex items-center justify-center gap-2"
                    >
                      <CalendarCheck2 className="w-4 h-4" />
                      <span>
                        {submitMutation.isPending
                          ? copy.booking.fields.submittingBtn
                          : copy.booking.fields.submitBtn}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#081224] text-slate-300 border-t border-[#1A3154] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <img src={LOGO_DARK} alt="Recon AI" className="h-9 w-auto object-contain" />
            <p className="text-xs text-slate-400">{copy.footer.tagline}</p>
            <p className="text-[11px] text-slate-500">{copy.footer.copyright}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <Link href="/dashboard" className="text-[#38BDF8] hover:text-white transition-colors">
              {copy.footer.consoleLink}
            </Link>
            <Link
              href="/field-pilot"
              className="text-slate-300 hover:text-white transition-colors"
            >
              {copy.footer.fieldPilotLink}
            </Link>
            <a
              href={DEMO_VIDEO_URL}
              download="ReconAI_Product_Demo_2min.mp4"
              className="text-slate-300 hover:text-white transition-colors"
            >
              {copy.hero.videoDownload}
            </a>
            <a
              href="https://www.joyelleasia.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-300 hover:text-[#38BDF8] transition-colors inline-flex items-center gap-1"
            >
              <span>www.joyelleasia.com</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>

      {/* Recorded Pilot Inquiries Drawer (Staff / Authorized Only) */}
      {showInquiriesDrawer && canViewInquiries && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
          <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#D8E4F2] flex flex-col">
            <div className="px-5 py-3.5 bg-[#081224] text-white flex items-center justify-between">
              <span className="text-sm font-semibold">{copy.booking.recentDrawerBtn}</span>
              <button
                type="button"
                onClick={() => setShowInquiriesDrawer(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {inquiriesQuery.isLoading ? (
                <div className="p-8 text-center text-[#64748B]">Loading...</div>
              ) : (inquiriesQuery.data ?? []).length === 0 ? (
                <div className="p-8 text-center text-[#64748B] border border-dashed border-[#CBD5E1] rounded-lg">
                  {locale === "en" ? "No pilot bookings yet." : "暂无已提交的试点预约记录。"}
                </div>
              ) : (
                (inquiriesQuery.data ?? []).map(item => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-[#D8E4F2] bg-[#FAFBFD] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#0382F9]">
                        {item.inquiryCode}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[10px]">
                        {item.status}
                      </span>
                    </div>
                    <div className="font-semibold text-[#081224]">
                      {item.organizationName}
                    </div>
                    <div className="text-[#475569]">
                      {item.contactName}
                      {item.contactTitle ? ` · ${item.contactTitle}` : ""} · {item.phone}
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      {item.district} · {item.slopeCountRange} · {item.preferredFormat}
                    </div>
                    {item.slopeRefs && (
                      <div className="font-mono text-[11px] text-[#0284C7]">
                        Slopes: {item.slopeRefs}
                      </div>
                    )}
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
