#import "brochure_template.typ": render-brochure

#render-brochure((
  meta_title: "Recon AI — Hong Kong Intelligent Slope Drainage Inspection Platform Brochure (English)",
  lang: "en",
  fonts: ("Noto Sans", "Noto Sans CJK HK"),
  header_sub: "Intelligent Slope Drainage Inspection & Maintenance Platform",
  footer_left: "Recon AI · Built for DJI Enterprise Drones & Hong Kong GEO Geoguide 5 Routine Maintenance Inspection",

  // Page 1 Cover
  cover_edition_badge: "ENGLISH EDITION · PRODUCT BROCHURE",
  cover_eyebrow: "HONG KONG INTELLIGENT SLOPE DRAINAGE INSPECTION PLATFORM",
  cover_title: "Automated 3D Drone Intelligence\nfor Slope Drainage Safety",
  cover_subtitle: "Purpose-built for Hong Kong's 60,000+ registered man-made slopes. Unifying zero-model rapid 3D photogrammetry, CesiumJS terrain-following auto-flight, two-stage vision AI screening, and Geoguide 5 Appendix B compliance in one auditable platform.",
  cover_hero_tag: "CesiumJS 3D Auto-Flight & DJI Control Center (/flight-control)",
  cover_hero_cap: "Live Production UI: CesiumJS 3D globe, real .las/.ply point-cloud drainage segmentation, 34 normal-offset waypoints & HK LandsD basemaps.",
  cover_sub1_tag: "RGE Review Workbench (/review)",
  cover_sub1_cap: "Annotated photo + 3D slope pin + Sec 3.1.5 alert.",
  cover_sub2_tag: "Zero-Model Rapid 3D Studio (/modeling)",
  cover_sub2_cap: "Oblique planner + live OGC 3D Tiles 1.1 publishing.",
  cover_pillars: (
    (tag: "ZERO-MODEL 3D", title: "Rapid 3D Publishing", desc: "Auto-planned oblique flights reconstructed into OGC 3D Tiles 1.1 in seconds."),
    (tag: "CESIUMJS PILOT", title: "3D Auto-Flight Control", desc: "Point-cloud drainage segmentation to normal-offset DJI WPML .kmz paths."),
    (tag: "DUAL-STAGE AI", title: "YOLO11 → VLM Engine", desc: "Fast localization + VLM verification with strict Not Observable honesty."),
    (tag: "GEOGUIDE 5", title: "Appendix B Workflow", desc: "RGE review workbench, Sec 3.1.5 escalation, PDPO privacy & audit trail."),
  ),
  cover_footer_left: "DJI Enterprise Ecosystem · HK LandsD Official Basemaps · SatRef-RTK Ready",
  cover_footer_right: "PRODUCT BROCHURE · 2026",

  // Page 2 Overview
  p2_tag: "01 · PLATFORM OVERVIEW",
  p2_title: "Solving Steep-Slope Maintenance with an End-to-End Digital Loop",
  p2_lead: "Hong Kong's steep urban terrain and intense rainstorms make surface drainage health critical to landslide prevention. Recon AI pairs DJI Enterprise drones with 3D spatial intelligence to transform hazardous manual checks into a standardized, repeatable, and auditable engineering workflow.",
  p2_kpis: (
    (value: "60,000+", label: "HK Registered Slopes", sub: "Native CEDD register IDs & HK80 / WGS84 coordinates", accent: "#081224"),
    (value: "5 + 1", label: "Visible Defect Scope", sub: "5 drainage defect classes + honest Not Observable flag", accent: "#0382F9"),
    (value: "3 – 5 s", label: "Rapid 3D Publishing", sub: "Server-side .glb mesh & OGC 3D Tiles 1.1 generation", accent: "#0284C7"),
    (value: "100%", label: "Geoguide 5 Audit Trail", sub: "Immutable review actions, timestamps & Sec 3.1.5 logs", accent: "#0EA5E9"),
  ),
  p2_dash_tag: "Hong Kong Slope Drainage Portfolio Dashboard (/)",
  p2_dash_caption: "Live Platform Screenshot: Real-time CEDD slope map (HK80/WGS84), 5-class drainage defect & Not Observable analytics, mission history, and immutable compliance audit log.",
  p2_pain_heading: "Four Critical Field Inspection Bottlenecks",
  p2_pains: (
    (title: "Working-at-Height Risk", body: "Accessing steep cut-slopes and high retaining walls requires scaffolding or rope access, inflating safety risk and cost."),
    (title: "Drainage Blind Spots", body: "Crest channels, stepped chutes, and high weepholes are obscured from ground level, causing early blockages to go unseen."),
    (title: "Post-Storm Surge", body: "Black rainstorms and typhoons require rapid screening across hundreds of slopes within hours — exceeding manual capacity."),
    (title: "Fragmented Evidence", body: "Paper Appendix B forms and unlinked photos lack 3D spatial anchors, preventing reliable year-over-year trend comparison."),
  ),
  p2_photo_caption: "Real terraced Hong Kong concrete cut-slope imagery — bundled as reference assets inside Recon AI.",
  p2_loop_heading: "Recon AI Six-Stage Closed-Loop Workflow",
  p2_steps: (
    (num: "01", color: "#081224", title: "Zero-Model Rapid 3D Modeling", desc: "Auto-plan oblique flights from CEDD geometry; reconstruct & publish OGC 3D Tiles 1.1."),
    (num: "02", color: "#0284C7", title: "3D Drainage Vector Extraction", desc: "Segment .las/.ply point clouds or reality meshes into 6 drainage component classes."),
    (num: "03", color: "#0382F9", title: "Normal-Offset Auto-Flight", desc: "Generate collision-safe WPML .kmz missions for DJI Pilot 2, Field Pilot PWA & MSDK v5."),
    (num: "04", color: "#2563EB", title: "Two-Stage Vision AI Screening", desc: "Stage-1 YOLO11/YOLOE fast localization chained with Stage-2 constrained VLM verification."),
    (num: "05", color: "#0F766E", title: "RGE Human-in-the-Loop Review", desc: "Verify defects in 3D context, flag Not Observable, and export YOLO11/COCO datasets."),
    (num: "06", color: "#1D4ED8", title: "Geoguide 5 Reporting & Trends", desc: "Compile Appendix B drafts, trigger Sec 3.1.5 escalations, and track multi-visit changes."),
  ),

  // Page 3 3D & Flight
  p3_tag: "02 · 3D MODELING & DJI FLIGHT CONTROL",
  p3_title: "From Zero-Model First Visit to CesiumJS 3D Auto-Flight",
  p3_lead: "Most first-time slope inspections lack an existing 3D reality mesh. Recon AI bridges this gap with an integrated 'First-Flight Oblique Planning → Server-Side Photogrammetry → CesiumJS 3D Auto-Flight' pipeline.",
  p3_img1_tag: "RAPID 3D STUDIO",
  p3_img1_cap: "Zero-model oblique planner + OGC 3D Tiles 1.1",
  p3_img2_tag: "CESIUMJS 3D PILOT",
  p3_img2_cap: "Point-cloud vectors, 34 waypoints & HK LandsD",
  p3_img3_tag: "FIELD PILOT PWA (/field-pilot)",
  p3_img3_cap: "Full-screen touch cockpit for iPad & DJI RC Plus",
  p3_cards: (
    (
      badge: "RAPID 3D PHOTOGRAMMETRY",
      title: "Zero-Model Oblique Planning & 3D Tiles",
      accent: "#0382F9",
      bullets: (
        "Generates Smart Oblique 5-Direction, Facade Offset, or Emergency Orbit flights from basic slope height/angle register records as standard DJI WPML .kmz.",
        "Built-in OpenCV ORB+RANSAC SfM engine with 1024×1024 photo-atlas baking publishes binary glTF 2.0 (.glb), OGC 3D Tiles 1.1 tileset.json, and dense .ply.",
        "One-click binding automatically loads the new 3D Tileset inside CesiumJS Flight Control and triggers drainage vectorization."
      )
    ),
    (
      badge: "3D VECTOR & NORMAL-OFFSET",
      title: "Point-Cloud Segmentation & Offset Paths",
      accent: "#0284C7",
      bullets: (
        "Ingests real ASPRS .las/.ply point clouds from DJI Zenmuse L2/L1, running server-side elevation & surface-normal segmentation into GeoJSON and 3D KML.",
        "Identifies 6 drainage component types: crest channels, mid-berm U-channels, stepped chutes, toe channels, catchpit grates, and retaining wall weepholes.",
        "Computes collision-free normal-offset waypoints, exact gimbal pitch/yaw, and target ground sampling distance (GSD ≈ 0.25 cm/px)."
      )
    ),
    (
      badge: "HK LANDSD & DUAL RTK",
      title: "HK Official Basemaps & Dual-Region RTK",
      accent: "#081224",
      bullets: (
        "Live 5-basemap switcher: HK LandsD Official Aerial, LandsD Electronic Vector, Esri World Imagery, Dark Terrain, and OSM, plus a CSDI 3D Tiles wizard.",
        "Dual centimeter-level RTK presets: free HK LandsD SatRef-RTK (VRS32G, HK80 datum) for Hong Kong, and Qianxun FindCM for Greater Bay Area / Mainland.",
        "Integrates DJI Cloud API MQTT telemetry, WebRTC/RTSP live video HUD with OSD overlays, and one-tap Return-to-Home failsafes."
      )
    ),
    (
      badge: "MULTI-TERMINAL FIELD PILOT",
      title: "Portal, Standalone PWA & Android MSDK v5",
      accent: "#0EA5E9",
      bullets: (
        "Dedicated full-screen touch interface at /field-pilot (installable PWA) engineered for high-glare outdoor operation on iPad and DJI RC Plus.",
        "Includes native Android Kotlin source (mobile-pilot-app) wired to DJI Mobile SDK v5: WaypointMissionManager, NTRIP RTK client, and live video feed.",
        "Field pilots execute mission verification, RTK lock, autonomous capture, and cloud upload without desktop GIS tooling."
      )
    ),
  ),
  p3_spec_title: "Core Spatial & Flight Engineering Specifications",
  p3_specs: (
    (k: "Supported DJI Enterprise Fleet", v: "Matrice 350/300 RTK (Zenmuse H30T / P1 / L2), Matrice 4E / 4T, Mavic 3 Enterprise, DJI Dock 2 / Dock 3."),
    (k: "Open Geospatial & Flight Formats", v: "DJI WPML 1.0.2 (.kmz), OGC 3D Tiles 1.1, glTF 2.0 (.glb), ASPRS .las / .ply, GeoJSON, Google Earth 3D KML."),
    (k: "Positioning & Imaging Precision", v: "RTK horizontal ±1–2 cm; oblique overlap 80% / 70%; close-range concrete drainage channel GSD 0.25–0.30 cm/px."),
  ),

  // Page 4 Vision AI
  p4_tag: "03 · TWO-STAGE VISION AI ENGINE",
  p4_title: "YOLO11/YOLOE + Constrained VLM: High Recall Meets Auditable Evidence",
  p4_lead: "Rather than relying on a single opaque model, Recon AI chains a lightweight Stage-1 detector with a Geoguide 5-constrained Stage-2 Vision-Language Model — suppressing false positives while generating engineering-grade evidence for every defect.",
  p4_pipeline: (
    (stage: "STEP 01 · INPUT", title: "Drone Capture", desc: "High-res inspection imagery + RTK GPS + 3D component context", bg: "#F4F8FC", border: "#D8E4F2", accent: "#081224"),
    (stage: "STEP 02 · STAGE-1", title: "YOLOE-11s / YOLO11", desc: "Millisecond proposal scan balancing zero-shot recall & custom weights", bg: "#EBF5FF", border: "#BFDBFE", accent: "#0382F9"),
    (stage: "STEP 03 · STAGE-2", title: "Constrained VLM", desc: "Verifies proposals, filters shadows/leaves & writes Geoguide 5 evidence", bg: "#ECFEFF", border: "#BAE6FD", accent: "#0284C7"),
    (stage: "STEP 04 · FLYWHEEL", title: "RGE Data Flywheel", desc: "Reviewed boxes export directly to YOLO11 (.zip) & MS COCO (.json)", bg: "#EFF6FF", border: "#C7D2FE", accent: "#0EA5E9"),
  ),
  p4_gallery_title: "Real Hong Kong Concrete Slope Drainage 5-Class Defect Screening Catalog (MVP v1.5 Scope)",
  p4_defects: (
    (img: "assets_opt/siltation_channel_19691d46.jpg", code: "CLASS 01", color: "#B85D19", name: "Siltation", desc: "Sediment and mud buildup narrowing U-channel flow capacity."),
    (img: "assets_opt/hk_uchannel_veg_91a147aa.jpg", code: "CLASS 02", color: "#1B7F5C", name: "Vegetation", desc: "Weeds, vines, or roots encroaching into channels or chutes."),
    (img: "assets_opt/debris_catchpit_aa445e3e.jpg", code: "CLASS 03", color: "#6C4AB6", name: "Debris", desc: "Fallen leaves, branches, or rubble obstructing catchpit grates."),
    (img: "assets_opt/channel_crack_8df7c3fc.jpg", code: "CLASS 04", color: "#C0392B", name: "Cracking", desc: "Concrete lining fractures, joint separation, or spalling."),
    (img: "assets_opt/weephole_stain_d42815d2.jpg", code: "CLASS 05", color: "#0D7A7A", name: "Weephole", desc: "Blocked retaining wall weepholes, calcified crust, or seepage."),
  ),
  p4_bench_caption: "Live Hong Kong drainage benchmark: orange dashed boxes = Stage-1 Ultralytics YOLOE-11s zero-shot proposals; emerald solid boxes = Stage-2 VLM verified defects & Sec 3.1.5 flags.",
  p4_side_cards: (
    (color: "#0382F9", title: "Why Two-Stage Cascading Works", body: "Live benchmarks prove pure zero-shot detectors misclassify wet silt or miss occluded grates under harsh slope shadows. Stage-2 VLM recovers missed defects, strips architectural false positives, and accurately flags Sec 3.1.5 cracks."),
    (color: "#081224", title: "Strict 'Not Observable' Honesty", body: "When dense foliage or deep shadow obscures a weephole or channel invert, Recon AI explicitly outputs 'Not Observable (Manual Check Required)' — never fabricating a clear-drainage assumption."),
    (color: "#0F766E", title: "Self-Improving Dataset Flywheel", body: "Every RGE confirmation or correction is persisted as gold training ground truth and exported in one click to Ultralytics YOLO11 (.zip) or MS COCO 1.0 (.json) for continuous site-specific fine-tuning."),
  ),

  // Page 5 RGE Review & Compliance
  p5_tag: "04 · RGE WORKBENCH & GOVERNANCE",
  p5_title: "Human-in-the-Loop Review, Longitudinal Trends & Geoguide 5 Governance",
  p5_lead: "Designed strictly as an engineering decision-support platform for Registered Geotechnical Engineers (RGEs) and maintenance contractors, pairing visual evidence with 3D slope context and immutable audit logs.",
  p5_img1_tag: "RGE REVIEW WORKBENCH",
  p5_img1_cap: "Annotated photo + 3D slope pin + one-click Sec 3.1.5 escalation",
  p5_img2_tag: "GEOGUIDE 5 APPENDIX B COMPILER (/reports)",
  p5_img2_cap: "Auto-compiled Appendix B drainage checklist with PDF / CSV / JSON export",
  p5_table_title: "Traditional Manual Inspection vs. Recon AI Digital Workflow",
  p5_th1: "Dimension",
  p5_th2: "Traditional Manual RMI",
  p5_th3: "Recon AI Closed-Loop Platform",
  p5_rows: (
    (dim: "Safety & Access", trad: "Requires steep-slope climbing, scaffolding, or rope access with high safety exposure.", recon: "Autonomous terrain-following drone capture from safe launch zones; drastically cuts height risk."),
    (dim: "First-Visit 3D", trad: "Requires separate survey crews and days-to-weeks of desktop photogrammetry.", recon: "Auto-planned first flight with server-side 3D Tiles 1.1 publishing in seconds."),
    (dim: "Defect Screening", trad: "Manual photo sorting prone to fatigue, inconsistency, and unquantified misses.", recon: "Two-stage YOLO11 → VLM pre-screening ranks high-risk findings for rapid RGE sign-off."),
    (dim: "Appendix B Delivery", trad: "Manual form filling and photo pasting with weak spatial traceability.", recon: "Auto-compiled Geoguide 5 Appendix B drafts linked to 3D component coordinates & audit trails."),
    (dim: "Longitudinal Trends", trad: "Isolated visit archives make seasonal recurrence and deterioration hard to measure.", recon: "Repeatable 3D waypoints enable pixel-aligned multi-visit comparison across wet/dry seasons."),
  ),
  p5_gov_title: "Built-In Regulatory & Geotechnical Engineering Safeguards",
  p5_gov_items: (
    (k: "Non-Replacement of RGE:", v: "Strictly positioned as an external visible-defect screening & drafting aid; never replaces RGE statutory engineering judgment."),
    (k: "Section 3.1.5 Escalation:", v: "Structural cracks, active seepage, or severe blockages trigger prominent escalation workflows for qualified on-site inspection."),
    (k: "PDPO Privacy-by-Design:", v: "Supports bounded capture corridors and automated masking of residential windows, license plates, and bystanders."),
    (k: "Immutable Audit Trail:", v: "Logs operator identity, timestamps, model versions, review edits, and Appendix B exports across the full lifecycle."),
  ),

  // Page 6 DJI Formats & AWS Cloud
  p6_tag: "05 · DEPLOYMENT & DELIVERY FORMATS",
  p6_title: "Four DJI Delivery Formats & Turnkey AWS Production Deployment",
  p6_lead: "Engineered to scale smoothly across government works departments, geotechnical consultancies, property managers, and civil contractors — from zero-retrofit cloud SaaS to fully unattended drone docks.",
  p6_img1_tag: "DJI WPML 1.0.2 Mission Library (/missions)",
  p6_img1_cap: "Built-in M350 / M4E / M4T / Dock 2 presets, GSD calculator, HK CAD gate & .kmz export.",
  p6_img2_tag: "Stage-1 YOLOE Engine & Open Datasets (/datasets)",
  p6_img2_cap: "Live Python CV status, one-click YOLO11/COCO dataset export & 8 open benchmark datasets.",
  p6_formats_title: "Four-Stage DJI Enterprise Delivery Roadmap",
  p6_formats: (
    (badge: "FORMAT 1 · LIVE", title: "Pure Cloud SaaS", color: "#0382F9", active: true, desc: "Zero hardware retrofit for M350 / M4E / M4T. Execute WPML missions via Pilot 2 and process 3D, AI & Appendix B in the cloud."),
    (badge: "FORMAT 2 · EDGE AI", title: "Onboard Real-Time AI", color: "#0284C7", active: false, desc: "Deploys TensorRT INT8 custom weights on DJI Manifold 3 for live in-flight blockage alerts and automated close-up recapture."),
    (badge: "FORMAT 3 · DOCK", title: "Unattended DJI Dock", color: "#081224", active: false, desc: "Integrates DJI Dock 2 / Dock 3 & FlightHub 2 for automated scheduled patrols and pre/post-typhoon screening on high-risk slopes."),
    (badge: "FORMAT 4 · MOBILE", title: "Vehicle-Mounted Dock", color: "#2563EB", active: false, desc: "Pairs mobile inspection vans with vehicle docks to inspect dispersed urban and private slopes across multiple districts."),
  ),
  p6_aws_title: "AWS Hong Kong (ap-east-1) Docker Production Stack & Data Sovereignty",
  p6_aws_cols: (
    (h: "Containerized Full Stack", b: "Turnkey docker-compose.aws.yml orchestrating Node 22 Web/API, Python FastAPI CV & SfM microservice (YOLOE-11s), MediaMTX WebRTC streaming, and Caddy auto-HTTPS."),
    (h: "Native AWS Cloud Services", b: "Direct integration with Amazon S3 (IAM Role keyless auth), Amazon RDS MySQL 8.0, and AWS Hong Kong (ap-east-1) residency for strict government & enterprise data sovereignty."),
    (h: "Flexible Private Deployment", b: "Supports custom OpenAI/Gemini-compatible LLM keys and air-gapped VPC deployment with complete deployment runbooks — production-ready in under 30 minutes."),
  ),
  p6_cta_badge: "LAUNCH YOUR HONG KONG SLOPE PILOT",
  p6_cta_body: "Schedule a live platform walkthrough or complimentary pilot assessment. Share 1–3 target CEDD slope IDs and sample drone captures — our team will deliver a live 3D Tileset, two-stage AI screening report, and Geoguide 5 Appendix B draft.",
  p6_targets: "Target Organizations: HK Works Departments (CEDD / GEO / HyD / ArchSD) · RGE Consultancies · Estate & Property Managers · Civil Contractors",
  p6_contact_title: "Platform & Technical Details",
  p6_contact_lines: (
    "Repository: github.com/molinuszhou/reconAI",
    "Release: Recon AI MVP v1.5 (AWS Docker Ready)",
    "Cloud Region: AWS Hong Kong (ap-east-1) / VPC",
    "Compliance: GEO Geoguide 5 · HK PDPO · OGC 3D Tiles"
  ),
))
