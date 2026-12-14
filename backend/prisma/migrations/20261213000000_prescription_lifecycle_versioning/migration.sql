-- DropForeignKey
ALTER TABLE `prescriptions` DROP FOREIGN KEY `prescriptions_ibfk_1`;

-- DropIndex
DROP INDEX `medical_record_id` ON `prescriptions`;

-- AlterTable
ALTER TABLE `prescriptions` ADD COLUMN `created_by` INTEGER NULL,
    ADD COLUMN `issued_at` DATETIME(0) NULL,
    ADD COLUMN `issued_by` INTEGER NULL,
    ADD COLUMN `late_entry_reason` TEXT NULL,
    ADD COLUMN `previous_prescription_id` INTEGER NULL,
    ADD COLUMN `status` ENUM('DRAFT', 'ISSUED', 'VOIDED') NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN `status_source` ENUM('USER', 'BACKFILL') NOT NULL DEFAULT 'USER',
    ADD COLUMN `updated_at` TIMESTAMP(0) NULL,
    ADD COLUMN `version_number` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `void_reason` TEXT NULL,
    ADD COLUMN `voided_at` DATETIME(0) NULL,
    ADD COLUMN `voided_by` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `uk_prescriptions_previous` ON `prescriptions`(`previous_prescription_id`);

-- CreateIndex
CREATE INDEX `idx_prescriptions_record_status` ON `prescriptions`(`medical_record_id`, `status`);

-- CreateIndex
CREATE INDEX `idx_prescriptions_status` ON `prescriptions`(`status`);

-- CreateIndex
CREATE UNIQUE INDEX `uk_prescriptions_record_version` ON `prescriptions`(`medical_record_id`, `version_number`);

-- AddForeignKey
ALTER TABLE `prescriptions` ADD CONSTRAINT `prescriptions_ibfk_1` FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescriptions` ADD CONSTRAINT `fk_prescriptions_previous` FOREIGN KEY (`previous_prescription_id`) REFERENCES `prescriptions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescriptions` ADD CONSTRAINT `fk_prescriptions_created_by` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescriptions` ADD CONSTRAINT `fk_prescriptions_issued_by` FOREIGN KEY (`issued_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescriptions` ADD CONSTRAINT `fk_prescriptions_voided_by` FOREIGN KEY (`voided_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- Backfill Phase 4B: dữ liệu legacy không có actor/thời điểm phát hành.
-- Mọi prescription cũ được đánh dấu nguồn BACKFILL; chỉ prescription thuộc
-- appointment COMPLETED mới được phân loại ISSUED. Không tạo actor/timestamp giả.
UPDATE `prescriptions`
SET `status_source` = 'BACKFILL',
    `version_number` = 1,
    `previous_prescription_id` = NULL;

UPDATE `prescriptions` AS p
INNER JOIN `medical_records` AS m ON m.`id` = p.`medical_record_id`
INNER JOIN `appointments` AS a ON a.`id` = m.`appointment_id`
SET p.`status` = 'ISSUED'
WHERE a.`status` = 'COMPLETED';

-- Ghi nhận các đơn legacy được tạo sau thời điểm hoàn thành lịch hẹn.
UPDATE `prescriptions` AS p
INNER JOIN `medical_records` AS m ON m.`id` = p.`medical_record_id`
INNER JOIN `appointments` AS a ON a.`id` = m.`appointment_id`
SET p.`late_entry_reason` = 'Backfill Phase 4B: đơn thuốc được tạo sau khi lịch hẹn đã hoàn thành (dữ liệu cũ).'
WHERE a.`status` = 'COMPLETED'
  AND a.`completed_at` IS NOT NULL
  AND p.`created_at` IS NOT NULL
  AND p.`created_at` > a.`completed_at`
  AND p.`late_entry_reason` IS NULL;

