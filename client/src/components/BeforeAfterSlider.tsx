import React, { useRef, useState } from "react";
import { MoveHorizontal } from "lucide-react";

interface BeforeAfterSliderProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel: string;
  afterLabel: string;
}

export function BeforeAfterSlider({
  beforeUrl,
  afterUrl,
  beforeLabel,
  afterLabel,
}: BeforeAfterSliderProps) {
  const [splitPct, setSplitPct] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(4, Math.min(96, pct)));
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[320px] sm:h-[380px] rounded-lg overflow-hidden border border-[#D8E4F2] bg-[#081224] select-none cursor-ew-resize"
      onPointerDown={e => {
        draggingRef.current = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        updateFromClientX(e.clientX);
      }}
      onPointerMove={e => {
        if (draggingRef.current) updateFromClientX(e.clientX);
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
    >
      {/* After (Target) Layer */}
      <img
        src={afterUrl}
        alt={afterLabel}
        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        draggable={false}
      />

      {/* Before (Baseline) Clipped Layer */}
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none"
        style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
      >
        <img
          src={beforeUrl}
          alt={beforeLabel}
          className="w-full h-full object-cover"
          draggable={false}
        />
      </div>

      {/* Labels */}
      <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#081224]/85 text-[#38BDF8] border border-[#38BDF8]/40 font-mono text-[11px] font-semibold backdrop-blur-sm">
        BASELINE · {beforeLabel}
      </span>
      <span className="absolute top-3 right-3 px-2.5 py-1 rounded bg-[#0382F9]/90 text-white border border-white/30 font-mono text-[11px] font-semibold backdrop-blur-sm">
        TARGET · {afterLabel}
      </span>

      {/* Curtain Divider Line & Handle */}
      <div
        className="absolute inset-y-0 w-0.5 bg-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.9)] pointer-events-none"
        style={{ left: `${splitPct}%` }}
      >
        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#081224] border-2 border-[#38BDF8] text-[#38BDF8] flex items-center justify-center shadow-lg">
          <MoveHorizontal className="w-4 h-4" />
        </div>
      </div>

      {/* Range Accessibility Fallback */}
      <input
        type="range"
        min={4}
        max={96}
        value={Math.round(splitPct)}
        onChange={e => setSplitPct(Number(e.target.value))}
        aria-label="Before and after curtain comparison slider"
        className="sr-only"
      />
    </div>
  );
}
