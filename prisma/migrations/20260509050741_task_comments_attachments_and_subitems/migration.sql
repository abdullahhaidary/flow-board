-- AlterTable
ALTER TABLE `Task` ADD COLUMN `parentTaskId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `CommentAttachment` (
    `id` VARCHAR(191) NOT NULL,
    `commentId` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `sizeBytes` INTEGER NOT NULL,
    `storageKey` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `CommentAttachment_storageKey_key`(`storageKey`),
    INDEX `CommentAttachment_commentId_idx`(`commentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `TaskSubItem` (
    `id` VARCHAR(191) NOT NULL,
    `parentTaskId` VARCHAR(191) NOT NULL,
    `projectId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `groupId` VARCHAR(191) NULL,
    `position` DOUBLE NOT NULL DEFAULT 0,
    `status` ENUM('TODO', 'IN_PROGRESS', 'DONE') NOT NULL DEFAULT 'TODO',
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `promotedTaskId` VARCHAR(191) NULL,
    `promotedAt` DATETIME(3) NULL,

    UNIQUE INDEX `TaskSubItem_promotedTaskId_key`(`promotedTaskId`),
    INDEX `TaskSubItem_parentTaskId_idx`(`parentTaskId`),
    INDEX `TaskSubItem_projectId_idx`(`projectId`),
    INDEX `TaskSubItem_groupId_idx`(`groupId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Task_parentTaskId_idx` ON `Task`(`parentTaskId`);

-- AddForeignKey
ALTER TABLE `Task` ADD CONSTRAINT `Task_parentTaskId_fkey` FOREIGN KEY (`parentTaskId`) REFERENCES `Task`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CommentAttachment` ADD CONSTRAINT `CommentAttachment_commentId_fkey` FOREIGN KEY (`commentId`) REFERENCES `Comment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TaskSubItem` ADD CONSTRAINT `TaskSubItem_parentTaskId_fkey` FOREIGN KEY (`parentTaskId`) REFERENCES `Task`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TaskSubItem` ADD CONSTRAINT `TaskSubItem_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `Project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TaskSubItem` ADD CONSTRAINT `TaskSubItem_groupId_fkey` FOREIGN KEY (`groupId`) REFERENCES `TaskGroup`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TaskSubItem` ADD CONSTRAINT `TaskSubItem_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TaskSubItem` ADD CONSTRAINT `TaskSubItem_promotedTaskId_fkey` FOREIGN KEY (`promotedTaskId`) REFERENCES `Task`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
