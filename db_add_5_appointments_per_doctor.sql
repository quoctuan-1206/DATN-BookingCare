-- ============================================================================
-- BOOKING CARE / MediUTE - THÊM 5 LỊCH KHÁM CHO MỖI BÁC SĨ
-- ============================================================================
-- Mỗi bác sĩ hiện có: 5 lịch hẹn
--   - 3 lịch khám trực tiếp (IN_PERSON)
--   - 2 lịch tư vấn trực tuyến (ONLINE)
-- Tổng: 9 bác sĩ x 5 = 45 lịch hẹn.
--
-- File KHÔNG xóa dữ liệu cũ. Chỉ thêm:
--   schedules, appointments, invoices, consultation_sessions (cho lịch online).
--
-- Bác sĩ sử dụng: users.id = 25..33
-- Nơi làm việc  : doctor_workplaces.id = 16..24
-- Bệnh nhân     : patient_profiles.id = 4, 5, 6
--
-- Có thể chạy lại nhiều lần: booking_code dạng DEMO2-APT-<doctor>-<slot>
-- và tất cả INSERT đều kiểm tra NOT EXISTS.
--
-- Cách chạy:
--   mysql -u root -p --default-character-set=utf8mb4 -e "SOURCE D:/DATN/db_add_5_appointments_per_doctor.sql"
-- ============================================================================

USE booking_care_db;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS tmp_demo_5;

CREATE TEMPORARY TABLE tmp_demo_5 (
  seq INT NOT NULL,
  doctor_user_id INT NOT NULL,
  workplace_id INT NOT NULL,
  specialty_name VARCHAR(255) NOT NULL,
  fee DECIMAL(10,2) NOT NULL,
  slot_no INT NOT NULL,
  day_offset INT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  consultation_type ENUM('IN_PERSON','ONLINE') NOT NULL,
  appt_status ENUM('PENDING','CONFIRMED') NOT NULL,
  patient_id INT NOT NULL,
  schedule_id INT NULL,
  appointment_id INT NULL,
  booking_code VARCHAR(50) NOT NULL
) ENGINE=InnoDB;

-- 9 bác sĩ x 5 khung giờ
INSERT INTO tmp_demo_5
(seq, doctor_user_id, workplace_id, specialty_name, fee, slot_no, day_offset,
 start_time, end_time, consultation_type, appt_status, patient_id, booking_code)
SELECT d.seq, d.doctor_user_id, d.workplace_id, sp.name, d.fee,
       s.slot_no, s.day_offset, s.start_time, s.end_time,
       s.consultation_type, s.appt_status,
       CASE MOD(d.seq + s.slot_no, 3)
         WHEN 0 THEN 4
         WHEN 1 THEN 6
         ELSE 5
       END AS patient_id,
       CONCAT('DEMO2-APT-', d.doctor_user_id, '-', s.slot_no) AS booking_code
FROM (
            SELECT 1 AS seq, 25 AS doctor_user_id, 16 AS workplace_id, 40000.00 AS fee
  UNION ALL SELECT 2, 26, 17, 300000.00
  UNION ALL SELECT 3, 27, 18, 250000.00
  UNION ALL SELECT 4, 28, 19, 250000.00
  UNION ALL SELECT 5, 29, 20, 350000.00
  UNION ALL SELECT 6, 30, 21, 300000.00
  UNION ALL SELECT 7, 31, 22, 350000.00
  UNION ALL SELECT 8, 32, 23, 300000.00
  UNION ALL SELECT 9, 33, 24, 300000.00
) d
JOIN doctor_workplaces w ON w.id = d.workplace_id AND w.is_active = 1
JOIN specialties sp ON sp.id = w.specialty_id
CROSS JOIN (
            SELECT 1 AS slot_no, 7 AS day_offset, '08:00:00' AS start_time, '10:00:00' AS end_time,
                   'IN_PERSON' AS consultation_type, 'CONFIRMED' AS appt_status
  UNION ALL SELECT 2, 9,  '18:00:00', '20:00:00', 'ONLINE',    'PENDING'
  UNION ALL SELECT 3, 11, '14:00:00', '16:00:00', 'IN_PERSON', 'CONFIRMED'
  UNION ALL SELECT 4, 14, '20:00:00', '22:00:00', 'ONLINE',    'CONFIRMED'
  UNION ALL SELECT 5, 18, '10:00:00', '12:00:00', 'IN_PERSON', 'PENDING'
) s;

-- ----------------------------------------------------------------------------
-- 1. Khung giờ làm việc
-- ----------------------------------------------------------------------------
INSERT INTO schedules
(doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type)
SELECT t.workplace_id,
       CURDATE() + INTERVAL t.day_offset DAY,
       t.start_time, t.end_time, 10, 1, t.consultation_type
FROM tmp_demo_5 t
WHERE NOT EXISTS (
        SELECT 1 FROM appointments a WHERE a.booking_code = t.booking_code
      )
  AND NOT EXISTS (
        SELECT 1 FROM schedules s
        WHERE s.doctor_workplace_id = t.workplace_id
          AND s.work_date = CURDATE() + INTERVAL t.day_offset DAY
          AND s.start_time = t.start_time
      );

UPDATE tmp_demo_5 t
JOIN schedules s
  ON s.doctor_workplace_id = t.workplace_id
 AND s.work_date = CURDATE() + INTERVAL t.day_offset DAY
 AND s.start_time = t.start_time
SET t.schedule_id = s.id;

-- ----------------------------------------------------------------------------
-- 2. Lịch hẹn
-- ----------------------------------------------------------------------------
INSERT INTO appointments
(schedule_id, patient_profile_id, reason, status, booking_code, consultation_type, created_at)
SELECT t.schedule_id, t.patient_id,
       CONCAT('Khám ', t.specialty_name,
              IF(t.consultation_type = 'ONLINE', ' - tư vấn trực tuyến', ' - khám trực tiếp')),
       t.appt_status, t.booking_code, t.consultation_type,
       NOW() - INTERVAL 1 DAY
FROM tmp_demo_5 t
WHERE t.schedule_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.booking_code = t.booking_code);

UPDATE tmp_demo_5 t
JOIN appointments a ON a.booking_code = t.booking_code
SET t.appointment_id = a.id;

-- ----------------------------------------------------------------------------
-- 3. Hóa đơn khám bệnh (chưa thanh toán)
-- ----------------------------------------------------------------------------
INSERT INTO invoices
(appointment_id, invoice_type, amount, payment_method, payment_status,
 transaction_id, payment_date, created_at, updated_at)
SELECT t.appointment_id, 'CLINIC_FEE', t.fee,
       IF(t.consultation_type = 'ONLINE', 'VNPAY', 'CASH'),
       IF(t.consultation_type = 'ONLINE', 'PAID', 'UNPAID'),
       IF(t.consultation_type = 'ONLINE', CONCAT('VNP-DEMO-', t.appointment_id), NULL),
       IF(t.consultation_type = 'ONLINE', NOW(), NULL), NOW(), NOW()
FROM tmp_demo_5 t
WHERE t.appointment_id IS NOT NULL
  AND NOT EXISTS (
        SELECT 1 FROM invoices i
        WHERE i.appointment_id = t.appointment_id
          AND i.invoice_type = 'CLINIC_FEE'
      );

-- ----------------------------------------------------------------------------
-- 4. Phiên tư vấn cho các lịch ONLINE
-- ----------------------------------------------------------------------------
INSERT INTO consultation_sessions
(appointment_id, room_id, status, started_at, ended_at, duration_seconds, created_at, updated_at)
SELECT t.appointment_id,
       CONCAT('demo-room-', t.appointment_id),
       'WAITING', NULL, NULL, NULL, NOW(), NOW()
FROM tmp_demo_5 t
WHERE t.consultation_type = 'ONLINE'
  AND t.appointment_id IS NOT NULL
  AND NOT EXISTS (
        SELECT 1 FROM consultation_sessions c WHERE c.appointment_id = t.appointment_id
      );

-- Cập nhật lại số lượng đã đặt của các khung giờ vừa dùng
UPDATE schedules s
SET booked_patients = (SELECT COUNT(*) FROM appointments a WHERE a.schedule_id = s.id)
WHERE s.id IN (SELECT schedule_id FROM tmp_demo_5 WHERE schedule_id IS NOT NULL);

COMMIT;

-- ============================================================================
-- KIỂM TRA NHANH
-- ============================================================================
SELECT u.id AS doctor_id, u.email,
       COUNT(*) AS total,
       SUM(a.consultation_type = 'IN_PERSON') AS offline_count,
       SUM(a.consultation_type = 'ONLINE') AS online_count,
       SUM(a.status = 'CONFIRMED') AS confirmed_count,
       SUM(a.status = 'PENDING') AS pending_count
FROM appointments a
JOIN schedules s ON s.id = a.schedule_id
JOIN doctor_workplaces w ON w.id = s.doctor_workplace_id
JOIN users u ON u.id = w.doctor_id
WHERE a.booking_code LIKE 'DEMO2-APT-%'
GROUP BY u.id, u.email
ORDER BY u.id;

SELECT 'appointments' AS item, COUNT(*) AS total FROM appointments WHERE booking_code LIKE 'DEMO2-APT-%'
UNION ALL SELECT 'invoices', COUNT(*) FROM invoices WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO2-APT-%')
UNION ALL SELECT 'online_sessions', COUNT(*) FROM consultation_sessions WHERE appointment_id IN (SELECT id FROM appointments WHERE booking_code LIKE 'DEMO2-APT-%' AND consultation_type = 'ONLINE');

DROP TEMPORARY TABLE IF EXISTS tmp_demo_5;
