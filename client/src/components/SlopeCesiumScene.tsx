import React, { useEffect, useRef, useState } from "react";
import * as Cesium from "cesium";
import {
  Camera,
  Eye,
  Globe,
  Layers,
  Link2,
  Maximize2,
  Navigation,
  Shield,
  Upload,
  X,
} from "lucide-react";

export interface SceneVectorPoint {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  lng: number;
  lat: number;
  altM: number;
}

export interface SceneSlopeVector {
  id: number;
  vectorCode: string;
  name: string;
  featureClass:
    | "crest_u_channel"
    | "berm_u_channel"
    | "stepped_channel"
    | "toe_channel"
    | "catchpit"
    | "weephole_array";
  geometryType: "LineStringZ" | "PolygonZ" | "MultiPointZ";
  enabled: boolean;
  confidence: number;
  pointsJson: SceneVectorPoint[];
}

export interface SceneAutoWaypoint {
  index: number;
  camX: number;
  camY: number;
  camZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  vectorCode: string;
  featureClass: string;
  standoffActualM: number;
  gsdCmPx: number;
  clearanceSafe: boolean;
  wgs: {
    index: number;
    lat: number;
    lng: number;
    altM: number;
    gimbalPitch: number;
    gimbalYaw: number;
    action: string;
    targetFeature?: string;
  };
}

export interface SceneGeometrySpec {
  spanM: number;
  heightM: number;
  angleDeg: number;
  runM: number;
  baseAltM: number;
}

export interface ScenePointCloudDot {
  lng: number;
  lat: number;
  altM: number;
  colorHex: string;
}

const VECTOR_HEX: Record<string, string> = {
  crest_u_channel: "#00D4FF",
  berm_u_channel: "#38BDF8",
  stepped_channel: "#F97316",
  toe_channel: "#22C55E",
  catchpit: "#A855F7",
  weephole_array: "#FACC15",
};

interface SlopeCesiumSceneProps {
  spec: SceneGeometrySpec;
  slopeNo: string;
  slopeName: string;
  latitude: number;
  longitude: number;
  vectors: SceneSlopeVector[];
  waypoints: SceneAutoWaypoint[];
  activeWaypointIdx: number;
  flightProgress: number;
  isFlying: boolean;
  safeBufferM: number;
  pointCloudPoints?: ScenePointCloudDot[];
  publishedTilesetUrl?: string | null;
  theme?: "portal" | "field";
  className?: string;
  onCustomMeshLoaded?: (label: string) => void;
}

/**
 * Converts local slope ENU (x = East, y = Elevation above baseAltM, z = Outward South)
 * to Cesium WGS84 Cartesian3 matching server/services/slope3dVector.ts localToWgs84().
 */
function enuToCartesian(
  lat: number,
  lng: number,
  baseAltM: number,
  x: number,
  y: number,
  z: number
): Cesium.Cartesian3 {
  const metersToLat = 1 / 110740;
  const metersToLng = 1 / (111320 * Math.cos((lat * Math.PI) / 180));
  const ptLng = lng + x * metersToLng;
  const ptLat = lat - z * metersToLat;
  const ptAlt = baseAltM + y;
  return Cesium.Cartesian3.fromDegrees(ptLng, ptLat, ptAlt);
}

/** Build a crisp SVG billboard icon for the animated DJI Enterprise quadcopter on the Cesium globe */
function createDroneBillboardDataUrl(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
    <circle cx="28" cy="28" r="25" fill="#0E1B2A" fill-opacity="0.88" stroke="#F97316" stroke-width="2.5"/>
    <line x1="14" y1="14" x2="42" y2="42" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <line x1="42" y1="14" x2="14" y2="42" stroke="#94A3B8" stroke-width="3" stroke-linecap="round"/>
    <circle cx="14" cy="14" r="6" fill="none" stroke="#38BDF8" stroke-width="2"/>
    <circle cx="42" cy="14" r="6" fill="none" stroke="#38BDF8" stroke-width="2"/>
    <circle cx="14" cy="42" r="6" fill="none" stroke="#38BDF8" stroke-width="2"/>
    <circle cx="42" cy="42" r="6" fill="none" stroke="#38BDF8" stroke-width="2"/>
    <rect x="22" y="21" width="12" height="14" rx="3" fill="#F97316" stroke="#FFFFFF" stroke-width="1.5"/>
    <polygon points="28,15 32,21 24,21" fill="#22C55E"/>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const DRONE_ICON_URL = createDroneBillboardDataUrl();

export const SlopeCesiumScene: React.FC<SlopeCesiumSceneProps> = ({
  spec,
  slopeNo,
  slopeName,
  latitude,
  longitude,
  vectors,
  waypoints,
  activeWaypointIdx,
  flightProgress,
  isFlying,
  safeBufferM,
  pointCloudPoints = [],
  publishedTilesetUrl = null,
  theme = "portal",
  className = "",
  onCustomMeshLoaded,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const meshDsRef = useRef<Cesium.CustomDataSource | null>(null);
  const vectorDsRef = useRef<Cesium.CustomDataSource | null>(null);
  const routeDsRef = useRef<Cesium.CustomDataSource | null>(null);
  const safetyDsRef = useRef<Cesium.CustomDataSource | null>(null);
  const droneDsRef = useRef<Cesium.CustomDataSource | null>(null);
  const customTilesetRef = useRef<Cesium.Cesium3DTileset | null>(null);
  const customGlbRef = useRef<Cesium.Model | null>(null);
  const pointCloudCollectionRef = useRef<Cesium.PointPrimitiveCollection | null>(null);

  const [basemap, setBasemap] = useState<
    "hk_imagery" | "hk_landsd" | "esri" | "carto_dark" | "osm"
  >("hk_imagery");
  const [showHkLabels, setShowHkLabels] = useState(true);
  const [csdiApiKeyInput, setCsdiApiKeyInput] = useState("");
  const [cameraMode, setCameraMode] = useState<"orbit" | "front" | "top" | "fpv">("orbit");
  const [showSlopeMesh, setShowSlopeMesh] = useState(true);
  const [showPointCloud, setShowPointCloud] = useState(true);
  const [showVectors, setShowVectors] = useState(true);
  const [showNormals, setShowNormals] = useState(true);
  const [showSightlines, setShowSightlines] = useState(true);
  const [showSafetyPlane, setShowSafetyPlane] = useState(true);

  // 3D Tiles URL modal state (supports HK CSDI 3D Mesh / DJI Terra tileset.json)
  const [tilesModalOpen, setTilesModalOpen] = useState(false);
  const [tilesUrlInput, setTilesUrlInput] = useState("");
  const [tilesLoading, setTilesLoading] = useState(false);
  const [tilesStatus, setTilesStatus] = useState<string | null>(null);
  const [activeRealityModel, setActiveRealityModel] = useState<string>(
    "内置地理配准边坡三维模型 (WGS84 ENU)"
  );

  // Mutable ref for smooth 60fps Cesium CallbackProperty animation
  const animRef = useRef({
    waypoints,
    flightProgress,
    isFlying,
    cameraMode,
    latitude,
    longitude,
    baseAltM: spec.baseAltM,
  });
  animRef.current = {
    waypoints,
    flightProgress,
    isFlying,
    cameraMode,
    latitude,
    longitude,
    baseAltM: spec.baseAltM,
  };

  // Helper to compute interpolated drone Cartesian3 & target Cartesian3 at current flightProgress
  const getInterpolatedDronePose = () => {
    const st = animRef.current;
    const wps = st.waypoints;
    if (wps.length === 0) {
      const origin = enuToCartesian(st.latitude, st.longitude, st.baseAltM, 0, 12, 16);
      const tgt = enuToCartesian(st.latitude, st.longitude, st.baseAltM, 0, 6, 0);
      return { cam: origin, target: tgt, lng: st.longitude, lat: st.latitude, altM: st.baseAltM + 12 };
    }
    const maxIdx = Math.max(0, wps.length - 1);
    const exact = Math.max(0, Math.min(maxIdx, st.flightProgress * maxIdx));
    const i0 = Math.floor(exact);
    const i1 = Math.min(maxIdx, i0 + 1);
    const f = exact - i0;
    const a = wps[i0];
    const b = wps[i1];

    const camLng = a.wgs.lng + (b.wgs.lng - a.wgs.lng) * f;
    const camLat = a.wgs.lat + (b.wgs.lat - a.wgs.lat) * f;
    const camAlt = a.wgs.altM + (b.wgs.altM - a.wgs.altM) * f;

    const tx = a.targetX + (b.targetX - a.targetX) * f;
    const ty = a.targetY + (b.targetY - a.targetY) * f;
    const tz = a.targetZ + (b.targetZ - a.targetZ) * f;

    return {
      cam: Cesium.Cartesian3.fromDegrees(camLng, camLat, camAlt),
      target: enuToCartesian(st.latitude, st.longitude, st.baseAltM, tx, ty, tz),
      lng: camLng,
      lat: camLat,
      altM: camAlt,
    };
  };

  // 1. Initialize CesiumJS Viewer once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Prevent Cesium from attempting Ion default token calls
    Cesium.Ion.defaultAccessToken = "";

    const viewer = new Cesium.Viewer(container, {
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      vrButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: true,
      sceneModePicker: false,
      selectionIndicator: true,
      timeline: false,
      navigationHelpButton: false,
      creditContainer: document.createElement("div"), // keep HUD clean while preserving engine
      baseLayer: false,
      terrainProvider: new Cesium.EllipsoidTerrainProvider(),
      requestRenderMode: false,
      msaaSamples: 2,
    });

    viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString("#0B1522");
    viewer.scene.globe.enableLighting = false;
    if (viewer.scene.skyAtmosphere) {
      viewer.scene.skyAtmosphere.show = true;
    }
    viewer.scene.fog.enabled = true;
    viewer.scene.fog.density = 0.00018;
    viewer.scene.globe.depthTestAgainstTerrain = false;

    const meshDs = new Cesium.CustomDataSource("slope_mesh");
    const vectorDs = new Cesium.CustomDataSource("slope_vectors");
    const routeDs = new Cesium.CustomDataSource("flight_route");
    const safetyDs = new Cesium.CustomDataSource("safety_envelope");
    const droneDs = new Cesium.CustomDataSource("dji_drone");

    viewer.dataSources.add(meshDs);
    viewer.dataSources.add(safetyDs);
    viewer.dataSources.add(vectorDs);
    viewer.dataSources.add(routeDs);
    viewer.dataSources.add(droneDs);

    const pcCollection = new Cesium.PointPrimitiveCollection();
    viewer.scene.primitives.add(pcCollection);
    pointCloudCollectionRef.current = pcCollection;

    viewerRef.current = viewer;
    meshDsRef.current = meshDs;
    vectorDsRef.current = vectorDs;
    routeDsRef.current = routeDs;
    safetyDsRef.current = safetyDs;
    droneDsRef.current = droneDs;

    // Persistent animated DJI Enterprise Drone + Camera FOV Sightline Beam using CallbackProperty
    droneDs.entities.add({
      id: "dji-drone-entity",
      name: "DJI Enterprise 执飞无人机",
      position: new Cesium.CallbackProperty(() => getInterpolatedDronePose().cam, false) as unknown as Cesium.PositionProperty,
      billboard: {
        image: DRONE_ICON_URL,
        width: 38,
        height: 38,
        verticalOrigin: Cesium.VerticalOrigin.CENTER,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: {
        text: "DJI UAV · RTK",
        font: "600 11px JetBrains Mono, monospace",
        fillColor: Cesium.Color.fromCssColorString("#38BDF8"),
        outlineColor: Cesium.Color.fromCssColorString("#09131F"),
        outlineWidth: 3,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cesium.Cartesian2(0, -28),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });

    // Live camera optical sightline cone/beam from drone to drainage vector target
    droneDs.entities.add({
      id: "dji-drone-beam",
      name: "机载云台激光/光学锁定波束",
      polyline: {
        positions: new Cesium.CallbackProperty(() => {
          const pose = getInterpolatedDronePose();
          return [pose.cam, pose.target];
        }, false),
        width: 3.5,
        material: new Cesium.PolylineGlowMaterialProperty({
          glowPower: 0.35,
          color: Cesium.Color.fromCssColorString("#00D4FF"),
        }),
      },
    });

    // Live target lock ring on the 3D vector
    droneDs.entities.add({
      id: "dji-target-reticle",
      name: "当前锁定排水巡检目标点",
      position: new Cesium.CallbackProperty(() => getInterpolatedDronePose().target, false) as unknown as Cesium.PositionProperty,
      point: {
        pixelSize: 12,
        color: Cesium.Color.fromCssColorString("#22C55E"),
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });

    // FPV camera tracking listener on every frame when cameraMode === 'fpv'
    const removePreRender = viewer.scene.preRender.addEventListener(() => {
      if (animRef.current.cameraMode === "fpv" && animRef.current.waypoints.length > 0) {
        const pose = getInterpolatedDronePose();
        const dir = Cesium.Cartesian3.normalize(
          Cesium.Cartesian3.subtract(pose.target, pose.cam, new Cesium.Cartesian3()),
          new Cesium.Cartesian3()
        );
        const up = Cesium.Cartesian3.normalize(pose.cam, new Cesium.Cartesian3());
        // Slightly offset behind camera so user sees the optical reticle + slope drainage target
        const eyePos = Cesium.Cartesian3.subtract(
          pose.cam,
          Cesium.Cartesian3.multiplyByScalar(dir, 1.8, new Cesium.Cartesian3()),
          new Cesium.Cartesian3()
        );
        viewer.camera.setView({
          destination: eyePos,
          orientation: { direction: dir, up },
        });
      }
    });

    return () => {
      removePreRender();
      if (!viewer.isDestroyed()) {
        viewer.destroy();
      }
      viewerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Switch Basemap Imagery Layer (HK LandsD Aerial / HK LandsD Vector / Esri Satellite / Dark / OSM)
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;

    let cancelled = false;
    const applyBasemap = async () => {
      viewer.imageryLayers.removeAll(true);
      const hkRect = Cesium.Rectangle.fromDegrees(113.81, 22.13, 114.46, 22.58);
      try {
        if (basemap === "hk_imagery") {
          // Seamless global satellite base underneath so zoomed-out / border tiles never go blank
          try {
            const globalBase = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
              "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer"
            );
            if (!cancelled && !viewer.isDestroyed()) {
              viewer.imageryLayers.addImageryProvider(globalBase);
            }
          } catch {
            // Ignore global base failure; HK overlay still loads
          }
          // Official Hong Kong Lands Department Imagery Map API (scoped to HK bbox z11-20 to avoid 404/rate-limit)
          const imgProvider = new Cesium.UrlTemplateImageryProvider({
            url: "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/imagery/WGS84/{z}/{x}/{y}.png",
            rectangle: hkRect,
            minimumLevel: 11,
            maximumLevel: 20,
            credit: "Aerial Photograph from Lands Department, HKSAR",
          });
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.imageryLayers.addImageryProvider(imgProvider);
            if (showHkLabels) {
              const labelProvider = new Cesium.UrlTemplateImageryProvider({
                url: "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/label/hk/tc/WGS84/{z}/{x}/{y}.png",
                rectangle: hkRect,
                minimumLevel: 11,
                maximumLevel: 19,
              });
              viewer.imageryLayers.addImageryProvider(labelProvider);
            }
          }
        } else if (basemap === "hk_landsd") {
          // Seamless global OSM underneath + Official HK LandsD Topographic Basemap (scoped to HK bbox z11-20)
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.imageryLayers.addImageryProvider(
              new Cesium.OpenStreetMapImageryProvider({ url: "https://tile.openstreetmap.org/" })
            );
          }
          const baseProvider = new Cesium.UrlTemplateImageryProvider({
            url: "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/basemap/WGS84/{z}/{x}/{y}.png",
            rectangle: hkRect,
            minimumLevel: 11,
            maximumLevel: 20,
            credit: "Map from Lands Department, HKSAR",
          });
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.imageryLayers.addImageryProvider(baseProvider);
            if (showHkLabels) {
              const labelProvider = new Cesium.UrlTemplateImageryProvider({
                url: "https://mapapi.hkmapservice.gov.hk/gs/api/v1.0.0/xyz/label/hk/tc/WGS84/{z}/{x}/{y}.png",
                rectangle: hkRect,
                minimumLevel: 11,
                maximumLevel: 19,
              });
              viewer.imageryLayers.addImageryProvider(labelProvider);
            }
          }
        } else if (basemap === "esri") {
          const provider = await Cesium.ArcGisMapServerImageryProvider.fromUrl(
            "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer"
          );
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.imageryLayers.addImageryProvider(provider);
          }
        } else if (basemap === "carto_dark") {
          const darkProvider = new Cesium.UrlTemplateImageryProvider({
            url: "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
            maximumLevel: 19,
            credit: "© OpenStreetMap contributors © CARTO",
          });
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.imageryLayers.addImageryProvider(darkProvider);
          }
        } else {
          const osm = new Cesium.OpenStreetMapImageryProvider({
            url: "https://tile.openstreetmap.org/",
          });
          if (!cancelled && !viewer.isDestroyed()) {
            viewer.imageryLayers.addImageryProvider(osm);
          }
        }
      } catch (err) {
        console.warn("[Cesium] Basemap fallback to OSM:", err);
        if (!cancelled && !viewer.isDestroyed()) {
          viewer.imageryLayers.addImageryProvider(
            new Cesium.OpenStreetMapImageryProvider({ url: "https://tile.openstreetmap.org/" })
          );
        }
      }
    };
    applyBasemap();
    return () => {
      cancelled = true;
    };
  }, [basemap, showHkLabels]);

  // 3. Render Built-in Georeferenced 3D Terraced Hong Kong Slope Model anchored at exact WGS84
  useEffect(() => {
    const ds = meshDsRef.current;
    if (!ds) return;
    ds.entities.removeAll();
    if (!showSlopeMesh) return;

    const { spanM, heightM, runM, baseAltM } = spec;
    const halfSpan = spanM / 2;

    // Stepped 3D cut-slope concrete panels (lower batter, mid-berm bench, upper batter)
    const bands = [
      { v0: 0.0, v1: 0.48, color: "#7B8794", alpha: 0.92, name: "下级混凝土护坡面 (Lower Batter)" },
      { v0: 0.48, v1: 0.56, color: "#9AA5B1", alpha: 0.95, name: "中段马道平台 (Mid-Berm Bench)" },
      { v0: 0.56, v1: 1.0, color: "#6E7B88", alpha: 0.92, name: "上级混凝土护坡面 (Upper Batter)" },
    ];

    const yAtV = (v: number) => {
      if (v <= 0.48) return v * heightM;
      if (v <= 0.56) return 0.48 * heightM + ((v - 0.48) / 0.08) * 0.25;
      return 0.48 * heightM + 0.25 + ((v - 0.56) / 0.44) * (heightM * 0.52 - 0.25);
    };
    const zAtV = (v: number) => {
      if (v <= 0.48) return -v * runM;
      if (v <= 0.56) return -0.48 * runM - ((v - 0.48) / 0.08) * (runM * 0.14);
      return -0.48 * runM - runM * 0.14 - ((v - 0.56) / 0.44) * (runM * 0.38);
    };

    for (const band of bands) {
      const pBL = enuToCartesian(latitude, longitude, baseAltM, -halfSpan, yAtV(band.v0), zAtV(band.v0));
      const pBR = enuToCartesian(latitude, longitude, baseAltM, halfSpan, yAtV(band.v0), zAtV(band.v0));
      const pTR = enuToCartesian(latitude, longitude, baseAltM, halfSpan, yAtV(band.v1), zAtV(band.v1));
      const pTL = enuToCartesian(latitude, longitude, baseAltM, -halfSpan, yAtV(band.v1), zAtV(band.v1));

      ds.entities.add({
        name: `${slopeNo} · ${band.name}`,
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy([pBL, pBR, pTR, pTL]),
          perPositionHeight: true,
          material: Cesium.Color.fromCssColorString(band.color).withAlpha(band.alpha),
          outline: true,
          outlineColor: Cesium.Color.fromCssColorString("#334155"),
        },
      });
    }

    // Back-side solid rock mass volume (extruded crest plateau behind slope top)
    const crestPts = [
      enuToCartesian(latitude, longitude, baseAltM, -halfSpan, heightM, -runM),
      enuToCartesian(latitude, longitude, baseAltM, halfSpan, heightM, -runM),
      enuToCartesian(latitude, longitude, baseAltM, halfSpan, heightM, -runM - 10),
      enuToCartesian(latitude, longitude, baseAltM, -halfSpan, heightM, -runM - 10),
    ];
    ds.entities.add({
      name: `${slopeNo} · 坡顶植被平台 (Vegetated Crest)`,
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(crestPts),
        perPositionHeight: true,
        extrudedHeight: baseAltM,
        material: Cesium.Color.fromCssColorString("#2F5E3B").withAlpha(0.88),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString("#1E3A28"),
      },
    });

    // Toe retaining wall plinth & concrete road apron
    const apronPts = [
      enuToCartesian(latitude, longitude, baseAltM, -halfSpan - 4, 0, 0),
      enuToCartesian(latitude, longitude, baseAltM, halfSpan + 4, 0, 0),
      enuToCartesian(latitude, longitude, baseAltM, halfSpan + 4, 0, 9),
      enuToCartesian(latitude, longitude, baseAltM, -halfSpan - 4, 0, 9),
    ];
    ds.entities.add({
      name: `${slopeNo} · 坡脚挡土墙与道路缓冲带`,
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(apronPts),
        perPositionHeight: true,
        extrudedHeight: baseAltM - 1.5,
        material: Cesium.Color.fromCssColorString("#334155").withAlpha(0.75),
      },
    });

    // Stylized crest canopy obstacle markers (trees near crest)
    const treeXs = [-halfSpan * 0.72, -halfSpan * 0.28, halfSpan * 0.3, halfSpan * 0.7];
    treeXs.forEach((tx, idx) => {
      ds.entities.add({
        name: `坡顶树冠障碍物 #${idx + 1}`,
        position: enuToCartesian(
          latitude,
          longitude,
          baseAltM,
          tx,
          heightM + 2.8,
          -runM - 2.6 - (idx % 2) * 1.6
        ),
        ellipsoid: {
          radii: new Cesium.Cartesian3(2.4, 2.4, 2.2),
          material: Cesium.Color.fromCssColorString("#2D6A4F").withAlpha(0.86),
        },
      });
    });

    // Slope registration pin label at crest center
    ds.entities.add({
      name: `${slopeNo} ${slopeName}`,
      position: enuToCartesian(latitude, longitude, baseAltM, 0, heightM + 4.5, -runM * 0.6),
      label: {
        text: `${slopeNo} · ${slopeName}`,
        font: "600 12px Noto Sans SC, sans-serif",
        fillColor: Cesium.Color.WHITE,
        backgroundColor: Cesium.Color.fromCssColorString("#0E1B2A").withAlpha(0.82),
        showBackground: true,
        backgroundPadding: new Cesium.Cartesian2(8, 4),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });
  }, [spec, slopeNo, slopeName, latitude, longitude, showSlopeMesh]);

  // 4. Render 3D Safety Buffer Envelope Plane
  useEffect(() => {
    const ds = safetyDsRef.current;
    if (!ds) return;
    ds.entities.removeAll();
    if (!showSafetyPlane) return;

    const { spanM, heightM, runM, baseAltM, angleDeg } = spec;
    const halfSpan = spanM / 2 + 1;
    const rad = (angleDeg * Math.PI) / 180;
    const ny = Math.cos(rad);
    const nz = Math.sin(rad);

    const pts = [
      enuToCartesian(latitude, longitude, baseAltM, -halfSpan, ny * safeBufferM, nz * safeBufferM),
      enuToCartesian(latitude, longitude, baseAltM, halfSpan, ny * safeBufferM, nz * safeBufferM),
      enuToCartesian(
        latitude,
        longitude,
        baseAltM,
        halfSpan,
        heightM + ny * safeBufferM,
        -runM + nz * safeBufferM
      ),
      enuToCartesian(
        latitude,
        longitude,
        baseAltM,
        -halfSpan,
        heightM + ny * safeBufferM,
        -runM + nz * safeBufferM
      ),
    ];

    ds.entities.add({
      name: `贴坡最小安全避障包络面 (${safeBufferM}m)`,
      polygon: {
        hierarchy: new Cesium.PolygonHierarchy(pts),
        perPositionHeight: true,
        material: Cesium.Color.fromCssColorString("#0EA5E9").withAlpha(0.11),
        outline: true,
        outlineColor: Cesium.Color.fromCssColorString("#38BDF8").withAlpha(0.55),
      },
    });
  }, [spec, latitude, longitude, safeBufferM, showSafetyPlane]);

  // 5. Render Extracted 3D Drainage Vectors + Outward Normal Arrows in WGS84
  useEffect(() => {
    const ds = vectorDsRef.current;
    if (!ds) return;
    ds.entities.removeAll();
    if (!showVectors) return;

    for (const vec of vectors) {
      const hex = VECTOR_HEX[vec.featureClass] ?? "#00D4FF";
      const baseColor = Cesium.Color.fromCssColorString(hex);
      const alpha = vec.enabled ? 0.96 : 0.25;
      const cartesians = vec.pointsJson.map(p =>
        Cesium.Cartesian3.fromDegrees(p.lng, p.lat, p.altM + 0.18)
      );
      if (cartesians.length === 0) continue;

      if (vec.geometryType === "LineStringZ" && cartesians.length >= 2) {
        ds.entities.add({
          name: `${vec.name} (${vec.vectorCode})`,
          description: `要素类型: ${vec.featureClass}<br/>置信度: ${Math.round(vec.confidence * 100)}%<br/>三维顶点数: ${vec.pointsJson.length}`,
          polyline: {
            positions: cartesians,
            width: vec.enabled ? 6 : 3,
            material: vec.enabled
              ? new Cesium.PolylineGlowMaterialProperty({
                  glowPower: 0.28,
                  color: baseColor,
                })
              : baseColor.withAlpha(0.25),
          },
        });
      } else if (vec.geometryType === "PolygonZ" && cartesians.length >= 3) {
        ds.entities.add({
          name: `${vec.name} (${vec.vectorCode})`,
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(cartesians),
            perPositionHeight: true,
            extrudedHeight: vec.pointsJson[0].altM + 0.45,
            material: baseColor.withAlpha(vec.enabled ? 0.55 : 0.15),
            outline: true,
            outlineColor: baseColor.withAlpha(alpha),
          },
        });
      } else {
        // MultiPointZ (Weepholes)
        vec.pointsJson.forEach((p, idx) => {
          ds.entities.add({
            name: `${vec.name} #${idx + 1}`,
            position: Cesium.Cartesian3.fromDegrees(p.lng, p.lat, p.altM + 0.18),
            point: {
              pixelSize: vec.enabled ? 9 : 5,
              color: baseColor.withAlpha(alpha),
              outlineColor: Cesium.Color.fromCssColorString("#0E1B2A"),
              outlineWidth: 1.5,
            },
          });
        });
      }

      // Draw outward surface normal vectors (arrows) along ENU normal
      if (showNormals && vec.enabled) {
        const step = Math.max(1, Math.floor(vec.pointsJson.length / 3));
        for (let i = 0; i < vec.pointsJson.length; i += step) {
          const vp = vec.pointsJson[i];
          const p0 = enuToCartesian(latitude, longitude, spec.baseAltM, vp.x, vp.y + 0.2, vp.z + 0.2);
          const p1 = enuToCartesian(
            latitude,
            longitude,
            spec.baseAltM,
            vp.x + vp.nx * 3.0,
            vp.y + 0.2 + vp.ny * 3.0,
            vp.z + 0.2 + vp.nz * 3.0
          );
          ds.entities.add({
            polyline: {
              positions: [p0, p1],
              width: 7,
              material: new Cesium.PolylineArrowMaterialProperty(baseColor.withAlpha(0.85)),
            },
          });
        }
      }
    }
  }, [vectors, showVectors, showNormals, latitude, longitude, spec.baseAltM]);

  // 6. Render Auto-Generated 3D Flight Path + Waypoints + Camera Sightlines in WGS84
  useEffect(() => {
    const ds = routeDsRef.current;
    if (!ds) return;
    ds.entities.removeAll();
    if (waypoints.length === 0) return;

    const camPositions = waypoints.map(w =>
      Cesium.Cartesian3.fromDegrees(w.wgs.lng, w.wgs.lat, w.wgs.altM)
    );

    if (camPositions.length >= 2) {
      ds.entities.add({
        name: "大疆法向偏置 3D 自动巡检航线",
        polyline: {
          positions: camPositions,
          width: 4.5,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.22,
            color: Cesium.Color.fromCssColorString("#F97316"),
          }),
        },
      });
    }

    waypoints.forEach((w, idx) => {
      const camPos = camPositions[idx];
      const isCurrent = idx === activeWaypointIdx;
      const isHover = w.wgs.action === "hoverCheck";
      const colorCss = isCurrent
        ? "#22C55E"
        : !w.clearanceSafe
          ? "#EF4444"
          : isHover
            ? "#A855F7"
            : "#FBBF24";

      ds.entities.add({
        name: `航点 WP-${idx + 1} (${w.vectorCode})`,
        description: `动作: ${w.wgs.action}<br/>经纬度: ${w.wgs.lat.toFixed(6)}, ${w.wgs.lng.toFixed(6)}<br/>绝对高程: ${w.wgs.altM} m<br/>云台俯仰: ${w.wgs.gimbalPitch}° · 偏航: ${w.wgs.gimbalYaw}°<br/>贴坡距: ${w.standoffActualM} m · GSD: ${w.gsdCmPx} cm/px`,
        position: camPos,
        point: {
          pixelSize: isCurrent ? 12 : 8,
          color: Cesium.Color.fromCssColorString(colorCss),
          outlineColor: Cesium.Color.fromCssColorString("#09131F"),
          outlineWidth: 2,
        },
        label:
          idx === 0 || idx === waypoints.length - 1 || idx % 4 === 0 || isCurrent
            ? {
                text: `WP${idx + 1}`,
                font: "600 10px JetBrains Mono, monospace",
                fillColor: Cesium.Color.WHITE,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                pixelOffset: new Cesium.Cartesian2(0, -14),
              }
            : undefined,
      });

      if (showSightlines) {
        const tgtPos = enuToCartesian(
          latitude,
          longitude,
          spec.baseAltM,
          w.targetX,
          w.targetY,
          w.targetZ
        );
        ds.entities.add({
          polyline: {
            positions: [camPos, tgtPos],
            width: 1.4,
            material: new Cesium.PolylineDashMaterialProperty({
              color: Cesium.Color.fromCssColorString("#38BDF8").withAlpha(0.55),
              dashLength: 8,
            }),
          },
        });
      }
    });
  }, [waypoints, activeWaypointIdx, showSightlines, latitude, longitude, spec.baseAltM]);

  // 7. Fly Cesium Camera cleanly on slope change or cameraMode preset change
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    if (cameraMode === "fpv") return;

    const target = enuToCartesian(
      latitude,
      longitude,
      spec.baseAltM,
      0,
      spec.heightM * 0.42,
      -spec.runM * 0.25
    );
    const bs = new Cesium.BoundingSphere(target, Math.max(spec.spanM * 0.65, spec.heightM * 1.2));

    let offset: Cesium.HeadingPitchRange;
    if (cameraMode === "front") {
      offset = new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(0),
        Cesium.Math.toRadians(-18),
        Math.max(58, spec.spanM * 1.45)
      );
    } else if (cameraMode === "top") {
      offset = new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(0),
        Cesium.Math.toRadians(-86),
        Math.max(76, spec.spanM * 1.85)
      );
    } else {
      // 3D oblique engineering orbit view from SE looking NW onto the Hong Kong slope face
      offset = new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(-28),
        Cesium.Math.toRadians(-28),
        Math.max(66, spec.spanM * 1.65)
      );
    }

    viewer.camera.flyToBoundingSphere(bs, {
      offset,
      duration: 0.9,
    });
  }, [cameraMode, latitude, longitude, spec.spanM, spec.heightM, spec.runM, spec.baseAltM]);

  // 7b. Render real parsed .las / .ply 3D Point Cloud on the Cesium Globe via PointPrimitiveCollection
  useEffect(() => {
    const pc = pointCloudCollectionRef.current;
    if (!pc) return;
    pc.removeAll();
    if (!showPointCloud || pointCloudPoints.length === 0) return;

    for (const pt of pointCloudPoints) {
      pc.add({
        position: Cesium.Cartesian3.fromDegrees(pt.lng, pt.lat, pt.altM + 0.12),
        color: Cesium.Color.fromCssColorString(pt.colorHex),
        pixelSize: 4.5,
        outlineColor: Cesium.Color.fromCssColorString("#09131F").withAlpha(0.35),
        outlineWidth: 0.5,
      });
    }
  }, [pointCloudPoints, showPointCloud]);

  // 8b. Auto-load server-published Rapid 3D Tiles 1.1 model whenever publishedTilesetUrl changes
  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer || viewer.isDestroyed()) return;
    let cancelled = false;

    const syncPublishedTileset = async () => {
      if (customTilesetRef.current) {
        try {
          viewer.scene.primitives.remove(customTilesetRef.current);
        } catch {
          // ignore cleanup
        }
        customTilesetRef.current = null;
      }

      if (!publishedTilesetUrl) {
        setShowSlopeMesh(true);
        setActiveRealityModel("内置香港高精阶梯实景底模 (Geo-Referenced)");
        return;
      }

      try {
        const tileset = await Cesium.Cesium3DTileset.fromUrl(publishedTilesetUrl, {
          maximumScreenSpaceError: 4,
        });
        if (cancelled || viewer.isDestroyed()) return;
        viewer.scene.primitives.add(tileset);
        customTilesetRef.current = tileset;
        setShowSlopeMesh(false);
        const parts = publishedTilesetUrl.split("/");
        const jobCode = parts.length >= 2 ? parts[parts.length - 2] : "Rapid3D";
        setActiveRealityModel(`自建实景三维 · ${jobCode}`);
        onCustomMeshLoaded?.(`Rapid 3D Tiles (${jobCode})`);
      } catch (err) {
        console.error("[Cesium Published 3D Tiles] Load failed:", err);
      }
    };

    syncPublishedTileset();
    return () => {
      cancelled = true;
    };
  }, [publishedTilesetUrl]);

  // Load External 3D Tiles (HK CSDI / DJI Terra tileset.json) directly onto the Cesium Globe
  const handleLoad3DTiles = async (urlOverride?: string) => {
    const url = (urlOverride ?? tilesUrlInput).trim();
    if (!url || !viewerRef.current) return;
    setTilesLoading(true);
    setTilesStatus(null);
    try {
      const viewer = viewerRef.current;
      if (customTilesetRef.current) {
        viewer.scene.primitives.remove(customTilesetRef.current);
        customTilesetRef.current = null;
      }
      const tileset = await Cesium.Cesium3DTileset.fromUrl(url, {
        maximumScreenSpaceError: 8,
      });
      viewer.scene.primitives.add(tileset);
      customTilesetRef.current = tileset;
      await viewer.flyTo(tileset);
      const shortName = url.split("/").slice(-2).join("/");
      setActiveRealityModel(`3D Tiles · ${shortName}`);
      setTilesStatus("3D Tiles 实景三维模型加载成功！");
      onCustomMeshLoaded?.(`3D Tiles (${shortName})`);
      setTimeout(() => setTilesModalOpen(false), 700);
    } catch (err) {
      console.error("[Cesium 3D Tiles] Load failed:", err);
      setTilesStatus(
        "无法跨域加载该 tileset.json（请确认 URL 有效且开启 CORS，或改用本地 .glb/.gltf 模型导入）。"
      );
    } finally {
      setTilesLoading(false);
    }
  };

  // Load Local .glb / .gltf 3D Model anchored directly at the slope's exact WGS84 ENU origin
  const handleLoadGlbFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !viewerRef.current) return;
    const url = URL.createObjectURL(file);
    try {
      const viewer = viewerRef.current;
      if (customGlbRef.current) {
        viewer.scene.primitives.remove(customGlbRef.current);
        customGlbRef.current = null;
      }
      const origin = Cesium.Cartesian3.fromDegrees(longitude, latitude, spec.baseAltM);
      const modelMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(origin);
      const model = await Cesium.Model.fromGltfAsync({
        url,
        modelMatrix,
        scale: 1.0,
      });
      viewer.scene.primitives.add(model);
      customGlbRef.current = model;
      setShowSlopeMesh(false);
      setActiveRealityModel(`本地 GLB/GLTF · ${file.name}`);
      onCustomMeshLoaded?.(file.name);
    } catch (err) {
      console.error("[Cesium GLB] Load failed:", err);
      alert("本地 .glb / .gltf 模型加载失败，请确认文件为标准 glTF 2.0 格式。");
    } finally {
      e.target.value = "";
    }
  };

  const clearCustomModels = () => {
    const viewer = viewerRef.current;
    if (viewer && !viewer.isDestroyed()) {
      if (customTilesetRef.current) {
        viewer.scene.primitives.remove(customTilesetRef.current);
        customTilesetRef.current = null;
      }
      if (customGlbRef.current) {
        viewer.scene.primitives.remove(customGlbRef.current);
        customGlbRef.current = null;
      }
    }
    setShowSlopeMesh(true);
    setActiveRealityModel("内置地理配准边坡三维模型 (WGS84 ENU)");
  };

  const currentPose = getInterpolatedDronePose();

  return (
    <div
      className={`relative w-full h-full min-h-[450px] rounded-lg overflow-hidden border ${
        theme === "field" ? "border-slate-700/80 bg-[#09131F]" : "border-[#1D324A] bg-[#0B1522]"
      } ${className}`}
    >
      {/* CesiumJS WebGL Globe Mount */}
      <div ref={containerRef} className="w-full h-full min-h-[450px]" />

      {/* Unified Top Toolbar (Zero overlap at any viewport width) */}
      <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex flex-wrap items-center justify-between gap-1.5 z-10">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-slate-950/90 backdrop-blur border border-sky-500/40 text-[11px] font-mono text-sky-300">
            <Globe className="w-3.5 h-3.5 text-sky-400" />
            CESIUM · {slopeNo}
          </span>

          {/* Basemap switcher */}
          <div className="flex items-center bg-slate-950/90 backdrop-blur rounded border border-slate-700/80 p-0.5 text-[11px]">
            {(
              [
                { id: "hk_imagery", label: "港政航拍" },
                { id: "hk_landsd", label: "港政矢量" },
                { id: "esri", label: "Esri 卫星" },
                { id: "carto_dark", label: "暗色" },
                { id: "osm", label: "OSM" },
              ] as const
            ).map(b => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBasemap(b.id)}
                className={`px-1.5 py-0.5 rounded transition-colors ${
                  basemap === b.id
                    ? "bg-sky-600 text-white font-medium"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {b.label}
              </button>
            ))}
            {(basemap === "hk_imagery" || basemap === "hk_landsd") && (
              <button
                type="button"
                onClick={() => setShowHkLabels(v => !v)}
                title="开关香港地政总署中文地名注记层"
                className={`ml-0.5 px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                  showHkLabels
                    ? "bg-emerald-600/30 border-emerald-400/60 text-emerald-200"
                    : "border-slate-700 text-slate-400 hover:text-white"
                }`}
              >
                注记
              </button>
            )}
          </div>

          {/* Camera view presets */}
          <div className="flex items-center bg-slate-950/90 backdrop-blur rounded border border-slate-700/80 p-0.5 text-[11px]">
            {(
              [
                { id: "orbit", label: "3D 轨道" },
                { id: "front", label: "立面" },
                { id: "top", label: "俯视" },
                { id: "fpv", label: "FPV" },
              ] as const
            ).map(cam => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraMode(cam.id)}
                className={`px-2 py-0.5 rounded transition-colors ${
                  cameraMode === cam.id
                    ? "bg-[#D96B27] text-white font-medium"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3D Tiles URL & Local GLB Reality Model Loaders */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTilesModalOpen(true)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950/90 hover:bg-slate-800 border border-sky-500/50 text-[11px] text-sky-200 transition-colors"
          >
            <Link2 className="w-3 h-3 text-sky-400" />
            3D Tiles
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-950/90 hover:bg-slate-800 border border-slate-600/80 text-[11px] text-slate-100 transition-colors"
          >
            <Upload className="w-3 h-3 text-orange-400" />
            导入 GLB
          </button>
          {(customTilesetRef.current || customGlbRef.current) && (
            <button
              type="button"
              onClick={clearCustomModels}
              className="px-2 py-1 rounded bg-slate-900/90 border border-amber-500/60 text-[11px] text-amber-300"
            >
              恢复内置
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={handleLoadGlbFile}
          />
        </div>
      </div>

      {/* Unified Bottom Toolbar: Layer Toggles + WGS84 Coordinate Strip */}
      <div className="pointer-events-none absolute bottom-2.5 inset-x-2.5 flex flex-wrap items-center justify-between gap-1.5 z-10 text-[11px]">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSlopeMesh(v => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border backdrop-blur ${
              showSlopeMesh
                ? "bg-slate-700/85 border-slate-400/60 text-white"
                : "bg-slate-950/80 border-slate-700 text-slate-400"
            }`}
          >
            边坡体
          </button>
          {pointCloudPoints.length > 0 && (
            <button
              type="button"
              onClick={() => setShowPointCloud(v => !v)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border backdrop-blur ${
                showPointCloud
                  ? "bg-purple-500/30 border-purple-400/70 text-purple-200"
                  : "bg-slate-950/80 border-slate-700 text-slate-400"
              }`}
            >
              LiDAR 点云 ({pointCloudPoints.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowVectors(v => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border backdrop-blur ${
              showVectors
                ? "bg-sky-500/25 border-sky-400/60 text-sky-200"
                : "bg-slate-950/80 border-slate-700 text-slate-400"
            }`}
          >
            <Layers className="w-3 h-3" /> 矢量
          </button>
          <button
            type="button"
            onClick={() => setShowNormals(v => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border backdrop-blur ${
              showNormals
                ? "bg-emerald-500/25 border-emerald-400/60 text-emerald-200"
                : "bg-slate-950/80 border-slate-700 text-slate-400"
            }`}
          >
            <Navigation className="w-3 h-3" /> 法向
          </button>
          <button
            type="button"
            onClick={() => setShowSightlines(v => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border backdrop-blur ${
              showSightlines
                ? "bg-orange-500/25 border-orange-400/60 text-orange-200"
                : "bg-slate-950/80 border-slate-700 text-slate-400"
            }`}
          >
            <Eye className="w-3 h-3" /> 视线
          </button>
          <button
            type="button"
            onClick={() => setShowSafetyPlane(v => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border backdrop-blur ${
              showSafetyPlane
                ? "bg-cyan-500/25 border-cyan-400/60 text-cyan-200"
                : "bg-slate-950/80 border-slate-700 text-slate-400"
            }`}
          >
            <Shield className="w-3 h-3" /> 包络 {safeBufferM}m
          </button>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 px-2 py-0.5 rounded bg-slate-950/90 backdrop-blur border border-slate-700/80 text-[10px] font-mono text-slate-200">
          {(basemap === "hk_imagery" || basemap === "hk_landsd") && (
            <span className="text-emerald-300 hidden md:inline" title="Map & Aerial Photograph from Lands Department, HKSAR">
              © HK LandsD
            </span>
          )}
          <span className="text-sky-400 truncate max-w-[160px] hidden xl:inline" title={activeRealityModel}>
            {activeRealityModel}
          </span>
          <span>
            UAV {currentPose.lat.toFixed(5)}°N, {currentPose.lng.toFixed(5)}°E ·{" "}
            {currentPose.altM.toFixed(1)}m
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
            <Camera className="w-3 h-3" /> 拖拽/滚轮
          </span>
        </div>
      </div>

      {/* FPV Reticle Overlay */}
      {cameraMode === "fpv" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
          <div className="relative w-52 h-32 border border-sky-400/70 rounded-sm bg-sky-950/10">
            <Maximize2 className="w-3.5 h-3.5 text-sky-300 absolute -top-2 -left-2" />
            <div className="absolute top-1 left-2 text-[10px] font-mono text-sky-300">
              CESIUM FPV · DJI PAYLOAD LOCKED
            </div>
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-5 h-0.5 bg-emerald-400/90" />
              <div className="w-0.5 h-5 bg-emerald-400/90 -ml-2.75" />
            </div>
          </div>
        </div>
      )}

      {/* 3D Tiles URL Loader Modal */}
      {tilesModalOpen && (
        <div className="absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-lg bg-[#0E1B2A] border border-slate-700 text-slate-100 shadow-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold">加载 Cesium 3D Tiles 实景三维模型</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  支持香港 CSDI 地政总署开放 3D Mesh、大疆智图 (DJI Terra) / ContextCapture 导出的{" "}
                  <code className="text-sky-300">tileset.json</code>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTilesModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] text-slate-300 block">tileset.json 服务地址 (HTTPS)</label>
              <input
                type="url"
                value={tilesUrlInput}
                onChange={e => setTilesUrlInput(e.target.value)}
                placeholder="https://data.map.gov.hk/.../tileset.json 或大疆智图内网地址"
                className="w-full px-3 py-2 rounded bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Official Hong Kong CSDI / Open3Dhk 3D Tiles Quick-Fill */}
            <div className="p-2.5 rounded bg-emerald-950/40 border border-emerald-500/40 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-emerald-300">
                  香港政府 CSDI 全港实景 3D Tiles 一键拼接
                </span>
                <a
                  href="https://portal.csdi.gov.hk/csdi-webpage/apidoc/3d-visualisation-map-api"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[10px] text-sky-300 underline hover:text-sky-200"
                >
                  免费申请 CSDI Key ↗
                </a>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={csdiApiKeyInput}
                  onChange={e => setCsdiApiKeyInput(e.target.value)}
                  placeholder="填入地政总署 3D API Subscription Key"
                  className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-[11px] font-mono text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    const keyPart = csdiApiKeyInput.trim() || "YOUR_SUBSCRIPTION_KEY";
                    setTilesUrlInput(
                      `https://data.map.gov.hk/api/3d-data/meshmodel/WGS84/tileset.json?key=${encodeURIComponent(keyPart)}`
                    );
                  }}
                  className="px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-medium shrink-0"
                >
                  填入全港 Mesh
                </button>
              </div>
              <p className="text-[10px] text-slate-400">
                地政总署开放的全港倾斜摄影实景模型为标准 WGS84 Cesium 3D Tiles，免费支持商业及非商业使用（5GB/s 共享带宽）。
              </p>
            </div>

            <div className="text-[11px] text-slate-400 bg-slate-900/70 rounded p-2.5 border border-slate-800 space-y-1">
              <div className="font-medium text-slate-300">其他实景三维模型接入参考：</div>
              <div>
                • 大疆智图 DJI Terra：三维重建 → 导出 <span className="font-mono text-sky-300">B3DM / 3D Tiles</span> → 启动静态服务填入 <span className="font-mono text-sky-300">tileset.json</span>
              </div>
              <div>
                • 本地单幅边坡网格：直接点击右上角「导入 GLB」加载标准 glTF 2.0 模型，无需搭建文件服务器
              </div>
            </div>

            {tilesStatus && (
              <div className="text-xs px-2.5 py-2 rounded bg-slate-900 border border-sky-500/40 text-sky-200">
                {tilesStatus}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTilesModalOpen(false)}
                className="px-3 py-1.5 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                取消
              </button>
              <button
                type="button"
                disabled={tilesLoading || !tilesUrlInput.trim()}
                onClick={() => handleLoad3DTiles()}
                className="px-3.5 py-1.5 rounded text-xs font-medium bg-[#D96B27] hover:bg-[#c35d1e] disabled:opacity-50 text-white"
              >
                {tilesLoading ? "加载中..." : "加载并飞至模型"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
