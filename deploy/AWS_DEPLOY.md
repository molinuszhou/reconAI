# Recon AI — AWS Docker 生产部署指南

本指南适用于将 **Recon AI**（Web 门户 + CesiumJS 三维飞控 + Python YOLOE/YOLO11 初检 + 服务端快速三维建模 + MediaMTX 实时图传 + 自动 HTTPS）一键部署到 **AWS（推荐 `ap-east-1` 香港区域，或 `ap-southeast-1` 新加坡区域）**。

---

## 一、部署前需要准备的账号与配置清单

| 类别 | 必需 / 可选 | 具体需要准备什么 |
| :--- | :---: | :--- |
| **1. AWS 账号** | **必需** | 开通 `ap-east-1`（香港，需在 AWS 控制台启用该区域）或 `ap-southeast-1`（新加坡）区域；创建 1 台 EC2 Ubuntu 22.04 实例 +（可选）1 个 S3 桶 +（可选）RDS MySQL 8.0 |
| **2. 域名与 DNS** | 强烈推荐 | 1 个二级域名（如 `reconai.yourcompany.com`），加一条 `A` 记录指向 EC2 弹性公网 IP（EIP）；Caddy 会自动申请免费 HTTPS 证书（PWA `/field-pilot` 与 WebRTC 图传均要求 HTTPS） |
| **3. 视觉大模型 API Key** | **必需**（启用 Stage-2 VLM） | 二选一：① **Google AI Studio** 申请 Gemini API Key（推荐 `gemini-2.5-flash`，多模态精度高且成本极低）；② **OpenAI** API Key（`gpt-4o-mini` / `gpt-4o`） |
| **4. 香港 / 内地 RTK 账号** | 外业实飞必需 | ① **香港作业**：向香港地政总署测绘处免费申请 **SatRef NTRIP** 账号（`www.geodetic.gov.hk:2101`，挂载点 `VRS32G`）；② **内地测试**：购买 **千寻位置 FindCM** 账号（`rtk.ntrip.qxwz.com:8002`） |
| **5. DJI Developer 账号** | 仅打包 Android App 时必需 | 仅当你要编译 `mobile-pilot-app/` 原生 Android 飞控 App 时，需注册 [DJI Developer](https://developer.dji.com/) 创建 MSDK v5 应用并获取 `App Key`；若只用 DJI Pilot 2 导入 `.kmz` + 网页 `/field-pilot`，无需注册 |

---

## 二、AWS 实例选型与安全组配置

### 1. EC2 机型推荐
- **起步验证 / 试点演示（CPU 即可流畅跑通全功能）**
  - 机型：`t3.xlarge` 或 `c7i.2xlarge`（4–8 vCPU，16 GB RAM）
  - 系统盘：`gp3` **100 GB**（预留 Docker 镜像、YOLO 权重、三维模型与点云空间）
- **正式生产 / 实时高帧率推理 & 大规模三维建模（GPU 版）**
  - 机型：`g5.xlarge`（NVIDIA A10G 24GB 显存）或 `g6.xlarge`（NVIDIA L4 24GB 显存）
  - AMI：AWS Deep Learning Base OSS Nvidia Driver GPU AMI (Ubuntu 22.04)
  - 系统盘：`gp3` **200 GB+**

### 2. AWS Security Group（安全组入站规则）

| 端口 | 协议 | 来源 | 用途 |
| :---: | :---: | :--- | :--- |
| `22` | TCP | 仅你的办公 IP | SSH 运维登录 |
| `80` | TCP | `0.0.0.0/0` | HTTP 访问 & Let's Encrypt 证书自动验证 |
| `443` | TCP | `0.0.0.0/0` | Recon AI HTTPS 主站 + WebRTC WHEP 信令 |
| `1935` | TCP | `0.0.0.0/0`（或限定外业 IP） | DJI Pilot 2 / MSDK v5 机载 RTMP 推流 |
| `8554` | TCP | 按需 | RTSP 视频流接入 |
| `8189` | UDP + TCP | `0.0.0.0/0` | MediaMTX WebRTC 实时低延迟视频流传输 |

### 3. AWS S3 桶配置（推荐）
1. 在同区域创建私有 S3 桶（如 `reconai-hk-assets-prod`），保持“阻止所有公网访问”开启即可（后端通过预签名链接安全读取）。
2. 为 EC2 实例绑定一个 **IAM Role**，授予对该桶的 `s3:PutObject`、`s3:GetObject`、`s3:DeleteObject` 权限（绑定 IAM Role 后，`.env` 里只需填 `AWS_S3_BUCKET` 和 `AWS_REGION`，无需明文填写 `AWS_ACCESS_KEY_ID`）。

---

## 三、EC2 一键 Docker 部署步骤

### 第 1 步：在 Ubuntu 22.04 安装 Docker 与 Compose 插件
```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker
docker compose version
```

### 第 2 步：拉取代码并配置 `.env`
```bash
git clone <你的 Recon AI 仓库地址> /opt/reconai
cd /opt/reconai
cp .env.aws.example .env
nano .env
```
至少修改以下 4 项：
- `SITE_ADDRESS=reconai.yourcompany.com`（若暂未绑定域名可保持 `:80`）
- `JWT_SECRET=`（执行 `openssl rand -hex 32` 生成）
- `LLM_API_KEY=`（填入你的 Gemini 或 OpenAI Key）
- `AWS_S3_BUCKET=`（填入你的 S3 桶名；若留空则自动存入本地 EBS Docker 卷）

### 第 3 步：一键构建并启动全套服务

- **模式 1：单机全栈模式（含内置 MySQL 8.0 容器，最快上手）**
  ```bash
  docker compose -f docker-compose.aws.yml --profile local-db up -d --build
  ```
- **模式 2：生产拆分模式（使用 AWS RDS MySQL，只启动应用与 AI 容器）**
  先在 `.env` 中将 `DATABASE_URL` 指向你的 RDS 地址，再运行：
  ```bash
  docker compose -f docker-compose.aws.yml up -d --build
  ```

> 首次启动说明：`cv-detector` 容器会在首次调用时自动下载 `yoloe-11s-seg.pt` 与 `mobileclip_blt.ts` 并缓存在 `yolo_weights` 持久卷中（约 150 MB），后续重启秒级启动。

### 第 4 步：验证所有服务健康状态
```bash
# 查看容器状态
docker compose -f docker-compose.aws.yml ps

# 检查 Web 主服务与 Python YOLOE/3D 服务
curl -fsS http://127.0.0.1/api/health
docker compose -f docker-compose.aws.yml exec web curl -fsS http://cv-detector:8100/health
```

---

## 四、后续升级自训 YOLO11 权重与 GPU 加速

1. **热更新你用香港实拍样本训练出的自定义 YOLO11 权重**：
   将训练得到的 `best.pt` 复制进 `cv-detector` 容器的 `/app/weights/recon_drainage_yolo11.pt` 后，调用热重载接口即可零停机切换：
   ```bash
   docker cp ./best.pt $(docker compose -f docker-compose.aws.yml ps -q cv-detector):/app/weights/recon_drainage_yolo11.pt
   docker compose -f docker-compose.aws.yml exec cv-detector curl -X POST http://127.0.0.1:8100/reload-weights
   ```
2. **启用 AWS G5/G6 GPU 加速**：
   在 `.env` 将 `TORCH_DEVICE=cu124`，取消 `docker-compose.aws.yml` 中 `cv-detector` 下的 `deploy.resources.reservations.devices` 注释，重新 `--build` 即可。
