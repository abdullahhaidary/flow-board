-- CreateTable
CREATE TABLE `TaskSubItemTag` (
    `subItemId` VARCHAR(191) NOT NULL,
    `tagId` VARCHAR(191) NOT NULL,

    INDEX `TaskSubItemTag_tagId_idx`(`tagId`),
    PRIMARY KEY (`subItemId`, `tagId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TaskSubItemTag` ADD CONSTRAINT `TaskSubItemTag_subItemId_fkey` FOREIGN KEY (`subItemId`) REFERENCES `TaskSubItem`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `TaskSubItemTag` ADD CONSTRAINT `TaskSubItemTag_tagId_fkey` FOREIGN KEY (`tagId`) REFERENCES `Tag`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
