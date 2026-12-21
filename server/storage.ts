// Unified storage adapter for Recon AI:
// 1. AWS S3 native mode (when AWS_S3_BUCKET is set — supports EC2 IAM Role or explicit keys, plus S3-compatible MinIO/OSS)
// 2. Manus Forge presigned mode (when MANUS_API_URL & MANUS_API_KEY are set)
// 3. Local persistent volume mode (fallback to LOCAL_STORAGE_DIR, ideal for single-node Docker deployments)

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ENV } from "./_core/env";

export type StorageBackendMode = "aws_s3" | "manus_forge" | "local_disk";

let _s3Client: S3Client | null = null;

export function getStorageBackendMode(): StorageBackendMode {
  if (process.env.AWS_S3_BUCKET?.trim()) return "aws_s3";
  if (ENV.forgeApiUrl && ENV.forgeApiKey) return "manus_forge";
  return "local_disk";
}

export function getLocalStorageRoot(): string {
  return path.resolve(process.env.LOCAL_STORAGE_DIR || path.join(process.cwd(), "data", "storage"));
}

export function getSeedStorageRoot(): string {
  return path.resolve(process.cwd(), "server", "seed-storage");
}

export function getAwsS3Client(): { client: S3Client; bucket: string; prefix: string } {
  const bucket = process.env.AWS_S3_BUCKET?.trim();
  if (!bucket) throw new Error("AWS_S3_BUCKET is not set");
  if (!_s3Client) {
    const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "ap-east-1";
    const endpoint = process.env.AWS_S3_ENDPOINT?.trim() || undefined;
    const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

    _s3Client = new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}), // Omit credentials to automatically use AWS EC2/ECS IAM Role!
    });
  }
  const prefix = (process.env.AWS_S3_PREFIX || "reconai/").replace(/^\/+/, "");
  return { client: _s3Client, bucket, prefix };
}

function getForgeConfig() {
  const forgeUrl = ENV.forgeApiUrl;
  const forgeKey = ENV.forgeApiKey;
  if (!forgeUrl || !forgeKey) {
    throw new Error("Storage config missing: set AWS_S3_BUCKET or MANUS_API_URL/MANUS_API_KEY");
  }
  return { forgeUrl: forgeUrl.replace(/\/+$/, ""), forgeKey };
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function ensureSpacePrefix(relKey: string, prefix: "public/" | "private/"): string {
  const normalized = normalizeKey(relKey);
  if (normalized.startsWith(prefix)) return normalized;
  if (normalized.startsWith("public/") || normalized.startsWith("private/")) {
    throw new Error(`Storage key "${normalized}" conflicts with target space "${prefix}"`);
  }
  return `${prefix}${normalized}`;
}

function appendHashSuffix(relKey: string): string {
  const hash = crypto.randomUUID().replace(/-/g, "").slice(0, 8);
  const lastDot = relKey.lastIndexOf(".");
  if (lastDot === -1) return `${relKey}_${hash}`;
  return `${relKey.slice(0, lastDot)}_${hash}${relKey.slice(lastDot)}`;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream",
): Promise<{ key: string; url: string }> {
  const key = appendHashSuffix(normalizeKey(relKey));
  const mode = getStorageBackendMode();
  const bodyBuf =
    typeof data === "string"
      ? Buffer.from(data, "utf-8")
      : Buffer.isBuffer(data)
        ? data
        : Buffer.from(data);

  if (mode === "aws_s3") {
    const { client, bucket, prefix } = getAwsS3Client();
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: `${prefix}${key}`,
        Body: bodyBuf,
        ContentType: contentType,
      }),
    );
    return { key, url: `/storage/${key}` };
  }

  if (mode === "local_disk") {
    const absPath = path.join(getLocalStorageRoot(), key);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, bodyBuf);
    return { key, url: `/storage/${key}` };
  }

  // Manus Forge presigned PUT
  const { forgeUrl, forgeKey } = getForgeConfig();
  const presignUrl = new URL("v1/storage/presign/put", forgeUrl + "/");
  presignUrl.searchParams.set("path", key);

  const presignResp = await fetch(presignUrl, {
    headers: { Authorization: `Bearer ${forgeKey}` },
  });
  if (!presignResp.ok) {
    const msg = await presignResp.text().catch(() => presignResp.statusText);
    throw new Error(`Storage presign failed (${presignResp.status}): ${msg}`);
  }
  const { url: s3Url } = (await presignResp.json()) as { url: string };
  if (!s3Url) throw new Error("Forge returned empty presign URL");

  const uploadResp = await fetch(s3Url, {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body: new Blob([new Uint8Array(bodyBuf)], { type: contentType }),
  });
  if (!uploadResp.ok) {
    throw new Error(`Storage upload to S3 failed (${uploadResp.status})`);
  }
  return { key, url: `/manus-storage/${key}` };
}

export async function storagePutPublic(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream",
): Promise<{ key: string; url: string }> {
  return storagePut(ensureSpacePrefix(relKey, "public/"), data, contentType);
}

export async function storagePutPrivate(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream",
): Promise<{ key: string }> {
  const { key } = await storagePut(ensureSpacePrefix(relKey, "private/"), data, contentType);
  return { key };
}

export async function storageGet(relKey: string): Promise<{ key: string; url: string }> {
  const key = normalizeKey(relKey);
  const prefix = getStorageBackendMode() === "manus_forge" ? "/manus-storage/" : "/storage/";
  return { key, url: `${prefix}${key}` };
}

export async function storageGetSignedUrl(
  relKey: string,
  expiresSeconds = 600,
): Promise<string> {
  const key = normalizeKey(relKey);
  const clamped = Math.min(3600, Math.max(60, Math.floor(expiresSeconds)));
  const mode = getStorageBackendMode();

  if (mode === "aws_s3") {
    const { client, bucket, prefix } = getAwsS3Client();
    const cmd = new GetObjectCommand({ Bucket: bucket, Key: `${prefix}${key}` });
    return getSignedUrl(client, cmd, { expiresIn: clamped });
  }

  if (mode === "local_disk") {
    return `/storage/${key}`;
  }

  const { forgeUrl, forgeKey } = getForgeConfig();
  const getUrl = new URL("v1/storage/presign/get", forgeUrl + "/");
  getUrl.searchParams.set("path", key);
  getUrl.searchParams.set("expires", String(clamped));

  const resp = await fetch(getUrl, {
    headers: { Authorization: `Bearer ${forgeKey}` },
  });
  if (!resp.ok) {
    const msg = await resp.text().catch(() => resp.statusText);
    throw new Error(`Storage signed URL failed (${resp.status}): ${msg}`);
  }
  const { url } = (await resp.json()) as { url: string };
  if (!url) throw new Error("Storage did not return a download URL");
  return url;
}

export async function storageCreatePresignedPutUrl(
  relKey: string,
  contentType = "image/jpeg",
  expiresSeconds = 600
): Promise<{
  key: string;
  uploadUrl: string | null;
  publicUrl: string;
  mode: StorageBackendMode;
  expiresSeconds: number;
}> {
  const key = appendHashSuffix(ensureSpacePrefix(relKey, "public/"));
  const clamped = Math.min(3600, Math.max(60, Math.floor(expiresSeconds)));
  const mode = getStorageBackendMode();

  if (mode === "aws_s3") {
    const { client, bucket, prefix } = getAwsS3Client();
    const cmd = new PutObjectCommand({
      Bucket: bucket,
      Key: `${prefix}${key}`,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: clamped });
    return {
      key,
      uploadUrl,
      publicUrl: `/storage/${key}`,
      mode,
      expiresSeconds: clamped,
    };
  }

  if (mode === "manus_forge") {
    const { forgeUrl, forgeKey } = getForgeConfig();
    const presignUrl = new URL("v1/storage/presign/put", forgeUrl + "/");
    presignUrl.searchParams.set("path", key);
    const presignResp = await fetch(presignUrl, {
      headers: { Authorization: `Bearer ${forgeKey}` },
    });
    if (presignResp.ok) {
      const { url } = (await presignResp.json()) as { url: string };
      return {
        key,
        uploadUrl: url || null,
        publicUrl: `/manus-storage/${key}`,
        mode,
        expiresSeconds: clamped,
      };
    }
  }

  // Local disk fallback: client uses standard backend upload mutation
  return {
    key,
    uploadUrl: null,
    publicUrl: `/storage/${key}`,
    mode,
    expiresSeconds: clamped,
  };
}
