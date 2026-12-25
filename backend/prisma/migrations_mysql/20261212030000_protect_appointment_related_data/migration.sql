-- DropForeignKey
ALTER TABLE `invoices` DROP FOREIGN KEY `invoices_ibfk_1`;

-- DropForeignKey
ALTER TABLE `medical_records` DROP FOREIGN KEY `medical_records_ibfk_1`;

-- DropForeignKey
ALTER TABLE `prescription_details` DROP FOREIGN KEY `prescription_details_ibfk_1`;

-- DropForeignKey
ALTER TABLE `prescriptions` DROP FOREIGN KEY `prescriptions_ibfk_1`;

-- DropForeignKey
ALTER TABLE `consultation_sessions` DROP FOREIGN KEY `consultation_sessions_appointment_fk`;

-- DropForeignKey
ALTER TABLE `lab_orders` DROP FOREIGN KEY `fk_lab_orders_appointment`;

-- DropForeignKey
ALTER TABLE `lab_results` DROP FOREIGN KEY `fk_lab_results_order`;

-- DropForeignKey
ALTER TABLE `clinical_attachments` DROP FOREIGN KEY `fk_clinical_attachments_order`;

-- DropForeignKey
ALTER TABLE `clinical_order_events` DROP FOREIGN KEY `fk_clinical_order_events_order`;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_ibfk_1` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_records` ADD CONSTRAINT `medical_records_ibfk_1` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescription_details` ADD CONSTRAINT `prescription_details_ibfk_1` FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescriptions` ADD CONSTRAINT `prescriptions_ibfk_1` FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `consultation_sessions` ADD CONSTRAINT `consultation_sessions_appointment_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_results` ADD CONSTRAINT `fk_lab_results_order` FOREIGN KEY (`lab_order_id`) REFERENCES `lab_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `clinical_attachments` ADD CONSTRAINT `fk_clinical_attachments_order` FOREIGN KEY (`lab_order_id`) REFERENCES `lab_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `clinical_order_events` ADD CONSTRAINT `fk_clinical_order_events_order` FOREIGN KEY (`lab_order_id`) REFERENCES `lab_orders`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;
