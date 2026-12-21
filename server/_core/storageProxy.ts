import type { Express, Request, Response } from "express";
import fs from "fs";
import path from "path";
import { ENV } from "./env";
import {
  getLocalStorageRoot,
  getSeedStorageRoot,
  getStorageBackendMode,
  storageGetSignedUrl,
} from "../storage";

function isStorageGatewayKeyAllowed(rawKey: string, modeRaw: string | undefined): boolean {
  if (!rawKey) return false;
  let current = rawKey;
  for (let i = 0; i < 3; i++) {
    let decoded = current;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return false;
    }
    const cleaned = decoded.replace(/^\/+/, "");
    if (!cleaned || cleaned.includes("\\") || cleaned.includes("\0")) return false;
    const segs = cleaned.split("/");
    if (segs.some(seg => !seg || seg === "." || seg === "..")) return false;
    if (segs[0].toLowerCase() === "private") return false;
    if (decoded === current) break;
    current = decoded;
  }
  const normalized = current.replace(/^\/+/, "");
  const mode = (modeRaw ?? "").trim();
  if (mode === "" || mode === "legacy_all") return true;
  if (mode === "strict_public_only") return normalized.startsWith("public/");
  return false;
}

function tryServeLocalFile(rootDir: string, key: string, res: Response): boolean {
  const safePath = path.resolve(rootDir, key);
  if (!safePath.startsWith(path.resolve(rootDir) + path.sep)) return false;
  if (!fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) return false;
  res.set("Cache-Control", "public, max-age=86400");
  res.sendFile(safePath);
  return true;
}

async function serveStorageKey(_req: Request, res: Response, rawKey: string) {
  const key = rawKey.replace(/^\/+/, "");
  if (!key) {
    res.set("Cache-Control", "no-store");
    res.status(400).send("Missing storage key");
    return;
  }
  if (!isStorageGatewayKeyAllowed(key, process.env.MANUS_STORAGE_GATEWAY_MODE)) {
    res.set("Cache-Control", "no-store");
    res.status(404).send("Not Found");
    return;
  }

  const backend = getStorageBackendMode();

  // 1. Always allow bundled Hong Kong demo seed assets to load immediately on fresh deployments
  if (backend !== "manus_forge" && tryServeLocalFile(getSeedStorageRoot(), key, res)) {
    return;
  }

  // 2. Local persistent Docker volume mode
  if (backend === "local_disk") {
    if (tryServeLocalFile(getLocalStorageRoot(), key, res)) return;
    res.set("Cache-Control", "no-store");
    res.status(404).send("File not found");
    return;
  }

  // 3. Native AWS S3 mode (presigned redirect)
  if (backend === "aws_s3") {
    try {
      const signed = await storageGetSignedUrl(key, 600);
      res.set("Cache-Control", "no-store");
      res.redirect(307, signed);
    } catch (err) {
      console.error("[StorageProxy AWS S3] failed:", err);
      res.set("Cache-Control", "no-store");
      res.status(502).send("AWS S3 storage error");
    }
    return;
  }

  // 4. Manus Forge mode (default in Manus Sandbox / Managed Hosting)
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
    res.set("Cache-Control", "no-store");
    res.status(500).send("Storage proxy not configured");
    return;
  }

  try {
    const forgeUrl = new URL(
      "v1/storage/presign/get",
      ENV.forgeApiUrl.replace(/\/+$/, "") + "/",
    );
    forgeUrl.searchParams.set("path", key);

    const forgeResp = await fetch(forgeUrl, {
      headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
    });

    if (!forgeResp.ok) {
      const body = await forgeResp.text().catch(() => "");
      console.error(`[StorageProxy] forge error: ${forgeResp.status} ${body}`);
      res.set("Cache-Control", "no-store");
      res.status(502).send("Storage backend error");
      return;
    }

    const { url } = (await forgeResp.json()) as { url: string };
    if (!url) {
      res.set("Cache-Control", "no-store");
      res.status(502).send("Empty signed URL from backend");
      return;
    }

    res.set("Cache-Control", "no-store");
    res.redirect(307, url);
  } catch (err) {
    console.error("[StorageProxy] failed:", err);
    res.set("Cache-Control", "no-store");
    res.status(502).send("Storage proxy error");
  }
}

export function registerStorageProxy(app: Express) {
  // Clean brand-free public media route (e.g. /media/ReconAI_Product_Demo_2min.mp4)
  app.get("/media/*", (req, res) => {
    const rel = (req.params as Record<string, string>)[0] || "";
    void serveStorageKey(req, res, `public/${rel.replace(/^\/+/, "")}`);
  });

  // Clean brand-free storage route (e.g. /storage/public/...)
  app.get("/storage/*", (req, res) => {
    const key = (req.params as Record<string, string>)[0] || "";
    void serveStorageKey(req, res, key);
  });

  // Backwards-compatible alias for existing database rows & legacy links
  app.get("/manus-storage/*", (req, res) => {
    const key = (req.params as Record<string, string>)[0] || "";
    void serveStorageKey(req, res, key);
  });
}
