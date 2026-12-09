import mqtt, { type MqttClient } from "mqtt";

export interface LiveAircraftTelemetry {
  gatewaySn: string;
  connected: boolean;
  source: "mqtt_live" | "simulated_standby";
  latitude: number;
  longitude: number;
  altitudeM: number;
  batteryPct: number;
  horizontalSpeedMs: number;
  rtkFixQuality: string;
  gimbalPitchDeg: number;
  missionState: string;
  updatedAt: string;
}

class DjiMqttBridge {
  private client: MqttClient | null = null;
  private status: "connected" | "connecting" | "standby_no_broker" | "error" = "standby_no_broker";
  private lastError: string | null = null;
  private brokerUrl: string | null = null;
  private telemetryBySn = new Map<string, LiveAircraftTelemetry>();
  private commandCount = 0;

  init() {
    const url = process.env.DJI_MQTT_BROKER_URL?.trim();
    if (!url) {
      this.status = "standby_no_broker";
      return;
    }
    this.brokerUrl = url;
    this.status = "connecting";
    try {
      this.client = mqtt.connect(url, {
        username: process.env.DJI_MQTT_USERNAME || undefined,
        password: process.env.DJI_MQTT_PASSWORD || undefined,
        clientId: `reconai-cloud-${Math.random().toString(16).slice(2, 8)}`,
        reconnectPeriod: 10000,
        connectTimeout: 5000,
      });

      this.client.on("connect", () => {
        this.status = "connected";
        this.lastError = null;
        this.client?.subscribe([
          "thing/product/+/osd",
          "thing/product/+/events",
          "thing/product/+/services_reply",
        ]);
        console.log(`[DJI-MQTT] Connected to broker ${url}`);
      });

      this.client.on("message", (topic, payloadBuf) => {
        try {
          const parts = topic.split("/");
          const sn = parts[2] || "UNKNOWN-SN";
          const data = JSON.parse(payloadBuf.toString("utf-8"));
          const d = data?.data || data;
          if (topic.endsWith("/osd")) {
            this.telemetryBySn.set(sn, {
              gatewaySn: sn,
              connected: true,
              source: "mqtt_live",
              latitude: Number(d.latitude ?? 22.3176),
              longitude: Number(d.longitude ?? 114.2598),
              altitudeM: Number(d.elevation ?? d.height ?? 0),
              batteryPct: Number(d.battery?.capacity_percent ?? d.batteryPct ?? 90),
              horizontalSpeedMs: Number(d.horizontal_speed ?? 0),
              rtkFixQuality: String(d.position_state?.rtk_number ? "RTK_FIX" : "GPS"),
              gimbalPitchDeg: Number(d.gimbal_pitch ?? -45),
              missionState: String(d.mode_code ?? "WAYLINE"),
              updatedAt: new Date().toISOString(),
            });
          }
        } catch {
          // Ignore malformed telemetry packets
        }
      });

      this.client.on("error", err => {
        this.status = "error";
        this.lastError = err.message;
      });
    } catch (err) {
      this.status = "error";
      this.lastError = err instanceof Error ? err.message : String(err);
    }
  }

  getStatus() {
    return {
      status: this.status,
      brokerUrl: this.brokerUrl ? this.brokerUrl.replace(/:\/\/.*@/, "://***@") : null,
      lastError: this.lastError,
      activeAircraftCount: this.telemetryBySn.size,
      commandsPublished: this.commandCount,
      liveAircraft: Array.from(this.telemetryBySn.values()),
    };
  }

  async publishCloudApiCommand(
    gatewaySn: string,
    method: "flighttask_prepare" | "flighttask_execute" | "return_home" | "flighttask_pause",
    data: Record<string, unknown>
  ): Promise<{
    delivered: boolean;
    mode: "mqtt_live" | "protocol_envelope_only";
    topic: string;
    tid: string;
    envelope: Record<string, unknown>;
  }> {
    const tid = `recon-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    const topic = `thing/product/${gatewaySn}/services`;
    const envelope = {
      tid,
      bid: `bid-${tid}`,
      timestamp: Date.now(),
      method,
      data,
    };

    if (this.client && this.status === "connected") {
      await new Promise<void>((resolve, reject) => {
        this.client!.publish(topic, JSON.stringify(envelope), { qos: 1 }, err => {
          if (err) reject(err);
          else resolve();
        });
      });
      this.commandCount += 1;
      return { delivered: true, mode: "mqtt_live", topic, tid, envelope };
    }

    return { delivered: false, mode: "protocol_envelope_only", topic, tid, envelope };
  }
}

export const djiMqttBridge = new DjiMqttBridge();
