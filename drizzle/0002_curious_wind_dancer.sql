CREATE TABLE `flightControlLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`missionId` int NOT NULL,
	`slopeId` int NOT NULL,
	`gatewayType` enum('dji_pilot2_cloud_api','dji_flighthub2','dji_msdk_v5_app','field_simulator') NOT NULL,
	`command` enum('PREFLIGHT_CHECK','FLIGHTTASK_PREPARE','FLIGHTTASK_EXECUTE','MISSION_PAUSE','MISSION_RESUME','MANUAL_TAKEOVER','RTH_TRIGGERED','MISSION_COMPLETED') NOT NULL,
	`status` enum('ok','warning','blocked') NOT NULL DEFAULT 'ok',
	`telemetryJson` json,
	`operatorName` varchar(80) NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `flightControlLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `slope3dVectors` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slopeId` int NOT NULL,
	`vectorCode` varchar(64) NOT NULL,
	`name` varchar(160) NOT NULL,
	`featureClass` enum('crest_u_channel','berm_u_channel','stepped_channel','toe_channel','catchpit','weephole_array') NOT NULL,
	`geometryType` enum('LineStringZ','PolygonZ','MultiPointZ') NOT NULL,
	`sourceMeshName` varchar(160) NOT NULL,
	`confidence` double NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`lengthOrAreaM` double NOT NULL DEFAULT 0,
	`pointCount` int NOT NULL DEFAULT 0,
	`pointsJson` json NOT NULL,
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `slope3dVectors_id` PRIMARY KEY(`id`)
);
