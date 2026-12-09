/**
 * Real NodeODM / WebODM HTTP API connector for Tier-2 Engineering High-Precision 3D Reconstruction.
 * When NODEODM_URL is configured (e.g. http://nodeodm:3000 in docker-compose.aws.yml --profile high-precision),
 * submits real drone photos + RTK POS options and polls completion.
 */

export interface NodeOdmHealth {
  configured: boolean;
  reachable: boolean;
  endpoint: string | null;
  version?: string;
  taskQueueCount?: number;
  maxImages?: number;
  note: string;
}

export async function checkNodeOdmHealth(): Promise<NodeOdmHealth> {
  const baseUrl = process.env.NODEODM_URL?.trim().replace(/\/$/, "");
  if (!baseUrl) {
    return {
      configured: false,
      reachable: false,
      endpoint: null,
      note: "未配置 NODEODM_URL（当前默认使用内置 3–5 秒快速 SfM 引擎；部署时可通过 --profile high-precision 启用 WebODM/NodeODM GPU 节点）。",
    };
  }

  try {
    const resp = await fetch(`${baseUrl}/info`, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) {
      return {
        configured: true,
        reachable: false,
        endpoint: baseUrl,
        note: `NodeODM 返回 HTTP ${resp.status}`,
      };
    }
    const info = (await resp.json()) as {
      version?: string;
      taskQueueCount?: number;
      maxImages?: number;
    };
    return {
      configured: true,
      reachable: true,
      endpoint: baseUrl,
      version: info.version,
      taskQueueCount: info.taskQueueCount,
      maxImages: info.maxImages,
      note: `NodeODM ${info.version || ""} 在线，可提交 RTK 高精度实景三维重建任务。`,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      endpoint: baseUrl,
      note: `无法连接 NodeODM (${err instanceof Error ? err.message : String(err)})`,
    };
  }
}

export async function submitNodeOdmTask(params: {
  jobCode: string;
  photoBuffers: Array<{ fileName: string; buffer: Buffer }>;
  useRtkPos?: boolean;
}): Promise<{ uuid: string; endpoint: string }> {
  const baseUrl = process.env.NODEODM_URL?.trim().replace(/\/$/, "");
  if (!baseUrl) {
    throw new Error("NODEODM_URL is not configured. Enable NodeODM high-precision profile or use builtin_fast_sfm.");
  }

  const options = [
    { name: "mesh-octree-depth", value: 11 },
    { name: "mesh-size", value: 200000 },
    { name: "gltf", value: true },
    { name: "pc-las", value: true },
    { name: "dsm", value: true },
    { name: "orthophoto-resolution", value: 1.5 },
  ];
  if (params.useRtkPos) {
    options.push({ name: "use-exif", value: true });
  }

  const initResp = await fetch(`${baseUrl}/task/new/init`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: params.jobCode, options }),
  });
  if (!initResp.ok) throw new Error(`NodeODM init failed (${initResp.status})`);
  const { uuid } = (await initResp.json()) as { uuid: string };

  for (const photo of params.photoBuffers) {
    const form = new FormData();
    form.append(
      "images",
      new Blob([new Uint8Array(photo.buffer)], { type: "image/jpeg" }),
      photo.fileName
    );
    const up = await fetch(`${baseUrl}/task/new/upload/${uuid}`, {
      method: "POST",
      body: form,
    });
    if (!up.ok) throw new Error(`NodeODM upload failed for ${photo.fileName} (${up.status})`);
  }

  const commitResp = await fetch(`${baseUrl}/task/new/commit/${uuid}`, { method: "POST" });
  if (!commitResp.ok) throw new Error(`NodeODM commit failed (${commitResp.status})`);

  return { uuid, endpoint: baseUrl };
}
