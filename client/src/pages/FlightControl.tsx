import React from "react";
import { Link } from "wouter";
import { AppShell } from "@/components/AppShell";
import { FlightControlWorkspace } from "@/components/FlightControlWorkspace";
import { ExternalLink, Smartphone } from "lucide-react";

export default function FlightControl() {
  return (
    <AppShell
      title="实景三维自动航线与大疆飞控中心"
      subtitle="基于 CesiumJS 真实地理三维地球，自动识别水渠/集水井/排水孔口并生成三维矢量与法向偏置贴坡航线"
      badge="CesiumJS · 3D Vector · DJI Control"
      actions={
        <div className="flex items-center gap-2">
          <Link
            href="/field-pilot"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0E1B2A] hover:bg-[#172A40] text-white text-xs font-medium transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#F4A261]" />
            独立全屏飞控端 (/field-pilot)
          </Link>
          <a
            href="#msdk-info"
            onClick={e => {
              e.preventDefault();
              window.open("/field-pilot", "_blank", "noopener,noreferrer");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#DCE3EC] bg-white hover:bg-[#F5F7F9] text-[#0E1B2A] text-xs font-medium transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#0D7A7A]" />
            新窗口独立打开
          </a>
        </div>
      }
    >
      <FlightControlWorkspace mode="portal" />
    </AppShell>
  );
}
