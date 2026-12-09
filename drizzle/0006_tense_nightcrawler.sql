CREATE TABLE `asyncJobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobKey` varchar(64) NOT NULL,
	`jobType` enum('pdpo_redact','ai_batch_analyze','rapid_3d_reconstruct','webodm_reconstruct','pointcloud_segment','appendix_b_pdf') NOT NULL,
	`status` enum('queued','running','completed','failed') NOT NULL DEFAULT 'queued',
	`progressPct` int NOT NULL DEFAULT 0,
	`stageLabel` varchar(160) NOT NULL DEFAULT 'Queued',
	`attempts` int NOT NULL DEFAULT 0,
	`maxAttempts` int NOT NULL DEFAULT 3,
	`organizationId` int NOT NULL DEFAULT 1,
	`actorName` varchar(80) NOT NULL DEFAULT 'System',
	`payloadJson` json,
	`resultJson` json,
	`errorMessage` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`completedAt` timestamp,
	CONSTRAINT `asyncJobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `asyncJobs_jobKey_unique` UNIQUE(`jobKey`)
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(48) NOT NULL,
	`name` varchar(160) NOT NULL,
	`region` varchar(64) NOT NULL DEFAULT 'Hong Kong',
	`plan` enum('pilot','enterprise','government') NOT NULL DEFAULT 'enterprise',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`),
	CONSTRAINT `organizations_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `reportExports` MODIFY COLUMN `format` enum('appendix_b_html','appendix_b_pdf','csv','json') NOT NULL;--> statement-breakpoint
ALTER TABLE `inspectionImages` ADD `pdpoRedacted` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `inspectionImages` ADD `pdpoRedactedCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `inspectionImages` ADD `pdpoRedactedTypesJson` json;--> statement-breakpoint
ALTER TABLE `inspectionImages` ADD `exifMetaJson` json;--> statement-breakpoint
ALTER TABLE `reportExports` ADD `signoffHash` varchar(128);--> statement-breakpoint
ALTER TABLE `slopes` ADD `organizationId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `organizationId` int DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `engineeringRole` enum('admin','rge','inspector','pilot','viewer') DEFAULT 'rge' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `rgeLicenseNo` varchar(64);--> statement-breakpoint
ALTER TABLE `users` ADD `passwordHash` varchar(255);