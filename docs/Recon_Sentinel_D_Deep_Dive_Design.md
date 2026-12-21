# Recon Sentinel-D：香港私人斜坡免打孔低功耗排水哨兵深度工程与落地方案

作者：Manus AI

Recon Sentinel-D 是一款专为香港 22,000 余个私人及混合责任斜坡设计的免打孔、全密封、超低功耗表面排水监测节点。它以 60 GHz 脉冲相干毫米波雷达为核心感知单元，配合基于香港土木工程拓展署（CEDD）标准图精准设计的 316 不锈钢免打孔夹具，通过香港免个体牌照的 NB-IoT 或 920–925 MHz LoRaWAN 网络上报数据，并与香港天文台实时降雨接口及 Recon AI 无人机自动派飞系统闭环联动。单节点在 100 至 500 台小批量阶段的完整落地成本可控制在 750 至 1,250 港元，免开精钢模、免独立电池认证、免涉结构钻孔审批，单节 19,000 mAh 锂亚电池即可支持 3 至 5 年免维护运行，是佳悦亚太最适合在中短期构建硬科技壁垒与持续订阅收入的战略硬件。

## 香港斜坡现场工况与现有监测方案的商业空白

香港人造斜坡的致命风险高度集中在表面排水系统的突发堵塞。根据香港土力工程处（GEO）与物流及供应链多元技术研发中心（LSCM）发表的实证研究，双方自 2023 年起在政府斜坡试点智慧表面排水监测系统（SSDMS），利用超声波、激光、水浸触发传感器及复核摄像头经政府物联网（GWIN）与 NB-IoT 监测渠道淤塞，并在 2023 年 9 月破纪录暴雨中成功捕获堵塞警报 [1]。2026 年 3 月至 2028 年 2 月，LSCM 进一步获得 799 万港元资助推进「山坡守护者」项目（ITP/008/26LP），重点攻克现有排水监测缺乏稳定低功耗水流感知与报警误报率偏高两大难题 [2]。

尽管政府侧已经验证了主动排水预警的价值，私人及混合责任斜坡却存在明显的市场断层。第一，物业管理公司与业主立案法团无法接入政府专用的 GWIN 网络，也难以承担在山坡铺设市电电缆与立杆的土建开支。第二，在私人斜坡的混凝土护坡或 U 形渠壁上钻孔安装膨胀螺栓，容易引发法团对破坏防水层、诱发渗水裂缝的顾虑，甚至触碰屋宇署小型工程与结构改动合规边界。第三，市面通用的工业液位传感器（如 Dragino LDDS75 超声波节点售价约 69 至 89 美元，Milesight EM410-RDL 60 GHz 雷达节点海外零售价约 3,500 至 4,200 港元）大多面向地下沙井或水箱设计，既没有适配香港斜坡明渠与护栏的免打孔安装夹具，也缺乏结合本地暴雨数据过滤误报及自动触发无人机核验的能力 [3] [4]。

Recon Sentinel-D 的产品定位不是替代无人机做全坡面普查，也不是替代昂贵的岩土钻孔测斜仪，而是以极低成本守住每面斜坡最容易引发溢流滑坡的 2 至 4 个「咽喉点位」——包括坡顶截水 U 形渠转弯段、阶梯渠汇入口以及坡脚沉沙集水井。平时由哨兵低功耗值守，一旦出现异常壅水或持续淤积，云端立即生成对应渠段的无人机复核航线，由 Recon AI 视觉模型确认堵塞程度并输出《岩土指南第五册》附录 B 维修工单。

## 贴合香港 CEDD 标准图的免打孔结构与夹具设计

免打孔不是泛泛而谈的概念，必须精确对应香港斜坡排水设施的法定几何尺寸。查阅香港土木工程拓展署 2025 年 12 月最新修订的标准图集，香港绝大部分人造斜坡的表面排水设施集中遵循三套标准尺寸规范。

在 U 形排水渠方面，CEDD 标准图 `C2409K` 明确规定，公称宽度不超过 300 毫米的常规 U 形渠（私人斜坡马道与坡顶最常见的 225 毫米及 300 毫米渠）混凝土渠壁厚度为 80 毫米，渠深超过 650 毫米时壁厚增至 100 毫米 [5]。公称宽度 375 至 600 毫米的中型主排水渠壁厚为 100 毫米，公称宽度 675 至 900 毫米的大型渠壁厚为 125 毫米 [5]。在集水井方面，CEDD 标准图 `C2405/1A` 规定常规集水井混凝土壁厚为 150 毫米（对应 150 至 600 毫米入水渠）或 175 毫米（对应 675 至 900 毫米入水渠），顶部铸铁或镀锌钢格栅预留凹槽深 60 毫米，底部常规设有约 350 毫米深的沉沙井槽 [6]。在维修阶梯与马道栏杆方面，CEDD 标准图 `C2103/1A` 规定立柱统一采用 DN40 中级无缝钢管（国际标准外径 48.3 毫米），横杆采用 DN25 重级钢管（标准外径 33.7 毫米）[7]。

基于这三组精确尺寸，Recon Sentinel-D 的主机采用完全一致的「圆筒形或扁方形一体化 IP68 传感胶囊」，底部配套三款可快速互换的 316 船用级不锈钢免打孔模块化夹具，即可覆盖全港 95% 以上的私人斜坡现场工况，且全套安装可在 15 分钟内由普通物管技术员凭一把棘轮扳手完成。

1. 渠壁骑马式压紧夹（Type-U，适配 C2409K 外露渠壁）。采用 C 形倒扣双螺杆压紧结构，夹口开度支持 75 至 165 毫米无级调节，直接覆盖 80、100、125 与 150 毫米四种标准混凝土壁厚。夹爪内侧硫化 5 毫米高摩擦氯丁橡胶防滑垫，既避免压碎老化混凝土表层，又在暴雨震动下锁紧防滑。支架顶部向渠内水平悬伸 180 至 320 毫米，将传感胶囊固定在渠口上方而非渠内侧壁，实现过水断面零侵占，绝不挂住枯枝垃圾。
2. 集水井格栅吊装夹（Type-G，适配 C2405 与 C2412F 铸铁格栅）。针对加盖金属格栅的沉沙集水井与马道盖板渠，通过双组 316 不锈钢 U 形扁钢卡扣从格栅缝隙锁死在钢肋底部或边缘，将传感胶囊贴齐格栅内沿垂直向下发射毫米波，免去掀开重型水泥盖板或钻孔的麻烦。
3. 护栏立柱悬臂抱箍（Type-R，适配 C2103 马道与阶梯护栏）。针对部分旧式半山斜坡渠壁紧贴坡体埋入土中、没有外露自由侧壁的场景，直接用双半圆抱箍锁紧在 DN40（48.3 毫米）或 DN25（33.7 毫米）镀锌钢管护栏上，通过可伸缩 L 形阳极氧化铝合金悬臂将传感器伸至排水渠中轴线正上方。

考虑到香港每年夏季面临八号至十号热带气旋考验，所有三款夹具均强制标配一根 2 毫米粗的 316 不锈钢防坠安全钢丝绳，一端锁在传感胶囊金属耳环，另一端套在护栏或外侧渠缘防脱锚点，确保在极端山洪或落石撞击导致夹具松脱时，设备绝不会掉入渠道内部造成二次堵塞。

## 核心传感、主控通信与香港射频合规架构

### 为什么锁定 60 GHz 脉冲相干雷达而非超声波或激光

香港山坡排水渠的环境对传统测距传感器极不友好。廉价防水超声波探头（40 kHz）存在三个硬伤：第一，波束角普遍超过 30 度，在 225 至 300 毫米宽的窄 U 形渠内极易打到两侧混凝土壁产生虚假回波；第二，超声波探头必须裸露在外壳之外，长期处于香港高湿树荫下极易被蜘蛛网、青苔、泥点和水珠附着而失效；第三，暴雨倾盆时雨滴飞溅与温湿度剧变会严重干扰声速测量。激光测距（ToF）虽然光斑细，但镜头一旦沾泥或遭遇香港春季回南天与暴雨雾气便会迅速失明。

Recon Sentinel-D 选定瑞典 Acconeer 公司的 XM125（内置 A121 60 GHz 脉冲相干雷达与 STM32L431 协处理器）作为核心主传感器，封装仅 18.6 × 15 毫米 [8]。该方案在排水场景具备压倒性优势。在功耗方面，官方数据手册实测在 2.75 米量程、0.1 Hz 采样频率下平均功耗仅 0.04 毫瓦，待机休眠电流 17.7 微安，关闭模式仅 6.9 微安 [8]；当主控通过电源负载开关彻底切断其 1.8 伏供电时，静态漏电更低于 1 微安。在结构防护方面，60 GHz 毫米波可直接穿透无金属涂层的塑料外壳，因此外壳底部无需任何物理开孔，可做成全密封灌封 IP68 结构，彻底免疫蜘蛛网、泥浆飞溅与冷凝雾气 [8]。

解决窄渠侧壁干扰的关键在于光学级雷达透镜配合。裸芯片天线半功率波束角较宽，因此 Recon Sentinel-D 须在底盖内侧集成一枚高密度聚乙烯（HDPE）或聚四氟乙烯（PTFE）双曲面菲涅尔透镜，将 60 GHz 波束角收敛至 12 至 15 度。按安装在渠底上方 0.8 米计算，14 度波束在渠底投射的斑点直径约 196 毫米，能够精准落在 225 至 300 毫米标准 U 形渠的渠底中央而不触碰两侧渠壁。

香港无线电合规层面也已核实完全通畅。香港通讯事务管理局依据《电讯条例》（第 106 章）签发了《60 GHz 器件类别牌照》，明确授权在 57 至 66 GHz 频段内、最大等效全向辐射功率不超过 40 dBm 的短距离设备免个体牌照持有、使用及销售，技术规范对照 HKCA 1074 [9] [10]。HKCA 1074 第 3.2 条直接采纳欧洲 ETSI EN 305 550-2（短距离设备，最高 20 dBm）及美国 FCC 47 CFR 15.255 标准 [10]，而 Acconeer XM125/A121 模组本身已取得 FCC 模块化认证并符合欧盟 RED 2014/53/EU 第 3.2 条要求 [8]，省去了高昂的 60 GHz 射频实验室从零测试成本。

### 通信选型：香港 NB-IoT/LTE-M 为主，LoRaWAN 920–925 MHz 为郊野备选

针对香港私人斜坡分布分散（许多屋苑仅管理 1 至 3 面斜坡）的特点，标准版 Sentinel-D 应优先采用蜂窝低功耗广域网（NB-IoT / LTE-M），实现「开箱即用、零网关部署」，避免为了监测一面斜坡还要在屋苑天台申请拉电装设 LoRaWAN 网关的繁琐流程。香港四大流动网络商（CSL/HKT、中国移动香港、SmarTone 与 3HK）均已商用覆盖 LTE 与低功耗物联网频段，重点频段集中在 B3（1800 MHz）、B8（900 MHz）以及穿透力极强的 B28（700 MHz）[11] [12]。

主控与通信硬件有两条成熟路线可供选型：

1. 极致紧凑高集成方案（推荐首选）：采用 Nordic Semiconductor nRF9151 系统级封装模组（SiP），单芯片集成 ARM Cortex-M33 主控与全球全频段 LTE-M/NB-IoT 调制解调器，原生支持 B3、B8、B28 等香港核心频段及 GNSS 辅助定位。根据 Qoitech 2026 年 1 月在真实商用蜂窝网上的实验室级测功报告，nRF9151 在关闭调试串口并开启省电模式（PSM）后，深度休眠电流实测低至 2.8 微安，配合每小时周期性休眠唤醒的综合平均电流仅 13.28 至 25.34 微安 [13]。
2. 经典分立高兼容性方案（备选）：采用 STM32U5 超低功耗主控搭配移远通信 Quectel BG95-M3 模组（支持 Cat M1、Cat NB2 及 2G 兜底与内置 GNSS，23.6 × 19.9 毫米 LGA 封装，深度优化 PSM 与 eDRX 漏电）[14]。该方案在深圳供应链备货充足，便于日后与移远 Cat-1 模组共板扩展拍照版。

针对大屿山愉景湾后山、西贡及新界偏远无蜂窝信号死角，电路板同步预留一颗 Semtech SX1262（或 STM32WL 芯片）的 LoRaWAN 920–925 MHz 焊盘。该版本严格遵循香港通讯办 2026 年 3 月生效的 HKCA 1078 第二版规范（920–925 MHz 跳频扩频、最大发射功率 1 瓦），配合一只安装在屋苑管理处楼顶的室外 LoRaWAN 网关，即可覆盖方圆 2 至 5 公里内的多面偏远斜坡 [15]。

### 辅助感知与防篡改配置

除了主传感器 XM125，电路板还集成三项极低成本、极低功耗的辅助单元以补齐单传感器短板。第一是两根引出至外壳外沿的 316 不锈钢微弱电导水浸触发电极，安装在预警水位线上方，一旦暴雨壅水触及电极，硬件外部中断瞬间唤醒主控，无需等待定时周期即可在 30 秒内发出最高级溢流警报。第二是一颗静态功耗低于 1 微安的三轴加速度计（如 ST LIS2DW12），在安装完毕按下校准键后记录基准三维倾角；若日后因台风吹歪、落石砸偏或人为破坏导致机身倾斜超过 5 度，系统自动上报「设备姿态异常」而非误报斜坡堵塞。第三是一颗低功耗温湿度与气压传感器（如 Sensirion SHT40），用于监测壳内微环境防进水自检并辅助判断雨雾湿度状态。

## 真实电池选型与三年至五年续航功耗精确核算

超低功耗野外物联网设备最容易踩的坑，不是平均电流算错，而是忽略了锂亚硫酰氯电池（Li-SOCl2）的「钝化效应」。标准 ER34615 D 型锂亚电池（3.6 伏，19,000 mAh）虽然自放电率极低且能量密度冠绝市面一次电池，但其持续输出电流能力有限，长时间休眠后直接面对 NB-IoT 或 LTE-M 发射瞬间 250 至 500 毫安的射频脉冲时，电压会瞬间跌落导致模组重启。

工程界最成熟、且已在千万只智能水表中验证的解法，是在 ER34615 电池两端并联一颗混合层超级脉冲电容（HLC，例如 SPC1520），组成「ER34615 ＋ SPC1520」工业电池组。该成品组合在深圳电池厂已常规量产并自带 UN38.3 运输安全认证，100 套以上采购单价约 4.6 至 9 美元（约合 36 至 70 港元），可稳定提供最高 5 安培瞬时脉冲电流，彻底杜绝射频发射掉电重启 [16] [17]。

基于 Nordic nRF9151 与 Acconeer XM125 的公开实测数据，按香港气候特征（全年约 270 个非强降雨日与 95 个降雨及暴雨日）核算单节 ER34615（标称 19,000 mAh，按香港高温与多年自放电打八折取 15,200 mAh 有效容量）的年度耗电量如下：

- 深度休眠底噪功耗：nRF9151 PSM 休眠约 2.8 微安 [13]，负载开关关断后的 XM125 漏电低于 1 微安，加上加速度计、水浸比较器、超低静态 LDO 与 SPC1520 漏电合计约 12 微安，整机休眠总电流控制在 16 微安左右。全年 8,760 小时累计休眠耗电约 140 mAh。
- 本地毫米波雷达定时扫描功耗：晴天每 30 分钟本地醒来测量一次（全年 12,960 次），雨天及报警期每 5 分钟测量一次（全年 27,360 次），全年共执行约 40,320 次测距。每次上电完成 5 帧中值滤波与距离峰提取约耗时 200 毫秒、平均电流 25 毫安（单次约 0.0014 mAh），全年雷达感知耗电合计仅约 56 mAh。
- 蜂窝网数据回传功耗：晴天每 6 小时上报一次轻量心跳（采用 64 字节 CBOR 压缩载荷经 CoAP/DTLS 传输，全年 1,080 次），雨天加密至每 30 分钟上报一次（暴雨期每 10 分钟，全年约 4,560 次），加上异常突报与远程配置同步约 360 次，全年通信总计约 6,000 次。在正常半山信号下，每次从 PSM 唤醒、完成短包上传并回睡约耗电 0.20 mAh，全年通信耗电约 1,200 mAh；在信号较差的深谷重传场景下（按单次 0.45 mAh 计），全年通信耗电约 2,700 mAh。

汇总三项开销，整机在正常信号环境下的年度总耗电约 1,396 mAh，在弱信号山谷环境下约 2,896 mAh。即便在较恶劣的弱网斜坡上，单节 ER34615 ＋ SPC1520 电池组的理论续航也可达到 5.2 年（实际工程承诺 3 年免换电池留足余量）；对于需要更高上报频次的极高风险斜坡，只需在同一个外壳预留位并联第二节 ER34615 即可将续航倍增。需要特别在量产固件规范中写死一条硬纪律：出厂固件必须彻底关闭 UART 与调试日志输出，因为实测显示遗漏关闭串口会使 nRF9151 休眠电流从 2.8 微安暴增至 627.8 微安，一年白白浪费超过 5,200 mAh 电量 [13]。

## 四层防误报算法与香港天文台数据融合逻辑

GEO 与 LSCM 在政府斜坡试验中遇到的最大运维障碍就是误报 [1] [2]。物业管理公司一旦在暴雨夜连续收到三次「假堵塞警报」，就会直接把推送关掉。Recon Sentinel-D 通过端云结合的四层过滤机制，将误报率压缩到极低水平。

第一层是端侧多峰回波与姿态自检。每次唤醒，XM125 连续采集 5 帧距离谱并取中值，过滤飞鸟、落雨滴与飘过树叶的瞬时尖峰；算法同时比对回波幅度强度，区分悬浮在渠口上方的细软树枝（弱反射峰）与实心泥沙或液面（强反射主峰）。若 LIS2DW12 加速度计检测到倾角漂移超过 5 度，数据帧自动打上 `tilt_fault` 标签，转入设备维保工单而绝不触发堵塞预警。

第二层是端侧基线漂移与状态机分层。设备安装完成后，在空渠干燥状态下记录「基准渠底距离」（例如 800 毫米）与「满渠溢流警戒距离」（例如 250 毫米）。日常固件在本地维护两条独立时间序列：一条追踪「慢变基线」，当连续 3 次（跨越 1.5 小时以上）在干燥状态下测得渠底抬高超过渠深的 30%，判定为「泥沙淤积或杂物堆积」；另一条追踪「快变液位」，当水位在 15 分钟内骤升超过渠深 50% 或触发水浸电极，立即打破休眠上报「急涨水位事件」。

第三层是云端融合香港天文台（HKO）官方开放数据接口。香港天文台提供免费的标准化 JSON 开放 API（`https://data.weather.gov.hk/weatherAPI/opendata/weather.php`），其中 `dataType=rhrread` 实时返回全港各分区过去一小时降雨量，`dataType=warnsum` 实时返回黄色/红色/黑色暴雨警告（`WRAINA` / `WRAINR` / `WRAINB`）以及山泥倾泻警告（`WL`）[18]。Recon AI 后端每 5 分钟同步一次天文台数据，与哨兵上报的液位曲线做交叉研判：

1. 正常行洪过滤：当天文台显示该区一小时雨量超过 30 毫米、哨兵水位同步抬升，且雨势减弱后 30 至 60 分钟内水位顺畅回落至原基线，系统判定为「排水畅通、正常行洪」，不向客户发任何报警，反而作为斜坡排水健康的正面证据写入年度电子台账。
2. 活跃堵塞一级告警（P1）：当强降雨期间水位飙升至渠深 70% 以上，或在降雨停止 45 分钟后水位仍高居不下、滞水不退，系统直接判定为「下游出口或集水井活跃堵塞」，立即通过 WhatsApp、电邮与平台弹窗通知物业经理，并自动创建雨后紧急无人机复核任务。
3. 干季淤积与异物二级提示（P2）：当天文台显示该区降雨为零，但哨兵测得渠底基线持续抬升并保持 24 小时以上，系统判定为「干季落叶堆积、植物入侵或建筑垃圾堵塞」，归入下次常规无人机巡检清单，不半夜骚扰物管人员。

第四层是无人机视觉闭环复核。Recon AI 的核心差异化正体现在这里：当哨兵触发 P1 或 P2 事件后，系统不再让物管盲目派工人爬上湿滑高陡斜坡，而是自动进入下一节所述的软件协议闭环，派无人机先行升空拍照定性。

## 与 Recon AI 现有代码仓（v2.0）的无缝对接协议

查看当前本地代码仓 `D:\work\ReconAI\drizzle\schema.ts` 可以看到，平台原有数据库结构已经天然为哨兵硬件留好了演进接口：斜坡资产表 `slopes` 已有 `drainageInventory`（记录 U 形渠、阶梯渠、集水井与排水孔数量），任务表 `missions` 的 `templateType` 已原生定义 `targeted_reinspection`（定向复检），巡检记录表 `inspections` 的 `inspectionType` 已原生定义 `post_rainstorm` 与 `targeted_followup`，影像分区枚举 `slopeZone` 也已涵盖 `crest_channel`、`berm_channel`、`stepped_channel` 与 `toe_channel`。

在工程落地时，只需在现有后端最小化扩展三张轻量数据表与两个接口，即可完整打通「哨兵告警 → 自动航线生成 → 无人机拍照 → YOLO11n 识别 → 附录 B 报告归档」全链路。

1. 新增设备注册表 `sentinelDevices`：关联 `slopeId` 与 `organizationId`，记录硬件唯一编号 `deviceUid`、安装分区 `slopeZone`、安装点精确 WGS84/HK1980 经纬度与高程、基准渠底距离 `baselineDistMm`、渠深 `channelDepthMm`、夹具类型、电池电压、最后心跳时间与在线状态。
2. 新增遥测与事件表 `sentinelTelemetry` 与 `sentinelAlerts`：记录每次上报的实测距离 `measuredDistMm`、计算淤积/水位百分比 `fillRatioPct`、水浸状态、倾角偏移、信号强度（RSRP）、关联的同期天文台分区降雨量 `hkoRainfallMm`，以及告警分级（P1/P2）与处置状态。
3. 暴露低功耗物联网接入端 `POST /api/iot/sentinel/ingest`：经由轻量 CoAP/MQTT 网关转发至现有 Express/tRPC 后端，附带与 `edge-runtime` 一致的 HMAC 设备签名与确定性幂等键，防止弱网重传导致重复入库。
4. 自动航线触发器：当 `sentinelAlerts` 产生新的 P1 或 P2 确认告警时，后端直接调用现有法向偏置贴坡航线生成器，以该哨兵节点的经纬度为中心、向外延伸上下游各 15 至 25 米排水渠矢量段，自动创建一条 `templateType = "targeted_reinspection"` 的 `missions` 草稿并导出大疆 Pilot 2 WPML KMZ 文件；飞手在雨停后的合法视距内（VLOS）窗口升空拍图，影像经 `edge-runtime` 完成端侧 PDPO 脱敏与 5 类缺陷识别后，自动回写关闭对应的 `sentinelAlerts`，并把「哨兵水位曲线 ＋ 无人机高清实拍 ＋ 清淤前后对比」一并压入带 SHA-256 防篡改印章的 Geoguide 5 附录 B PDF 报告。

## 100 至 500 台小批量 BOM 清单、模具预算与单机毛利

为了把早期硬件试错风险压缩到最低，Recon Sentinel-D 的原型与试产完全依托「香港科学园硬件实验室 ＋ 深圳/东莞敏捷供应链」双城协同完成。前 10 至 30 台工程验证样机采用深圳 3D 打印（光敏树脂/尼龙 PA12）或 CNC 机加工外壳加不锈钢激光切割折弯夹具，零模具费；50 至 500 台商业试点批次转用东莞一套铝制软模注塑（行业标准开模成本约 3,000 至 8,000 美元，折合 2.4 万至 6.2 万港元，足以支撑数千至一万模次出货）[19]，避开初期动辄十数万港元的精钢硬模。

按 100 至 500 台商业试点采购规模估算，单台 **Recon Sentinel-D 标准蜂窝版（单节 19 Ah 电池）** 的物料与制造成本（BOM ＋ 组装）明细如下：

- 60 GHz 雷达与透镜模组（Acconeer XM125 ＋ 定制 HDPE/PTFE 菲涅尔透镜）：约 160 至 230 港元。
- 主控与蜂窝通信（Nordic nRF9151 或 STM32U5 ＋ Quectel BG95-M3 ＋ 工业贴片/FPC 全频段天线 ＋ 工业级 eSIM/SIM 座）：约 110 至 170 港元（若出货 LoRaWAN SX1262 郊野版可进一步降至 45 至 65 港元）。
- 辅助传感与电源管理（LIS2DW12 倾角传感器、SHT40 温湿度、水浸电极端子、超低静态 LDO 与负载开关）：约 35 至 55 港元。
- 工业长寿命电池组（1 节原厂 UN38.3 认证 EVE ER34615 ＋ SPC1520 混合脉冲电容）：约 65 至 95 港元（双电池加长续航版约 120 至 160 港元）。
- 四层工业 PCB、深圳 SMT 贴片、三防漆、IP68 灌封胶、抗紫外线 ASA/PC 铝模注塑壳体与防水透气膜（ePTFE Vent）：约 120 至 200 港元。
- 316 船用不锈钢免打孔模块化夹具套装（含 EPDM 防滑垫、防松螺母与 2 毫米防坠钢丝绳）：约 160 至 260 港元。
- 整机老化测试、雷达基线标定、包装及深港跨境物流：约 100 至 150 港元。

合计下来，100 至 500 台规模下的单台完整落地成本（COGS）仅 **750 至 1,250 港元**。整款产品从原理图与 PCB 设计、嵌入式固件编写、铝模开模、10 至 30 台手板验证、香港雨季模拟淋水测试，到深圳第三方实验室 CE/EMC 符合性测试（约 1.2 万至 2.8 万港元）[20] 与 OFCA 自愿型式核准备案，前期一次性研发与认证总投入（NRE）可控在 **35 万至 65 万港元**。

商业定价与单坡账本极具吸引力。对照海外同类 60 GHz 雷达监测节点（如 Milesight EM410-RDL 单机零售约 3,500 至 4,200 港元且不含斜坡专用免打孔夹具与香港合规软件）[4]，Recon Sentinel-D 按「硬件 ＋ 免打孔夹具 ＋ 现场调试标定」向香港私人屋苑及工程顾问定价 **4,800 至 6,800 港元每台**。单面斜坡典型部署 2 至 4 台，首年硬件与安装客单价约 **1.2 万至 2.5 万港元**，扣除现场安装人工后的净硬件毛利率保持在 **65% 至 72%**。更重要的是后端经常性收入：每个节点按月收取 **350 至 480 港元**（年费 4,200 至 5,760 港元）的物联网托管、香港多网流量卡（底层物联网 SIM 成本仅约 20 至 40 港元每月）[21]、天文台联动防误报引擎及异常自动派机预案服务，软件服务毛利率超过 85%。一家管理 10 个重点斜坡的中型屋苑，部署 30 个哨兵节点即可为佳悦亚太带来约 15 万港元首年硬件回款，外加每年逾 12 万港元的稳定续费现金流。

## 十二个月研发打样路线、香港资助杠杆与专利抓手

结合佳悦亚太当前正处于 M4–M15 付费试点期与 HKSTP 孵化阶段的现实资源，Recon Sentinel-D 应按照「先借政策招人降本、再借付费试点挂网验证、最后借 CITF 放量销售」的 12 个月节奏推进，避免在现金流吃紧时盲目重仓压货。

前三个月（M7–M9，架构定型与人才到位）：通过香港创科署针对科学园培育企业的 **研究人才库（RTH-SPC）** 招募 1 名嵌入式固件工程师与 1 名机电结构工程师，利用每月每名 2 万至 3.5 万港元的薪金津贴大幅压低人力烧钱速度 [22]。同步向香港科技园绿景楼三楼的 **HKSTP Arrow 硬件实验室** 申请免费技术咨询与原型测试设备支持 [23]，用 Acconeer XM125 与 Nordic nRF9151 官方开发板在实验室搭出桌面功能样机，同时在沙田及港岛真实私人斜坡实测 U 形渠壁厚与手机 NB-IoT 信号强度（RSRP）。

第四至六个月（M10–M12，手板试产与专利先行）：在深圳完成第一版四层 PCB 贴片与 15 至 20 套 CNC/3D 打印外壳及 316 不锈钢夹具打样，率先安装在首批付费试点物管客户（如愉景湾或半山屋苑）的 3 至 5 面斜坡上经历真实暴雨实测，采集端侧雷达回波谱与天文台降雨联动数据，迭代防误报阈值。在此节点，趁公司尚未在全球任何地区持有专利，第一时间申请香港创科署 **专利申请资助计划（PAG，最高资助 25 万港元或直接申请费的 90%）**[24]，申报核心发明专利《一种免打孔斜坡排水堵塞低功耗毫米波感知与无人机精准触发复核装置及方法》，并同步就「适配多壁厚 U 形渠的防坠免打孔夹具」申请香港短期专利或注册外观设计。

第七至九个月（M13–M15，铝模试产、合规认证与 ESS 立项）：依据首批实测反馈冻结第二版结构与固件，在东莞开铝制软模试产 50 至 100 台商业准量产机，送深圳合规实验室完成 IP68 浸水测试、CE/EMC 测试及香港 OFCA 无线电符合性文件归档（蜂窝与 60 GHz 均采用预认证模组并在香港类别牌照与豁免令框架下备案）[9] [10] [20]。同步将「香港私人斜坡空地协同排水监测软硬件系统」作为独立于科学园软件主干项目的研发课题，向创科署申请 **企业支援计划（ESS，1 比 1 配对最高 1,000 万港元，建议申报 150 万至 250 万港元规模，知识产权 100% 归公司所有）**[25]，以书面申报切分账目满足科学园不重复资助条款，彻底解决后续 500 至 1,000 台规模化备料与算法迭代资金。

第十至十二个月（M16–M18，切入 CITF 预批名单引爆 B 端放量）：拿到首批 50 台现场实测案例与实验室检测报告后，立即将「Recon Sentinel-D 空地协同斜坡排水监测系统」申报纳入香港建造业议会 **建造业创科基金（CITF）预批名单**（归属传感器与物联网 Sensors and IoT、人工智能 AI 及安全智慧工地系统 4S 类别）。依据 2026 年 9 月版《CITF 申请指南》，自 2026 年 5 月起中小企及采用香港本地研发产品的采购资助比例高达 80%（一般企业 70%），且每家企业另设 250 万港元 AI 与机械人专款及 150 万港元私营工地 4S 专款 [26]。一旦入库，香港中小岩土工程顾问与斜坡维修承建商采购 10 套 Sentinel-D 软硬一体方案（约 5.8 万港元），实付自筹资金可降至 1.2 万港元以内，使硬件从研发成本中心直接转化为拉动 Recon AI 全平台规模化签约的强力抓手。

## References

[1]: https://proceedings.aijr.org/index.php/ap/article/view/83 "AIJR Proceedings HKIE Geotechnical Division 2025 - Advancing Geotechnical Resilience with the Smart Surface Drainage Monitoring System"
[2]: https://www.lscm.hk/zh-hant/project/database_detail/334/ "Logistics and Supply Chain MultiTech R&D Centre - Slope Guardian Project ITP 008 26LP"
[3]: https://shop.dragino.com/index.php?rt=product/category&path=77 "Dragino Store - LoRaWAN Ultrasonic and Radar Distance Sensors"
[4]: https://acquire.co.nz/p/milesight/networking-add-ons-adapters/milesight-lte-cat1-smart-radar-distance-and-level-em410-rdl-l0ceu-ea-9780447 "Acquire - Milesight EM410-RDL LTE Cat-1 60 GHz Radar Level Sensor Listing"
[5]: https://www.cedd.gov.hk/filemanager/eng/content_73/C2409K.pdf "Civil Engineering and Development Department Hong Kong - Standard Drawing C2409K Details of Half-round and U-channels"
[6]: https://www.cedd.gov.hk/filemanager/eng/content_73/C2405_1A.pdf "Civil Engineering and Development Department Hong Kong - Standard Drawing C2405 1A Standard Catchpit Details"
[7]: https://www.cedd.gov.hk/filemanager/eng/content_73/C2103_1A.pdf "Civil Engineering and Development Department Hong Kong - Standard Drawing C2103 1A Handrailing to Maintenance Stairway on Slope"
[8]: https://docs.sparkfun.com/SparkFun_Qwiic_Pulsed_Radar_Sensor_XM125/assets/component_documentation/XM125_datasheet-3133248.pdf "Acconeer AB - Entry Plus Module XM125 60 GHz Pulsed Coherent Radar Datasheet v1.2"
[9]: https://www.coms-auth.hk/filemanager/common/licensing/Class_Licence_for_60_GHz_Device_%28ENG%29.pdf "Communications Authority Hong Kong - Class Licence for 60 GHz Device"
[10]: https://www.ofca.gov.hk/filemanager/ofca/en/content_401/hkca1074.pdf "Office of the Communications Authority Hong Kong - HKCA 1074 Performance Specification for 60 GHz Band"
[11]: https://help.mictrack.com/articles/global-cat-m1-nb-iot-commercial-networks/ "Mictrack - Global Cat M1 and NB-IoT Commercial Networks Bands"
[12]: https://www.spectrum-tracker.com/hong-kong/smartone-mobile "Spectrum Tracker - Hong Kong Mobile Cellular Frequency Spectrum Bands"
[13]: https://www.qoitech.com/blog/performance-of-lte-power-save-modes-on-nordics-nrf9151-dk/ "Qoitech - Measured Performance of LTE-M and NB-IoT Power Save Modes on Nordic nRF9151-DK 2026"
[14]: https://www.quectel.com/product/lpwa-bg95-cat-m1-cat-nb2-egprs-series/ "Quectel - LPWA BG95 Cat M1 Cat NB2 EGPRS Series Specifications"
[15]: https://www.ofca.gov.hk/filemanager/ofca/en/content_401/hkca1078.pdf "Office of the Communications Authority Hong Kong - HKCA 1078 Issue 2 Radio Equipment in 920-925 MHz Band"
[16]: https://www.alibaba.com/product-detail/High-Pulse-Primary-Lithium-Battery-Pack_1601160096024.html "Alibaba - ER34615 and Hybrid Pulse Capacitor 3.6V 19Ah Battery Pack Pricing"
[17]: https://www.topwellpower.com/products/36v-19ah-er34615spc1520-li-socl2-battery-pack "Topwell Power - 3.6V 19Ah ER34615 plus SPC1520 5A Pulse Li-SOCl2 Battery Pack"
[18]: https://www.hko.gov.hk/en/weatherAPI/doc/files/HKO_Open_Data_API_Documentation.pdf "Hong Kong Observatory - Open Data API Documentation rhrread and warnsum"
[19]: https://www.aluprototype.com/News/NewsInfo?NewsId=1869 "AluPrototype - China Aluminum and Steel Injection Molding Cost Breakdown"
[20]: https://www.tradeaiders.com/ce-vs-fcc-vs-ul-certification-which-does-your-china-made-product-actually-need.html "TradeAiders - CE and FCC Certification Testing Cost Benchmarks"
[21]: https://www.globallotsim.com/product/hong-kong-sar-china-iot-sim-1gb-plan/ "Global IoT SIM - Hong Kong Multi-Network IoT SIM Reference Pricing"
[22]: https://www.itf.gov.hk/en/funding-programmes/nurturing-talent/research-talent-hub/research-talent-hub-for-spc-projects-rth-spc-/index.html "Innovation and Technology Commission Hong Kong - Research Talent Hub for HKSTP Incubatees RTH-SPC"
[23]: https://www.hkstp.org/en/rental/space/laboratory/hardware-lab "HKSTP - Arrow Hardware Lab Prototyping Services"
[24]: https://www.industryhk.org/en/services/ip/patent-application-grant "Federation of Hong Kong Industries - Patent Application Grant PAG Eligibility and Support"
[25]: https://www.itf.gov.hk/en/funding-programmes/supporting-research/ess/ "Innovation and Technology Commission Hong Kong - Enterprise Support Scheme ESS"
[26]: https://www.citf.cic.hk/Product_Photo/files/Framework%20and%20T%26C/CITF%20Guide%20to%20Application_Eng.pdf "Construction Industry Council Hong Kong - CITF Guide to Application September 2026"
