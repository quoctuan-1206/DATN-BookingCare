-- CreateTable
CREATE TABLE `appointment_reminder_emails` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `appointment_id` INTEGER NOT NULL,
    `reminder_key` VARCHAR(50) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `last_error` TEXT NULL,
    `sent_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `appointment_id`(`appointment_id` ASC),
    UNIQUE INDEX `uk_appointment_reminder_email`(`appointment_id` ASC, `reminder_key` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `appointments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `schedule_id` INTEGER NOT NULL,
    `patient_profile_id` INTEGER NOT NULL,
    `reason` TEXT NULL,
    `status` ENUM('PENDING', 'CONFIRMED', 'CHECKED_IN', 'WAITING', 'CALLED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW') NULL DEFAULT 'PENDING',
    `booking_code` VARCHAR(50) NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `exam_started_at` DATETIME(0) NULL,
    `queue_number` INTEGER NULL,
    `queue_key` VARCHAR(100) NULL,
    `check_in_at` DATETIME(0) NULL,
    `called_at` DATETIME(0) NULL,
    `started_at` DATETIME(0) NULL,
    `completed_at` DATETIME(0) NULL,
    `no_show_at` DATETIME(0) NULL,
    `consultation_type` ENUM('IN_PERSON', 'ONLINE') NOT NULL DEFAULT 'IN_PERSON',

    UNIQUE INDEX `booking_code`(`booking_code` ASC),
    INDEX `idx_appointments_check_in_at`(`check_in_at` ASC),
    INDEX `idx_appointments_status`(`status` ASC),
    INDEX `patient_profile_id`(`patient_profile_id` ASC),
    INDEX `schedule_id`(`schedule_id` ASC),
    UNIQUE INDEX `uk_appointments_queue_number`(`queue_key` ASC, `queue_number` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `articles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(255) NOT NULL,
    `slug` VARCHAR(255) NULL,
    `content_markdown` LONGTEXT NULL,
    `content_html` LONGTEXT NULL,
    `description` TEXT NULL,
    `image` TEXT NULL,
    `author_id` INTEGER NULL,
    `article_type` ENUM('DOCTOR', 'CLINIC', 'SPECIALTY', 'NEWS') NOT NULL,
    `reference_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `is_active` BOOLEAN NULL DEFAULT true,
    `is_published` BOOLEAN NULL DEFAULT false,

    INDEX `author_id`(`author_id` ASC),
    UNIQUE INDEX `slug`(`slug` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `audit_logs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NULL,
    `action` VARCHAR(64) NOT NULL,
    `resource` VARCHAR(64) NOT NULL,
    `resource_id` VARCHAR(191) NULL,
    `old_value` JSON NULL,
    `new_value` JSON NULL,
    `ip_address` VARCHAR(45) NULL,
    `user_agent` VARCHAR(512) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_audit_logs_action_created`(`action` ASC, `created_at` ASC),
    INDEX `idx_audit_logs_created_id`(`created_at` ASC, `id` ASC),
    INDEX `idx_audit_logs_resource_created`(`resource` ASC, `created_at` ASC),
    INDEX `idx_audit_logs_resource_id_created`(`resource_id` ASC, `created_at` ASC),
    INDEX `idx_audit_logs_resource_target_created`(`resource` ASC, `resource_id` ASC, `created_at` ASC),
    INDEX `idx_audit_logs_user_created`(`user_id` ASC, `created_at` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clinical_attachments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `lab_order_id` INTEGER NOT NULL,
    `kind` ENUM('IMAGE', 'DOCUMENT', 'VIDEO', 'OTHER') NOT NULL DEFAULT 'DOCUMENT',
    `original_name` VARCHAR(255) NOT NULL,
    `storage_path` VARCHAR(255) NOT NULL,
    `mime_type` VARCHAR(100) NOT NULL,
    `file_size` INTEGER NOT NULL,
    `uploaded_by` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_clinical_attachments_order_kind`(`lab_order_id` ASC, `kind` ASC),
    INDEX `idx_clinical_attachments_uploader`(`uploaded_by` ASC),
    UNIQUE INDEX `uk_clinical_attachments_storage_path`(`storage_path` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clinical_order_events` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `lab_order_id` INTEGER NOT NULL,
    `event_type` ENUM('CREATED', 'STATUS_CHANGED', 'RESULT_UPDATED', 'ATTACHMENT_ADDED', 'ATTACHMENT_REMOVED', 'REOPENED') NOT NULL,
    `from_status` ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NULL,
    `to_status` ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NULL,
    `actor_id` INTEGER NULL,
    `reason` TEXT NULL,
    `metadata` JSON NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_clinical_order_events_actor`(`actor_id` ASC),
    INDEX `idx_clinical_order_events_order_created`(`lab_order_id` ASC, `created_at` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `clinics` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `address` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `email` VARCHAR(100) NULL,
    `description` TEXT NULL,
    `specialties_content` TEXT NULL,
    `equipment_content` TEXT NULL,
    `image` TEXT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `is_active` BOOLEAN NULL DEFAULT true,

    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `consultation_sessions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `appointment_id` INTEGER NOT NULL,
    `room_id` VARCHAR(64) NOT NULL,
    `status` ENUM('WAITING', 'CONNECTING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'WAITING',
    `started_at` DATETIME(0) NULL,
    `ended_at` DATETIME(0) NULL,
    `duration_seconds` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_consultation_sessions_status_started`(`status` ASC, `started_at` ASC),
    UNIQUE INDEX `uk_consultation_sessions_appointment`(`appointment_id` ASC),
    UNIQUE INDEX `uk_consultation_sessions_room`(`room_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `doctor_profiles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `position` VARCHAR(100) NULL,
    `degree` VARCHAR(100) NULL,
    `experience_years` INTEGER NULL DEFAULT 0,
    `consultation_fee` DECIMAL(10, 2) NULL DEFAULT 0.00,
    `biography` TEXT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `user_id`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `doctor_workplaces` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `doctor_id` INTEGER NOT NULL,
    `clinic_id` INTEGER NOT NULL,
    `specialty_id` INTEGER NOT NULL,
    `consultation_fee` DECIMAL(10, 2) NULL DEFAULT 0.00,
    `room` VARCHAR(50) NULL,
    `position` VARCHAR(100) NULL,
    `is_active` BOOLEAN NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `clinic_id`(`clinic_id` ASC),
    INDEX `idx_doctor_clinic`(`doctor_id` ASC, `clinic_id` ASC),
    INDEX `specialty_id`(`specialty_id` ASC),
    UNIQUE INDEX `uk_doctor_workplace`(`doctor_id` ASC, `clinic_id` ASC, `specialty_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_allocations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `transaction_id` INTEGER NOT NULL,
    `batch_id` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,

    INDEX `fk_inventory_allocation_tx`(`transaction_id` ASC),
    INDEX `idx_inventory_allocation_batch`(`batch_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_batches` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `medicine_id` INTEGER NOT NULL,
    `batch_code` VARCHAR(100) NOT NULL,
    `received_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `expires_at` DATE NULL,
    `quantity_received` INTEGER NOT NULL,
    `quantity_remaining` INTEGER NOT NULL,
    `unit_cost` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `supplier` VARCHAR(255) NULL,
    `is_locked` BOOLEAN NOT NULL DEFAULT false,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `clinic_id` INTEGER NULL,

    INDEX `idx_inventory_batch_issue`(`medicine_id` ASC, `expires_at` ASC, `received_at` ASC),
    INDEX `idx_inventory_batches_clinic_medicine`(`clinic_id` ASC, `medicine_id` ASC),
    UNIQUE INDEX `uk_inventory_batch_medicine_code`(`medicine_id` ASC, `batch_code` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_transactions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `medicine_id` INTEGER NOT NULL,
    `kind` ENUM('RECEIPT', 'ISSUE', 'ADJUSTMENT', 'EXPIRED', 'RETURN') NOT NULL,
    `quantity` INTEGER NOT NULL,
    `reference_type` VARCHAR(40) NULL,
    `reference_id` INTEGER NULL,
    `note` TEXT NULL,
    `actor_id` INTEGER NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `clinic_id` INTEGER NULL,

    INDEX `idx_inventory_transactions_clinic_created`(`clinic_id` ASC, `created_at` ASC),
    INDEX `idx_inventory_tx_medicine_created`(`medicine_id` ASC, `created_at` ASC),
    INDEX `idx_inventory_tx_reference`(`reference_type` ASC, `reference_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `invoices` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `appointment_id` INTEGER NOT NULL,
    `invoice_type` ENUM('CLINIC_FEE', 'MEDICINE_FEE') NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `payment_method` ENUM('CASH', 'VNPAY', 'MOMO', 'BANK_TRANSFER') NULL DEFAULT 'CASH',
    `payment_status` ENUM('UNPAID', 'PAID', 'REFUNDED') NULL DEFAULT 'UNPAID',
    `transaction_id` VARCHAR(100) NULL,
    `payment_date` DATETIME(0) NULL,
    `payment_expires_at` DATETIME(0) NULL,
    `vnp_txn_ref` VARCHAR(100) NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `appointment_id`(`appointment_id` ASC),
    INDEX `idx_invoices_payment_expiry`(`payment_status` ASC, `payment_expires_at` ASC),
    UNIQUE INDEX `uk_invoices_vnp_txn_ref`(`vnp_txn_ref` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lab_orders` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `service_type` ENUM('LAB', 'XRAY', 'ULTRASOUND', 'ENDOSCOPY', 'ECG') NOT NULL DEFAULT 'LAB',
    `appointment_id` INTEGER NULL,
    `lab_schedule_id` INTEGER NULL,
    `patient_id` INTEGER NOT NULL,
    `doctor_id` INTEGER NULL,
    `accepted_by` INTEGER NULL,
    `performed_by` INTEGER NULL,
    `booking_code` VARCHAR(50) NULL,
    `indication` TEXT NULL,
    `preparation_note` TEXT NULL,
    `patient_note` TEXT NULL,
    `result_file_name` VARCHAR(255) NULL,
    `result_file_path` VARCHAR(255) NULL,
    `result_file_type` VARCHAR(100) NULL,
    `result_file_size` INTEGER NULL,
    `result_uploaded_at` DATETIME(0) NULL,
    `status` ENUM('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `payment_amount` DECIMAL(10, 2) NULL,
    `payment_method` ENUM('CASH', 'VNPAY', 'MOMO', 'BANK_TRANSFER') NULL,
    `payment_status` ENUM('UNPAID', 'PAID', 'REFUNDED') NULL,
    `payment_date` DATETIME(0) NULL,
    `payment_expires_at` DATETIME(0) NULL,
    `vnp_txn_ref` VARCHAR(100) NULL,
    `transaction_id` VARCHAR(100) NULL,
    `ordered_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `started_at` DATETIME(0) NULL,
    `performed_at` DATETIME(0) NULL,
    `completed_at` DATETIME(0) NULL,
    `cancelled_at` DATETIME(0) NULL,
    `cancellation_reason` TEXT NULL,
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `clinic_id` INTEGER NULL,

    INDEX `idx_lab_orders_accepted_by`(`accepted_by` ASC),
    INDEX `idx_lab_orders_appointment`(`appointment_id` ASC),
    INDEX `idx_lab_orders_clinic_status_ordered`(`clinic_id` ASC, `service_type` ASC, `status` ASC, `ordered_at` ASC),
    INDEX `idx_lab_orders_doctor`(`doctor_id` ASC),
    INDEX `idx_lab_orders_doctor_ordered`(`doctor_id` ASC, `ordered_at` ASC),
    INDEX `idx_lab_orders_patient`(`patient_id` ASC),
    INDEX `idx_lab_orders_patient_ordered`(`patient_id` ASC, `ordered_at` ASC),
    INDEX `idx_lab_orders_payment_expiry`(`payment_status` ASC, `payment_expires_at` ASC),
    INDEX `idx_lab_orders_performed_by`(`performed_by` ASC),
    INDEX `idx_lab_orders_schedule`(`lab_schedule_id` ASC),
    INDEX `idx_lab_orders_status`(`status` ASC),
    INDEX `idx_lab_orders_type_status_ordered`(`service_type` ASC, `status` ASC, `ordered_at` ASC),
    UNIQUE INDEX `uk_lab_orders_booking_code`(`booking_code` ASC),
    UNIQUE INDEX `uk_lab_orders_vnp_txn_ref`(`vnp_txn_ref` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lab_results` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `lab_order_id` INTEGER NOT NULL,
    `test_id` INTEGER NOT NULL,
    `service_name_snapshot` VARCHAR(255) NULL,
    `price_snapshot` DECIMAL(10, 2) NULL,
    `result` TEXT NULL,
    `unit` VARCHAR(50) NULL,
    `reference_range` VARCHAR(255) NULL,
    `findings` TEXT NULL,
    `conclusion` TEXT NULL,
    `measurements` JSON NULL,
    `note` TEXT NULL,
    `created_by` INTEGER NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_lab_results_creator`(`created_by` ASC),
    INDEX `idx_lab_results_test`(`test_id` ASC),
    UNIQUE INDEX `uk_lab_order_test`(`lab_order_id` ASC, `test_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lab_schedules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `service_type` ENUM('LAB', 'XRAY', 'ULTRASOUND', 'ENDOSCOPY', 'ECG') NOT NULL DEFAULT 'LAB',
    `clinic_id` INTEGER NOT NULL,
    `work_date` DATE NOT NULL,
    `start_time` TIME(0) NOT NULL,
    `end_time` TIME(0) NOT NULL,
    `max_orders` INTEGER NOT NULL DEFAULT 10,
    `booked_orders` INTEGER NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_lab_schedules_active`(`is_active` ASC),
    INDEX `idx_lab_schedules_clinic`(`clinic_id` ASC),
    INDEX `idx_lab_schedules_date`(`work_date` ASC),
    INDEX `idx_lab_schedules_type_date_active`(`service_type` ASC, `work_date` ASC, `is_active` ASC),
    UNIQUE INDEX `uk_lab_schedule`(`clinic_id` ASC, `service_type` ASC, `work_date` ASC, `start_time` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lab_tests` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `service_type` ENUM('LAB', 'XRAY', 'ULTRASOUND', 'ENDOSCOPY', 'ECG') NOT NULL DEFAULT 'LAB',
    `booking_mode` ENUM('DOCTOR_ORDER', 'SELF_BOOKING') NOT NULL DEFAULT 'DOCTOR_ORDER',
    `name` VARCHAR(255) NOT NULL,
    `image` VARCHAR(500) NULL,
    `description` TEXT NULL,
    `preparation_instructions` TEXT NULL,
    `estimated_duration_minutes` INTEGER NULL,
    `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_lab_tests_active`(`is_active` ASC),
    INDEX `idx_lab_tests_booking_active`(`booking_mode` ASC, `is_active` ASC),
    INDEX `idx_lab_tests_type_active`(`service_type` ASC, `is_active` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `medical_records` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `appointment_id` INTEGER NOT NULL,
    `symptoms` TEXT NULL,
    `blood_pressure` VARCHAR(20) NULL,
    `heart_rate` INTEGER NULL,
    `temperature` DECIMAL(4, 1) NULL,
    `spo2` INTEGER NULL,
    `respiratory_rate` INTEGER NULL,
    `weight` DECIMAL(5, 2) NULL,
    `height` DECIMAL(5, 2) NULL,
    `clinical_examination` TEXT NULL,
    `diagnosis` TEXT NULL,
    `icd10_code` VARCHAR(20) NULL,
    `secondary_diagnosis` TEXT NULL,
    `assessment` TEXT NULL,
    `follow_up_date` DATE NULL,
    `conclusion` TEXT NULL,
    `note` TEXT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `appointment_id`(`appointment_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `medicines` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `unit` VARCHAR(50) NULL,
    `price` DECIMAL(10, 2) NULL,
    `description` TEXT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `minimum_stock` INTEGER NOT NULL DEFAULT 0,
    `issue_strategy` ENUM('FIFO', 'FEFO') NOT NULL DEFAULT 'FEFO',

    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `title` VARCHAR(255) NULL,
    `content` TEXT NULL,
    `is_read` BOOLEAN NULL DEFAULT false,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `link` VARCHAR(255) NULL,
    `type` VARCHAR(50) NULL,

    INDEX `user_id`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `otp_verifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(191) NOT NULL,
    `otp` VARCHAR(191) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `verified` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `otp_verifications_email_idx`(`email` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_allergies` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `patient_profile_id` INTEGER NOT NULL,
    `allergen` VARCHAR(255) NOT NULL,
    `allergy_type` VARCHAR(30) NOT NULL DEFAULT 'OTHER',
    `reaction` TEXT NULL,
    `severity` VARCHAR(20) NULL,
    `reported_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `confirmation_status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    `confirmed_by` INTEGER NULL,
    `confirmed_at` DATETIME(0) NULL,
    `deleted_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `source` VARCHAR(30) NOT NULL DEFAULT 'PATIENT',
    `reported_by` INTEGER NULL,

    INDEX `idx_patient_allergies_confirmer`(`confirmed_by` ASC),
    INDEX `idx_patient_allergies_profile`(`patient_profile_id` ASC, `deleted_at` ASC, `created_at` ASC),
    INDEX `idx_patient_allergies_reporter`(`reported_by` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_conditions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `patient_profile_id` INTEGER NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `recorded_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `status` VARCHAR(20) NOT NULL DEFAULT 'MONITORING',
    `note` TEXT NULL,
    `medical_record_id` INTEGER NULL,
    `recorded_by` INTEGER NULL,
    `confirmed_by` INTEGER NULL,
    `confirmed_at` DATETIME(0) NULL,
    `confirmation_status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `deleted_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_patient_conditions_confirmer`(`confirmed_by` ASC),
    INDEX `idx_patient_conditions_medical_record`(`medical_record_id` ASC),
    INDEX `idx_patient_conditions_profile`(`patient_profile_id` ASC, `deleted_at` ASC, `status` ASC),
    INDEX `idx_patient_conditions_recorded_by`(`recorded_by` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_medical_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `patient_profile_id` INTEGER NOT NULL,
    `title` VARCHAR(255) NOT NULL,
    `discovered_at` DATE NULL,
    `description` TEXT NULL,
    `surgery_history` TEXT NULL,
    `family_history` TEXT NULL,
    `source` VARCHAR(30) NOT NULL DEFAULT 'PATIENT',
    `confirmation_status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `confirmed_by` INTEGER NULL,
    `confirmed_at` DATETIME(0) NULL,
    `deleted_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `reported_by` INTEGER NULL,

    INDEX `idx_patient_history_confirmer`(`confirmed_by` ASC),
    INDEX `idx_patient_history_profile`(`patient_profile_id` ASC, `deleted_at` ASC, `created_at` ASC),
    INDEX `idx_patient_history_reporter`(`reported_by` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_profiles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `account_id` INTEGER NOT NULL,
    `full_name` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `gender` ENUM('Male', 'Female', 'Other') NOT NULL,
    `date_of_birth` DATE NOT NULL,
    `relationship` VARCHAR(50) NULL DEFAULT 'Self',
    `blood_type` VARCHAR(5) NULL,
    `height` DECIMAL(5, 2) NULL,
    `weight` DECIMAL(5, 2) NULL,
    `insurance_number` VARCHAR(100) NULL,
    `emergency_contact` VARCHAR(100) NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `account_id`(`account_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `patient_vitals` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `patient_profile_id` INTEGER NOT NULL,
    `type` VARCHAR(30) NOT NULL,
    `value` DECIMAL(10, 2) NOT NULL,
    `secondary_value` DECIMAL(10, 2) NULL,
    `unit` VARCHAR(20) NOT NULL,
    `measured_at` DATETIME(0) NOT NULL,
    `source` VARCHAR(30) NOT NULL DEFAULT 'PATIENT',
    `recorded_by` INTEGER NULL,
    `deleted_at` DATETIME(0) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_patient_vitals_profile`(`patient_profile_id` ASC, `deleted_at` ASC, `measured_at` ASC),
    INDEX `idx_patient_vitals_recorder`(`recorded_by` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prescription_details` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `prescription_id` INTEGER NOT NULL,
    `medicine_id` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `price_at_sale` DECIMAL(10, 2) NOT NULL,
    `dosage` VARCHAR(255) NULL,
    `instruction` TEXT NULL,

    INDEX `medicine_id`(`medicine_id` ASC),
    INDEX `prescription_id`(`prescription_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prescriptions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `medical_record_id` INTEGER NOT NULL,
    `note` TEXT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `follow_up_days` INTEGER NULL,

    UNIQUE INDEX `medical_record_id`(`medical_record_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `refresh_tokens` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `token` TEXT NOT NULL,
    `expires_at` DATETIME(0) NOT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `user_id`(`user_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `reviews` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `doctor_id` INTEGER NOT NULL,
    `patient_profile_id` INTEGER NOT NULL,
    `appointment_id` INTEGER NOT NULL,
    `rating` TINYINT NULL,
    `comment` TEXT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `appointment_id`(`appointment_id` ASC),
    INDEX `doctor_id`(`doctor_id` ASC),
    INDEX `patient_profile_id`(`patient_profile_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roles` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(50) NOT NULL,
    `description` VARCHAR(255) NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `name`(`name` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `schedules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `doctor_workplace_id` INTEGER NOT NULL,
    `work_date` DATE NOT NULL,
    `start_time` TIME(0) NOT NULL,
    `end_time` TIME(0) NOT NULL,
    `max_patients` INTEGER NULL DEFAULT 10,
    `booked_patients` INTEGER NULL DEFAULT 0,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `consultation_type` ENUM('IN_PERSON', 'ONLINE') NOT NULL DEFAULT 'IN_PERSON',

    UNIQUE INDEX `uk_schedule`(`doctor_workplace_id` ASC, `work_date` ASC, `start_time` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `specialties` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `image` TEXT NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `is_active` BOOLEAN NULL DEFAULT true,

    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `system_settings` (
    `id` INTEGER NOT NULL,
    `site_name` VARCHAR(150) NOT NULL DEFAULT 'MediUTE',
    `support_email` VARCHAR(150) NULL,
    `hotline` VARCHAR(50) NULL,
    `address` TEXT NULL,
    `updated_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(100) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `first_name` VARCHAR(100) NOT NULL,
    `last_name` VARCHAR(100) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `gender` ENUM('Male', 'Female', 'Other') NULL,
    `date_of_birth` DATE NULL,
    `address` VARCHAR(255) NULL,
    `avatar` TEXT NULL,
    `role_id` INTEGER NOT NULL,
    `is_active` BOOLEAN NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `clinic_id` INTEGER NULL,

    UNIQUE INDEX `email`(`email` ASC),
    INDEX `idx_user_email`(`email` ASC),
    INDEX `idx_user_phone`(`phone` ASC),
    INDEX `idx_users_clinic`(`clinic_id` ASC),
    INDEX `role_id`(`role_id` ASC),
    PRIMARY KEY (`id` ASC)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `appointment_reminder_emails` ADD CONSTRAINT `appointment_reminder_emails_ibfk_1` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_ibfk_1` FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `appointments` ADD CONSTRAINT `appointments_ibfk_2` FOREIGN KEY (`patient_profile_id`) REFERENCES `patient_profiles`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `articles` ADD CONSTRAINT `articles_ibfk_1` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `audit_logs` ADD CONSTRAINT `fk_audit_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `clinical_attachments` ADD CONSTRAINT `fk_clinical_attachments_order` FOREIGN KEY (`lab_order_id`) REFERENCES `lab_orders`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `clinical_attachments` ADD CONSTRAINT `fk_clinical_attachments_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `clinical_order_events` ADD CONSTRAINT `fk_clinical_order_events_actor` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `clinical_order_events` ADD CONSTRAINT `fk_clinical_order_events_order` FOREIGN KEY (`lab_order_id`) REFERENCES `lab_orders`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `consultation_sessions` ADD CONSTRAINT `consultation_sessions_appointment_fk` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `doctor_profiles` ADD CONSTRAINT `doctor_profiles_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `doctor_workplaces` ADD CONSTRAINT `doctor_workplaces_ibfk_1` FOREIGN KEY (`doctor_id`) REFERENCES `doctor_profiles`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `doctor_workplaces` ADD CONSTRAINT `doctor_workplaces_ibfk_2` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `doctor_workplaces` ADD CONSTRAINT `doctor_workplaces_ibfk_3` FOREIGN KEY (`specialty_id`) REFERENCES `specialties`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `inventory_allocations` ADD CONSTRAINT `fk_inventory_allocation_batch` FOREIGN KEY (`batch_id`) REFERENCES `inventory_batches`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `inventory_allocations` ADD CONSTRAINT `fk_inventory_allocation_tx` FOREIGN KEY (`transaction_id`) REFERENCES `inventory_transactions`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `inventory_batches` ADD CONSTRAINT `fk_inventory_batch_medicine` FOREIGN KEY (`medicine_id`) REFERENCES `medicines`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `inventory_batches` ADD CONSTRAINT `fk_inventory_batches_clinic` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `inventory_transactions` ADD CONSTRAINT `fk_inventory_transactions_clinic` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `inventory_transactions` ADD CONSTRAINT `fk_inventory_tx_medicine` FOREIGN KEY (`medicine_id`) REFERENCES `medicines`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `invoices` ADD CONSTRAINT `invoices_ibfk_1` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_accepted_by` FOREIGN KEY (`accepted_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_clinic` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_doctor` FOREIGN KEY (`doctor_id`) REFERENCES `users`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_patient` FOREIGN KEY (`patient_id`) REFERENCES `patient_profiles`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_performed_by` FOREIGN KEY (`performed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_orders` ADD CONSTRAINT `fk_lab_orders_schedule` FOREIGN KEY (`lab_schedule_id`) REFERENCES `lab_schedules`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_results` ADD CONSTRAINT `fk_lab_results_creator` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_results` ADD CONSTRAINT `fk_lab_results_order` FOREIGN KEY (`lab_order_id`) REFERENCES `lab_orders`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_results` ADD CONSTRAINT `fk_lab_results_test` FOREIGN KEY (`test_id`) REFERENCES `lab_tests`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lab_schedules` ADD CONSTRAINT `fk_lab_schedules_clinic` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_records` ADD CONSTRAINT `medical_records_ibfk_1` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `patient_allergies` ADD CONSTRAINT `fk_patient_allergies_confirmer` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_allergies` ADD CONSTRAINT `fk_patient_allergies_profile` FOREIGN KEY (`patient_profile_id`) REFERENCES `patient_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_allergies` ADD CONSTRAINT `fk_patient_allergies_reporter` FOREIGN KEY (`reported_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_conditions` ADD CONSTRAINT `fk_patient_conditions_confirmer` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_conditions` ADD CONSTRAINT `fk_patient_conditions_medical_record` FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_conditions` ADD CONSTRAINT `fk_patient_conditions_profile` FOREIGN KEY (`patient_profile_id`) REFERENCES `patient_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_conditions` ADD CONSTRAINT `fk_patient_conditions_recorded_by` FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_medical_history` ADD CONSTRAINT `fk_patient_history_confirmer` FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_medical_history` ADD CONSTRAINT `fk_patient_history_profile` FOREIGN KEY (`patient_profile_id`) REFERENCES `patient_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_medical_history` ADD CONSTRAINT `fk_patient_history_reporter` FOREIGN KEY (`reported_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_profiles` ADD CONSTRAINT `patient_profiles_ibfk_1` FOREIGN KEY (`account_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `patient_vitals` ADD CONSTRAINT `fk_patient_vitals_profile` FOREIGN KEY (`patient_profile_id`) REFERENCES `patient_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `patient_vitals` ADD CONSTRAINT `fk_patient_vitals_recorder` FOREIGN KEY (`recorded_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `prescription_details` ADD CONSTRAINT `prescription_details_ibfk_1` FOREIGN KEY (`prescription_id`) REFERENCES `prescriptions`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescription_details` ADD CONSTRAINT `prescription_details_ibfk_2` FOREIGN KEY (`medicine_id`) REFERENCES `medicines`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `prescriptions` ADD CONSTRAINT `prescriptions_ibfk_1` FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_ibfk_1` FOREIGN KEY (`doctor_id`) REFERENCES `users`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_ibfk_2` FOREIGN KEY (`patient_profile_id`) REFERENCES `patient_profiles`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_ibfk_3` FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `schedules` ADD CONSTRAINT `schedules_ibfk_1` FOREIGN KEY (`doctor_workplace_id`) REFERENCES `doctor_workplaces`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `fk_users_clinic` FOREIGN KEY (`clinic_id`) REFERENCES `clinics`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_ibfk_1` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;
