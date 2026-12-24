-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "invoices_invoice_type" AS ENUM ('CLINIC_FEE', 'MEDICINE_FEE');

-- CreateEnum
CREATE TYPE "inventory_issue_strategy" AS ENUM ('FIFO', 'FEFO');

-- CreateEnum
CREATE TYPE "inventory_transaction_kind" AS ENUM ('RECEIPT', 'ISSUE', 'ADJUSTMENT', 'EXPIRED', 'RETURN');

-- CreateEnum
CREATE TYPE "appointments_status" AS ENUM ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'WAITING', 'CALLED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "consultation_type" AS ENUM ('IN_PERSON', 'ONLINE');

-- CreateEnum
CREATE TYPE "consultation_session_status" AS ENUM ('WAITING', 'CONNECTING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "medical_record_status" AS ENUM ('DRAFT', 'FINALIZED');

-- CreateEnum
CREATE TYPE "prescription_status" AS ENUM ('DRAFT', 'ISSUED', 'VOIDED');

-- CreateEnum
CREATE TYPE "prescription_status_source" AS ENUM ('USER', 'BACKFILL');

-- CreateEnum
CREATE TYPE "invoices_payment_method" AS ENUM ('CASH', 'VNPAY', 'MOMO', 'BANK_TRANSFER');

-- CreateEnum
CREATE TYPE "patient_profiles_gender" AS ENUM ('Male', 'Female', 'Other');

-- CreateEnum
CREATE TYPE "invoices_payment_status" AS ENUM ('UNPAID', 'PAID', 'REFUNDED');

-- CreateEnum
CREATE TYPE "users_gender" AS ENUM ('Male', 'Female', 'Other');

-- CreateEnum
CREATE TYPE "articles_article_type" AS ENUM ('DOCTOR', 'CLINIC', 'SPECIALTY', 'NEWS');

-- CreateEnum
CREATE TYPE "lab_orders_status" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "clinical_service_type" AS ENUM ('LAB', 'XRAY', 'ULTRASOUND', 'ENDOSCOPY', 'ECG');

-- CreateEnum
CREATE TYPE "clinical_booking_mode" AS ENUM ('DOCTOR_ORDER', 'SELF_BOOKING');

-- CreateEnum
CREATE TYPE "clinical_attachment_kind" AS ENUM ('IMAGE', 'DOCUMENT', 'VIDEO', 'OTHER');

-- CreateEnum
CREATE TYPE "clinical_order_event_type" AS ENUM ('CREATED', 'STATUS_CHANGED', 'RESULT_UPDATED', 'ATTACHMENT_ADDED', 'ATTACHMENT_REMOVED', 'REOPENED');

-- CreateEnum
CREATE TYPE "medical_intent" AS ENUM ('IN_SCOPE', 'EMERGENCY', 'OUT_OF_SCOPE', 'PROMPT_INJECTION', 'DATA_EXFIL', 'AMBIGUOUS');

-- CreateEnum
CREATE TYPE "medical_conversation_state" AS ENUM ('INITIAL', 'COLLECTING_SYMPTOMS', 'CLARIFYING', 'ASSESSING_RISK', 'PROVIDING_GUIDANCE', 'COMPLETED', 'EMERGENCY');

-- CreateEnum
CREATE TYPE "medical_risk_level" AS ENUM ('EMERGENCY', 'URGENT', 'NON_URGENT', 'SELF_CARE_INFORMATION', 'INSUFFICIENT_INFORMATION');

-- CreateEnum
CREATE TYPE "medical_message_role" AS ENUM ('USER', 'ASSISTANT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "medical_assessment_status" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'EMERGENCY_ESCALATED');

-- CreateEnum
CREATE TYPE "medical_audit_status" AS ENUM ('SUCCESS', 'BLOCKED', 'EMERGENCY', 'FALLBACK', 'ERROR', 'RATE_LIMITED');

-- CreateTable
CREATE TABLE "appointments" (
    "id" SERIAL NOT NULL,
    "schedule_id" INTEGER NOT NULL,
    "patient_profile_id" INTEGER NOT NULL,
    "consultation_type" "consultation_type" NOT NULL DEFAULT 'IN_PERSON',
    "reason" TEXT,
    "status" "appointments_status" DEFAULT 'PENDING',
    "booking_code" VARCHAR(50),
    "exam_started_at" TIMESTAMP(0),
    "queue_number" INTEGER,
    "queue_key" VARCHAR(100),
    "check_in_at" TIMESTAMP(0),
    "called_at" TIMESTAMP(0),
    "started_at" TIMESTAMP(0),
    "completed_at" TIMESTAMP(0),
    "no_show_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "articles" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "slug" VARCHAR(255),
    "content_markdown" TEXT,
    "content_html" TEXT,
    "description" TEXT,
    "image" TEXT,
    "author_id" INTEGER,
    "article_type" "articles_article_type" NOT NULL,
    "reference_id" INTEGER,
    "is_published" BOOLEAN DEFAULT false,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinics" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "address" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(20),
    "email" VARCHAR(100),
    "description" TEXT,
    "specialties_content" TEXT,
    "equipment_content" TEXT,
    "image" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_profiles" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "position" VARCHAR(100),
    "degree" VARCHAR(100),
    "experience_years" INTEGER DEFAULT 0,
    "consultation_fee" DECIMAL(10,2) DEFAULT 0.00,
    "biography" TEXT,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doctor_workplaces" (
    "id" SERIAL NOT NULL,
    "doctor_id" INTEGER NOT NULL,
    "clinic_id" INTEGER NOT NULL,
    "specialty_id" INTEGER NOT NULL,
    "consultation_fee" DECIMAL(10,2) DEFAULT 0.00,
    "room" VARCHAR(50),
    "position" VARCHAR(100),
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doctor_workplaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" SERIAL NOT NULL,
    "appointment_id" INTEGER NOT NULL,
    "invoice_type" "invoices_invoice_type" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "payment_method" "invoices_payment_method" DEFAULT 'CASH',
    "payment_status" "invoices_payment_status" DEFAULT 'UNPAID',
    "transaction_id" VARCHAR(100),
    "payment_date" TIMESTAMP(0),
    "payment_expires_at" TIMESTAMP(0),
    "vnp_txn_ref" VARCHAR(100),
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_records" (
    "id" SERIAL NOT NULL,
    "appointment_id" INTEGER NOT NULL,
    "symptoms" TEXT,
    "blood_pressure" VARCHAR(20),
    "heart_rate" INTEGER,
    "temperature" DECIMAL(4,1),
    "spo2" INTEGER,
    "respiratory_rate" INTEGER,
    "weight" DECIMAL(5,2),
    "height" DECIMAL(5,2),
    "clinical_examination" TEXT,
    "diagnosis" TEXT,
    "icd10_code" VARCHAR(20),
    "secondary_diagnosis" TEXT,
    "assessment" TEXT,
    "follow_up_date" DATE,
    "conclusion" TEXT,
    "note" TEXT,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "status" "medical_record_status" NOT NULL DEFAULT 'DRAFT',
    "finalized_at" TIMESTAMP(0),
    "finalized_by" INTEGER,
    "created_by" INTEGER,
    "late_entry_reason" TEXT,

    CONSTRAINT "medical_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_record_addenda" (
    "id" SERIAL NOT NULL,
    "medical_record_id" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "references_addendum_id" INTEGER,

    CONSTRAINT "medical_record_addenda_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medicines" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "unit" VARCHAR(50),
    "price" DECIMAL(10,2),
    "description" TEXT,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "minimum_stock" INTEGER NOT NULL DEFAULT 0,
    "issue_strategy" "inventory_issue_strategy" NOT NULL DEFAULT 'FEFO',

    CONSTRAINT "medicines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_batches" (
    "id" SERIAL NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "clinic_id" INTEGER,
    "batch_code" VARCHAR(100) NOT NULL,
    "received_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" DATE,
    "quantity_received" INTEGER NOT NULL,
    "quantity_remaining" INTEGER NOT NULL,
    "unit_cost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "supplier" VARCHAR(255),
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_transactions" (
    "id" SERIAL NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "clinic_id" INTEGER,
    "kind" "inventory_transaction_kind" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reference_type" VARCHAR(40),
    "reference_id" INTEGER,
    "note" TEXT,
    "actor_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_allocations" (
    "id" SERIAL NOT NULL,
    "transaction_id" INTEGER NOT NULL,
    "batch_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "inventory_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "title" VARCHAR(255),
    "content" TEXT,
    "link" VARCHAR(255),
    "type" VARCHAR(50),
    "is_read" BOOLEAN DEFAULT false,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_profiles" (
    "id" SERIAL NOT NULL,
    "account_id" INTEGER NOT NULL,
    "full_name" VARCHAR(150) NOT NULL,
    "phone" VARCHAR(20),
    "gender" "patient_profiles_gender" NOT NULL,
    "date_of_birth" DATE NOT NULL,
    "relationship" VARCHAR(50) DEFAULT 'Self',
    "blood_type" VARCHAR(5),
    "height" DECIMAL(5,2),
    "weight" DECIMAL(5,2),
    "insurance_number" VARCHAR(100),
    "emergency_contact" VARCHAR(100),
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_medical_history" (
    "id" SERIAL NOT NULL,
    "patient_profile_id" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "discovered_at" DATE,
    "description" TEXT,
    "surgery_history" TEXT,
    "family_history" TEXT,
    "source" VARCHAR(30) NOT NULL DEFAULT 'PATIENT',
    "reported_by" INTEGER,
    "confirmation_status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "confirmed_by" INTEGER,
    "confirmed_at" TIMESTAMP(0),
    "deleted_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_medical_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_allergies" (
    "id" SERIAL NOT NULL,
    "patient_profile_id" INTEGER NOT NULL,
    "allergen" VARCHAR(255) NOT NULL,
    "allergy_type" VARCHAR(30) NOT NULL DEFAULT 'OTHER',
    "source" VARCHAR(30) NOT NULL DEFAULT 'PATIENT',
    "reported_by" INTEGER,
    "reaction" TEXT,
    "severity" VARCHAR(20),
    "reported_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmation_status" VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    "confirmed_by" INTEGER,
    "confirmed_at" TIMESTAMP(0),
    "deleted_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_allergies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_conditions" (
    "id" SERIAL NOT NULL,
    "patient_profile_id" INTEGER NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "recorded_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" VARCHAR(20) NOT NULL DEFAULT 'MONITORING',
    "note" TEXT,
    "medical_record_id" INTEGER,
    "recorded_by" INTEGER,
    "confirmed_by" INTEGER,
    "confirmed_at" TIMESTAMP(0),
    "confirmation_status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "deleted_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_conditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_vitals" (
    "id" SERIAL NOT NULL,
    "patient_profile_id" INTEGER NOT NULL,
    "type" VARCHAR(30) NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "secondary_value" DECIMAL(10,2),
    "unit" VARCHAR(20) NOT NULL,
    "measured_at" TIMESTAMP(0) NOT NULL,
    "source" VARCHAR(30) NOT NULL DEFAULT 'PATIENT',
    "recorded_by" INTEGER,
    "deleted_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "patient_vitals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescription_details" (
    "id" SERIAL NOT NULL,
    "prescription_id" INTEGER NOT NULL,
    "medicine_id" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "price_at_sale" DECIMAL(10,2) NOT NULL,
    "dosage" VARCHAR(255),
    "instruction" TEXT,

    CONSTRAINT "prescription_details_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prescriptions" (
    "id" SERIAL NOT NULL,
    "medical_record_id" INTEGER NOT NULL,
    "note" TEXT,
    "follow_up_days" INTEGER,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0),
    "status" "prescription_status" NOT NULL DEFAULT 'DRAFT',
    "status_source" "prescription_status_source" NOT NULL DEFAULT 'USER',
    "version_number" INTEGER NOT NULL DEFAULT 1,
    "previous_prescription_id" INTEGER,
    "created_by" INTEGER,
    "issued_by" INTEGER,
    "issued_at" TIMESTAMP(0),
    "voided_by" INTEGER,
    "voided_at" TIMESTAMP(0),
    "void_reason" TEXT,
    "late_entry_reason" TEXT,

    CONSTRAINT "prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMP(0) NOT NULL,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" SERIAL NOT NULL,
    "doctor_id" INTEGER NOT NULL,
    "patient_profile_id" INTEGER NOT NULL,
    "appointment_id" INTEGER NOT NULL,
    "rating" SMALLINT,
    "comment" TEXT,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "description" VARCHAR(255),
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedules" (
    "id" SERIAL NOT NULL,
    "doctor_workplace_id" INTEGER NOT NULL,
    "work_date" DATE NOT NULL,
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0) NOT NULL,
    "max_patients" INTEGER DEFAULT 10,
    "booked_patients" INTEGER DEFAULT 0,
    "consultation_type" "consultation_type" NOT NULL DEFAULT 'IN_PERSON',
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consultation_sessions" (
    "id" SERIAL NOT NULL,
    "appointment_id" INTEGER NOT NULL,
    "room_id" VARCHAR(64) NOT NULL,
    "status" "consultation_session_status" NOT NULL DEFAULT 'WAITING',
    "started_at" TIMESTAMP(0),
    "ended_at" TIMESTAMP(0),
    "duration_seconds" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consultation_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "specialties" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "image" TEXT,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "specialties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(100) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(20),
    "gender" "users_gender",
    "date_of_birth" DATE,
    "address" VARCHAR(255),
    "avatar" TEXT,
    "role_id" INTEGER NOT NULL,
    "clinic_id" INTEGER,
    "is_active" BOOLEAN DEFAULT true,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "user_id" INTEGER,
    "action" VARCHAR(64) NOT NULL,
    "resource" VARCHAR(64) NOT NULL,
    "resource_id" VARCHAR(191),
    "old_value" JSONB,
    "new_value" JSONB,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(512),
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_tests" (
    "id" SERIAL NOT NULL,
    "service_type" "clinical_service_type" NOT NULL DEFAULT 'LAB',
    "booking_mode" "clinical_booking_mode" NOT NULL DEFAULT 'DOCTOR_ORDER',
    "name" VARCHAR(255) NOT NULL,
    "image" VARCHAR(500),
    "description" TEXT,
    "preparation_instructions" TEXT,
    "estimated_duration_minutes" INTEGER,
    "price" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_schedules" (
    "id" SERIAL NOT NULL,
    "service_type" "clinical_service_type" NOT NULL DEFAULT 'LAB',
    "clinic_id" INTEGER NOT NULL,
    "work_date" DATE NOT NULL,
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0) NOT NULL,
    "max_orders" INTEGER NOT NULL DEFAULT 10,
    "booked_orders" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_orders" (
    "id" SERIAL NOT NULL,
    "service_type" "clinical_service_type" NOT NULL DEFAULT 'LAB',
    "appointment_id" INTEGER,
    "lab_schedule_id" INTEGER,
    "clinic_id" INTEGER,
    "patient_id" INTEGER NOT NULL,
    "doctor_id" INTEGER,
    "accepted_by" INTEGER,
    "performed_by" INTEGER,
    "booking_code" VARCHAR(50),
    "indication" TEXT,
    "preparation_note" TEXT,
    "patient_note" TEXT,
    "result_file_name" VARCHAR(255),
    "result_file_path" VARCHAR(255),
    "result_file_type" VARCHAR(100),
    "result_file_size" INTEGER,
    "result_uploaded_at" TIMESTAMP(0),
    "status" "lab_orders_status" NOT NULL DEFAULT 'PENDING',
    "payment_amount" DECIMAL(10,2),
    "payment_method" "invoices_payment_method",
    "payment_status" "invoices_payment_status",
    "payment_date" TIMESTAMP(0),
    "payment_expires_at" TIMESTAMP(0),
    "vnp_txn_ref" VARCHAR(100),
    "transaction_id" VARCHAR(100),
    "ordered_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(0),
    "performed_at" TIMESTAMP(0),
    "completed_at" TIMESTAMP(0),
    "cancelled_at" TIMESTAMP(0),
    "cancellation_reason" TEXT,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lab_results" (
    "id" SERIAL NOT NULL,
    "lab_order_id" INTEGER NOT NULL,
    "test_id" INTEGER NOT NULL,
    "service_name_snapshot" VARCHAR(255),
    "price_snapshot" DECIMAL(10,2),
    "result" TEXT,
    "unit" VARCHAR(50),
    "reference_range" VARCHAR(255),
    "findings" TEXT,
    "conclusion" TEXT,
    "measurements" JSONB,
    "note" TEXT,
    "created_by" INTEGER,
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinical_attachments" (
    "id" SERIAL NOT NULL,
    "lab_order_id" INTEGER NOT NULL,
    "kind" "clinical_attachment_kind" NOT NULL DEFAULT 'DOCUMENT',
    "original_name" VARCHAR(255) NOT NULL,
    "storage_path" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "uploaded_by" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinical_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clinical_order_events" (
    "id" SERIAL NOT NULL,
    "lab_order_id" INTEGER NOT NULL,
    "event_type" "clinical_order_event_type" NOT NULL,
    "from_status" "lab_orders_status",
    "to_status" "lab_orders_status",
    "actor_id" INTEGER,
    "reason" TEXT,
    "metadata" JSONB,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clinical_order_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "otp_verifications" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "otp" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "otp_verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "appointment_reminder_emails" (
    "id" SERIAL NOT NULL,
    "appointment_id" INTEGER NOT NULL,
    "reminder_key" VARCHAR(50) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "sent_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appointment_reminder_emails_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" INTEGER NOT NULL,
    "site_name" VARCHAR(150) NOT NULL DEFAULT 'MediUTE',
    "support_email" VARCHAR(150),
    "hotline" VARCHAR(50),
    "address" TEXT,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_conversations" (
    "id" VARCHAR(36) NOT NULL,
    "user_id" INTEGER NOT NULL,
    "session_id" VARCHAR(64) NOT NULL,
    "title" VARCHAR(160),
    "state" "medical_conversation_state" NOT NULL DEFAULT 'INITIAL',
    "risk_level" "medical_risk_level" NOT NULL DEFAULT 'INSUFFICIENT_INFORMATION',
    "summary" TEXT,
    "symptom_state" JSONB,
    "asked_topics" JSONB,
    "last_message_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_messages" (
    "id" VARCHAR(36) NOT NULL,
    "conversation_id" VARCHAR(36) NOT NULL,
    "role" "medical_message_role" NOT NULL,
    "content" TEXT NOT NULL,
    "intent" "medical_intent",
    "state" "medical_conversation_state",
    "risk_level" "medical_risk_level",
    "is_historical" BOOLEAN NOT NULL DEFAULT false,
    "prompt_version" VARCHAR(64),
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_assessments" (
    "id" VARCHAR(36) NOT NULL,
    "conversation_id" VARCHAR(36) NOT NULL,
    "symptom_data" JSONB NOT NULL,
    "risk_level" "medical_risk_level" NOT NULL,
    "assessment_status" "medical_assessment_status" NOT NULL DEFAULT 'IN_PROGRESS',
    "red_flags" JSONB,
    "missing_information" JSONB,
    "recommended_specialty" VARCHAR(120),
    "source" VARCHAR(40) NOT NULL DEFAULT 'DETERMINISTIC_AND_LLM',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "medical_audit_events" (
    "id" VARCHAR(36) NOT NULL,
    "request_id" VARCHAR(36) NOT NULL,
    "user_hash" VARCHAR(64) NOT NULL,
    "user_id" INTEGER,
    "session_hash" VARCHAR(64) NOT NULL,
    "intent" "medical_intent" NOT NULL,
    "blocked_reason" VARCHAR(100),
    "tool_called" JSONB,
    "model_provider" VARCHAR(40),
    "model_name" VARCHAR(120),
    "prompt_version" VARCHAR(64),
    "risk_level" "medical_risk_level",
    "latency_ms" INTEGER NOT NULL,
    "status" "medical_audit_status" NOT NULL,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medical_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "booking_code" ON "appointments"("booking_code");

-- CreateIndex
CREATE INDEX "idx_appointments_patient_profile_id" ON "appointments"("patient_profile_id");

-- CreateIndex
CREATE INDEX "schedule_id" ON "appointments"("schedule_id");

-- CreateIndex
CREATE INDEX "idx_appointments_status" ON "appointments"("status");

-- CreateIndex
CREATE INDEX "idx_appointments_check_in_at" ON "appointments"("check_in_at");

-- CreateIndex
CREATE UNIQUE INDEX "uk_appointments_queue_number" ON "appointments"("queue_key", "queue_number");

-- CreateIndex
CREATE UNIQUE INDEX "slug" ON "articles"("slug");

-- CreateIndex
CREATE INDEX "author_id" ON "articles"("author_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_doctor_profiles_user_id" ON "doctor_profiles"("user_id");

-- CreateIndex
CREATE INDEX "clinic_id" ON "doctor_workplaces"("clinic_id");

-- CreateIndex
CREATE INDEX "idx_doctor_clinic" ON "doctor_workplaces"("doctor_id", "clinic_id");

-- CreateIndex
CREATE INDEX "specialty_id" ON "doctor_workplaces"("specialty_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_doctor_workplace" ON "doctor_workplaces"("doctor_id", "clinic_id", "specialty_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_invoices_vnp_txn_ref" ON "invoices"("vnp_txn_ref");

-- CreateIndex
CREATE INDEX "idx_invoices_appointment_id" ON "invoices"("appointment_id");

-- CreateIndex
CREATE INDEX "idx_invoices_payment_expiry" ON "invoices"("payment_status", "payment_expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uk_medical_records_appointment_id" ON "medical_records"("appointment_id");

-- CreateIndex
CREATE INDEX "idx_medical_records_status" ON "medical_records"("status");

-- CreateIndex
CREATE INDEX "idx_medical_record_addenda_record_created" ON "medical_record_addenda"("medical_record_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_medical_record_addenda_created_by" ON "medical_record_addenda"("created_by");

-- CreateIndex
CREATE INDEX "idx_inventory_batch_issue" ON "inventory_batches"("medicine_id", "expires_at", "received_at");

-- CreateIndex
CREATE INDEX "idx_inventory_batches_clinic_medicine" ON "inventory_batches"("clinic_id", "medicine_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_inventory_batch_medicine_code" ON "inventory_batches"("medicine_id", "batch_code");

-- CreateIndex
CREATE INDEX "idx_inventory_tx_medicine_created" ON "inventory_transactions"("medicine_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_inventory_tx_reference" ON "inventory_transactions"("reference_type", "reference_id");

-- CreateIndex
CREATE INDEX "idx_inventory_transactions_clinic_created" ON "inventory_transactions"("clinic_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_inventory_allocation_batch" ON "inventory_allocations"("batch_id");

-- CreateIndex
CREATE INDEX "idx_notifications_user_id" ON "notifications"("user_id");

-- CreateIndex
CREATE INDEX "account_id" ON "patient_profiles"("account_id");

-- CreateIndex
CREATE INDEX "idx_patient_history_profile" ON "patient_medical_history"("patient_profile_id", "deleted_at", "created_at");

-- CreateIndex
CREATE INDEX "idx_patient_allergies_profile" ON "patient_allergies"("patient_profile_id", "deleted_at", "created_at");

-- CreateIndex
CREATE INDEX "idx_patient_conditions_profile" ON "patient_conditions"("patient_profile_id", "deleted_at", "status");

-- CreateIndex
CREATE INDEX "idx_patient_vitals_profile" ON "patient_vitals"("patient_profile_id", "deleted_at", "measured_at");

-- CreateIndex
CREATE INDEX "medicine_id" ON "prescription_details"("medicine_id");

-- CreateIndex
CREATE INDEX "prescription_id" ON "prescription_details"("prescription_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_prescriptions_previous" ON "prescriptions"("previous_prescription_id");

-- CreateIndex
CREATE INDEX "idx_prescriptions_record_status" ON "prescriptions"("medical_record_id", "status");

-- CreateIndex
CREATE INDEX "idx_prescriptions_status" ON "prescriptions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "uk_prescriptions_record_version" ON "prescriptions"("medical_record_id", "version_number");

-- CreateIndex
CREATE INDEX "idx_refresh_tokens_user_id" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_reviews_appointment_id" ON "reviews"("appointment_id");

-- CreateIndex
CREATE INDEX "doctor_id" ON "reviews"("doctor_id");

-- CreateIndex
CREATE INDEX "idx_reviews_patient_profile_id" ON "reviews"("patient_profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "name" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "uk_schedule" ON "schedules"("doctor_workplace_id", "work_date", "start_time");

-- CreateIndex
CREATE UNIQUE INDEX "uk_consultation_sessions_appointment" ON "consultation_sessions"("appointment_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_consultation_sessions_room" ON "consultation_sessions"("room_id");

-- CreateIndex
CREATE INDEX "idx_consultation_sessions_status_started" ON "consultation_sessions"("status", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "email" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_user_email" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_user_phone" ON "users"("phone");

-- CreateIndex
CREATE INDEX "role_id" ON "users"("role_id");

-- CreateIndex
CREATE INDEX "idx_users_clinic" ON "users"("clinic_id");

-- CreateIndex
CREATE INDEX "idx_audit_logs_created_id" ON "audit_logs"("created_at", "id");

-- CreateIndex
CREATE INDEX "idx_audit_logs_user_created" ON "audit_logs"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_audit_logs_action_created" ON "audit_logs"("action", "created_at");

-- CreateIndex
CREATE INDEX "idx_audit_logs_resource_created" ON "audit_logs"("resource", "created_at");

-- CreateIndex
CREATE INDEX "idx_audit_logs_resource_id_created" ON "audit_logs"("resource_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_audit_logs_resource_target_created" ON "audit_logs"("resource", "resource_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_lab_tests_active" ON "lab_tests"("is_active");

-- CreateIndex
CREATE INDEX "idx_lab_tests_type_active" ON "lab_tests"("service_type", "is_active");

-- CreateIndex
CREATE INDEX "idx_lab_tests_booking_active" ON "lab_tests"("booking_mode", "is_active");

-- CreateIndex
CREATE INDEX "idx_lab_schedules_clinic" ON "lab_schedules"("clinic_id");

-- CreateIndex
CREATE INDEX "idx_lab_schedules_type_date_active" ON "lab_schedules"("service_type", "work_date", "is_active");

-- CreateIndex
CREATE INDEX "idx_lab_schedules_date" ON "lab_schedules"("work_date");

-- CreateIndex
CREATE INDEX "idx_lab_schedules_active" ON "lab_schedules"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "uk_lab_schedule" ON "lab_schedules"("clinic_id", "service_type", "work_date", "start_time");

-- CreateIndex
CREATE UNIQUE INDEX "uk_lab_orders_booking_code" ON "lab_orders"("booking_code");

-- CreateIndex
CREATE UNIQUE INDEX "uk_lab_orders_vnp_txn_ref" ON "lab_orders"("vnp_txn_ref");

-- CreateIndex
CREATE INDEX "idx_lab_orders_appointment" ON "lab_orders"("appointment_id");

-- CreateIndex
CREATE INDEX "idx_lab_orders_schedule" ON "lab_orders"("lab_schedule_id");

-- CreateIndex
CREATE INDEX "idx_lab_orders_clinic_status_ordered" ON "lab_orders"("clinic_id", "service_type", "status", "ordered_at");

-- CreateIndex
CREATE INDEX "idx_lab_orders_patient" ON "lab_orders"("patient_id");

-- CreateIndex
CREATE INDEX "idx_lab_orders_doctor" ON "lab_orders"("doctor_id");

-- CreateIndex
CREATE INDEX "idx_lab_orders_accepted_by" ON "lab_orders"("accepted_by");

-- CreateIndex
CREATE INDEX "idx_lab_orders_performed_by" ON "lab_orders"("performed_by");

-- CreateIndex
CREATE INDEX "idx_lab_orders_status" ON "lab_orders"("status");

-- CreateIndex
CREATE INDEX "idx_lab_orders_payment_expiry" ON "lab_orders"("payment_status", "payment_expires_at");

-- CreateIndex
CREATE INDEX "idx_lab_orders_type_status_ordered" ON "lab_orders"("service_type", "status", "ordered_at");

-- CreateIndex
CREATE INDEX "idx_lab_orders_patient_ordered" ON "lab_orders"("patient_id", "ordered_at");

-- CreateIndex
CREATE INDEX "idx_lab_orders_doctor_ordered" ON "lab_orders"("doctor_id", "ordered_at");

-- CreateIndex
CREATE INDEX "idx_lab_results_test" ON "lab_results"("test_id");

-- CreateIndex
CREATE INDEX "idx_lab_results_creator" ON "lab_results"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "uk_lab_order_test" ON "lab_results"("lab_order_id", "test_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_clinical_attachments_storage_path" ON "clinical_attachments"("storage_path");

-- CreateIndex
CREATE INDEX "idx_clinical_attachments_order_kind" ON "clinical_attachments"("lab_order_id", "kind");

-- CreateIndex
CREATE INDEX "idx_clinical_attachments_uploader" ON "clinical_attachments"("uploaded_by");

-- CreateIndex
CREATE INDEX "idx_clinical_order_events_order_created" ON "clinical_order_events"("lab_order_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_clinical_order_events_actor" ON "clinical_order_events"("actor_id");

-- CreateIndex
CREATE INDEX "otp_verifications_email_idx" ON "otp_verifications"("email");

-- CreateIndex
CREATE INDEX "idx_reminder_emails_appointment_id" ON "appointment_reminder_emails"("appointment_id");

-- CreateIndex
CREATE UNIQUE INDEX "uk_appointment_reminder_email" ON "appointment_reminder_emails"("appointment_id", "reminder_key");

-- CreateIndex
CREATE INDEX "idx_medical_conv_user_updated" ON "medical_conversations"("user_id", "updated_at");

-- CreateIndex
CREATE INDEX "idx_medical_conv_expires" ON "medical_conversations"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uk_medical_conv_user_session" ON "medical_conversations"("user_id", "session_id");

-- CreateIndex
CREATE INDEX "idx_medical_msg_conv_created" ON "medical_messages"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_medical_assess_conv_created" ON "medical_assessments"("conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_medical_assess_risk_created" ON "medical_assessments"("risk_level", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "uk_medical_audit_request" ON "medical_audit_events"("request_id");

-- CreateIndex
CREATE INDEX "idx_medical_audit_user_hash_created" ON "medical_audit_events"("user_hash", "created_at");

-- CreateIndex
CREATE INDEX "idx_medical_audit_intent_created" ON "medical_audit_events"("intent", "created_at");

-- CreateIndex
CREATE INDEX "idx_medical_audit_status_created" ON "medical_audit_events"("status", "created_at");

-- CreateIndex
CREATE INDEX "idx_medical_audit_expires" ON "medical_audit_events"("expires_at");

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_ibfk_1" FOREIGN KEY ("schedule_id") REFERENCES "schedules"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_ibfk_2" FOREIGN KEY ("patient_profile_id") REFERENCES "patient_profiles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "articles" ADD CONSTRAINT "articles_ibfk_1" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "doctor_profiles" ADD CONSTRAINT "doctor_profiles_ibfk_1" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "doctor_workplaces" ADD CONSTRAINT "doctor_workplaces_ibfk_1" FOREIGN KEY ("doctor_id") REFERENCES "doctor_profiles"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "doctor_workplaces" ADD CONSTRAINT "doctor_workplaces_ibfk_2" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "doctor_workplaces" ADD CONSTRAINT "doctor_workplaces_ibfk_3" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_ibfk_1" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_ibfk_1" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "fk_medical_records_finalized_by" FOREIGN KEY ("finalized_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_records" ADD CONSTRAINT "fk_medical_records_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_record_addenda" ADD CONSTRAINT "fk_medical_record_addenda_record" FOREIGN KEY ("medical_record_id") REFERENCES "medical_records"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_record_addenda" ADD CONSTRAINT "fk_medical_record_addenda_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_record_addenda" ADD CONSTRAINT "fk_medical_record_addenda_reference" FOREIGN KEY ("references_addendum_id") REFERENCES "medical_record_addenda"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventory_batches" ADD CONSTRAINT "fk_inventory_batch_medicine" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventory_batches" ADD CONSTRAINT "fk_inventory_batches_clinic" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "fk_inventory_tx_medicine" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventory_transactions" ADD CONSTRAINT "fk_inventory_transactions_clinic" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventory_allocations" ADD CONSTRAINT "fk_inventory_allocation_tx" FOREIGN KEY ("transaction_id") REFERENCES "inventory_transactions"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventory_allocations" ADD CONSTRAINT "fk_inventory_allocation_batch" FOREIGN KEY ("batch_id") REFERENCES "inventory_batches"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_ibfk_1" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "patient_profiles" ADD CONSTRAINT "patient_profiles_ibfk_1" FOREIGN KEY ("account_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "patient_medical_history" ADD CONSTRAINT "fk_patient_history_profile" FOREIGN KEY ("patient_profile_id") REFERENCES "patient_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_medical_history" ADD CONSTRAINT "fk_patient_history_confirmer" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_medical_history" ADD CONSTRAINT "fk_patient_history_reporter" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_allergies" ADD CONSTRAINT "fk_patient_allergies_profile" FOREIGN KEY ("patient_profile_id") REFERENCES "patient_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_allergies" ADD CONSTRAINT "fk_patient_allergies_confirmer" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_allergies" ADD CONSTRAINT "fk_patient_allergies_reporter" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_conditions" ADD CONSTRAINT "fk_patient_conditions_profile" FOREIGN KEY ("patient_profile_id") REFERENCES "patient_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_conditions" ADD CONSTRAINT "fk_patient_conditions_recorded_by" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_conditions" ADD CONSTRAINT "fk_patient_conditions_confirmer" FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_conditions" ADD CONSTRAINT "fk_patient_conditions_medical_record" FOREIGN KEY ("medical_record_id") REFERENCES "medical_records"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_vitals" ADD CONSTRAINT "fk_patient_vitals_profile" FOREIGN KEY ("patient_profile_id") REFERENCES "patient_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_vitals" ADD CONSTRAINT "fk_patient_vitals_recorder" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prescription_details" ADD CONSTRAINT "prescription_details_ibfk_1" FOREIGN KEY ("prescription_id") REFERENCES "prescriptions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescription_details" ADD CONSTRAINT "prescription_details_ibfk_2" FOREIGN KEY ("medicine_id") REFERENCES "medicines"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "prescriptions_ibfk_1" FOREIGN KEY ("medical_record_id") REFERENCES "medical_records"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "fk_prescriptions_previous" FOREIGN KEY ("previous_prescription_id") REFERENCES "prescriptions"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "fk_prescriptions_created_by" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "fk_prescriptions_issued_by" FOREIGN KEY ("issued_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "prescriptions" ADD CONSTRAINT "fk_prescriptions_voided_by" FOREIGN KEY ("voided_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_ibfk_1" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_ibfk_1" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_ibfk_2" FOREIGN KEY ("patient_profile_id") REFERENCES "patient_profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_ibfk_3" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_ibfk_1" FOREIGN KEY ("doctor_workplace_id") REFERENCES "doctor_workplaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "consultation_sessions" ADD CONSTRAINT "consultation_sessions_appointment_fk" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_ibfk_1" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "fk_users_clinic" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "fk_audit_logs_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_schedules" ADD CONSTRAINT "fk_lab_schedules_clinic" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_orders" ADD CONSTRAINT "fk_lab_orders_appointment" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_orders" ADD CONSTRAINT "fk_lab_orders_schedule" FOREIGN KEY ("lab_schedule_id") REFERENCES "lab_schedules"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_orders" ADD CONSTRAINT "fk_lab_orders_clinic" FOREIGN KEY ("clinic_id") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_orders" ADD CONSTRAINT "fk_lab_orders_patient" FOREIGN KEY ("patient_id") REFERENCES "patient_profiles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_orders" ADD CONSTRAINT "fk_lab_orders_doctor" FOREIGN KEY ("doctor_id") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_orders" ADD CONSTRAINT "fk_lab_orders_accepted_by" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_orders" ADD CONSTRAINT "fk_lab_orders_performed_by" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_results" ADD CONSTRAINT "fk_lab_results_order" FOREIGN KEY ("lab_order_id") REFERENCES "lab_orders"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_results" ADD CONSTRAINT "fk_lab_results_test" FOREIGN KEY ("test_id") REFERENCES "lab_tests"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lab_results" ADD CONSTRAINT "fk_lab_results_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clinical_attachments" ADD CONSTRAINT "fk_clinical_attachments_order" FOREIGN KEY ("lab_order_id") REFERENCES "lab_orders"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clinical_attachments" ADD CONSTRAINT "fk_clinical_attachments_uploader" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clinical_order_events" ADD CONSTRAINT "fk_clinical_order_events_order" FOREIGN KEY ("lab_order_id") REFERENCES "lab_orders"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clinical_order_events" ADD CONSTRAINT "fk_clinical_order_events_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "appointment_reminder_emails" ADD CONSTRAINT "appointment_reminder_emails_ibfk_1" FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_conversations" ADD CONSTRAINT "fk_medical_conversations_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_messages" ADD CONSTRAINT "fk_medical_messages_conversation" FOREIGN KEY ("conversation_id") REFERENCES "medical_conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_assessments" ADD CONSTRAINT "fk_medical_assessments_conversation" FOREIGN KEY ("conversation_id") REFERENCES "medical_conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "medical_audit_events" ADD CONSTRAINT "fk_medical_audit_events_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

