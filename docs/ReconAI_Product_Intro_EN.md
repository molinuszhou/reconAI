# Recon AI — Intelligent Slope Drainage Inspection & Maintenance Management Platform

> **Transforming Routine Man-Made Slope Drainage Inspections with 3D Reality Modeling, DJI Enterprise Drones, and Two-Stage Vision AI**

## Product Overview

**Recon AI** is an end-to-end intelligent drone inspection and asset management platform purposefully engineered for Hong Kong's registered man-made slopes. Built natively around the **DJI Enterprise** ecosystem and aligned with the Hong Kong Geotechnical Engineering Office (GEO) **Geoguide 5 (*Guide to Slope Maintenance*)** workflow, Recon AI empowers government departments, Registered Geotechnical Engineer (RGE) consultancies, maintenance contractors, and private owners to execute a complete digital loop: **Rapid 3D Modeling → Automated 3D Flight Planning → Field Flight Control → Two-Stage Vision AI Screening → Human-in-the-Loop RGE Review & Compliance Reporting**.

---

## The Challenge & Value Proposition

Hong Kong maintains over **60,000 registered man-made slopes**, many of which are steep cut slopes, retaining walls, or heavily vegetated hillsides. Conventional manual drainage inspections expose field personnel to elevated safety hazards, struggle with access and repeatability, and leave inspection photos disconnected from 3D slope geometry and historical maintenance records.

**Recon AI** bridges 3D spatial computing, automated UAV operations, and auditable Vision AI to deliver:
- **Safer, Faster Field Operations**: Replace hazardous manual climbing with terrain-following, surface-normal-offset drone missions;
- **Zero-Model First-Visit Readiness**: Automatically plan oblique mapping flights and reconstruct/publish 3D reality models on the server even when no pre-existing 3D model is available;
- **Strict Geoguide 5 Governance**: Strictly scopes AI screening to externally visible drainage defects, explicitly flags occluded or non-visible items as `Not Observable`, and supports—never replaces—qualified RGE engineering judgment.

---

## Six Core Capabilities

### 1. Hong Kong Slope Digital Asset Register (CEDD Register)
Centralizes slope registration numbers, districts, ownership (`Government` / `Private` / `Mixed`), Consequence-to-Life categories (`Cat 1–3`), drainage asset inventories (U-channels, stepped channels, catchpits, weepholes), Geoguide 5 inspection schedules, and Hong Kong Civil Aviation Department (CAD) airspace compliance notes.

### 2. First-Visit Rapid 3D Reality Modeling & Publishing (OGC 3D Tiles 1.1)
When inspecting a slope for the first time without an existing 3D model, Recon AI automatically generates photogrammetry flight routes—**5-Direction Cross-Grid Oblique**, **Slope-Facade Layered Oblique**, or **Rapid Perimeter Orbit**—directly from register geometry and exports standard **DJI WPML `.kmz`** missions. Once photos are uploaded, the server executes SfM feature matching, real-photo UV texture baking, and instant publishing of **OGC 3D Tiles 1.1 (`tileset.json` + `.glb` + `.ply`)** bound directly to the slope asset.

### 3. 3D Reality-Mesh Auto-Flight Planning & DJI Field Control (CesiumJS)
Powered by **CesiumJS**, the 3D control center offers multi-basemap switching (including **HK LandsD Aerial & Vector Maps**, Esri Satellite, and OSM), supports **HK CSDI 3D Tiles**, self-built 3D Tiles, and real **`.las / .ply` LiDAR/photogrammetry point-cloud segmentation**. It extracts 6 classes of drainage target vectors (**3D GeoJSON / KML** export), computes obstacle-safe surface-normal-offset flight routes, and operates across the Web portal, standalone fullscreen **`/field-pilot` PWA**, and native **Android DJI MSDK v5** source client—complete with **HK SatRef & Qianxun FindCM dual-region RTK presets** and **WebRTC live video HUD overlay**.

### 4. Two-Stage Vision AI Screening & Continuous Data Flywheel (YOLO11/YOLOE → VLM)
Strictly scoped to **5 externally visible drainage defect categories**: **Siltation**, **Vegetation Intrusion**, **Debris Accumulation**, **Channel Cracking**, and **Weephole Blockage**.
- **Stage 1 (Fast Neural Detection)**: Dedicated Python CV microservice supporting open-vocabulary **YOLOE-11s** and hot-swappable custom **YOLO11** weights for millisecond image and live video-frame detection plus blur/exposure QA;
- **Stage 2 (Constrained VLM Verification)**: Structured multimodal semantic verification producing bilingual evidence notes, reviewer cues, and explicit `Not Observable` flags;
- **Training Data Flywheel**: One-click export of verified findings and hard negatives into standard **YOLO11 (`.zip`)** and **MS COCO 1.0 (`.json`)** training datasets to continuously improve domain accuracy.

### 5. RGE Human-in-the-Loop Review & Longitudinal Comparison
Provides a dedicated review workbench displaying bounding-box overlays, 3D slope context pins, and maintenance access references. Engineers can confirm, reclassify, dismiss false positives, or trigger **Geoguide 5 Section 3.1.5** escalation alerts with immutable audit logs, while multi-inspection comparison tracks newly emerging, persistent, and cleared defects across rain seasons.

### 6. Geoguide 5 Appendix B Draft Reports & Flexible Cloud / On-Premises Deployment
Automatically compiles slope metadata, flight QA coverage, Appendix B drainage checklists, and verified photo evidence into exportable **PDF, CSV, and JSON draft reports** with explicit compliance disclaimers and PDPO privacy-masking indicators. Architected for seamless evolution across DJI's four delivery formats (Cloud, Onboard Edge, Unattended Dock 2/3, and Mobile Vehicle Dock) and packaged with a turnkey **AWS Docker Compose production stack** (native AWS S3, RDS/MySQL, MediaMTX WebRTC, and automatic HTTPS).
