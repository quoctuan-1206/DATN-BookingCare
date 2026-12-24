-- CreateTable: medical_conversations
CREATE TABLE `medical_conversations` (
    `id` VARCHAR(36) NOT NULL,
    `user_id` INTEGER NOT NULL,
    `session_id` VARCHAR(64) NOT NULL,
    `title` VARCHAR(160) NULL,
    `state` ENUM('INITIAL', 'COLLECTING_SYMPTOMS', 'CLARIFYING', 'ASSESSING_RISK', 'PROVIDING_GUIDANCE', 'COMPLETED', 'EMERGENCY') NOT NULL DEFAULT 'INITIAL',
    `risk_level` ENUM('EMERGENCY', 'URGENT', 'NON_URGENT', 'SELF_CARE_INFORMATION', 'INSUFFICIENT_INFORMATION') NOT NULL DEFAULT 'INSUFFICIENT_INFORMATION',
    `summary` TEXT NULL,
    `symptom_state` JSON NULL,
    `asked_topics` JSON NULL,
    `last_message_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NULL,
    `deleted_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_medical_conv_user_session`(`user_id`, `session_id`),
    INDEX `idx_medical_conv_user_updated`(`user_id`, `updated_at`),
    INDEX `idx_medical_conv_expires`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: medical_messages
CREATE TABLE `medical_messages` (
    `id` VARCHAR(36) NOT NULL,
    `conversation_id` VARCHAR(36) NOT NULL,
    `role` ENUM('USER', 'ASSISTANT', 'SYSTEM') NOT NULL,
    `content` TEXT NOT NULL,
    `intent` ENUM('IN_SCOPE', 'EMERGENCY', 'OUT_OF_SCOPE', 'PROMPT_INJECTION', 'DATA_EXFIL', 'AMBIGUOUS') NULL,
    `state` ENUM('INITIAL', 'COLLECTING_SYMPTOMS', 'CLARIFYING', 'ASSESSING_RISK', 'PROVIDING_GUIDANCE', 'COMPLETED', 'EMERGENCY') NULL,
    `risk_level` ENUM('EMERGENCY', 'URGENT', 'NON_URGENT', 'SELF_CARE_INFORMATION', 'INSUFFICIENT_INFORMATION') NULL,
    `is_historical` BOOLEAN NOT NULL DEFAULT false,
    `prompt_version` VARCHAR(64) NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_medical_msg_conv_created`(`conversation_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: medical_assessments
CREATE TABLE `medical_assessments` (
    `id` VARCHAR(36) NOT NULL,
    `conversation_id` VARCHAR(36) NOT NULL,
    `symptom_data` JSON NOT NULL,
    `risk_level` ENUM('EMERGENCY', 'URGENT', 'NON_URGENT', 'SELF_CARE_INFORMATION', 'INSUFFICIENT_INFORMATION') NOT NULL,
    `assessment_status` ENUM('IN_PROGRESS', 'COMPLETED', 'EMERGENCY_ESCALATED') NOT NULL DEFAULT 'IN_PROGRESS',
    `red_flags` JSON NULL,
    `missing_information` JSON NULL,
    `recommended_specialty` VARCHAR(120) NULL,
    `source` VARCHAR(40) NOT NULL DEFAULT 'DETERMINISTIC_AND_LLM',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `idx_medical_assess_conv_created`(`conversation_id`, `created_at`),
    INDEX `idx_medical_assess_risk_created`(`risk_level`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable: medical_audit_events
CREATE TABLE `medical_audit_events` (
    `id` VARCHAR(36) NOT NULL,
    `request_id` VARCHAR(36) NOT NULL,
    `user_hash` VARCHAR(64) NOT NULL,
    `user_id` INTEGER NULL,
    `session_hash` VARCHAR(64) NOT NULL,
    `intent` ENUM('IN_SCOPE', 'EMERGENCY', 'OUT_OF_SCOPE', 'PROMPT_INJECTION', 'DATA_EXFIL', 'AMBIGUOUS') NOT NULL,
    `blocked_reason` VARCHAR(100) NULL,
    `tool_called` JSON NULL,
    `model_provider` VARCHAR(40) NULL,
    `model_name` VARCHAR(120) NULL,
    `prompt_version` VARCHAR(64) NULL,
    `risk_level` ENUM('EMERGENCY', 'URGENT', 'NON_URGENT', 'SELF_CARE_INFORMATION', 'INSUFFICIENT_INFORMATION') NULL,
    `latency_ms` INTEGER NOT NULL,
    `status` ENUM('SUCCESS', 'BLOCKED', 'EMERGENCY', 'FALLBACK', 'ERROR', 'RATE_LIMITED') NOT NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `uk_medical_audit_request`(`request_id`),
    INDEX `idx_medical_audit_user_hash_created`(`user_hash`, `created_at`),
    INDEX `idx_medical_audit_intent_created`(`intent`, `created_at`),
    INDEX `idx_medical_audit_status_created`(`status`, `created_at`),
    INDEX `idx_medical_audit_expires`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `medical_conversations` ADD CONSTRAINT `fk_medical_conversations_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_messages` ADD CONSTRAINT `fk_medical_messages_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `medical_conversations`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_assessments` ADD CONSTRAINT `fk_medical_assessments_conversation` FOREIGN KEY (`conversation_id`) REFERENCES `medical_conversations`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `medical_audit_events` ADD CONSTRAINT `fk_medical_audit_events_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;
