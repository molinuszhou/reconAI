import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Cpu,
  Maximize2,
  Minimize2,
  Radio,
  RefreshCw,
  Satellite,
  Video,
  VideoOff,
  X,
} from "lucide-react";

const SIM_SLOPE_FRAMES = [
  "/manus-storage/public/hk_stepped_channel_4707307e.jpg",
  "/manus-storage/public/hk_uchannel_veg_91a147aa.jpg",
  "/manus-storage/public/siltation_channel_19691d46.jpg",
  "/manus-storage/public/debris_catchpit_aa445e3e.jpg",
];

interface LiveDetectionBox {
  category: string;
  confidence: number;
  bbox: { x: number; y: number; w: number; h: number };
  pixel_signal?: string;
}

const BOX_STYLE_BY_CAT: Record<string, { zh: string; border: string; badge: string }> = {
  siltation: {
    zh: "淤积",
    border: "border-amber-400 bg-amber-400/10",
    badge: "bg-amber-500 text-slate-950",
  },
  vegetation_intrusion: {
    zh: "植被入侵",
    border: "border-emerald-400 bg-emerald-400/10",
    badge: "bg-emerald-500 text-slate-950",
  },
  debris_accumulation: {
    zh: "杂物堆积",
    border: "border-orange-400 bg-orange-400/10",
    badge: "bg-orange-500 text-slate-950",
  },
  channel_cracking: {
    zh: "渠道裂缝",
    border: "border-rose-400 bg-rose-400/15",
    badge: "bg-rose-500 text-white",
  },
  weephole_blockage: {
    zh: "排水孔异常",
    border: "border-cyan-400 bg-cyan-400/15",
    badge: "bg-cyan-500 text-slate-950",
  },
};

export interface LiveVideoHudProps {
  protocol: "simulated_hud" | "webrtc_whep" | "hls_http" | "rtsp_mediamtx";
  whepUrl: string;
  hlsUrl: string;
  rtspUrl: string;
  slopeNo: string;
  droneName: string;
  gimbalPitchDeg: number;
  altitudeM: number;
  standoffM: number;
  flightProgress: number;
  isFlying: boolean;
  rtkMountpoint: string;
  onClose: () => void;
}

export const LiveVideoHud: React.FC<LiveVideoHudProps> = ({
  protocol,
  whepUrl,
  hlsUrl,
  rtspUrl,
  slopeNo,
  droneName,
  gimbalPitchDeg,
  altitudeM,
  standoffM,
  flightProgress,
  isFlying,
  rtkMountpoint,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inflightRef = useRef<boolean>(false);

  const [expanded, setExpanded] = useState(false);
  const [showAiOverlay, setShowAiOverlay] = useState(true);
  const [streamState, setStreamState] = useState<"idle" | "connecting" | "live" | "error">("idle");
  const [streamMsg, setStreamMsg] = useState<string>("");
  const [recSeconds, setRecSeconds] = useState(0);

  // Real Stage-1 Python CV detection state
  const [detections, setDetections] = useState<LiveDetectionBox[]>([]);
  const [cvMeta, setCvMeta] = useState<{
    online: boolean;
    engine: string;
    inferenceMs: number;
    blurScore: number;
  }>({
    online: false,
    engine: "init",
    inferenceMs: 0,
    blurScore: 0,
  });

  // REC timer when active
  useEffect(() => {
    const t = window.setInterval(() => {
      setRecSeconds(s => s + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  // Connect real WebRTC WHEP (MediaMTX / DJI Cloud API gateway) or HLS/HTTP video
  const connectStream = async () => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }

    if (protocol === "simulated_hud") {
      setStreamState("live");
      setStreamMsg("机载图传 OSD 演练模式 (1080p · 30fps)");
      return;
    }

    if (protocol === "hls_http") {
      setStreamState("connecting");
      setStreamMsg("正在连接 HLS / HTTP 视频流...");
      if (videoRef.current) {
        videoRef.current.src = hlsUrl;
        videoRef.current
          .play()
          .then(() => {
            setStreamState("live");
            setStreamMsg("HLS 实时流已连接");
          })
          .catch(() => {
            setStreamState("error");
            setStreamMsg("浏览器无法直接播放该 HLS 地址（建议启用 MediaMTX 转 WebRTC WHEP）");
          });
      }
      return;
    }

    const targetWhep = whepUrl.trim();
    if (!targetWhep) {
      setStreamState("error");
      setStreamMsg("请先在图传设置中填写有效的 WHEP 播放地址");
      return;
    }

    setStreamState("connecting");
    setStreamMsg(`正在通过 WHEP 握手 ${targetWhep}...`);

    try {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      pcRef.current = pc;
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });

      pc.ontrack = ev => {
        if (videoRef.current && ev.streams[0]) {
          videoRef.current.srcObject = ev.streams[0];
          videoRef.current.play().catch(() => {});
          setStreamState("live");
          setStreamMsg("WebRTC 低延迟机载实时流 (<300ms)");
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          setStreamState("error");
          setStreamMsg("WebRTC 连接已断开，点击右上角重连或检查 MediaMTX 推流端");
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const resp = await fetch(targetWhep, {
        method: "POST",
        headers: { "Content-Type": "application/sdp" },
        body: offer.sdp,
      });

      if (!resp.ok) {
        throw new Error(`WHEP HTTP ${resp.status}`);
      }
      const answerSdp = await resp.text();
      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "连接失败";
      setStreamState("error");
      setStreamMsg(
        `WHEP 拉流未连上 (${msg})。现场请启动 MediaMTX 将大疆 RTSP (${rtspUrl}) 转为 WHEP 后重连。`
      );
    }
  };

  useEffect(() => {
    connectStream();
    return () => {
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [protocol, whepUrl, hlsUrl]);

  const mm = String(Math.floor(recSeconds / 60)).padStart(2, "0");
  const ss = String(recSeconds % 60).padStart(2, "0");

  const panX = Math.sin(flightProgress * Math.PI * 3) * 6;
  const simFrameIndex = Math.floor(flightProgress * 4) % SIM_SLOPE_FRAMES.length;
  const simImg = SIM_SLOPE_FRAMES[simFrameIndex];

  // Run REAL Stage-1 Python CV detection on the active simulated frame whenever it changes
  useEffect(() => {
    if (!showAiOverlay || streamState !== "live" || protocol !== "simulated_hud") return;
    let cancelled = false;
    const run = async () => {
      try {
        const resp = await fetch("/api/cv/detect-frame", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageUrl: simImg,
            confThreshold: 0.45,
            maxDetections: 4,
          }),
        });
        if (!resp.ok || cancelled) return;
        const data = await resp.json();
        if (cancelled) return;
        setDetections(Array.isArray(data.detections) ? data.detections : []);
        setCvMeta({
          online: Boolean(data.online),
          engine: data.engine || "opencv_multispectral_v1",
          inferenceMs: Number(data.inference_ms || 0),
          blurScore: Number(data.blur_score || 0),
        });
      } catch {
        if (!cancelled) {
          setCvMeta(prev => ({ ...prev, online: false, engine: "offline" }));
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [showAiOverlay, streamState, protocol, simImg]);

  // Run REAL Stage-1 Python CV detection on live WebRTC / HLS <video> frames every 1.2s
  useEffect(() => {
    if (!showAiOverlay || streamState !== "live" || protocol === "simulated_hud") return;
    const timer = window.setInterval(async () => {
      if (inflightRef.current) return;
      const vid = videoRef.current;
      if (!vid || vid.readyState < 2 || vid.videoWidth < 64) return;
      inflightRef.current = true;
      try {
        if (!canvasRef.current) {
          canvasRef.current = document.createElement("canvas");
        }
        const canvas = canvasRef.current;
        const targetW = 480;
        const targetH = Math.max(240, Math.round((vid.videoHeight / vid.videoWidth) * targetW));
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(vid, 0, 0, targetW, targetH);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);

        const resp = await fetch("/api/cv/detect-frame", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: dataUrl,
            confThreshold: 0.45,
            maxDetections: 4,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          setDetections(Array.isArray(data.detections) ? data.detections : []);
          setCvMeta({
            online: Boolean(data.online),
            engine: data.engine || "opencv_multispectral_v1",
            inferenceMs: Number(data.inference_ms || 0),
            blurScore: Number(data.blur_score || 0),
          });
        }
      } catch {
        // Ignore transient frame drop
      } finally {
        inflightRef.current = false;
      }
    }, 1200);
    return () => window.clearInterval(timer);
  }, [showAiOverlay, streamState, protocol]);

  return (
    <div
      className={`absolute z-20 rounded-lg overflow-hidden border border-sky-500/60 bg-[#09131F]/95 shadow-2xl backdrop-blur transition-all ${
        expanded
          ? "inset-3 sm:inset-5"
          : "bottom-12 right-3 w-[320px] sm:w-[375px] h-[225px]"
      } flex flex-col`}
    >
      {/* HUD Title Strip */}
      <div className="px-2.5 py-1.5 bg-slate-950/95 border-b border-slate-800 flex items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              streamState === "live"
                ? "bg-rose-500 animate-pulse"
                : streamState === "connecting"
                  ? "bg-amber-400 animate-pulse"
                  : "bg-slate-500"
            }`}
          />
          <span className="text-white font-semibold truncate">
            {protocol === "simulated_hud"
              ? "FPV 图传演练"
              : protocol === "webrtc_whep" || protocol === "rtsp_mediamtx"
                ? "WebRTC 实时流"
                : "HLS 实时流"}
          </span>
          <span className="text-slate-400">REC {mm}:{ss}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowAiOverlay(v => !v)}
            className={`px-1.5 py-0.5 rounded text-[9px] border inline-flex items-center gap-1 ${
              showAiOverlay
                ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300"
                : "bg-slate-900 border-slate-700 text-slate-400"
            }`}
            title="开关实时 Stage-1 Python 视觉检测框"
          >
            <Cpu className="w-2.5 h-2.5" />
            AI 实测
            {showAiOverlay && cvMeta.online && cvMeta.inferenceMs > 0
              ? ` ${cvMeta.inferenceMs.toFixed(0)}ms`
              : ""}
          </button>
          <button
            type="button"
            onClick={connectStream}
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
            title="重新连接视频流"
          >
            <RefreshCw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded(v => !v)}
            className="p-1 rounded hover:bg-slate-800 text-slate-300"
            title={expanded ? "缩小为画中画" : "放大全屏图传"}
          >
            {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
            title="关闭图传叠加"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Video Surface + Live Telemetry & REAL Stage-1 CV Detection Box OSD */}
      <div className="relative flex-1 bg-black overflow-hidden">
        {protocol === "simulated_hud" ? (
          <img
            src={simImg}
            alt="DJI Payload Live Feed"
            className="w-full h-full object-cover opacity-90 transition-transform duration-300"
            style={{
              transform: `scale(1.06) translateX(${panX * 0.5}%)`,
            }}
          />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        )}

        {/* Fallback overlay if external WebRTC/HLS stream is unreachable */}
        {protocol !== "simulated_hud" && streamState === "error" && (
          <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-4 text-center space-y-2">
            <VideoOff className="w-6 h-6 text-amber-400" />
            <div className="text-[11px] text-slate-200 leading-relaxed max-w-xs">{streamMsg}</div>
            <button
              type="button"
              onClick={connectStream}
              className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-medium"
            >
              重试握手
            </button>
          </div>
        )}

        {/* Optical Crosshair & Gimbal Pitch HUD */}
        <div className="pointer-events-none absolute inset-0">
          {/* Top-left OSD telemetry */}
          <div className="absolute top-2 left-2 flex flex-col gap-0.5 text-[9px] font-mono text-emerald-300 drop-shadow">
            <span className="inline-flex items-center gap-1">
              <Camera className="w-2.5 h-2.5" /> {droneName} · WIDE 24mm
            </span>
            <span className="inline-flex items-center gap-1 text-sky-300">
              <Satellite className="w-2.5 h-2.5" /> RTK {rtkMountpoint} · FIX
            </span>
          </div>

          {/* Top-right laser rangefinder & altitude */}
          <div className="absolute top-2 right-2 text-right text-[9px] font-mono text-amber-300 drop-shadow">
            <div>
              LRF {standoffM.toFixed(1)}m · ALT {altitudeM.toFixed(1)}m
            </div>
            <div>
              PITCH {gimbalPitchDeg}° · {isFlying ? "AUTO TRACK" : "HOVER"}
            </div>
          </div>

          {/* Center reticle */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 border border-white/40 rounded-full flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/90" />
            </div>
          </div>

          {/* REAL Stage-1 Python CV Microservice Detection Bounding Boxes */}
          {showAiOverlay &&
            streamState === "live" &&
            detections.map((det, idx) => {
              const sty = BOX_STYLE_BY_CAT[det.category] ?? {
                zh: det.category,
                border: "border-sky-400 bg-sky-400/10",
                badge: "bg-sky-500 text-slate-950",
              };
              return (
                <div
                  key={`${det.category}-${idx}`}
                  className={`absolute border rounded-xs transition-all duration-300 ${sty.border}`}
                  style={{
                    left: `${(det.bbox.x / 10).toFixed(1)}%`,
                    top: `${(det.bbox.y / 10).toFixed(1)}%`,
                    width: `${(det.bbox.w / 10).toFixed(1)}%`,
                    height: `${(det.bbox.h / 10).toFixed(1)}%`,
                  }}
                >
                  <span
                    className={`absolute -top-3.5 left-0 px-1 py-0.2 font-mono text-[8px] font-bold whitespace-nowrap rounded-xs ${sty.badge}`}
                  >
                    {det.category.split("_")[0]} · {sty.zh} {det.confidence.toFixed(2)}
                  </span>
                </div>
              );
            })}

          {/* Bottom strip */}
          <div className="absolute bottom-1.5 inset-x-2 flex items-center justify-between text-[9px] font-mono text-slate-200/90 drop-shadow gap-2">
            <span className="inline-flex items-center gap-1 truncate">
              <Radio className="w-2.5 h-2.5 text-sky-400 shrink-0" /> {slopeNo}
              {showAiOverlay && cvMeta.online && (
                <span className="px-1 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-[8px]">
                  {cvMeta.engine === "yolo11_ultralytics"
                    ? "YOLO11"
                    : cvMeta.engine === "yoloe_11s_open_vocab"
                      ? "YOLOE-11s"
                      : "OpenCV-CV"}{" "}
                  ·{" "}
                  {detections.length} 框 · {cvMeta.inferenceMs.toFixed(0)}ms
                </span>
              )}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300 shrink-0">
              <Video className="w-2.5 h-2.5" />{" "}
              {cvMeta.online ? `清晰度 ${cvMeta.blurScore}` : streamMsg || "LIVE"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
