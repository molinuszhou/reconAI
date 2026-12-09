import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { AppShell } from "@/components/AppShell";
import { HkSlopeMap } from "@/components/HkSlopeMap";
import {
  CAD_ZONE_LABELS,
  ConsequenceBadge,
  FEATURE_TYPE_LABELS,
  OWNERSHIP_LABELS,
} from "@/components/DefectBadge";
import { GEOGUIDE5_FREQUENCIES } from "@shared/reconai";
import { toast } from "sonner";
import {
  Plus,
  Search,
  CheckCircle2,
  X,
  Plane,
  GitCompareArrows,
  FileText,
  Upload,
} from "lucide-react";

export default function Slopes() {
  const utils = trpc.useUtils();
  const { data: slopes = [], isLoading } = trpc.slopes.list.useQuery();
  const [search, setSearch] = useState("");
  const [ownershipFilter, setOwnershipFilter] = useState<string>("all");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFormat, setImportFormat] = useState<"csv" | "geojson">("csv");
  const [importText, setImportText] = useState(
    `slope_no,name,district,location,ownership,responsible_party,consequence,height_m,angle_deg,area_sqm,latitude,longitude\n11SW-A/C408,干德道西侧护坡与阶梯排水渠,中西区 (Central & Western),干德道 36 号后方削土坡,private,干德道业主立案法团,cat1,24,54,1320,22.2812,114.1476\n11NE-B/C512,飞鹅山道南段截水沟斜坡,黄大仙区 (Wong Tai Sin),飞鹅山道近观景台东侧,government,CEDD / 土力工程处,cat2,19,46,980,22.3452,114.2194`
  );

  const bulkImportMutation = trpc.slopes.bulkImport.useMutation({
    onSuccess: res => {
      toast.success(
        `CEDD 台账导入完成：解析 ${res.parsedCount} 条，新增 ${res.importedCount} 座（跳过重复 ${res.skippedDuplicates} 座），已自动完成 CAD 禁飞区校验`
      );
      utils.slopes.list.invalidate();
      setShowImportModal(false);
    },
    onError: err => toast.error(`批量导入失败：${err.message}`),
  });

  const filtered = useMemo(() => {
    return slopes.filter(s => {
      if (ownershipFilter !== "all" && s.ownership !== ownershipFilter) return false;
      if (catFilter !== "all" && s.consequenceCategory !== catFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          s.slopeNo.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.district.toLowerCase().includes(q) ||
          s.responsibleParty.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [slopes, search, ownershipFilter, catFilter]);

  const activeSlope = useMemo(
    () => slopes.find(s => s.id === selectedId) ?? filtered[0] ?? null,
    [slopes, selectedId, filtered]
  );

  const { data: detailData } = trpc.slopes.get.useQuery(
    { id: activeSlope?.id ?? 0 },
    { enabled: Boolean(activeSlope?.id) }
  );

  // Create form state
  const [form, setForm] = useState({
    slopeNo: "11SW-B/C118",
    name: "坚尼地道住宅区东侧挡土墙与护坡",
    district: "湾仔区 (Wan Chai)",
    locationDesc: "坚尼地道近 42 号后方削土坡及坡脚截水渠",
    ownership: "private" as "government" | "private" | "mixed",
    responsibleParty: "相关业主立案法团 / 物业管理处",
    featureType: "cut_slope" as "cut_slope" | "fill_slope" | "retaining_wall" | "disturbed_terrain",
    consequenceCategory: "cat1" as "cat1" | "cat2" | "cat3",
    slopeHeightM: 22,
    slopeAngleDeg: 52,
    slopeAreaSqm: 1450,
    latitude: 22.2738,
    longitude: 114.1682,
    csdiModelAvailable: true,
    cadAirspaceZone: "advanced_ac002" as "standard_a1_a2" | "advanced_ac002" | "restricted_rfz",
    maintenanceManualRef: "MM-11SW-B-C118 (Geoguide 5 第4版)",
    accessPathNotes: "由屋苑停车场东侧锁门维修阶梯进入，需物管人员陪同开门。",
  });

  const createMutation = trpc.slopes.create.useMutation({
    onSuccess: created => {
      toast.success(`已登记香港斜坡资产 ${created?.slopeNo ?? form.slopeNo}`);
      utils.slopes.list.invalidate();
      setShowCreateModal(false);
      if (created?.id) setSelectedId(created.id);
    },
    onError: err => {
      toast.error(`登记失败：${err.message}`);
    },
  });

  return (
    <AppShell
      title="香港登记人造斜坡资产台账"
      subtitle="对齐 CEDD/GEO 人造斜坡编号体系与 Geoguide 5 表 3.1 / 3.3 巡检周期规则"
      badge={`已管理 ${slopes.length} 处斜坡`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium bg-[#E8F4FF] text-[#0284C7] border border-[#0382F9]/30 hover:bg-[#DCEEFF]"
          >
            <Upload className="w-3.5 h-3.5" />
            批量导入 CEDD (CSV/GeoJSON)
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium bg-[#081224] text-white hover:bg-[#1A2F48]"
          >
            <Plus className="w-3.5 h-3.5" />
            新增香港登记斜坡
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* CEDD Bulk CSV/GeoJSON Import Modal */}
        {showImportModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-xl border border-[#D8E4F2] shadow-2xl max-w-2xl w-full overflow-hidden">
              <div className="px-5 py-3.5 bg-[#081224] text-white flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Upload className="w-4 h-4 text-[#38BDF8]" />
                  香港 CEDD 人造斜坡台账批量导入 (自动执行 CAD 空域分类)
                </div>
                <button onClick={() => setShowImportModal(false)}>
                  <X className="w-4 h-4 text-slate-400 hover:text-white" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex rounded border border-[#D8E4F2] overflow-hidden">
                    {(["csv", "geojson"] as const).map(fmt => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setImportFormat(fmt)}
                        className={`px-3 py-1 font-mono uppercase ${
                          importFormat === fmt
                            ? "bg-[#0382F9] text-white"
                            : "bg-white text-[#526275]"
                        }`}
                      >
                        {fmt}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] text-[#526275]">
                    支持单次最多 500 座斜坡，重复编号自动去重
                  </span>
                </div>
                <textarea
                  rows={8}
                  value={importText}
                  onChange={e => setImportText(e.target.value)}
                  className="w-full font-mono text-[11px] p-3 rounded-md border border-[#CBD5E1] bg-[#FAFBFD]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowImportModal(false)}
                    className="px-3 py-1.5 rounded border border-[#CBD5E1] text-[#334155]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    disabled={bulkImportMutation.isPending}
                    onClick={() =>
                      bulkImportMutation.mutate({ format: importFormat, content: importText })
                    }
                    className="px-4 py-1.5 rounded bg-[#0382F9] hover:bg-[#026BD6] text-white font-medium"
                  >
                    {bulkImportMutation.isPending ? "导入校验中..." : "开始批量导入并校验空域"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {/* Top Interactive Map & Filter Strip */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7">
            <HkSlopeMap
              slopes={filtered}
              selectedSlopeId={activeSlope?.id}
              onSelectSlope={s => setSelectedId(s.id)}
            />
          </div>

          {/* Selected Slope Engineering Spec Panel */}
          <div className="xl:col-span-5 bg-white border border-[#D8E4F2] rounded-lg overflow-hidden flex flex-col">
            {activeSlope ? (
              <>
                <div className="px-4 py-3 border-b border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-bold text-[#081224]">
                        {activeSlope.slopeNo}
                      </span>
                      <ConsequenceBadge cat={activeSlope.consequenceCategory} />
                    </div>
                    <p className="text-xs text-[#334155] mt-0.5">{activeSlope.name}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-medium border ${
                      OWNERSHIP_LABELS[activeSlope.ownership]?.cls ?? ""
                    }`}
                  >
                    {OWNERSHIP_LABELS[activeSlope.ownership]?.zh}
                  </span>
                </div>

                <div className="p-4 space-y-3.5 text-xs flex-1">
                  <div className="grid grid-cols-3 gap-2.5">
                    <MetricMini label="斜坡高度" value={`${activeSlope.slopeHeightM} m`} />
                    <MetricMini label="平均坡角" value={`${activeSlope.slopeAngleDeg}°`} />
                    <MetricMini label="坡面面积" value={`${activeSlope.slopeAreaSqm} m²`} />
                  </div>

                  <div className="p-3 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#526275]">特征类型</span>
                      <span className="font-medium text-[#081224]">
                        {FEATURE_TYPE_LABELS[activeSlope.featureType] ?? activeSlope.featureType}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#526275]">维护责任方</span>
                      <span className="font-medium text-[#081224] text-right">
                        {activeSlope.responsibleParty}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#526275]">CAD 空域合规</span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                          CAD_ZONE_LABELS[activeSlope.cadAirspaceZone]?.cls ?? ""
                        }`}
                      >
                        {CAD_ZONE_LABELS[activeSlope.cadAirspaceZone]?.zh}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#526275]">CSDI 3D 模型</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {activeSlope.csdiModelAvailable ? "已匹配 HK CSDI 3D-BIT00" : "待导入"}
                      </span>
                    </div>
                  </div>

                  {/* Drainage Inventory */}
                  <div>
                    <div className="text-[11px] font-semibold text-[#526275] uppercase tracking-wide mb-1.5">
                      表面排水设施清册 (Geoguide 5 附录 B 重点巡检构件)
                    </div>
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="p-2 rounded bg-[#FAFBFD] border border-[#D8E4F2]">
                        <div className="font-mono text-sm font-bold text-[#081224]">
                          {activeSlope.drainageInventory?.uChannels ?? 0}
                        </div>
                        <div className="text-[10px] text-[#526275]">U 型渠段</div>
                      </div>
                      <div className="p-2 rounded bg-[#FAFBFD] border border-[#D8E4F2]">
                        <div className="font-mono text-sm font-bold text-[#081224]">
                          {activeSlope.drainageInventory?.steppedChannels ?? 0}
                        </div>
                        <div className="text-[10px] text-[#526275]">阶梯急流槽</div>
                      </div>
                      <div className="p-2 rounded bg-[#FAFBFD] border border-[#D8E4F2]">
                        <div className="font-mono text-sm font-bold text-[#081224]">
                          {activeSlope.drainageInventory?.catchpits ?? 0}
                        </div>
                        <div className="text-[10px] text-[#526275]">集水/沉砂井</div>
                      </div>
                      <div className="p-2 rounded bg-[#FAFBFD] border border-[#D8E4F2]">
                        <div className="font-mono text-sm font-bold text-[#081224]">
                          {activeSlope.drainageInventory?.weepholes ?? 0}
                        </div>
                        <div className="text-[10px] text-[#526275]">排水孔口</div>
                      </div>
                    </div>
                  </div>

                  {/* Geoguide 5 Frequencies */}
                  <div className="p-2.5 rounded bg-[#EFF7F7] border border-[#0284C7]/20 text-[11px] text-[#0E4A4A]">
                    <div className="font-semibold mb-0.5">
                      Geoguide 5 建议巡检排期（下次日常：{activeSlope.nextRoutineDue ?? "待定"} / 工程师：
                      {activeSlope.nextEngineerDue ?? "待定"}）
                    </div>
                    <p className="leading-relaxed">
                      {
                        GEOGUIDE5_FREQUENCIES[
                          activeSlope.consequenceCategory as keyof typeof GEOGUIDE5_FREQUENCIES
                        ]?.note
                      }
                    </p>
                  </div>

                  {activeSlope.accessPathNotes && (
                    <div className="text-[11px] text-[#526275]">
                      <span className="font-semibold text-[#081224]">维护通道备注：</span>
                      {activeSlope.accessPathNotes}
                    </div>
                  )}
                </div>

                <div className="px-4 py-3 border-t border-[#D8E4F2] bg-[#FAFBFD] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#526275] font-mono text-[11px]">
                    航线 {detailData?.missions.length ?? 0} · 巡检 {detailData?.inspections.length ?? 0} · 缺陷{" "}
                    {detailData?.findings.length ?? 0}
                  </span>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/missions?slopeId=${activeSlope.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#081224] text-white text-[11px] font-medium hover:bg-[#1B314C]"
                    >
                      <Plane className="w-3 h-3" /> 规划大疆航线
                    </Link>
                    <Link
                      href={`/compare?slopeId=${activeSlope.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white border border-[#D8E4F2] text-[#081224] text-[11px] font-medium hover:bg-slate-50"
                    >
                      <GitCompareArrows className="w-3 h-3" /> 历史对比
                    </Link>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-8 text-center text-xs text-[#526275]">请选择左侧斜坡查看详情</div>
            )}
          </div>
        </div>

        {/* Search & Filter Toolbar + Register Table */}
        <div className="bg-white border border-[#D8E4F2] rounded-lg overflow-hidden">
          <div className="p-4 border-b border-[#D8E4F2] flex flex-wrap items-center justify-between gap-3 bg-[#FAFBFD]">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="检索 CEDD 斜坡编号（如 11SW-D/C241）、名称、地区或责任方..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-[#CFD8E3] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0284C7]/30"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap text-xs">
              <select
                value={ownershipFilter}
                onChange={e => setOwnershipFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-md border border-[#CFD8E3] bg-white text-xs"
              >
                <option value="all">全部权属类型</option>
                <option value="private">私人权属 (Private)</option>
                <option value="government">政府负责 (Gov)</option>
                <option value="mixed">混合权属 (Mixed)</option>
              </select>

              <select
                value={catFilter}
                onChange={e => setCatFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-md border border-[#CFD8E3] bg-white text-xs"
              >
                <option value="all">全部后果类别</option>
                <option value="cat1">Category 1 (高生命后果)</option>
                <option value="cat2">Category 2 (中生命后果)</option>
                <option value="cat3">Category 3 (低生命后果)</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#D8E4F2] bg-[#F8FAFC] text-[#526275]">
                  <th className="py-2.5 px-4 font-medium">CEDD 斜坡编号</th>
                  <th className="py-2.5 px-3 font-medium">斜坡名称与地区</th>
                  <th className="py-2.5 px-3 font-medium">权属 / 责任方</th>
                  <th className="py-2.5 px-3 font-medium">生命后果类别</th>
                  <th className="py-2.5 px-3 font-medium">尺寸参数</th>
                  <th className="py-2.5 px-3 font-medium">CAD 空域 / 维护手册</th>
                  <th className="py-2.5 px-4 font-medium text-right">下次日常巡检</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1F6]">
                {isLoading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#526275]">
                      正在加载香港斜坡资产台账...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#526275]">
                      未找到符合筛选条件的斜坡记录
                    </td>
                  </tr>
                ) : (
                  filtered.map(s => {
                    const selected = activeSlope?.id === s.id;
                    const own = OWNERSHIP_LABELS[s.ownership];
                    const cad = CAD_ZONE_LABELS[s.cadAirspaceZone];
                    return (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedId(s.id)}
                        className={`cursor-pointer transition-colors ${
                          selected ? "bg-[#EFF7F7]/70" : "hover:bg-[#FAFBFD]"
                        }`}
                      >
                        <td className="py-3 px-4 font-mono font-bold text-[#081224] whitespace-nowrap">
                          {s.slopeNo}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-[#081224]">{s.name}</div>
                          <div className="text-[11px] text-[#526275]">{s.district}</div>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] ${own?.cls ?? ""}`}>
                            {own?.zh}
                          </span>
                          <div className="text-[11px] text-[#526275] mt-0.5 truncate max-w-[180px]">
                            {s.responsibleParty}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <ConsequenceBadge cat={s.consequenceCategory} />
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-[#334155]">
                          H {s.slopeHeightM}m · {s.slopeAngleDeg}°
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] ${cad?.cls ?? ""}`}>
                            {cad?.zh}
                          </span>
                          <div className="text-[10px] text-[#64748B] mt-0.5 flex items-center gap-1">
                            <FileText className="w-3 h-3" />
                            <span className="truncate max-w-[160px]">
                              {s.maintenanceManualRef ?? "未关联"}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#081224]">
                          {s.nextRoutineDue ?? "—"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create Slope Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-[#D8E4F2] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="px-5 py-3.5 border-b border-[#D8E4F2] flex items-center justify-between bg-[#FAFBFD]">
              <h3 className="text-sm font-semibold text-[#081224]">
                登记香港人造斜坡资产（CEDD / GEO 标准字段）
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-[#526275] hover:text-[#081224]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={e => {
                e.preventDefault();
                createMutation.mutate(form);
              }}
              className="p-5 space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field label="CEDD 登记斜坡编号 *">
                  <input
                    required
                    value={form.slopeNo}
                    onChange={e => setForm({ ...form, slopeNo: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded font-mono"
                    placeholder="如 11SW-D/C241"
                  />
                </Field>
                <Field label="所在行政区 *">
                  <input
                    required
                    value={form.district}
                    onChange={e => setForm({ ...form, district: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                  />
                </Field>
                <Field label="斜坡名称 *" className="sm:col-span-2">
                  <input
                    required
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                  />
                </Field>
                <Field label="位置描述 *" className="sm:col-span-2">
                  <input
                    required
                    value={form.locationDesc}
                    onChange={e => setForm({ ...form, locationDesc: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                  />
                </Field>
                <Field label="权属类型">
                  <select
                    value={form.ownership}
                    onChange={e =>
                      setForm({ ...form, ownership: e.target.value as typeof form.ownership })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                  >
                    <option value="private">私人权属 (Private)</option>
                    <option value="government">政府负责 (Gov)</option>
                    <option value="mixed">混合权属 (Mixed)</option>
                  </select>
                </Field>
                <Field label="维护责任方 *">
                  <input
                    required
                    value={form.responsibleParty}
                    onChange={e => setForm({ ...form, responsibleParty: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                  />
                </Field>
                <Field label="特征类型">
                  <select
                    value={form.featureType}
                    onChange={e =>
                      setForm({ ...form, featureType: e.target.value as typeof form.featureType })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                  >
                    <option value="cut_slope">削土坡 (Cut Slope)</option>
                    <option value="fill_slope">填土坡 (Fill Slope)</option>
                    <option value="retaining_wall">挡土墙 (Retaining Wall)</option>
                    <option value="disturbed_terrain">扰动天然山坡 (Disturbed Terrain)</option>
                  </select>
                </Field>
                <Field label="Geoguide 5 生命后果类别">
                  <select
                    value={form.consequenceCategory}
                    onChange={e =>
                      setForm({
                        ...form,
                        consequenceCategory: e.target.value as typeof form.consequenceCategory,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                  >
                    <option value="cat1">Category 1 (每年日常 / 5年工程师)</option>
                    <option value="cat2">Category 2 (每年日常 / 5年工程师)</option>
                    <option value="cat3">Category 3 (每2年日常 / 10年工程师)</option>
                  </select>
                </Field>
                <Field label="坡高 (m)">
                  <input
                    type="number"
                    value={form.slopeHeightM}
                    onChange={e => setForm({ ...form, slopeHeightM: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded font-mono"
                  />
                </Field>
                <Field label="坡角 (°)">
                  <input
                    type="number"
                    value={form.slopeAngleDeg}
                    onChange={e => setForm({ ...form, slopeAngleDeg: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded font-mono"
                  />
                </Field>
                <Field label="纬度 (WGS84)">
                  <input
                    type="number"
                    step="0.0001"
                    value={form.latitude}
                    onChange={e => setForm({ ...form, latitude: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded font-mono"
                  />
                </Field>
                <Field label="经度 (WGS84)">
                  <input
                    type="number"
                    step="0.0001"
                    value={form.longitude}
                    onChange={e => setForm({ ...form, longitude: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded font-mono"
                  />
                </Field>
                <Field label="香港民航处 (CAD) 空域类别">
                  <select
                    value={form.cadAirspaceZone}
                    onChange={e =>
                      setForm({
                        ...form,
                        cadAirspaceZone: e.target.value as typeof form.cadAirspaceZone,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded bg-white"
                  >
                    <option value="standard_a1_a2">甲1/甲2类标准区</option>
                    <option value="advanced_ac002">AC-002 进阶审批区</option>
                    <option value="restricted_rfz">限制飞行区 (RFZ)</option>
                  </select>
                </Field>
                <Field label="维护手册编号">
                  <input
                    value={form.maintenanceManualRef}
                    onChange={e => setForm({ ...form, maintenanceManualRef: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#CFD8E3] rounded"
                  />
                </Field>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#D8E4F2]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-1.5 rounded border border-[#CFD8E3] text-[#334155] hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-1.5 rounded bg-[#081224] text-white font-medium hover:bg-[#1B314C] disabled:opacity-50"
                >
                  {createMutation.isPending ? "保存中..." : "登记斜坡资产"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function MetricMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded bg-[#FAFBFD] border border-[#D8E4F2]">
      <div className="text-[10px] text-[#526275]">{label}</div>
      <div className="font-mono text-sm font-bold text-[#081224] mt-0.5 tabular-nums">{value}</div>
    </div>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-[11px] font-medium text-[#334155]">{label}</span>
      {children}
    </label>
  );
}
