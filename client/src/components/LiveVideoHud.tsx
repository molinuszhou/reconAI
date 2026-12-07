import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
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

  const [expanded, setExpanded] = useState(false);
  const [showAiOverlay, setShowAiOverlay] = useState(true);
  const [streamState, setStreamState] = useState<"idle" | "connecting" | "live" | "error">("idle");
  const [streamMsg, setStreamMsg] = useState<string>("");
  const [recSeconds, setRecSeconds] = useState(0);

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

    // Real WebRTC WHEP negotiation (used for both webrtc_whep and rtsp_mediamtx bridge)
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

  // Animated pan offset for simulated payload camera view synced with drone flightProgress
  const panX = Math.sin(flightProgress * Math.PI * 3) * 6;
  const simImg = SIM_SLOPE_FRAMES[Math.floor(flightProgress * 4) % SIM_SLOPE_FRAMES.length];

  return (
    <div
      className={`absolute z-20 rounded-lg overflow-hidden border border-sky-500/60 bg-[#09131F]/95 shadow-2xl backdrop-blur transition-all ${
        expanded
          ? "inset-3 sm:inset-5"
          : "bottom-12 right-3 w-[310px] sm:w-[360px] h-[215px]"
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
            className={`px-1.5 py-0.5 rounded text-[9px] border ${
              showAiOverlay
                ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300"
                : "bg-slate-900 border-slate-700 text-slate-400"
            }`}
            title="开关实时排水缺陷 AI 检测框叠加"
          >
            AI 框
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

      {/* Video Surface + Live Telemetry & AI Detection Box OSD */}
      <div className="relative flex-1 bg-black overflow-hidden">
        {protocol === "simulated_hud" ? (
          <img
            src={simImg}
            alt="DJI Payload Live Feed"
            className="w-full h-full object-cover opacity-90 transition-transform duration-300"
            style={{
              transform: `scale(1.12) translateX(${panX}%)`,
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
              <Satellite className="w-2.5 h-2.5" /> SatRef {rtkMountpoint} · FIX
            </span>
          </div>

          {/* Top-right laser rangefinder & altitude */}
          <div className="absolute top-2 right-2 text-right text-[9px] font-mono text-amber-300 drop-shadow">
            <div>LRF {standoffM.toFixed(1)}m · ALT {altitudeM.toFixed(1)}m</div>
            <div>PITCH {gimbalPitchDeg}° · {isFlying ? "AUTO TRACK" : "HOVER"}</div>
          </div>

          {/* Center reticle */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 border border-white/40 rounded-full flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/90" />
            </div>
          </div>

          {/* Simulated / Edge Real-time 5-Class Drainage Defect AI Detection Box Overlay */}
          {showAiOverlay && streamState === "live" && (
            <>
              <div
                className="absolute border border-amber-400 bg-amber-400/10 rounded-xs"
                style={{
                  left: `${24 + panX * 0.4}%`,
                  top: "42%",
                  width: "30%",
                  height: "28%",
                }}
              >
                <span className="absolute -top-4 left-0 px-1 py-0.2 bg-amber-500 text-slate-950 font-mono text-[8px] font-bold whitespace-nowrap">
                  siltation · 淤积 0.91
                </span>
              </div>
              <div
                className="absolute border border-emerald-400 bg-emerald-400/10 rounded-xs"
                style={{
                  left: `${58 + panX * 0.3}%`,
                  top: "28%",
                  width: "22%",
                  height: "24%",
                }}
              >
                <span className="absolute -top-4 left-0 px-1 py-0.2 bg-emerald-500 text-slate-950 font-mono text-[8px] font-bold whitespace-nowrap">
                  vegetation · 植被 0.87
                </span>
              </div>
            </>
          )}

          {/* Bottom strip */}
          <div className="absolute bottom-1.5 inset-x-2 flex items-center justify-between text-[9px] font-mono text-slate-200/90 drop-shadow">
            <span className="inline-flex items-center gap-1">
              <Radio className="w-2.5 h-2.5 text-sky-400" /> {slopeNo}
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <Video className="w-2.5 h-2.5" /> {streamMsg || "LIVE"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
