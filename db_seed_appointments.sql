-- ============================================================================
-- BOOKING CARE / MediUTE - CHỈ THÊM LỊCH HẸN VÀ DỮ LIỆU LIÊN QUAN
-- ============================================================================
-- File này KHÔNG xóa dữ liệu cũ, KHÔNG thêm users/clinics/doctors/patients.
-- Nó chỉ thêm:
--   schedules, appointments, invoices, medical_records,
--   prescriptions, prescription_details, reviews,
--   lab_orders, lab_results, consultation_sessions,
--   appointment_reminder_emails, notifications.
--
-- Dữ liệu tham chiếu tới các bản ghi đang có trong database hiện tại:
--   Bác sĩ / nơi làm việc : doctor_workplaces.id = 16,17,19,20,21,23,24
--   Bệnh nhân             : patient_profiles.id = 4, 5, 6
--   Nhân viên xét nghiệm  : users.id = 36 (clinic 9), 38 (clinic 11)
--   Thuốc                 : medicines.id = 1, 3, 4
--   Dịch vụ xét nghiệm    : lab_tests.id = 7, 9
--
-- Có thể chạy lại nhiều lần: các INSERT đều có kiểm tra NOT EXISTS,
-- appointment dùng booking_code cố định dạng DEMO-APT-xxx.
--
-- Cách chạy (PowerShell / CMD):
--   mysql -u root -p --default-character-set=utf8mb4 -e "SOURCE D:/DATN/db_seed_appointments.sql"
-- ============================================================================

USE booking_care_db;

START TRANSACTION;

-- ============================================================================
-- 1. LỊCH LÀM VIỆC (khung giờ cần có trước khi tạo lịch hẹn)
-- ============================================================================
INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 16, CURDATE() - INTERVAL 3 DAY, '08:00:00', '10:00:00', 10, 1, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 16 AND work_date = CURDATE() - INTERVAL 3 DAY AND start_time = '08:00:00');
SET @sch1 := (SELECT id FROM schedules WHERE doctor_workplace_id = 16 AND work_date = CURDATE() - INTERVAL 3 DAY AND start_time = '08:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 17, CURDATE() - INTERVAL 2 DAY, '14:00:00', '16:00:00', 10, 1, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 17 AND work_date = CURDATE() - INTERVAL 2 DAY AND start_time = '14:00:00');
SET @sch2 := (SELECT id FROM schedules WHERE doctor_workplace_id = 17 AND work_date = CURDATE() - INTERVAL 2 DAY AND start_time = '14:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 19, CURDATE() - INTERVAL 1 DAY, '08:00:00', '10:00:00', 10, 1, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 19 AND work_date = CURDATE() - INTERVAL 1 DAY AND start_time = '08:00:00');
SET @sch3 := (SELECT id FROM schedules WHERE doctor_workplace_id = 19 AND work_date = CURDATE() - INTERVAL 1 DAY AND start_time = '08:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 20, CURDATE(), '14:00:00', '16:00:00', 10, 2, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 20 AND work_date = CURDATE() AND start_time = '14:00:00');
SET @sch4 := (SELECT id FROM schedules WHERE doctor_workplace_id = 20 AND work_date = CURDATE() AND start_time = '14:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 21, CURDATE() + INTERVAL 1 DAY, '08:00:00', '10:00:00', 10, 2, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 21 AND work_date = CURDATE() + INTERVAL 1 DAY AND start_time = '08:00:00');
SET @sch5 := (SELECT id FROM schedules WHERE doctor_workplace_id = 21 AND work_date = CURDATE() + INTERVAL 1 DAY AND start_time = '08:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 23, CURDATE() + INTERVAL 2 DAY, '14:00:00', '16:00:00', 10, 1, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 23 AND work_date = CURDATE() + INTERVAL 2 DAY AND start_time = '14:00:00');
SET @sch6 := (SELECT id FROM schedules WHERE doctor_workplace_id = 23 AND work_date = CURDATE() + INTERVAL 2 DAY AND start_time = '14:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 24, CURDATE() + INTERVAL 3 DAY, '08:00:00', '10:00:00', 10, 1, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 24 AND work_date = CURDATE() + INTERVAL 3 DAY AND start_time = '08:00:00');
SET @sch7 := (SELECT id FROM schedules WHERE doctor_workplace_id = 24 AND work_date = CURDATE() + INTERVAL 3 DAY AND start_time = '08:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 16, CURDATE() + INTERVAL 4 DAY, '18:00:00', '20:00:00', 10, 1, 'ONLINE' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 16 AND work_date = CURDATE() + INTERVAL 4 DAY AND start_time = '18:00:00');
SET @sch8 := (SELECT id FROM schedules WHERE doctor_workplace_id = 16 AND work_date = CURDATE() + INTERVAL 4 DAY AND start_time = '18:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 19, CURDATE() + INTERVAL 5 DAY, '08:00:00', '10:00:00', 10, 1, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 19 AND work_date = CURDATE() + INTERVAL 5 DAY AND start_time = '08:00:00');
SET @sch9 := (SELECT id FROM schedules WHERE doctor_workplace_id = 19 AND work_date = CURDATE() + INTERVAL 5 DAY AND start_time = '08:00:00' LIMIT 1);

INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT 20, CURDATE() + INTERVAL 6 DAY, '14:00:00', '16:00:00', 10, 1, 'IN_PERSON' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE doctor_workplace_id = 20 AND work_date = CURDATE() + INTERVAL 6 DAY AND start_time = '14:00:00');
SET @sch10 := (SELECT id FROM schedules WHERE doctor_workplace_id = 20 AND work_date = CURDATE() + INTERVAL 6 DAY AND start_time = '14:00:00' LIMIT 1);

-- ============================================================================
-- 2. LỊCH HẸN
-- ============================================================================
INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch1, 4, 'Đau đầu kéo dài, mất ngủ', 'COMPLETED', 'DEMO-APT-001', 'IN_PERSON', NOW() - INTERVAL 6 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-001');
SET @apt1 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-001' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch2, 6, 'Đau thượng vị, ợ chua sau ăn', 'COMPLETED', 'DEMO-APT-002', 'IN_PERSON', NOW() - INTERVAL 5 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-002');
SET @apt2 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-002' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch3, 5, 'Quấy khóc, nghẹt mũi, bú kém', 'COMPLETED', 'DEMO-APT-003', 'IN_PERSON', NOW() - INTERVAL 4 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-003');
SET @apt3 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-003' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch4, 4, 'Tái khám tim mạch, hồi hộp', 'CHECKED_IN', 'DEMO-APT-004', 'IN_PERSON', NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-004');
SET @apt4 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-004' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch4, 6, 'Đau ngực nhẹ khi gắng sức', 'CONFIRMED', 'DEMO-APT-005', 'IN_PERSON', NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-005');
SET @apt5 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-005' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch5, 6, 'Đau lưng, tê chân khi ngồi lâu', 'CONFIRMED', 'DEMO-APT-006', 'IN_PERSON', NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-006');
SET @apt6 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-006' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch5, 4, 'Đau khớp vai phải', 'PENDING', 'DEMO-APT-007', 'IN_PERSON', NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-007');
SET @apt7 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-007' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch6, 6, 'Nổi mẩn da vùng tay', 'PENDING', 'DEMO-APT-008', 'IN_PERSON', NOW() - INTERVAL 6 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-008');
SET @apt8 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-008' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch7, 4, 'Đau dạ dày tái phát', 'CONFIRMED', 'DEMO-APT-009', 'IN_PERSON', NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-009');
SET @apt9 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-009' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch8, 4, 'Tư vấn đau đầu trực tuyến', 'CONFIRMED', 'DEMO-APT-010', 'ONLINE', NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-010');
SET @apt10 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-010' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch9, 5, 'Nghẹt mũi, khó thở', 'PENDING', 'DEMO-APT-011', 'IN_PERSON', NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-011');
SET @apt11 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-011' LIMIT 1);

INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT @sch10, 6, 'Kiểm tra huyết áp định kỳ', 'CONFIRMED', 'DEMO-APT-012', 'IN_PERSON', NOW() - INTERVAL 3 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE booking_code = 'DEMO-APT-012');
SET @apt12 := (SELECT id FROM appointments WHERE booking_code = 'DEMO-APT-012' LIMIT 1);

-- Mốc thời gian khám cho các lịch đã hoàn thành
UPDATE appointments a
JOIN schedules s ON s.id = a.schedule_id
SET a.check_in_at     = TIMESTAMP(s.work_date, s.start_time) - INTERVAL 10 MINUTE,
    a.started_at      = TIMESTAMP(s.work_date, s.start_time),
    a.exam_started_at = TIMESTAMP(s.work_date, s.start_time) + INTERVAL 5 MINUTE,
    a.completed_at    = TIMESTAMP(s.work_date, s.start_time) + INTERVAL 40 MINUTE
WHERE a.booking_code IN ('DEMO-APT-001', 'DEMO-APT-002', 'DEMO-APT-003');

-- Lịch hôm nay đã check-in, xếp số thứ tự
UPDATE appointments
SET check_in_at = TIMESTAMP(CURDATE(), '13:50:00'),
    queue_key = CONCAT('DEMO-S', schedule_id),
    queue_number = 1
WHERE booking_code = 'DEMO-APT-004';

-- Cập nhật lại số lượng đã đặt của 10 khung giờ vừa tạo
UPDATE schedules s
SET booked_patients = (SELECT COUNT(*) FROM appointments a WHERE a.schedule_id = s.id)
WHERE s.id IN (@sch1, @sch2, @sch3, @sch4, @sch5, @sch6, @sch7, @sch8, @sch9, @sch10);

-- ============================================================================
-- 3. HÓA ĐƠN
-- ============================================================================
INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt1, 'CLINIC_FEE', 40000.00, 'CASH', 'PAID', NULL, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt1 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt2, 'CLINIC_FEE', 300000.00, 'VNPAY', 'PAID', 'DEMO-VNP-001', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt2 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt3, 'CLINIC_FEE', 250000.00, 'CASH', 'PAID', NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt3 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt4, 'CLINIC_FEE', 350000.00, 'CASH', 'UNPAID', NULL, NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt4 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt5, 'CLINIC_FEE', 350000.00, 'VNPAY', 'UNPAID', NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt5 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt6, 'CLINIC_FEE', 300000.00, 'CASH', 'UNPAID', NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt6 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt7, 'CLINIC_FEE', 300000.00, 'CASH', 'UNPAID', NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt7 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt8, 'CLINIC_FEE', 300000.00, 'MOMO', 'UNPAID', NULL, NULL, NOW() - INTERVAL 6 HOUR, NOW() - INTERVAL 6 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt8 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt9, 'CLINIC_FEE', 300000.00, 'CASH', 'UNPAID', NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt9 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt10, 'CLINIC_FEE', 40000.00, 'VNPAY', 'UNPAID', NULL, NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt10 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt11, 'CLINIC_FEE', 250000.00, 'CASH', 'UNPAID', NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt11 AND invoice_type = 'CLINIC_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt12, 'CLINIC_FEE', 350000.00, 'BANK_TRANSFER', 'UNPAID', NULL, NULL, NOW() - INTERVAL 3 HOUR, NOW() - INTERVAL 3 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt12 AND invoice_type = 'CLINIC_FEE');

-- Hóa đơn tiền thuốc của 3 lịch đã hoàn thành
INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt1, 'MEDICINE_FEE', 27000.00, 'CASH', 'PAID', NULL, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt1 AND invoice_type = 'MEDICINE_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt2, 'MEDICINE_FEE', 54200.00, 'VNPAY', 'PAID', 'DEMO-VNP-002', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt2 AND invoice_type = 'MEDICINE_FEE');

INSERT INTO invoices (appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at)
SELECT @apt3, 'MEDICINE_FEE', 9000.00, 'CASH', 'PAID', NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM invoices WHERE appointment_id = @apt3 AND invoice_type = 'MEDICINE_FEE');

-- ============================================================================
-- 4. BỆNH ÁN
-- ============================================================================
INSERT INTO medical_records
(appointment_id, symptoms, blood_pressure, heart_rate, temperature, spo2, respiratory_rate, weight, height,
 clinical_examination, diagnosis, icd10_code, secondary_diagnosis, assessment, follow_up_date, conclusion, note, created_at)
SELECT @apt1, 'Đau đầu vùng trán, mất ngủ 2 tuần, mệt mỏi.',
 '120/80', 78, 36.7, 99, 16, 70.00, 170.00,
 'Tỉnh táo, không dấu thần kinh khu trú, không cứng gáy.',
 'Đau đầu căng thẳng', 'G44.2', NULL,
 'Đau đầu do căng thẳng, cần cải thiện giấc ngủ và giảm stress.',
 CURDATE() + INTERVAL 14 DAY,
 'Ngủ đủ giấc, hạn chế màn hình trước khi ngủ, tái khám sau 2 tuần.',
 'Bệnh nhân hợp tác tốt.', NOW() - INTERVAL 3 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM medical_records WHERE appointment_id = @apt1);
SET @mr1 := (SELECT id FROM medical_records WHERE appointment_id = @apt1 LIMIT 1);

INSERT INTO medical_records
(appointment_id, symptoms, blood_pressure, heart_rate, temperature, spo2, respiratory_rate, weight, height,
 clinical_examination, diagnosis, icd10_code, secondary_diagnosis, assessment, follow_up_date, conclusion, note, created_at)
SELECT @apt2, 'Đau thượng vị, ợ chua sau ăn, buồn nôn nhẹ.',
 '125/82', 80, 36.8, 99, 16, 65.00, 168.00,
 'Bụng mềm, ấn đau nhẹ vùng thượng vị, không phản ứng thành bụng.',
 'Viêm dạ dày cấp', 'K29.7', NULL,
 'Triệu chứng phù hợp viêm dạ dày, cần kiểm tra HP nếu không cải thiện.',
 CURDATE() + INTERVAL 21 DAY,
 'Dùng thuốc đủ liều, tránh rượu bia và thức ăn cay nóng.',
 NULL, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM medical_records WHERE appointment_id = @apt2);
SET @mr2 := (SELECT id FROM medical_records WHERE appointment_id = @apt2 LIMIT 1);

INSERT INTO medical_records
(appointment_id, symptoms, blood_pressure, heart_rate, temperature, spo2, respiratory_rate, weight, height,
 clinical_examination, diagnosis, icd10_code, secondary_diagnosis, assessment, follow_up_date, conclusion, note, created_at)
SELECT @apt3, 'Quấy khóc, nghẹt mũi, bú kém 2 ngày.',
 NULL, 120, 37.8, 98, 24, 6.50, 62.00,
 'Họng đỏ nhẹ, niêm mạc mũi sung huyết, phổi trong.',
 'Viêm mũi họng cấp', 'J06.9', NULL,
 'Viêm mũi họng cấp ở trẻ nhỏ, theo dõi sát nhiệt độ và lượng bú.',
 CURDATE() + INTERVAL 5 DAY,
 'Vệ sinh mũi bằng nước muối sinh lý, tái khám nếu sốt cao hoặc bú kém hơn.',
 'Dặn dò phụ huynh theo dõi dấu hiệu mất nước.', NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM medical_records WHERE appointment_id = @apt3);
SET @mr3 := (SELECT id FROM medical_records WHERE appointment_id = @apt3 LIMIT 1);

-- ============================================================================
-- 5. ĐƠN THUỐC + CHI TIẾT
-- ============================================================================
INSERT INTO prescriptions (medical_record_id, note, follow_up_days, created_at)
SELECT @mr1, 'Uống thuốc sau ăn, đủ liều 5 ngày.', 14, NOW() - INTERVAL 3 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescriptions WHERE medical_record_id = @mr1);
SET @pr1 := (SELECT id FROM prescriptions WHERE medical_record_id = @mr1 LIMIT 1);

INSERT INTO prescriptions (medical_record_id, note, follow_up_days, created_at)
SELECT @mr2, 'Uống thuốc trước ăn 30 phút, tránh rượu bia.', 21, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescriptions WHERE medical_record_id = @mr2);
SET @pr2 := (SELECT id FROM prescriptions WHERE medical_record_id = @mr2 LIMIT 1);

INSERT INTO prescriptions (medical_record_id, note, follow_up_days, created_at)
SELECT @mr3, 'Dùng theo cân nặng, theo dõi phản ứng của trẻ.', 5, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescriptions WHERE medical_record_id = @mr3);
SET @pr3 := (SELECT id FROM prescriptions WHERE medical_record_id = @mr3 LIMIT 1);

INSERT INTO prescription_details (prescription_id, medicine_id, quantity, price_at_sale, dosage, instruction)
SELECT @pr1, 1, 10, 1500.00, '1 viên/lần, 2 lần/ngày', 'Uống sau ăn' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescription_details WHERE prescription_id = @pr1 AND medicine_id = 1);

INSERT INTO prescription_details (prescription_id, medicine_id, quantity, price_at_sale, dosage, instruction)
SELECT @pr1, 4, 10, 1200.00, '1 viên/lần/ngày', 'Uống sau ăn' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescription_details WHERE prescription_id = @pr1 AND medicine_id = 4);

INSERT INTO prescription_details (prescription_id, medicine_id, quantity, price_at_sale, dosage, instruction)
SELECT @pr2, 3, 14, 2800.00, '1 viên/lần/ngày', 'Uống trước ăn 30 phút' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescription_details WHERE prescription_id = @pr2 AND medicine_id = 3);

INSERT INTO prescription_details (prescription_id, medicine_id, quantity, price_at_sale, dosage, instruction)
SELECT @pr2, 1, 10, 1500.00, '1 viên/lần khi đau', 'Không quá 3 lần/ngày' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescription_details WHERE prescription_id = @pr2 AND medicine_id = 1);

INSERT INTO prescription_details (prescription_id, medicine_id, quantity, price_at_sale, dosage, instruction)
SELECT @pr3, 1, 6, 1500.00, 'Theo cân nặng, 3 lần/ngày', 'Uống sau ăn, theo dõi phản ứng' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM prescription_details WHERE prescription_id = @pr3 AND medicine_id = 1);

-- ============================================================================
-- 6. ĐÁNH GIÁ BÁC SĨ
-- ============================================================================
INSERT INTO reviews (doctor_id, patient_profile_id, appointment_id, rating, comment, created_at)
SELECT 25, 4, @apt1, 5, 'Bác sĩ tư vấn kỹ, giải thích rõ nguyên nhân đau đầu và cách ngủ tốt hơn.', NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM reviews WHERE appointment_id = @apt1);

INSERT INTO reviews (doctor_id, patient_profile_id, appointment_id, rating, comment, created_at)
SELECT 26, 6, @apt2, 4, 'Bác sĩ khám nhanh, đơn thuốc dễ dùng, nhân viên thân thiện.', NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM reviews WHERE appointment_id = @apt2);

INSERT INTO reviews (doctor_id, patient_profile_id, appointment_id, rating, comment, created_at)
SELECT 28, 5, @apt3, 5, 'Bác sĩ nhẹ nhàng, hướng dẫn chăm sóc trẻ rất chi tiết.', NOW() - INTERVAL 20 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM reviews WHERE appointment_id = @apt3);

-- ============================================================================
-- 7. PHIẾU XÉT NGHIỆM + KẾT QUẢ
-- ============================================================================
INSERT INTO lab_orders
(appointment_id, lab_schedule_id, clinic_id, service_type, patient_id, doctor_id, accepted_by, performed_by,
 booking_code, indication, preparation_note, patient_note, status, payment_amount, payment_method, payment_status,
 payment_date, payment_expires_at, ordered_at, started_at, performed_at, completed_at, updated_at)
SELECT @apt1, NULL, 9, 'ECG', 4, 25, 36, 36,
 'DEMO-LAB-001', 'Tầm soát đau đầu và rối loạn nhịp tim', 'Nghỉ ngơi 5 phút trước khi đo', NULL,
 'COMPLETED', 190000.00, 'CASH', 'PAID', NOW() - INTERVAL 3 DAY, NULL,
 NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lab_orders WHERE booking_code = 'DEMO-LAB-001');
SET @lab1 := (SELECT id FROM lab_orders WHERE booking_code = 'DEMO-LAB-001' LIMIT 1);

INSERT INTO lab_orders
(appointment_id, lab_schedule_id, clinic_id, service_type, patient_id, doctor_id, accepted_by, performed_by,
 booking_code, indication, preparation_note, patient_note, status, payment_amount, payment_method, payment_status,
 payment_date, payment_expires_at, ordered_at, started_at, performed_at, completed_at, updated_at)
SELECT @apt2, NULL, 9, 'ENDOSCOPY', 6, 26, 36, 36,
 'DEMO-LAB-002', 'Đau thượng vị kéo dài, kiểm tra dạ dày', 'Nhịn ăn ít nhất 6 giờ', 'Bệnh nhân đã nhịn ăn đủ thời gian.',
 'COMPLETED', 500000.00, 'VNPAY', 'PAID', NOW() - INTERVAL 2 DAY, NULL,
 NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lab_orders WHERE booking_code = 'DEMO-LAB-002');
SET @lab2 := (SELECT id FROM lab_orders WHERE booking_code = 'DEMO-LAB-002' LIMIT 1);

INSERT INTO lab_orders
(appointment_id, lab_schedule_id, clinic_id, service_type, patient_id, doctor_id, accepted_by, performed_by,
 booking_code, indication, preparation_note, patient_note, status, payment_amount, payment_method, payment_status,
 payment_date, payment_expires_at, ordered_at, started_at, performed_at, completed_at, updated_at)
SELECT @apt4, NULL, 11, 'ULTRASOUND', 4, 29, NULL, NULL,
 'DEMO-LAB-003', 'Đau ngực, siêu âm tim và ổ bụng', 'Nhịn ăn 4 giờ', NULL,
 'PENDING', 200000.00, 'CASH', 'UNPAID', NULL, NOW() + INTERVAL 1 DAY,
 NOW() - INTERVAL 30 MINUTE, NULL, NULL, NULL, NOW() - INTERVAL 30 MINUTE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lab_orders WHERE booking_code = 'DEMO-LAB-003');
SET @lab3 := (SELECT id FROM lab_orders WHERE booking_code = 'DEMO-LAB-003' LIMIT 1);

INSERT INTO lab_results
(lab_order_id, test_id, result, unit, reference_range, findings, conclusion, created_by, created_at, updated_at)
SELECT @lab1, 9, 'Nhịp xoang đều, tần số 82 lần/phút', 'lần/phút', '60-100',
 'Không thấy rối loạn nhịp, không dấu thiếu máu cơ tim cấp.', 'Điện tâm đồ trong giới hạn bình thường.',
 36, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lab_results WHERE lab_order_id = @lab1 AND test_id = 9);

INSERT INTO lab_results
(lab_order_id, test_id, result, unit, reference_range, findings, conclusion, created_by, created_at, updated_at)
SELECT @lab2, 7, 'Viêm sung huyết hang vị mức độ nhẹ', NULL, NULL,
 'Niêm mạc dạ dày sung huyết, không thấy ổ loét, không chảy máu.', 'Viêm dạ dày nhẹ, cần điều trị nội khoa và theo dõi.',
 36, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM lab_results WHERE lab_order_id = @lab2 AND test_id = 7);

-- ============================================================================
-- 8. PHIÊN TƯ VẤN TRỰC TUYẾN
-- ============================================================================
INSERT INTO consultation_sessions (appointment_id, room_id, status, started_at, ended_at, duration_seconds, created_at, updated_at)
SELECT @apt10, CONCAT('demo-online-apt-', @apt10), 'WAITING', NULL, NULL, NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM consultation_sessions WHERE appointment_id = @apt10);

-- ============================================================================
-- 9. NHẮC LỊCH QUA EMAIL
-- ============================================================================
INSERT INTO appointment_reminder_emails (appointment_id, reminder_key, status, attempts, last_error, sent_at, created_at, updated_at)
SELECT @apt4, '24H', 'SENT', 1, NULL, NOW() - INTERVAL 4 HOUR, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 4 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointment_reminder_emails WHERE appointment_id = @apt4 AND reminder_key = '24H');

INSERT INTO appointment_reminder_emails (appointment_id, reminder_key, status, attempts, last_error, sent_at, created_at, updated_at)
SELECT @apt6, '24H', 'PENDING', 0, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointment_reminder_emails WHERE appointment_id = @apt6 AND reminder_key = '24H');

INSERT INTO appointment_reminder_emails (appointment_id, reminder_key, status, attempts, last_error, sent_at, created_at, updated_at)
SELECT @apt8, '24H', 'PENDING', 0, NULL, NULL, NOW() - INTERVAL 6 HOUR, NOW() - INTERVAL 6 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointment_reminder_emails WHERE appointment_id = @apt8 AND reminder_key = '24H');

INSERT INTO appointment_reminder_emails (appointment_id, reminder_key, status, attempts, last_error, sent_at, created_at, updated_at)
SELECT @apt10, '24H', 'SENT', 1, NULL, NOW() - INTERVAL 2 HOUR, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 2 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointment_reminder_emails WHERE appointment_id = @apt10 AND reminder_key = '24H');

INSERT INTO appointment_reminder_emails (appointment_id, reminder_key, status, attempts, last_error, sent_at, created_at, updated_at)
SELECT @apt12, '2H', 'PENDING', 0, NULL, NULL, NOW() - INTERVAL 3 HOUR, NOW() - INTERVAL 3 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM appointment_reminder_emails WHERE appointment_id = @apt12 AND reminder_key = '2H');

-- ============================================================================
-- 10. THÔNG BÁO LIÊN QUAN LỊCH HẸN
-- ============================================================================
INSERT INTO notifications (user_id, title, content, is_read, link, type, created_at)
SELECT 24, 'Đặt lịch khám thành công', 'Lịch hẹn DEMO-APT-004 đã được tạo và đang chờ khám.', FALSE, '/patient/appointments', 'APPOINTMENT', NOW() - INTERVAL 2 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = 24 AND content LIKE '%DEMO-APT-004%');

INSERT INTO notifications (user_id, title, content, is_read, link, type, created_at)
SELECT 26, 'Lịch hẹn mới', 'Bệnh nhân a b vừa đặt lịch DEMO-APT-002.', TRUE, '/doctor/appointments', 'APPOINTMENT', NOW() - INTERVAL 5 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = 26 AND content LIKE '%DEMO-APT-002%');

INSERT INTO notifications (user_id, title, content, is_read, link, type, created_at)
SELECT 24, 'Có bệnh án mới', 'Bệnh án của lịch hẹn DEMO-APT-001 đã được cập nhật.', TRUE, '/patient/medical-records', 'MEDICAL_RECORD', NOW() - INTERVAL 3 DAY FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = 24 AND content LIKE '%DEMO-APT-001%');

INSERT INTO notifications (user_id, title, content, is_read, link, type, created_at)
SELECT 29, 'Bệnh nhân đã check-in', 'Bệnh nhân của lịch hẹn DEMO-APT-004 đã check-in và đang chờ khám.', FALSE, '/doctor/appointments', 'APPOINTMENT', NOW() - INTERVAL 30 MINUTE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = 29 AND content LIKE '%DEMO-APT-004%');

INSERT INTO notifications (user_id, title, content, is_read, link, type, created_at)
SELECT 34, 'Lịch hẹn sắp tới', 'Lịch hẹn DEMO-APT-005 của bạn sẽ diễn ra trong hôm nay.', FALSE, '/patient/appointments', 'APPOINTMENT', NOW() - INTERVAL 3 HOUR FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE user_id = 34 AND content LIKE '%DEMO-APT-005%');

COMMIT;

-- ============================================================================
-- 11. KIỂM TRA NHANH
-- ============================================================================
SELECT a.id, a.booking_code, a.status, a.consultation_type,
       s.work_date, s.start_time, p.full_name, w.clinic_id
FROM appointments a
JOIN schedules s ON s.id = a.schedule_id
JOIN patient_profiles p ON p.id = a.patient_profile_id
JOIN doctor_workplaces w ON w.id = s.doctor_workplace_id
WHERE a.booking_code LIKE 'DEMO-APT-%'
ORDER BY a.id;

SELECT 'invoices' AS item, COUNT(*) AS total FROM invoices WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO-APT-%')
UNION ALL SELECT 'medical_records', COUNT(*) FROM medical_records WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO-APT-%')
UNION ALL SELECT 'prescriptions', COUNT(*) FROM prescriptions WHERE medical_record_id IN (SELECT id FROM medical_records WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO-APT-%'))
UNION ALL SELECT 'reviews', COUNT(*) FROM reviews WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO-APT-%')
UNION ALL SELECT 'lab_orders', COUNT(*) FROM lab_orders WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO-APT-%')
UNION ALL SELECT 'consultation_sessions', COUNT(*) FROM consultation_sessions WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO-APT-%')
UNION ALL SELECT 'reminders', COUNT(*) FROM appointment_reminder_emails WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO-APT-%');
