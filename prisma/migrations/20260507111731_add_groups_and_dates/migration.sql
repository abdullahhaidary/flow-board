-- AlterTable
ALTER TABLE `Activity` MODIFY `type` ENUM('TASK_CREATED', 'TASK_UPDATED', 'TASK_MOVED', 'TASK_DELETED', 'COMMENT_ADDED', 'PROJECT_CREATED', 'PROJECT_UPDATED', 'PROJECT_DELETED', 'WORKSPACE_MEMBER_ADDED', 'TAG_CREATED', 'GROUP_CREATED', 'GROUP_UPDATED', 'GROUP_DELETED') NOT NULL;

-- AlterTable
ALTER TABLE `Task` ADD COLUMN `completedAt` DATETIME(3) NULL,
    ADD COLUMN `estimatedEndDate` DATETIME(3) NULL,
    ADD COLUMN `groupId` VARCHAR(191) NULL,
    ADD COLUMN `startedAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `TaskGroup` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `color` VARCHAR(191) NOT NULL DEFAULT '#94a3b8',
    `position` DOUBLE NOT NULL DEFAULT 0,
    `projectId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `TaskGroup_projectId_idx`(`projectId`),
    UNIQUE INDEX `TaskGroup_projectId_name_key`(`projectId`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Task_projectId_groupId_status_position_idx` ON `Task`(`projectId`, `groupId`, `status`, `position`);

-- AddForeignKey
ALTER TABLE `TaskGroup` ADD CONSTRAINT `TaskGroup_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Task` ADD CONSTRAINT `Task_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `TaskGroup`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
