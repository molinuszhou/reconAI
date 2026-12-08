CREATE TABLE `modelingJobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobCode` varchar(64) NOT NULL,
	`slopeId` int NOT NULL,
	`missionId` int,
	`capturePattern` enum('oblique_5dir_grid','facade_oblique_strip','rapid_perimeter_orbit') NOT NULL DEFAULT 'oblique_5dir_grid',
	`engine` enum('builtin_fast_sfm','nodeodm_gpu','dji_terra_api') NOT NULL DEFAULT 'builtin_fast_sfm',
	`status` enum('mission_planned','processing','completed','published','failed') NOT NULL DEFAULT 'mission_planned',
	`progressPct` int NOT NULL DEFAULT 0,
	`currentStage` varchar(120) NOT NULL DEFAULT '航线已生成，等待航拍影像入库',
	`photoCount` int NOT NULL DEFAULT 0,
	`keypointsCount` int NOT NULL DEFAULT 0,
	`matchedPairsCount` int NOT NULL DEFAULT 0,
	`meshVertices` int NOT NULL DEFAULT 0,
	`meshTriangles` int NOT NULL DEFAULT 0,
	`gsdCm` double NOT NULL DEFAULT 1.2,
	`processingSeconds` double NOT NULL DEFAULT 0,
	`tilesetUrl` varchar(255),
	`glbUrl` varchar(255),
	`plyUrl` varchar(255),
	`publishedToSlope` boolean NOT NULL DEFAULT false,
	`logsJson` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `modelingJobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `modelingJobs_jobCode_unique` UNIQUE(`jobCode`)
);
--> statement-breakpoint
ALTER TABLE `fieldLinkConfigs` MODIFY COLUMN `ntripHost` varchar(160) NOT NULL DEFAULT 'www.geodetic.gov.hk';--> statement-breakpoint
ALTER TABLE `fieldLinkConfigs` MODIFY COLUMN `ntripMountpoint` varchar(80) NOT NULL DEFAULT 'VRS32G';