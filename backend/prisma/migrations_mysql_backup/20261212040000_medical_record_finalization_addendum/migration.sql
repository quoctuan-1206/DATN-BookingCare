-- AlterTable
ALTER TABLE `medical_records` ADD COLUMN `created_by` INTEGER NULL,
    ADD COLUMN `finalized_at` DATETIME(0) NULL,
    ADD COLUMN `finalized_by` INTEGER NULL,
    ADD COLUMN `late_entry_reason` TEXT NULL,
    ADD COLUMN `status` ENUM('DRAFT', 'FINALIZED') NOT NULL DEFAULT 'DRAFT';

-- CreateTable
CREATE TABLE `medical_record_addenda` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `medical_record_id` INTEGER NOT NULL,
    `content` TEXT NOT NULL,
    `reason` TEXT NOT NULL,
    `created_by` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `references_addendum_id` INTEGER NULL,

    INDEX `idx_medical_record_addenda_record_created`(`medical_record_id`, `created_at`),
    INDEX `idx_medical_record_addenda_created_by`(`created_by`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `idx_medical_records_status` ON `medical_records`(`status`);

-- AddForeignKey
ALTER TABLE `medical_records` ADD CONSTRAINT `fk_medical_records_finalized_by` FOREIGN KEY (`finalized_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_records` ADD CONSTRAINT `fk_medical_records_created_by` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_record_addenda` ADD CONSTRAINT `fk_medical_record_addenda_record` FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_record_addenda` ADD CONSTRAINT `fk_medical_record_addenda_created_by` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_record_addenda` ADD CONSTRAINT `fk_medical_record_addenda_reference` FOREIGN KEY (`references_addendum_id`) REFERENCES `medical_record_addenda`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- Backfill Phase 4A: bệnh án của lịch hẹn đã hoàn thành được xem là đã xác nhận.
-- Chỉ dùng appointment.status làm nguồn chính; không suy đoán finalized_at khi completed_at NULL.
UPDATE `medical_records` AS m
INNER JOIN `appointments` AS a ON a.`id` = m.`appointment_id`
SET m.`status` = 'FINALIZED',
    m.`finalized_at` = a.`completed_at`
WHERE a.`status` = 'COMPLETED';

-- Ghi nhận các bệnh án legacy được tạo sau thời điểm hoàn thành lịch hẹn.
UPDATE `medical_records` AS m
INNER JOIN `appointments` AS a ON a.`id` = m.`appointment_id`
SET m.`late_entry_reason` = 'Backfill Phase 4A: bệnh án được tạo sau khi lịch hẹn đã hoàn thành (dữ liệu cũ).'
WHERE a.`status` = 'COMPLETED'
  AND a.`completed_at` IS NOT NULL
  AND m.`created_at` IS NOT NULL
  AND m.`created_at` > a.`completed_at`
  AND m.`late_entry_reason` IS NULL;

