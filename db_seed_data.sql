-- ============================================================================
-- BOOKING CARE / MediUTE - DỮ LIỆU MẪU ĐẦY ĐỦ
-- ============================================================================
-- Mục đích : Nạp dữ liệu demo cho toàn bộ 35 bảng của hệ thống.
-- Điều kiện: Schema đã được tạo bằng Prisma migrations (`npm run db:migrate:deploy`).
-- Cách dùng: mysql -u root -p --default-character-set=utf8mb4 booking_care_db < db_seed_data.sql
--
-- LƯU Ý: File này XÓA TOÀN BỘ dữ liệu hiện có trước khi nạp dữ liệu mẫu.
--        Không chạy trên database đang có dữ liệu thật.
--
-- Tài khoản demo (mật khẩu chung: 123456):
--   Admin        : admin@bookingcare.vn
--   Bác sĩ       : doctor.nguyenvanan@bookingcare.vn
--   Bệnh nhân    : patient.minhanh@gmail.com
--   Tiếp tân     : letan.quan1@bookingcare.vn
--   Nhân viên XN : xetnghiem.quan1@bookingcare.vn
-- ============================================================================

USE booking_care_db;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 0. Dọn dữ liệu cũ
-- ----------------------------------------------------------------------------
TRUNCATE TABLE appointment_reminder_emails;
TRUNCATE TABLE clinical_order_events;
TRUNCATE TABLE clinical_attachments;
TRUNCATE TABLE lab_results;
TRUNCATE TABLE lab_orders;
TRUNCATE TABLE lab_schedules;
TRUNCATE TABLE lab_tests;
TRUNCATE TABLE consultation_sessions;
TRUNCATE TABLE prescription_details;
TRUNCATE TABLE prescriptions;
TRUNCATE TABLE medical_records;
TRUNCATE TABLE reviews;
TRUNCATE TABLE invoices;
TRUNCATE TABLE appointments;
TRUNCATE TABLE schedules;
TRUNCATE TABLE patient_vitals;
TRUNCATE TABLE patient_conditions;
TRUNCATE TABLE patient_allergies;
TRUNCATE TABLE patient_medical_history;
TRUNCATE TABLE patient_profiles;
TRUNCATE TABLE doctor_workplaces;
TRUNCATE TABLE doctor_profiles;
TRUNCATE TABLE inventory_allocations;
TRUNCATE TABLE inventory_transactions;
TRUNCATE TABLE inventory_batches;
TRUNCATE TABLE medicines;
TRUNCATE TABLE articles;
TRUNCATE TABLE notifications;
TRUNCATE TABLE refresh_tokens;
TRUNCATE TABLE audit_logs;
TRUNCATE TABLE specialties;
TRUNCATE TABLE clinics;
TRUNCATE TABLE users;
TRUNCATE TABLE roles;
TRUNCATE TABLE system_settings;

-- ============================================================================
-- 1. ROLES
-- ============================================================================
INSERT INTO roles (id, name, description) VALUES
(1, 'Admin',        'Quản trị viên hệ thống'),
(2, 'Doctor',       'Bác sĩ'),
(3, 'Patient',      'Bệnh nhân'),
(4, 'Receptionist', 'Tiếp tân'),
(5, 'STAFF',        'Nhân viên xét nghiệm');

-- ============================================================================
-- 2. CLINICS
-- ============================================================================
INSERT INTO clinics
(id, name, address, phone, email, description, specialties_content, equipment_content, image, is_active, created_at, updated_at) VALUES
(1, 'Phòng khám Đa khoa MediUTE - Quận 1',
 '27 Nguyễn Thị Minh Khai, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
 '028 7300 1234', 'quan1@mediute.vn',
 'Cơ sở y tế đa khoa hiện đại tại trung tâm Quận 1, hoạt động từ 07:00 đến 20:00 hằng ngày.',
 'Tim mạch, Nội tổng quát, Tai Mũi Họng, Thần kinh, Nhi khoa, Xét nghiệm, Siêu âm, X-quang.',
 'Hệ thống siêu âm 4D, máy X-quang kỹ thuật số, máy điện tâm đồ 12 chuyển đạo, phòng xét nghiệm đạt chuẩn ISO 15189.',
 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80', TRUE,
 NOW() - INTERVAL 400 DAY, NOW() - INTERVAL 10 DAY),
(2, 'Bệnh viện Đa khoa MediUTE - Hà Nội',
 '88 Phố Huế, Phường Ngô Thì Nhậm, Quận Hai Bà Trưng, Hà Nội',
 '024 7300 5678', 'hanoi@mediute.vn',
 'Bệnh viện đa khoa quy mô 120 giường với các chuyên khoa Nội, Ngoại, Sản, Da liễu và Cơ xương khớp.',
 'Nội tổng quát, Da liễu, Sản phụ khoa, Cơ xương khớp, Tim mạch, Nội soi, Xét nghiệm.',
 'Phòng mổ vô khuẩn, máy nội soi tiêu hóa, hệ thống chẩn đoán hình ảnh kỹ thuật số, phòng sinh hiện đại.',
 'https://images.unsplash.com/photo-1587351021759-3e566b6af7cc?auto=format&fit=crop&w=1200&q=80', TRUE,
 NOW() - INTERVAL 350 DAY, NOW() - INTERVAL 20 DAY),
(3, 'Trung tâm Xét nghiệm MediUTE - Đà Nẵng',
 '120 Nguyễn Văn Linh, Phường Nam Dương, Quận Hải Châu, Đà Nẵng',
 '0236 7300 999', 'danang@mediute.vn',
 'Trung tâm xét nghiệm chuyên sâu phục vụ nhu cầu tầm soát và chẩn đoán tại miền Trung.',
 'Xét nghiệm huyết học, sinh hóa, miễn dịch, vi sinh, sinh học phân tử.',
 'Hệ thống xét nghiệm tự động hóa, máy PCR thời gian thực, tủ lạnh sinh phẩm âm sâu.',
 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80', TRUE,
 NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(4, 'Phòng khám Chuyên khoa Nhi MediUTE - Cần Thơ',
 '45 Đại lộ Hòa Bình, Phường Tân An, Quận Ninh Kiều, Cần Thơ',
 '0292 7300 666', 'cantho@mediute.vn',
 'Phòng khám nhi khoa thân thiện với trẻ em, có khu vui chơi và phòng tiêm chủng riêng.',
 'Nhi khoa, Hô hấp nhi, Tiêu hóa nhi, Dinh dưỡng nhi, Tai Mũi Họng nhi.',
 'Phòng tiêm chủng vô khuẩn, máy đo chức năng hô hấp, hệ thống theo dõi bệnh nhi.',
 'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=1200&q=80', TRUE,
 NOW() - INTERVAL 250 DAY, NOW() - INTERVAL 15 DAY);

-- ============================================================================
-- 3. SPECIALTIES
-- ============================================================================
INSERT INTO specialties (id, name, description, image, created_at, updated_at) VALUES
(1, 'Tim mạch', 'Chẩn đoán và điều trị các bệnh lý tim mạch, tăng huyết áp, rối loạn nhịp tim, bệnh mạch vành.',
 'https://images.unsplash.com/photo-1628348070889-cb656235b4eb?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(2, 'Nội tổng quát', 'Khám, tầm soát và điều trị các bệnh lý nội khoa thường gặp ở người lớn.',
 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(3, 'Nhi khoa', 'Chăm sóc sức khỏe toàn diện cho trẻ sơ sinh, trẻ nhỏ và trẻ vị thành niên.',
 'https://images.unsplash.com/photo-1632053002928-1919f7a0f7c0?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(4, 'Da liễu', 'Điều trị bệnh da, tóc, móng và các vấn đề thẩm mỹ da.',
 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(5, 'Tai Mũi Họng', 'Khám và điều trị bệnh lý tai, mũi, họng, thanh quản ở mọi lứa tuổi.',
 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(6, 'Sản phụ khoa', 'Chăm sóc sức khỏe sinh sản, thai kỳ và các bệnh lý phụ khoa.',
 'https://images.unsplash.com/photo-1584515933487-779824d29309?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(7, 'Cơ xương khớp', 'Điều trị đau lưng, thoái hóa khớp, loãng xương và chấn thương cơ xương khớp.',
 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY),
(8, 'Thần kinh', 'Khám và điều trị đau đầu, chóng mặt, rối loạn giấc ngủ, đột quỵ và bệnh thần kinh.',
 'https://images.unsplash.com/photo-1559757175-0eb30cd8c063?auto=format&fit=crop&w=800&q=80', NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 30 DAY);

-- ============================================================================
-- 4. USERS (mật khẩu chung: 123456)
-- ============================================================================
INSERT INTO users
(id, email, password, first_name, last_name, phone, gender, date_of_birth, address, avatar, role_id, clinic_id, is_active, created_at, updated_at) VALUES
(1, 'admin@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'System', 'Admin', '0900000001', 'Male', '1985-01-01', 'Quận 1, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=System+Admin&background=0f766e&color=ffffff', 1, NULL, TRUE, NOW() - INTERVAL 400 DAY, NOW() - INTERVAL 400 DAY),
(2, 'admin2@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Quản Trị', 'Viên', '0900000002', 'Female', '1988-03-15', 'Hai Bà Trưng, Hà Nội',
 'https://ui-avatars.com/api/?name=Quan+Tri+Vien&background=0f766e&color=ffffff', 1, NULL, TRUE, NOW() - INTERVAL 390 DAY, NOW() - INTERVAL 390 DAY),

(3, 'doctor.nguyenvanan@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Văn An', 'Nguyễn', '0913000003', 'Male', '1972-04-12', 'Quận 3, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Nguyen+Van+An&background=1d4ed8&color=ffffff', 2, 1, TRUE, NOW() - INTERVAL 380 DAY, NOW() - INTERVAL 20 DAY),
(4, 'doctor.tranthibich@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Thị Bích', 'Trần', '0913000004', 'Female', '1980-08-21', 'Quận 1, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Tran+Thi+Bich&background=1d4ed8&color=ffffff', 2, 1, TRUE, NOW() - INTERVAL 375 DAY, NOW() - INTERVAL 25 DAY),
(5, 'doctor.lehoangnam@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Hoàng Nam', 'Lê', '0913000005', 'Male', '1985-11-02', 'Ninh Kiều, Cần Thơ',
 'https://ui-avatars.com/api/?name=Le+Hoang+Nam&background=1d4ed8&color=ffffff', 2, 4, TRUE, NOW() - INTERVAL 370 DAY, NOW() - INTERVAL 15 DAY),
(6, 'doctor.phamthimai@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Thị Mai', 'Phạm', '0913000006', 'Female', '1983-06-18', 'Hai Bà Trưng, Hà Nội',
 'https://ui-avatars.com/api/?name=Pham+Thi+Mai&background=1d4ed8&color=ffffff', 2, 2, TRUE, NOW() - INTERVAL 365 DAY, NOW() - INTERVAL 18 DAY),
(7, 'doctor.vuducmanh@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Đức Mạnh', 'Vũ', '0913000007', 'Male', '1978-09-09', 'Quận 1, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Vu+Duc+Manh&background=1d4ed8&color=ffffff', 2, 1, TRUE, NOW() - INTERVAL 360 DAY, NOW() - INTERVAL 22 DAY),
(8, 'doctor.hoangthilan@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Thị Lan', 'Hoàng', '0913000008', 'Female', '1981-12-25', 'Đống Đa, Hà Nội',
 'https://ui-avatars.com/api/?name=Hoang+Thi+Lan&background=1d4ed8&color=ffffff', 2, 2, TRUE, NOW() - INTERVAL 355 DAY, NOW() - INTERVAL 12 DAY),
(9, 'doctor.dangquochuy@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Quốc Huy', 'Đặng', '0913000009', 'Male', '1977-02-14', 'Hải Châu, Đà Nẵng',
 'https://ui-avatars.com/api/?name=Dang+Quoc+Huy&background=1d4ed8&color=ffffff', 2, 2, TRUE, NOW() - INTERVAL 350 DAY, NOW() - INTERVAL 28 DAY),
(10, 'doctor.buithanhha@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Thanh Hà', 'Bùi', '0913000010', 'Female', '1975-07-07', 'Quận 5, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Bui+Thanh+Ha&background=1d4ed8&color=ffffff', 2, 1, TRUE, NOW() - INTERVAL 345 DAY, NOW() - INTERVAL 16 DAY),

(11, 'patient.minhanh@gmail.com', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Minh Anh', 'Nguyễn', '0912345678', 'Female', '1992-05-14', 'Quận 1, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Nguyen+Minh+Anh&background=be123c&color=ffffff', 3, NULL, TRUE, NOW() - INTERVAL 200 DAY, NOW() - INTERVAL 5 DAY),
(12, 'patient.quanghuy@gmail.com', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Quang Huy', 'Trần', '0912345679', 'Male', '1988-11-22', 'Quận 3, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Tran+Quang+Huy&background=be123c&color=ffffff', 3, NULL, TRUE, NOW() - INTERVAL 190 DAY, NOW() - INTERVAL 9 DAY),
(13, 'patient.thuha@gmail.com', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Thu Hà', 'Lê', '0912345680', 'Female', '1995-07-30', 'Hai Bà Trưng, Hà Nội',
 'https://ui-avatars.com/api/?name=Le+Thu+Ha&background=be123c&color=ffffff', 3, NULL, TRUE, NOW() - INTERVAL 180 DAY, NOW() - INTERVAL 7 DAY),
(14, 'patient.ducphuc@gmail.com', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Đức Phúc', 'Phạm', '0912345681', 'Male', '1979-03-08', 'Hải Châu, Đà Nẵng',
 'https://ui-avatars.com/api/?name=Pham+Duc+Phuc&background=be123c&color=ffffff', 3, NULL, TRUE, NOW() - INTERVAL 170 DAY, NOW() - INTERVAL 10 DAY),
(15, 'patient.ngocmai@gmail.com', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Ngọc Mai', 'Võ', '0912345682', 'Female', '2001-12-12', 'Ninh Kiều, Cần Thơ',
 'https://ui-avatars.com/api/?name=Vo+Ngoc+Mai&background=be123c&color=ffffff', 3, NULL, TRUE, NOW() - INTERVAL 160 DAY, NOW() - INTERVAL 6 DAY),

(16, 'letan.quan1@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Thị Hồng', 'Ngô', '0913000016', 'Female', '1996-10-10', 'Quận 1, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Ngo+Thi+Hong&background=7c3aed&color=ffffff', 4, 1, TRUE, NOW() - INTERVAL 300 DAY, NOW() - INTERVAL 10 DAY),
(17, 'letan.hanoi@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Văn Long', 'Đỗ', '0913000017', 'Male', '1994-05-05', 'Hai Bà Trưng, Hà Nội',
 'https://ui-avatars.com/api/?name=Do+Van+Long&background=7c3aed&color=ffffff', 4, 2, TRUE, NOW() - INTERVAL 290 DAY, NOW() - INTERVAL 11 DAY),
(18, 'xetnghiem.quan1@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Thị Thảo', 'Lý', '0913000018', 'Female', '1997-01-20', 'Quận 1, TP. Hồ Chí Minh',
 'https://ui-avatars.com/api/?name=Ly+Thi+Thao&background=0369a1&color=ffffff', 5, 1, TRUE, NOW() - INTERVAL 280 DAY, NOW() - INTERVAL 8 DAY),
(19, 'xetnghiem.danang@bookingcare.vn', '$2b$10$vEaV5wzHh23PjDhHIl0XaeJAxIreLW3vU91hv/4GIR418I.vVyqTi',
 'Minh Tuấn', 'Trịnh', '0913000019', 'Male', '1993-09-15', 'Hải Châu, Đà Nẵng',
 'https://ui-avatars.com/api/?name=Trinh+Minh+Tuan&background=0369a1&color=ffffff', 5, 3, TRUE, NOW() - INTERVAL 270 DAY, NOW() - INTERVAL 9 DAY);

-- ============================================================================
-- 5. DOCTOR_PROFILES
-- ============================================================================
INSERT INTO doctor_profiles
(id, user_id, position, degree, experience_years, consultation_fee, biography, created_at, updated_at) VALUES
(1, 3, 'Trưởng khoa Tim mạch', 'PGS.TS. Bác sĩ', 22, 500000.00,
 'PGS.TS. Nguyễn Văn An có hơn 22 năm kinh nghiệm điều trị tăng huyết áp, bệnh mạch vành và rối loạn nhịp tim. Từng công tác tại bệnh viện tim mạch tuyến trung ương.', NOW() - INTERVAL 380 DAY, NOW() - INTERVAL 20 DAY),
(2, 4, 'Phó khoa Nội tổng quát', 'ThS. Bác sĩ', 16, 300000.00,
 'Bác sĩ Trần Thị Bích chuyên khám và quản lý bệnh lý nội khoa mạn tính, tầm soát sức khỏe định kỳ cho người trưởng thành.', NOW() - INTERVAL 375 DAY, NOW() - INTERVAL 25 DAY),
(3, 5, 'Trưởng khoa Nhi', 'TS. Bác sĩ', 15, 350000.00,
 'TS. Lê Hoàng Nam có nhiều năm kinh nghiệm chăm sóc trẻ sơ sinh, bệnh hô hấp nhi và tư vấn dinh dưỡng cho trẻ.', NOW() - INTERVAL 370 DAY, NOW() - INTERVAL 15 DAY),
(4, 6, 'Bác sĩ chuyên khoa Da liễu', 'ThS. Bác sĩ', 14, 400000.00,
 'Bác sĩ Phạm Thị Mai điều trị viêm da, dị ứng da, mụn trứng cá và các bệnh lý da mạn tính.', NOW() - INTERVAL 365 DAY, NOW() - INTERVAL 18 DAY),
(5, 7, 'Trưởng khoa Tai Mũi Họng', 'PGS.TS. Bác sĩ', 20, 350000.00,
 'PGS.TS. Vũ Đức Mạnh chuyên điều trị viêm xoang, viêm tai giữa, ù tai và các bệnh lý thanh quản.', NOW() - INTERVAL 360 DAY, NOW() - INTERVAL 22 DAY),
(6, 8, 'Phó khoa Sản phụ khoa', 'TS. Bác sĩ', 17, 450000.00,
 'TS. Hoàng Thị Lan có kinh nghiệm quản lý thai kỳ, khám phụ khoa và điều trị rối loạn kinh nguyệt.', NOW() - INTERVAL 355 DAY, NOW() - INTERVAL 12 DAY),
(7, 9, 'Bác sĩ chuyên khoa Cơ xương khớp', 'ThS. Bác sĩ', 18, 400000.00,
 'Bác sĩ Đặng Quốc Huy điều trị thoái hóa khớp, đau lưng, loãng xương và phục hồi chức năng vận động.', NOW() - INTERVAL 350 DAY, NOW() - INTERVAL 28 DAY),
(8, 10, 'Trưởng khoa Thần kinh', 'PGS.TS. Bác sĩ', 21, 500000.00,
 'PGS.TS. Bùi Thanh Hà chuyên khám và điều trị đau đầu, chóng mặt, rối loạn giấc ngủ và bệnh lý thần kinh mạn tính.', NOW() - INTERVAL 345 DAY, NOW() - INTERVAL 16 DAY);

-- ============================================================================
-- 6. DOCTOR_WORKPLACES
-- ============================================================================
INSERT INTO doctor_workplaces
(id, doctor_id, clinic_id, specialty_id, consultation_fee, room, position, is_active, created_at) VALUES
(1,  3, 1, 1, 500000.00, 'A101', 'Trưởng khoa Tim mạch', TRUE, NOW() - INTERVAL 300 DAY),
(2,  3, 2, 1, 550000.00, '201',  'Chuyên gia Tim mạch', TRUE, NOW() - INTERVAL 250 DAY),
(3,  4, 1, 2, 300000.00, 'A102', 'Phó khoa Nội tổng quát', TRUE, NOW() - INTERVAL 300 DAY),
(4,  5, 4, 3, 350000.00, 'N01',  'Trưởng khoa Nhi', TRUE, NOW() - INTERVAL 240 DAY),
(5,  6, 2, 4, 400000.00, '305',  'Bác sĩ Da liễu', TRUE, NOW() - INTERVAL 260 DAY),
(6,  7, 1, 5, 350000.00, 'A203', 'Trưởng khoa Tai Mũi Họng', TRUE, NOW() - INTERVAL 300 DAY),
(7,  8, 2, 6, 450000.00, '401',  'Phó khoa Sản phụ khoa', TRUE, NOW() - INTERVAL 230 DAY),
(8,  9, 2, 7, 400000.00, '306',  'Bác sĩ Cơ xương khớp', TRUE, NOW() - INTERVAL 280 DAY),
(9,  10, 1, 8, 500000.00, 'A305', 'Trưởng khoa Thần kinh', TRUE, NOW() - INTERVAL 300 DAY),
(10, 4, 2, 2, 320000.00, '108',  'Bác sĩ Nội tổng quát', TRUE, NOW() - INTERVAL 220 DAY),
(11, 5, 1, 3, 380000.00, 'A106', 'Bác sĩ Nhi khoa', TRUE, NOW() - INTERVAL 200 DAY),
(12, 7, 4, 5, 330000.00, 'N03',  'Bác sĩ Tai Mũi Họng Nhi', TRUE, NOW() - INTERVAL 210 DAY);

-- ============================================================================
-- 7. PATIENT_PROFILES
-- ============================================================================
INSERT INTO patient_profiles
(id, account_id, full_name, phone, gender, date_of_birth, relationship, blood_type, height, weight, insurance_number, emergency_contact, created_at, updated_at) VALUES
(1, 11, 'Nguyễn Minh Anh',    '0912345678', 'Female', '1992-05-14', 'Self', 'O+', 162.00, 52.00, 'BHYT-0123456789', 'Nguyễn Văn Bình - 0909123456', NOW() - INTERVAL 200 DAY, NOW() - INTERVAL 5 DAY),
(2, 11, 'Nguyễn Gia Hân',     '0912345678', 'Female', '2018-09-03', 'Con',  'O+', 118.00, 22.00, 'BHYT-0123456790', 'Nguyễn Minh Anh - 0912345678', NOW() - INTERVAL 180 DAY, NOW() - INTERVAL 5 DAY),
(3, 12, 'Trần Quang Huy',     '0912345679', 'Male',   '1988-11-22', 'Self', 'A+', 175.00, 70.00, 'BHYT-0123456791', 'Trần Ngọc Hân - 0912345683', NOW() - INTERVAL 190 DAY, NOW() - INTERVAL 9 DAY),
(4, 12, 'Trần Ngọc Hân',      '0912345683', 'Female', '1990-02-17', 'Vợ',   'AB+', 160.00, 50.00, 'BHYT-0123456792', 'Trần Quang Huy - 0912345679', NOW() - INTERVAL 170 DAY, NOW() - INTERVAL 9 DAY),
(5, 13, 'Lê Thu Hà',          '0912345680', 'Female', '1995-07-30', 'Self', 'B+', 158.00, 48.00, 'BHYT-0123456793', 'Lê Văn Minh - 0903111222', NOW() - INTERVAL 180 DAY, NOW() - INTERVAL 7 DAY),
(6, 14, 'Phạm Đức Phúc',      '0912345681', 'Male',   '1979-03-08', 'Self', 'O+', 170.00, 68.00, 'BHYT-0123456794', 'Phạm Thị Kim Oanh - 0912345684', NOW() - INTERVAL 170 DAY, NOW() - INTERVAL 10 DAY),
(7, 14, 'Phạm Thị Kim Oanh',  '0912345684', 'Female', '1982-06-25', 'Vợ',   'A-', 155.00, 55.00, 'BHYT-0123456795', 'Phạm Đức Phúc - 0912345681', NOW() - INTERVAL 160 DAY, NOW() - INTERVAL 10 DAY),
(8, 15, 'Võ Ngọc Mai',        '0912345682', 'Female', '2001-12-12', 'Self', 'B+', 165.00, 50.00, 'BHYT-0123456796', 'Võ Văn Hùng - 0905222333', NOW() - INTERVAL 160 DAY, NOW() - INTERVAL 6 DAY),
(9, 15, 'Võ Minh Khang',      '0912345682', 'Male',   '2015-04-19', 'Con',  'O+', 130.00, 28.00, 'BHYT-0123456797', 'Võ Ngọc Mai - 0912345682', NOW() - INTERVAL 150 DAY, NOW() - INTERVAL 6 DAY);

-- ============================================================================
-- 8. SCHEDULES (ngày tương đối so với hôm nay)
-- ============================================================================
INSERT INTO schedules
(id, doctor_workplace_id, work_date, start_time, end_time, max_patients, booked_patients, consultation_type, created_at, updated_at) VALUES
(1,  1,  CURDATE() - INTERVAL 10 DAY, '08:00:00', '11:30:00', 10, 3, 'IN_PERSON', NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY),
(2,  3,  CURDATE() - INTERVAL 10 DAY, '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY),
(3,  8,  CURDATE() - INTERVAL 10 DAY, '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY),
(4,  5,  CURDATE() - INTERVAL 10 DAY, '13:30:00', '17:00:00',  8, 1, 'IN_PERSON', NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY),
(5,  1,  CURDATE() - INTERVAL 7 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 18 DAY),
(6,  3,  CURDATE() - INTERVAL 7 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 18 DAY),
(7,  9,  CURDATE() - INTERVAL 7 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 18 DAY),
(8,  6,  CURDATE() - INTERVAL 7 DAY,  '13:30:00', '17:00:00',  8, 1, 'IN_PERSON', NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 18 DAY),
(9,  1,  CURDATE() - INTERVAL 3 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 12 DAY),
(10, 3,  CURDATE() - INTERVAL 3 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 12 DAY),
(11, 8,  CURDATE() - INTERVAL 3 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 12 DAY),
(12, 6,  CURDATE() - INTERVAL 3 DAY,  '13:30:00', '17:00:00',  8, 1, 'IN_PERSON', NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 12 DAY),
(13, 1,  CURDATE() - INTERVAL 1 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 8 DAY),
(14, 3,  CURDATE() - INTERVAL 1 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 8 DAY),
(15, 9,  CURDATE() - INTERVAL 1 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 8 DAY),
(16, 5,  CURDATE() - INTERVAL 1 DAY,  '13:30:00', '17:00:00',  8, 1, 'IN_PERSON', NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 8 DAY),
(17, 1,  CURDATE(),                    '08:00:00', '11:30:00', 12, 3, 'IN_PERSON', NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY),
(18, 3,  CURDATE(),                    '08:00:00', '11:30:00', 12, 2, 'IN_PERSON', NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY),
(19, 8,  CURDATE(),                    '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY),
(20, 5,  CURDATE(),                    '13:30:00', '17:00:00',  8, 1, 'IN_PERSON', NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY),
(21, 1,  CURDATE() + INTERVAL 1 DAY,  '08:00:00', '11:30:00', 12, 2, 'IN_PERSON', NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),
(22, 2,  CURDATE() + INTERVAL 1 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),
(23, 10, CURDATE() + INTERVAL 1 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),
(24, 3,  CURDATE() + INTERVAL 1 DAY,  '13:30:00', '17:00:00', 10, 2, 'IN_PERSON', NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),
(25, 1,  CURDATE() + INTERVAL 2 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY),
(26, 6,  CURDATE() + INTERVAL 2 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY),
(27, 11, CURDATE() + INTERVAL 2 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY),
(28, 8,  CURDATE() + INTERVAL 2 DAY,  '13:30:00', '17:00:00',  6, 1, 'ONLINE',    NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY),
(29, 1,  CURDATE() + INTERVAL 3 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
(30, 4,  CURDATE() + INTERVAL 3 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
(31, 7,  CURDATE() + INTERVAL 3 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
(32, 12, CURDATE() + INTERVAL 3 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
(33, 1,  CURDATE() + INTERVAL 5 DAY,  '08:00:00', '11:30:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(34, 8,  CURDATE() + INTERVAL 5 DAY,  '08:00:00', '11:30:00',  6, 1, 'ONLINE',    NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(35, 3,  CURDATE() + INTERVAL 5 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(36, 9,  CURDATE() + INTERVAL 5 DAY,  '13:30:00', '17:00:00', 10, 1, 'IN_PERSON', NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY);

-- ============================================================================
-- 9. APPOINTMENTS
-- ============================================================================
INSERT INTO appointments
(id, schedule_id, patient_profile_id, reason, status, booking_code, exam_started_at,
 queue_number, queue_key, check_in_at, called_at, started_at, completed_at, no_show_at,
 created_at, updated_at, consultation_type) VALUES
(1,  1,  1, 'Đau ngực khi gắng sức, hồi hộp',        'COMPLETED',  'BK-0001', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 10 DAY, 'IN_PERSON'),
(2,  1,  3, 'Đau đầu, chóng mặt kéo dài',            'COMPLETED',  'BK-0002', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 10 DAY, 'IN_PERSON'),
(3,  1,  5, 'Tái khám tim mạch định kỳ',             'CANCELLED',  'BK-0003', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 12 DAY, 'IN_PERSON'),
(4,  2,  6, 'Đau thượng vị, ợ chua sau ăn',          'COMPLETED',  'BK-0004', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 10 DAY, 'IN_PERSON'),
(5,  3,  6, 'Đau khớp gối khi đi lại',               'COMPLETED',  'BK-0005', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 10 DAY, 'IN_PERSON'),
(6,  4,  4, 'Nổi mẩn ngứa vùng cánh tay',            'NO_SHOW',    'BK-0006', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 19 DAY, NOW() - INTERVAL 10 DAY, 'IN_PERSON'),
(7,  5,  1, 'Mệt mỏi, khó thở khi vận động',         'COMPLETED',  'BK-0007', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 7 DAY, 'IN_PERSON'),
(8,  6,  7, 'Đau họng, ù tai nhẹ',                   'COMPLETED',  'BK-0008', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 7 DAY, 'IN_PERSON'),
(9,  7,  8, 'Đau nửa đầu, mất ngủ',                  'COMPLETED',  'BK-0009', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 14 DAY, NOW() - INTERVAL 7 DAY, 'IN_PERSON'),
(10, 8,  3, 'Nghẹt mũi, đau họng',                   'COMPLETED',  'BK-0010', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 13 DAY, NOW() - INTERVAL 7 DAY, 'IN_PERSON'),
(11, 9,  5, 'Đau bụng kinh, mệt mỏi',                'COMPLETED',  'BK-0011', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 3 DAY, 'IN_PERSON'),
(12, 10, 1, 'Khám sức khỏe định kỳ',                 'COMPLETED',  'BK-0012', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 3 DAY, 'IN_PERSON'),
(13, 11, 6, 'Đau lưng, tê chân',                     'COMPLETED',  'BK-0013', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 3 DAY, 'IN_PERSON'),
(14, 12, 7, 'Tư vấn da liễu',                        'CANCELLED',  'BK-0014', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 4 DAY, 'IN_PERSON'),
(15, 13, 3, 'Đau ngực nhẹ khi leo cầu thang',        'COMPLETED',  'BK-0015', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(16, 14, 8, 'Ù tai, chóng mặt',                      'COMPLETED',  'BK-0016', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(17, 15, 3, 'Đau đầu kéo dài nhiều ngày',            'COMPLETED',  'BK-0017', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(18, 16, 4, 'Nổi mụn, dị ứng da',                    'CANCELLED',  'BK-0018', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),

(19, 17, 1, 'Tái khám tăng huyết áp',                'IN_PROGRESS','BK-0019', NOW() - INTERVAL 2 HOUR, 1, 'S17-TODAY', NOW() - INTERVAL 2 HOUR - INTERVAL 20 MINUTE, NOW() - INTERVAL 2 HOUR, NOW() - INTERVAL 2 HOUR + INTERVAL 5 MINUTE, NULL, NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 HOUR, 'IN_PERSON'),
(20, 17, 5, 'Khám tim mạch, hồi hộp',                'WAITING',    'BK-0020', NULL, 2, 'S17-TODAY', NOW() - INTERVAL 80 MINUTE, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 80 MINUTE, 'IN_PERSON'),
(21, 17, 3, 'Đau ngực khi vận động',                 'CONFIRMED',  'BK-0021', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(22, 18, 6, 'Đau dạ dày, buồn nôn',                  'CHECKED_IN', 'BK-0022', NULL, 1, 'S18-TODAY', NOW() - INTERVAL 70 MINUTE, NULL, NULL, NULL, NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 70 MINUTE, 'IN_PERSON'),
(23, 18, 7, 'Viêm họng, sốt nhẹ',                    'CALLED',     'BK-0023', NULL, 2, 'S18-TODAY', NOW() - INTERVAL 60 MINUTE, NOW() - INTERVAL 10 MINUTE, NULL, NULL, NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 10 MINUTE, 'IN_PERSON'),
(24, 19, 4, 'Đau khớp vai phải',                     'CONFIRMED',  'BK-0024', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(25, 20, 8, 'Nổi mẩn da vùng mặt',                   'PENDING',    'BK-0025', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 6 HOUR, NOW() - INTERVAL 6 HOUR, 'IN_PERSON'),

(26, 21, 5, 'Tái khám tim mạch',                     'CONFIRMED',  'BK-0026', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(27, 21, 8, 'Khám tim mạch tổng quát',               'PENDING',    'BK-0027', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 5 HOUR, NOW() - INTERVAL 5 HOUR, 'IN_PERSON'),
(28, 22, 6, 'Kiểm tra huyết áp định kỳ',             'CONFIRMED',  'BK-0028', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(29, 23, 7, 'Tư vấn da liễu',                        'PENDING',    'BK-0029', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 4 HOUR, NOW() - INTERVAL 4 HOUR, 'IN_PERSON'),
(30, 24, 1, 'Khám nội tổng quát',                    'CONFIRMED',  'BK-0030', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY, 'IN_PERSON'),
(31, 24, 3, 'Đau dạ dày tái phát',                   'PENDING',    'BK-0031', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 3 HOUR, NOW() - INTERVAL 3 HOUR, 'IN_PERSON'),

(32, 25, 1, 'Theo dõi huyết áp tại nhà',             'CONFIRMED',  'BK-0032', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 20 HOUR, NOW() - INTERVAL 20 HOUR, 'IN_PERSON'),
(33, 26, 5, 'Viêm mũi dị ứng',                       'PENDING',    'BK-0033', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 2 HOUR, NOW() - INTERVAL 2 HOUR, 'IN_PERSON'),
(34, 27, 2, 'Khám nhi định kỳ và tư vấn dinh dưỡng', 'CONFIRMED',  'BK-0034', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 18 HOUR, NOW() - INTERVAL 18 HOUR, 'IN_PERSON'),
(35, 28, 8, 'Tư vấn đau khớp trực tuyến',            'CONFIRMED',  'BK-0035', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 20 HOUR, NOW() - INTERVAL 20 HOUR, 'ONLINE'),
(36, 29, 3, 'Khám tim mạch',                         'PENDING',    'BK-0036', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 HOUR, NOW() - INTERVAL 1 HOUR, 'IN_PERSON'),
(37, 30, 2, 'Sốt, ho về đêm',                        'PENDING',    'BK-0037', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 3 HOUR, NOW() - INTERVAL 3 HOUR, 'IN_PERSON'),
(38, 31, 4, 'Khám phụ khoa định kỳ',                 'CONFIRMED',  'BK-0038', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 16 HOUR, NOW() - INTERVAL 16 HOUR, 'IN_PERSON'),
(39, 32, 7, 'Ù tai kéo dài',                         'PENDING',    'BK-0039', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 2 HOUR, NOW() - INTERVAL 2 HOUR, 'IN_PERSON'),
(40, 33, 5, 'Tái khám tim mạch',                     'PENDING',    'BK-0040', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 90 MINUTE, NOW() - INTERVAL 90 MINUTE, 'IN_PERSON'),
(41, 34, 7, 'Tư vấn đau lưng trực tuyến',            'CONFIRMED',  'BK-0041', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 12 HOUR, NOW() - INTERVAL 12 HOUR, 'ONLINE'),
(42, 35, 1, 'Khám nội tổng quát',                    'CONFIRMED',  'BK-0042', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 10 HOUR, NOW() - INTERVAL 10 HOUR, 'IN_PERSON'),
(43, 36, 6, 'Đau đầu, mất ngủ',                      'PENDING',    'BK-0043', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 45 MINUTE, NOW() - INTERVAL 45 MINUTE, 'IN_PERSON');

-- Bổ sung mốc thời gian cho các lịch đã hoàn thành / vắng mặt
UPDATE appointments a
JOIN schedules s ON s.id = a.schedule_id
SET a.check_in_at     = TIMESTAMP(s.work_date, '07:50:00'),
    a.started_at      = TIMESTAMP(s.work_date, '08:00:00'),
    a.exam_started_at = TIMESTAMP(s.work_date, '08:05:00'),
    a.completed_at    = TIMESTAMP(s.work_date, '08:40:00')
WHERE a.status = 'COMPLETED';

UPDATE appointments a
JOIN schedules s ON s.id = a.schedule_id
SET a.no_show_at = TIMESTAMP(s.work_date, '08:30:00')
WHERE a.status = 'NO_SHOW';

-- ============================================================================
-- 10. INVOICES
-- ============================================================================
INSERT INTO invoices
(id, appointment_id, invoice_type, amount, payment_method, payment_status, transaction_id, payment_date, created_at, updated_at) VALUES
(1,  1,  'CLINIC_FEE',   500000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(2,  2,  'CLINIC_FEE',   500000.00, 'VNPAY',         'PAID',   'VNP-100001',       NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(3,  4,  'CLINIC_FEE',   300000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(4,  5,  'CLINIC_FEE',   400000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(5,  7,  'CLINIC_FEE',   500000.00, 'BANK_TRANSFER', 'PAID',   'VCB-8899001',      NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY),
(6,  8,  'CLINIC_FEE',   300000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY),
(7,  9,  'CLINIC_FEE',   500000.00, 'VNPAY',         'PAID',   'VNP-100002',       NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY),
(8,  10, 'CLINIC_FEE',   350000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY),
(9,  11, 'CLINIC_FEE',   500000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY),
(10, 12, 'CLINIC_FEE',   500000.00, 'VNPAY',         'PAID',   'VNP-100003',       NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY),
(11, 13, 'CLINIC_FEE',   400000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY),
(12, 15, 'CLINIC_FEE',   500000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 1 DAY,  NOW() - INTERVAL 1 DAY,  NOW() - INTERVAL 1 DAY),
(13, 16, 'CLINIC_FEE',   350000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 1 DAY,  NOW() - INTERVAL 1 DAY,  NOW() - INTERVAL 1 DAY),
(14, 17, 'CLINIC_FEE',   500000.00, 'VNPAY',         'PAID',   'VNP-100004',       NOW() - INTERVAL 1 DAY,  NOW() - INTERVAL 1 DAY,  NOW() - INTERVAL 1 DAY),
(15, 1,  'MEDICINE_FEE', 50000.00,  'CASH',          'PAID',   NULL,               NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(16, 4,  'MEDICINE_FEE', 61200.00,  'VNPAY',         'PAID',   'VNP-100005',       NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(17, 7,  'MEDICINE_FEE', 159000.00, 'CASH',          'PAID',   NULL,               NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY),
(18, 10, 'MEDICINE_FEE', 57000.00,  'MOMO',          'PAID',   'MOMO-7788001',     NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY,  NOW() - INTERVAL 7 DAY),
(19, 12, 'MEDICINE_FEE', 54000.00,  'CASH',          'PAID',   NULL,               NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY,  NOW() - INTERVAL 3 DAY),
(20, 19, 'CLINIC_FEE',   500000.00, 'CASH',          'UNPAID', NULL,               NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
(21, 22, 'CLINIC_FEE',   300000.00, 'CASH',          'UNPAID', NULL,               NULL, NOW() - INTERVAL 2 DAY, NOW() - INTERVAL 2 DAY),
(22, 24, 'CLINIC_FEE',   400000.00, 'CASH',          'UNPAID', NULL,               NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(23, 26, 'CLINIC_FEE',   500000.00, 'VNPAY',         'UNPAID', NULL,               NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(24, 28, 'CLINIC_FEE',   550000.00, 'BANK_TRANSFER', 'UNPAID', NULL,               NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(25, 30, 'CLINIC_FEE',   300000.00, 'CASH',          'UNPAID', NULL,               NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(26, 35, 'CLINIC_FEE',   400000.00, 'VNPAY',         'PAID',   'VNP-DEMO-35',      NOW() - INTERVAL 20 HOUR, NOW() - INTERVAL 20 HOUR, NOW() - INTERVAL 20 HOUR),
(27, 20, 'CLINIC_FEE',   500000.00, 'CASH',          'UNPAID', NULL,               NULL, NOW() - INTERVAL 80 MINUTE, NOW() - INTERVAL 80 MINUTE),
(28, 41, 'CLINIC_FEE',   500000.00, 'VNPAY',         'PAID',   'VNP-DEMO-41',      NOW() - INTERVAL 12 HOUR, NOW() - INTERVAL 12 HOUR, NOW() - INTERVAL 12 HOUR);

-- ============================================================================
-- 11. MEDICAL_RECORDS
-- ============================================================================
INSERT INTO medical_records
(id, appointment_id, symptoms, blood_pressure, heart_rate, temperature, spo2, respiratory_rate, weight, height,
 clinical_examination, diagnosis, icd10_code, secondary_diagnosis, assessment, follow_up_date, conclusion, note, created_at) VALUES
(1, 1, 'Đau ngực trái khi gắng sức, hồi hộp, không khó thở khi nghỉ.',
 '130/85', 82, 36.8, 98, 18, 52.00, 162.00,
 'Tim đều, tần số 82 lần/phút, không âm thổi bệnh lý. Phổi trong, không ran.',
 'Theo dõi tăng huyết áp độ 1', 'I10', 'Rối loạn lipid máu nhẹ',
 'Huyết áp chưa ổn định, cần theo dõi tại nhà và giảm muối trong khẩu phần.',
 CURDATE() + INTERVAL 30 DAY, 'Tiếp tục theo dõi huyết áp tại nhà, tái khám sau 1 tháng.', 'Bệnh nhân hợp tác tốt.', NOW() - INTERVAL 10 DAY),
(2, 2, 'Đau đầu vùng trán, chóng mặt khi đứng dậy.',
 '140/90', 88, 36.9, 99, 18, 70.00, 175.00,
 'Tim đều, phổi trong. Không dấu thần kinh khu trú.',
 'Tăng huyết áp độ 1', 'I10', NULL,
 'Cần theo dõi huyết áp 7 ngày liên tiếp và hạn chế cà phê.',
 CURDATE() + INTERVAL 14 DAY, 'Hẹn tái khám sau 2 tuần, xét nghiệm máu cơ bản.', NULL, NOW() - INTERVAL 10 DAY),
(3, 4, 'Đau thượng vị, ợ chua sau ăn, buồn nôn nhẹ.',
 '120/80', 76, 36.7, 99, 16, 68.00, 170.00,
 'Bụng mềm, ấn đau nhẹ vùng thượng vị, không phản ứng thành bụng.',
 'Viêm dạ dày cấp', 'K29.7', NULL,
 'Triệu chứng phù hợp viêm dạ dày, cần kiểm tra HP nếu không cải thiện.',
 CURDATE() + INTERVAL 21 DAY, 'Dùng thuốc 14 ngày, tránh rượu bia và thức ăn cay nóng.', NULL, NOW() - INTERVAL 10 DAY),
(4, 5, 'Đau khớp gối phải khi đi lại, cứng khớp buổi sáng.',
 '125/80', 78, 36.6, 98, 17, 68.00, 170.00,
 'Khớp gối phải sưng nhẹ, không nóng đỏ, biên độ vận động hạn chế nhẹ.',
 'Thoái hóa khớp gối', 'M17.9', NULL,
 'Thoái hóa khớp gối độ 1, điều trị nội khoa và giảm cân.',
 CURDATE() + INTERVAL 60 DAY, 'Tập vật lý trị liệu, tránh leo cầu thang nhiều.', NULL, NOW() - INTERVAL 10 DAY),
(5, 7, 'Mệt mỏi, khó thở khi vận động, da xanh nhẹ.',
 '135/85', 90, 36.8, 98, 18, 52.00, 162.00,
 'Da niêm mạc hơi nhạt, tim đều, phổi trong.',
 'Thiếu máu thiếu sắt mức độ nhẹ', 'D50.9', NULL,
 'Cần bổ sung sắt và vitamin C, kiểm tra lại công thức máu sau 1 tháng.',
 CURDATE() + INTERVAL 30 DAY, 'Uống sắt đúng liều, tái khám sau 4 tuần.', NULL, NOW() - INTERVAL 7 DAY),
(6, 8, 'Đau họng, ù tai nhẹ, không sốt.',
 '118/75', 74, 36.7, 99, 16, 55.00, 155.00,
 'Họng đỏ nhẹ, amidan không sưng mủ, màng nhĩ bình thường.',
 'Viêm họng cấp', 'J02.9', NULL,
 'Viêm họng cấp nhẹ, điều trị triệu chứng và theo dõi.',
 CURDATE() + INTERVAL 7 DAY, 'Súc miệng nước muối, uống nhiều nước ấm.', NULL, NOW() - INTERVAL 7 DAY),
(7, 9, 'Đau nửa đầu bên phải, mất ngủ 1 tuần nay.',
 '118/75', 72, 36.5, 99, 16, 50.00, 165.00,
 'Tỉnh táo, không dấu thần kinh khu trú, không cứng gáy.',
 'Đau đầu căng thẳng', 'G44.2', NULL,
 'Đau đầu do căng thẳng, cần cải thiện giấc ngủ và giảm stress.',
 CURDATE() + INTERVAL 14 DAY, 'Ngủ đủ giấc, hạn chế màn hình trước khi ngủ.', NULL, NOW() - INTERVAL 7 DAY),
(8, 10, 'Nghẹt mũi, đau họng, không sốt.',
 '120/80', 76, 37.2, 99, 16, 70.00, 175.00,
 'Niêm mạc mũi sung huyết, họng đỏ nhẹ, không mủ.',
 'Viêm mũi họng cấp', 'J06.9', NULL,
 'Viêm mũi họng cấp, điều trị nội khoa.',
 CURDATE() + INTERVAL 7 DAY, 'Tái khám nếu sốt cao hoặc đau họng tăng.', NULL, NOW() - INTERVAL 7 DAY),
(9, 11, 'Đau bụng kinh, mệt mỏi, đau lưng dưới.',
 '110/70', 84, 36.6, 99, 16, 48.00, 158.00,
 'Bụng mềm, ấn đau nhẹ vùng hạ vị, không khối bất thường.',
 'Rối loạn kinh nguyệt', 'N92.6', NULL,
 'Cần theo dõi chu kỳ kinh và bổ sung vi chất.',
 CURDATE() + INTERVAL 30 DAY, 'Ghi chép chu kỳ kinh, tái khám nếu đau tăng.', NULL, NOW() - INTERVAL 3 DAY),
(10, 12, 'Khám sức khỏe định kỳ, không triệu chứng bất thường.',
 '128/82', 80, 36.6, 99, 16, 52.00, 162.00,
 'Thể trạng tốt, tim phổi bình thường, bụng mềm.',
 'Sức khỏe ổn định', 'Z00.0', NULL,
 'Các chỉ số cơ bản trong giới hạn bình thường.',
 CURDATE() + INTERVAL 365 DAY, 'Duy trì lối sống lành mạnh, khám định kỳ hằng năm.', NULL, NOW() - INTERVAL 3 DAY),
(11, 13, 'Đau lưng dưới, tê chân phải khi ngồi lâu.',
 '130/85', 82, 36.7, 98, 17, 68.00, 170.00,
 'Cột sống thắt lưng hạn chế vận động nhẹ, không teo cơ.',
 'Thoái hóa cột sống thắt lưng', 'M54.5', NULL,
 'Thoái hóa cột sống thắt lưng, cần vật lý trị liệu.',
 CURDATE() + INTERVAL 45 DAY, 'Tập cơ lưng, tránh mang vác nặng.', NULL, NOW() - INTERVAL 3 DAY),
(12, 15, 'Đau ngực nhẹ khi leo cầu thang, hết khi nghỉ.',
 '132/86', 86, 36.8, 98, 18, 70.00, 175.00,
 'Tim đều, không âm thổi, phổi trong.',
 'Theo dõi bệnh mạch vành', 'I25.9', NULL,
 'Cần điện tâm đồ gắng sức để loại trừ bệnh mạch vành.',
 CURDATE() + INTERVAL 20 DAY, 'Hạn chế gắng sức mạnh, tái khám đúng hẹn.', NULL, NOW() - INTERVAL 1 DAY),
(13, 16, 'Ù tai trái, chóng mặt nhẹ khi thay đổi tư thế.',
 '120/78', 74, 36.6, 99, 16, 50.00, 165.00,
 'Màng nhĩ bình thường, không dấu thần kinh khu trú.',
 'Rối loạn tiền đình', 'H81.9', NULL,
 'Rối loạn tiền đình nhẹ, cần nghỉ ngơi và tránh thay đổi tư thế đột ngột.',
 CURDATE() + INTERVAL 14 DAY, 'Uống đủ nước, tái khám nếu chóng mặt tăng.', NULL, NOW() - INTERVAL 1 DAY),
(14, 17, 'Đau đầu kéo dài nhiều ngày, khó ngủ.',
 '120/80', 78, 36.6, 99, 16, 70.00, 175.00,
 'Tỉnh táo, không dấu thần kinh khu trú, không sốt.',
 'Đau đầu migraine', 'G43.9', NULL,
 'Cần theo dõi tần suất đau đầu và yếu tố khởi phát.',
 CURDATE() + INTERVAL 21 DAY, 'Ghi nhật ký đau đầu, tái khám sau 3 tuần.', NULL, NOW() - INTERVAL 1 DAY);

-- ============================================================================
-- 12. MEDICINES
-- ============================================================================
INSERT INTO medicines (id, name, unit, price, description, created_at, minimum_stock, issue_strategy) VALUES
(1,  'Paracetamol 500mg',   'viên', 1500.00, 'Hạ sốt, giảm đau nhẹ đến vừa.', NOW() - INTERVAL 200 DAY, 50, 'FEFO'),
(2,  'Amoxicillin 500mg',   'viên', 3500.00, 'Kháng sinh nhóm penicillin, dùng theo chỉ định bác sĩ.', NOW() - INTERVAL 200 DAY, 50, 'FEFO'),
(3,  'Omeprazole 20mg',     'viên', 2800.00, 'Ức chế bơm proton, điều trị viêm loét dạ dày.', NOW() - INTERVAL 200 DAY, 50, 'FEFO'),
(4,  'Vitamin C 500mg',     'viên', 1200.00, 'Bổ sung vitamin C, hỗ trợ hấp thu sắt.', NOW() - INTERVAL 200 DAY, 50, 'FEFO'),
(5,  'Salbutamol 2mg',      'viên', 4200.00, 'Giãn phế quản, hỗ trợ điều trị hen phế quản.', NOW() - INTERVAL 200 DAY, 40, 'FEFO'),
(6,  'Ibuprofen 400mg',     'viên', 2500.00, 'Kháng viêm không steroid, giảm đau và hạ sốt.', NOW() - INTERVAL 180 DAY, 40, 'FEFO'),
(7,  'Loratadine 10mg',     'viên', 2000.00, 'Kháng histamin, điều trị dị ứng, viêm mũi dị ứng.', NOW() - INTERVAL 180 DAY, 40, 'FEFO'),
(8,  'Cetirizine 10mg',     'viên', 1800.00, 'Kháng histamin thế hệ 2, giảm triệu chứng dị ứng.', NOW() - INTERVAL 180 DAY, 40, 'FEFO'),
(9,  'Metformin 500mg',     'viên', 3000.00, 'Hạ đường huyết, điều trị đái tháo đường type 2.', NOW() - INTERVAL 160 DAY, 50, 'FEFO'),
(10, 'Amlodipine 5mg',      'viên', 3200.00, 'Hạ huyết áp, điều trị tăng huyết áp.', NOW() - INTERVAL 160 DAY, 50, 'FEFO'),
(11, 'Sắt fumarat 200mg',   'viên', 4500.00, 'Bổ sung sắt, điều trị thiếu máu thiếu sắt.', NOW() - INTERVAL 160 DAY, 30, 'FEFO'),
(12, 'Acid folic 5mg',      'viên', 1500.00, 'Bổ sung acid folic, hỗ trợ tạo máu.', NOW() - INTERVAL 160 DAY, 30, 'FEFO'),
(13, 'Domperidone 10mg',    'viên', 2200.00, 'Giảm buồn nôn, hỗ trợ nhu động dạ dày.', NOW() - INTERVAL 160 DAY, 30, 'FEFO');

-- ============================================================================
-- 13. INVENTORY_BATCHES
-- ============================================================================
INSERT INTO inventory_batches
(id, medicine_id, clinic_id, batch_code, received_at, expires_at, quantity_received, quantity_remaining, unit_cost, supplier, is_locked, created_at) VALUES
(1,  1,  1, 'PAR-2601', NOW() - INTERVAL 40 DAY, CURDATE() + INTERVAL 300 DAY, 500, 460, 900.00,  'Dược phẩm Tâm An', FALSE, NOW() - INTERVAL 40 DAY),
(2,  2,  1, 'AMO-2601', NOW() - INTERVAL 38 DAY, CURDATE() + INTERVAL 240 DAY, 300, 278, 2400.00, 'Dược phẩm Tâm An', FALSE, NOW() - INTERVAL 38 DAY),
(3,  3,  1, 'OME-2601', NOW() - INTERVAL 35 DAY, CURDATE() + INTERVAL 270 DAY, 200, 186, 1900.00, 'Dược phẩm Hòa Bình', FALSE, NOW() - INTERVAL 35 DAY),
(4,  4,  1, 'VIT-2601', NOW() - INTERVAL 35 DAY, CURDATE() + INTERVAL 330 DAY, 400, 360, 700.00,  'Dược phẩm Hòa Bình', FALSE, NOW() - INTERVAL 35 DAY),
(5,  5,  1, 'SAL-2601', NOW() - INTERVAL 30 DAY, CURDATE() + INTERVAL 180 DAY, 150, 140, 3000.00, 'Dược phẩm Tâm An', FALSE, NOW() - INTERVAL 30 DAY),
(6,  6,  1, 'IBU-2601', NOW() - INTERVAL 30 DAY, CURDATE() + INTERVAL 240 DAY, 250, 250, 1800.00, 'Dược phẩm Tâm An', FALSE, NOW() - INTERVAL 30 DAY),
(7,  1,  2, 'PAR-2602', NOW() - INTERVAL 28 DAY, CURDATE() + INTERVAL 300 DAY, 400, 400, 950.00,  'Dược phẩm Hà Nội', FALSE, NOW() - INTERVAL 28 DAY),
(8,  2,  2, 'AMO-2602', NOW() - INTERVAL 28 DAY, CURDATE() + INTERVAL 240 DAY, 250, 250, 2500.00, 'Dược phẩm Hà Nội', FALSE, NOW() - INTERVAL 28 DAY),
(9,  3,  2, 'OME-2602', NOW() - INTERVAL 26 DAY, CURDATE() + INTERVAL 270 DAY, 180, 180, 2000.00, 'Dược phẩm Hà Nội', FALSE, NOW() - INTERVAL 26 DAY),
(10, 7,  2, 'LOR-2601', NOW() - INTERVAL 25 DAY, CURDATE() + INTERVAL 300 DAY, 200, 200, 1400.00, 'Dược phẩm Hà Nội', FALSE, NOW() - INTERVAL 25 DAY),
(11, 8,  2, 'CET-2601', NOW() - INTERVAL 25 DAY, CURDATE() + INTERVAL 300 DAY, 200, 200, 1300.00, 'Dược phẩm Hà Nội', FALSE, NOW() - INTERVAL 25 DAY),
(12, 9,  2, 'MET-2601', NOW() - INTERVAL 22 DAY, CURDATE() + INTERVAL 365 DAY, 300, 300, 2200.00, 'Dược phẩm Hà Nội', FALSE, NOW() - INTERVAL 22 DAY),
(13, 10, 2, 'AML-2601', NOW() - INTERVAL 22 DAY, CURDATE() + INTERVAL 365 DAY, 300, 300, 2400.00, 'Dược phẩm Hà Nội', FALSE, NOW() - INTERVAL 22 DAY),
(14, 11, 1, 'SAT-2601', NOW() - INTERVAL 20 DAY, CURDATE() + INTERVAL 300 DAY, 200, 170, 3200.00, 'Dược phẩm Tâm An', FALSE, NOW() - INTERVAL 20 DAY),
(15, 12, 1, 'FOL-2601', NOW() - INTERVAL 20 DAY, CURDATE() + INTERVAL 300 DAY, 200, 200, 1000.00, 'Dược phẩm Tâm An', FALSE, NOW() - INTERVAL 20 DAY),
(16, 13, 1, 'DOM-2601', NOW() - INTERVAL 20 DAY, CURDATE() + INTERVAL 240 DAY, 200, 190, 1600.00, 'Dược phẩm Tâm An', FALSE, NOW() - INTERVAL 20 DAY);

-- ============================================================================
-- 14. INVENTORY_TRANSACTIONS + INVENTORY_ALLOCATIONS
-- ============================================================================
INSERT INTO inventory_transactions
(id, medicine_id, clinic_id, kind, quantity, reference_type, reference_id, note, actor_id, created_at) VALUES
(1,  1,  1, 'RECEIPT', 500, 'BATCH', 1,  'Nhập lô PAR-2601', 18, NOW() - INTERVAL 40 DAY),
(2,  2,  1, 'RECEIPT', 300, 'BATCH', 2,  'Nhập lô AMO-2601', 18, NOW() - INTERVAL 38 DAY),
(3,  3,  1, 'RECEIPT', 200, 'BATCH', 3,  'Nhập lô OME-2601', 18, NOW() - INTERVAL 35 DAY),
(4,  4,  1, 'RECEIPT', 400, 'BATCH', 4,  'Nhập lô VIT-2601', 18, NOW() - INTERVAL 35 DAY),
(5,  5,  1, 'RECEIPT', 150, 'BATCH', 5,  'Nhập lô SAL-2601', 18, NOW() - INTERVAL 30 DAY),
(6,  6,  1, 'RECEIPT', 250, 'BATCH', 6,  'Nhập lô IBU-2601', 18, NOW() - INTERVAL 30 DAY),
(7,  1,  2, 'RECEIPT', 400, 'BATCH', 7,  'Nhập lô PAR-2602', 17, NOW() - INTERVAL 28 DAY),
(8,  2,  2, 'RECEIPT', 250, 'BATCH', 8,  'Nhập lô AMO-2602', 17, NOW() - INTERVAL 28 DAY),
(9,  3,  2, 'RECEIPT', 180, 'BATCH', 9,  'Nhập lô OME-2602', 17, NOW() - INTERVAL 26 DAY),
(10, 7,  2, 'RECEIPT', 200, 'BATCH', 10, 'Nhập lô LOR-2601', 17, NOW() - INTERVAL 25 DAY),
(11, 8,  2, 'RECEIPT', 200, 'BATCH', 11, 'Nhập lô CET-2601', 17, NOW() - INTERVAL 25 DAY),
(12, 9,  2, 'RECEIPT', 300, 'BATCH', 12, 'Nhập lô MET-2601', 17, NOW() - INTERVAL 22 DAY),
(13, 10, 2, 'RECEIPT', 300, 'BATCH', 13, 'Nhập lô AML-2601', 17, NOW() - INTERVAL 22 DAY),
(14, 11, 1, 'RECEIPT', 200, 'BATCH', 14, 'Nhập lô SAT-2601', 18, NOW() - INTERVAL 20 DAY),
(15, 12, 1, 'RECEIPT', 200, 'BATCH', 15, 'Nhập lô FOL-2601', 18, NOW() - INTERVAL 20 DAY),
(16, 13, 1, 'RECEIPT', 200, 'BATCH', 16, 'Nhập lô DOM-2601', 18, NOW() - INTERVAL 20 DAY),
(17, 1,  1, 'ISSUE',   40,  'PRESCRIPTION', NULL, 'Cấp thuốc theo đơn P1, P4, P5', 18, NOW() - INTERVAL 7 DAY),
(18, 2,  1, 'ISSUE',   22,  'PRESCRIPTION', NULL, 'Cấp thuốc theo đơn P1, P4', 18, NOW() - INTERVAL 7 DAY),
(19, 3,  1, 'ISSUE',   14,  'PRESCRIPTION', NULL, 'Cấp thuốc theo đơn P2', 18, NOW() - INTERVAL 7 DAY),
(20, 4,  1, 'ISSUE',   40,  'PRESCRIPTION', NULL, 'Cấp thuốc theo đơn P3, P5', 18, NOW() - INTERVAL 7 DAY),
(21, 11, 1, 'ISSUE',   30,  'PRESCRIPTION', NULL, 'Cấp thuốc theo đơn P3', 18, NOW() - INTERVAL 7 DAY),
(22, 13, 1, 'ISSUE',   10,  'PRESCRIPTION', NULL, 'Cấp thuốc theo đơn P2', 18, NOW() - INTERVAL 7 DAY);

INSERT INTO inventory_allocations (id, transaction_id, batch_id, quantity) VALUES
(1, 17, 1,  40),
(2, 18, 2,  22),
(3, 19, 3,  14),
(4, 20, 4,  40),
(5, 21, 14, 30),
(6, 22, 16, 10);

-- ============================================================================
-- 15. PRESCRIPTIONS + PRESCRIPTION_DETAILS
-- ============================================================================
INSERT INTO prescriptions (id, medical_record_id, note, created_at) VALUES
(1, 1,  'Uống thuốc đúng liều, đủ 5 ngày, tái khám nếu đau ngực tăng.', NOW() - INTERVAL 10 DAY),
(2, 3,  'Uống thuốc trước ăn 30 phút, tránh rượu bia và thức ăn cay nóng.', NOW() - INTERVAL 10 DAY),
(3, 5,  'Bổ sung sắt kèm vitamin C, uống sau ăn để giảm kích ứng dạ dày.', NOW() - INTERVAL 7 DAY),
(4, 8,  'Hoàn thành đủ liều kháng sinh, súc miệng nước muối hằng ngày.', NOW() - INTERVAL 7 DAY),
(5, 10, 'Uống thuốc khi có triệu chứng, không quá 3 ngày liên tục.', NOW() - INTERVAL 3 DAY);

INSERT INTO prescription_details (id, prescription_id, medicine_id, quantity, price_at_sale, dosage, instruction) VALUES
(1,  1, 1,  10, 1500.00, '1 viên/lần, 2 lần/ngày', 'Uống sau ăn'),
(2,  1, 2,  10, 3500.00, '1 viên/lần, 2 lần/ngày', 'Uống đủ 5 ngày'),
(3,  2, 3,  14, 2800.00, '1 viên/lần/ngày', 'Uống trước ăn 30 phút'),
(4,  2, 13, 10, 2200.00, '1 viên/lần, 3 lần/ngày', 'Uống trước ăn'),
(5,  3, 11, 30, 4500.00, '1 viên/lần/ngày', 'Uống sau ăn'),
(6,  3, 4,  20, 1200.00, '1 viên/lần, 2 lần/ngày', 'Uống sau ăn'),
(7,  4, 2,  12, 3500.00, '1 viên/lần, 2 lần/ngày', 'Uống đủ 6 ngày'),
(8,  4, 1,  10, 1500.00, '1 viên/lần khi đau', 'Không quá 4 lần/ngày'),
(9,  5, 1,  20, 1500.00, '1 viên/lần khi cần', 'Uống sau ăn'),
(10, 5, 4,  20, 1200.00, '1 viên/lần, 2 lần/ngày', 'Uống sau ăn');

-- ============================================================================
-- 16. REVIEWS
-- ============================================================================
INSERT INTO reviews (id, doctor_id, patient_profile_id, appointment_id, rating, comment, created_at) VALUES
(1,  3,  1, 1,  5, 'Bác sĩ An khám rất kỹ, giải thích rõ ràng và dặn dò chu đáo.', NOW() - INTERVAL 9 DAY),
(2,  3,  3, 2,  5, 'Phòng khám sạch sẽ, bác sĩ tư vấn nhiệt tình, thời gian chờ ngắn.', NOW() - INTERVAL 9 DAY),
(3,  4,  6, 4,  4, 'Bác sĩ Bích khám nhanh nhưng đầy đủ, nhân viên thân thiện.', NOW() - INTERVAL 9 DAY),
(4,  9,  6, 5,  5, 'Bác sĩ Huy điều trị đau khớp rất hiệu quả, hướng dẫn tập luyện cụ thể.', NOW() - INTERVAL 9 DAY),
(5,  3,  1, 7,  4, 'Tái khám đúng hẹn, bác sĩ theo dõi sát tình trạng huyết áp.', NOW() - INTERVAL 6 DAY),
(6,  4,  7, 8,  5, 'Rất hài lòng với thái độ phục vụ và chuyên môn của bác sĩ.', NOW() - INTERVAL 6 DAY),
(7,  10, 8, 9,  5, 'Bác sĩ Hà tư vấn kỹ về giấc ngủ và cách giảm căng thẳng.', NOW() - INTERVAL 6 DAY),
(8,  7,  3, 10, 4, 'Bác sĩ Mạnh khám tai mũi họng kỹ, đơn thuốc dễ sử dụng.', NOW() - INTERVAL 6 DAY),
(9,  3,  5, 11, 5, 'Bác sĩ chu đáo, giải thích rõ nguyên nhân và cách điều trị.', NOW() - INTERVAL 2 DAY),
(10, 4,  1, 12, 4, 'Khám sức khỏe định kỳ nhanh gọn, kết quả rõ ràng.', NOW() - INTERVAL 2 DAY),
(11, 9,  6, 13, 5, 'Bác sĩ Huy rất tận tâm, hướng dẫn vật lý trị liệu dễ hiểu.', NOW() - INTERVAL 2 DAY),
(12, 3,  3, 15, 5, 'Bác sĩ An theo dõi tim mạch rất tốt, tôi yên tâm điều trị.', NOW() - INTERVAL 20 HOUR),
(13, 4,  8, 16, 4, 'Bác sĩ Bích nhẹ nhàng, giải thích cặn kẽ về tình trạng sức khỏe.', NOW() - INTERVAL 20 HOUR),
(14, 10, 3, 17, 5, 'Bác sĩ Hà điều trị đau đầu hiệu quả, tái khám đúng giờ.', NOW() - INTERVAL 20 HOUR);

-- ============================================================================
-- 17. NOTIFICATIONS
-- ============================================================================
INSERT INTO notifications (id, user_id, title, content, is_read, created_at) VALUES
(1,  11, 'Đặt lịch khám thành công', 'Lịch khám BK-0019 của bạn tại Phòng khám MediUTE Quận 1 đã được xác nhận.', FALSE, NOW() - INTERVAL 2 DAY),
(2,  3,  'Bạn có lịch hẹn mới', 'Bệnh nhân Nguyễn Minh Anh vừa đặt lịch khám tim mạch vào hôm nay.', TRUE, NOW() - INTERVAL 2 DAY),
(3,  11, 'Nhắc lịch khám', 'Bạn có lịch khám vào hôm nay. Vui lòng đến trước giờ hẹn 15 phút.', FALSE, NOW() - INTERVAL 8 HOUR),
(4,  16, 'Bệnh nhân đã check-in', 'Bệnh nhân Phạm Đức Phúc đã check-in và đang chờ khám tại phòng A102.', FALSE, NOW() - INTERVAL 70 MINUTE),
(5,  18, 'Có phiếu xét nghiệm mới', 'Phiếu xét nghiệm LAB-0007 đang chờ xử lý tại cơ sở Quận 1.', FALSE, NOW() - INTERVAL 3 HOUR),
(6,  12, 'Kết quả xét nghiệm đã sẵn sàng', 'Kết quả xét nghiệm của Trần Quang Huy đã được cập nhật trong hồ sơ sức khỏe.', TRUE, NOW() - INTERVAL 3 DAY),
(7,  1,  'Hệ thống cập nhật thành công', 'Cấu hình thông tin phòng khám và danh mục dịch vụ đã được cập nhật.', TRUE, NOW() - INTERVAL 5 DAY),
(8,  5,  'Lịch khám ngày mai', 'Bạn có lịch khám tim mạch vào ngày mai tại phòng A101.', FALSE, NOW() - INTERVAL 10 HOUR),
(9,  8,  'Đơn thuốc mới', 'Bác sĩ đã kê đơn thuốc mới cho bạn. Vui lòng xem chi tiết trong hồ sơ bệnh án.', FALSE, NOW() - INTERVAL 1 DAY),
(10, 14, 'Thông báo kết quả khám', 'Kết quả khám bệnh của Phạm Đức Phúc đã được cập nhật. Vui lòng kiểm tra.', TRUE, NOW() - INTERVAL 2 DAY);

-- ============================================================================
-- 18. SYSTEM SETTINGS
-- ============================================================================
INSERT INTO system_settings (id, site_name, support_email, hotline, address, updated_at) VALUES
(1, 'MediUTE', 'support@mediute.vn', '1900 1234', '27 Nguyễn Thị Minh Khai, Quận 1, TP. Hồ Chí Minh', NOW());

-- ============================================================================
-- 19. LAB_TESTS
-- ============================================================================
INSERT INTO lab_tests
(id, service_type, booking_mode, name, image, description, preparation_instructions, estimated_duration_minutes, price, is_active) VALUES
(1,  'LAB',       'DOCTOR_ORDER', 'Tổng phân tích máu (CBC)',
 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
 'Đánh giá hồng cầu, bạch cầu, tiểu cầu và các chỉ số huyết học cơ bản.',
 'Không cần nhịn ăn. Nên uống đủ nước trước khi lấy máu.', 15, 150000.00, TRUE),
(2,  'LAB',       'DOCTOR_ORDER', 'Đường huyết lúc đói (Glucose)',
 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
 'Kiểm tra nồng độ glucose máu lúc đói, hỗ trợ tầm soát đái tháo đường.',
 'Nhịn ăn ít nhất 8 giờ trước khi lấy máu.', 10, 60000.00, TRUE),
(3,  'LAB',       'DOCTOR_ORDER', 'Men gan (AST/ALT)',
 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
 'Đánh giá chức năng gan thông qua men gan AST và ALT.',
 'Không uống rượu bia trong 24 giờ trước xét nghiệm.', 10, 120000.00, TRUE),
(4,  'LAB',       'DOCTOR_ORDER', 'Chức năng thận (Urea/Creatinine)',
 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
 'Đánh giá chức năng thận qua nồng độ urea và creatinine trong máu.',
 'Uống đủ nước, tránh vận động mạnh trước xét nghiệm.', 10, 140000.00, TRUE),
(5,  'LAB',       'SELF_BOOKING', 'Tầm soát mỡ máu (Lipid)',
 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
 'Định lượng cholesterol toàn phần, LDL, HDL và triglyceride.',
 'Nhịn ăn ít nhất 9 giờ trước khi lấy máu.', 15, 180000.00, TRUE),
(6,  'LAB',       'SELF_BOOKING', 'Định lượng CRP',
 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=800&q=80',
 'Đánh giá tình trạng viêm cấp thông qua protein phản ứng C.',
 'Không cần nhịn ăn.', 10, 90000.00, TRUE),
(7,  'XRAY',      'DOCTOR_ORDER', 'X-quang phổi thẳng',
 'https://images.unsplash.com/photo-1516069677018-378515003435?auto=format&fit=crop&w=800&q=80',
 'Chụp X-quang ngực để đánh giá phổi, tim và lồng ngực.',
 'Tháo đồ kim loại, phụ nữ có thai cần thông báo cho nhân viên.', 15, 220000.00, TRUE),
(8,  'ULTRASOUND','DOCTOR_ORDER', 'Siêu âm bụng tổng quát',
 'https://images.unsplash.com/photo-1581595220892-b0739db3ba8c?auto=format&fit=crop&w=800&q=80',
 'Siêu âm gan, mật, tụy, lách, thận và các cơ quan trong ổ bụng.',
 'Nhịn ăn 4 giờ trước siêu âm, uống nhiều nước.', 20, 350000.00, TRUE),
(9,  'ENDOSCOPY', 'DOCTOR_ORDER', 'Nội soi dạ dày',
 'https://images.unsplash.com/photo-1579684453423-f84349ef60b0?auto=format&fit=crop&w=800&q=80',
 'Nội soi thực quản, dạ dày và tá tràng để phát hiện viêm loét.',
 'Nhịn ăn ít nhất 6 giờ, báo trước nếu đang dùng thuốc chống đông.', 30, 850000.00, TRUE),
(10, 'ECG',       'DOCTOR_ORDER', 'Điện tâm đồ (ECG)',
 'https://images.unsplash.com/photo-1628348068343-c6a848d2b6dd?auto=format&fit=crop&w=800&q=80',
 'Ghi lại hoạt động điện của tim, hỗ trợ chẩn đoán rối loạn nhịp và thiếu máu cơ tim.',
 'Nghỉ ngơi 5 phút trước khi đo, không uống cà phê trước 2 giờ.', 10, 120000.00, TRUE);

-- ============================================================================
-- 20. LAB_SCHEDULES
-- ============================================================================
INSERT INTO lab_schedules
(id, service_type, clinic_id, work_date, start_time, end_time, max_orders, booked_orders, is_active, created_at, updated_at) VALUES
(1, 'LAB',       1, CURDATE() + INTERVAL 1 DAY, '07:30:00', '11:00:00', 20, 4, TRUE, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY),
(2, 'LAB',       1, CURDATE() + INTERVAL 2 DAY, '07:30:00', '11:00:00', 20, 1, TRUE, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY),
(3, 'XRAY',      1, CURDATE() + INTERVAL 1 DAY, '08:00:00', '11:30:00', 15, 1, TRUE, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY),
(4, 'ULTRASOUND',1, CURDATE() + INTERVAL 2 DAY, '13:30:00', '17:00:00', 12, 2, TRUE, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY),
(5, 'LAB',       3, CURDATE() + INTERVAL 1 DAY, '07:00:00', '11:00:00', 25, 1, TRUE, NOW() - INTERVAL 5 DAY, NOW() - INTERVAL 5 DAY),
(6, 'ECG',       1, CURDATE() + INTERVAL 3 DAY, '08:00:00', '11:00:00', 10, 1, TRUE, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),
(7, 'ENDOSCOPY', 2, CURDATE() + INTERVAL 3 DAY, '08:00:00', '11:00:00',  8, 0, TRUE, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY),
(8, 'ULTRASOUND',2, CURDATE() + INTERVAL 4 DAY, '13:30:00', '17:00:00', 10, 0, TRUE, NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 4 DAY);

-- ============================================================================
-- 21. LAB_ORDERS
-- ============================================================================
INSERT INTO lab_orders
(id, appointment_id, lab_schedule_id, clinic_id, service_type, patient_id, doctor_id, accepted_by, performed_by,
 booking_code, indication, preparation_note, patient_note, result_file_name, result_file_path, result_file_type,
 result_file_size, result_uploaded_at, status, payment_amount, payment_method, payment_status, payment_date,
 payment_expires_at, vnp_txn_ref, transaction_id, ordered_at, started_at, performed_at, completed_at,
 cancelled_at, cancellation_reason, updated_at) VALUES
(1, 1, 1, 1, 'LAB', 1, 3, 18, 18, 'LAB-0001', 'Tầm soát tim mạch và thiếu máu', 'Nhịn ăn 8 giờ', 'Bệnh nhân đã uống nước.',
 NULL, NULL, NULL, NULL, NULL, 'COMPLETED', 150000.00, 'CASH', 'PAID', NOW() - INTERVAL 10 DAY, NULL, NULL, NULL,
 NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NULL, NULL, NOW() - INTERVAL 10 DAY),
(2, 4, 1, 1, 'LAB', 6, 4, 18, 18, 'LAB-0002', 'Kiểm tra đường huyết và men gan', 'Nhịn ăn 8 giờ', NULL,
 NULL, NULL, NULL, NULL, NULL, 'COMPLETED', 60000.00, 'CASH', 'PAID', NOW() - INTERVAL 10 DAY, NULL, NULL, NULL,
 NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NULL, NULL, NOW() - INTERVAL 10 DAY),
(3, 5, 4, 1, 'ULTRASOUND', 6, 9, 16, 18, 'LAB-0003', 'Đau khớp gối, tầm soát bệnh lý khớp', 'Nhịn ăn 4 giờ', NULL,
 NULL, NULL, NULL, NULL, NULL, 'COMPLETED', 350000.00, 'CASH', 'PAID', NOW() - INTERVAL 10 DAY, NULL, NULL, NULL,
 NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, NULL, NULL, NOW() - INTERVAL 10 DAY),
(4, 7, 3, 1, 'XRAY', 1, 3, 16, 18, 'LAB-0004', 'Đau ngực, kiểm tra phổi và tim', 'Tháo đồ kim loại', NULL,
 NULL, NULL, NULL, NULL, NULL, 'COMPLETED', 220000.00, 'CASH', 'PAID', NOW() - INTERVAL 7 DAY, NULL, NULL, NULL,
 NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY, NULL, NULL, NOW() - INTERVAL 7 DAY),
(5, 10, 1, 1, 'LAB', 3, 7, 18, 18, 'LAB-0005', 'Đánh giá chức năng gan và thận', 'Nhịn ăn 8 giờ', NULL,
 NULL, NULL, NULL, NULL, NULL, 'COMPLETED', 260000.00, 'CASH', 'PAID', NOW() - INTERVAL 7 DAY, NULL, NULL, NULL,
 NOW() - INTERVAL 8 DAY, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY, NULL, NULL, NOW() - INTERVAL 7 DAY),
(6, 12, 2, 1, 'LAB', 1, 4, 18, 18, 'LAB-0006', 'Kiểm tra sức khỏe định kỳ', 'Nhịn ăn 8 giờ', NULL,
 NULL, NULL, NULL, NULL, NULL, 'IN_PROGRESS', 140000.00, 'CASH', 'PAID', NOW() - INTERVAL 3 DAY, NULL, NULL, NULL,
 NOW() - INTERVAL 4 DAY, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY, NULL, NULL, NULL, NOW() - INTERVAL 3 DAY),
(7, 16, 1, 1, 'LAB', 8, 4, NULL, NULL, 'LAB-0007', 'Tầm soát thiếu máu và viêm nhiễm', 'Nhịn ăn 8 giờ', NULL,
 NULL, NULL, NULL, NULL, NULL, 'PENDING', 60000.00, 'CASH', 'UNPAID', NULL, NOW() + INTERVAL 1 DAY, NULL, NULL,
 NOW() - INTERVAL 1 DAY, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 1 DAY),
(8, NULL, 5, 3, 'LAB', 5, NULL, NULL, NULL, 'LAB-0008', 'Tự đăng ký tầm soát mỡ máu', 'Nhịn ăn 9 giờ', 'Muốn nhận kết quả qua email.',
 NULL, NULL, NULL, NULL, NULL, 'PENDING', 180000.00, 'VNPAY', 'UNPAID', NULL, NOW() + INTERVAL 1 DAY, 'VNP-LAB-0008', NULL,
 NOW() - INTERVAL 12 HOUR, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 12 HOUR),
(9, 24, 4, 1, 'ULTRASOUND', 4, 9, NULL, NULL, 'LAB-0009', 'Đau khớp vai, siêu âm phần mềm', 'Nhịn ăn 4 giờ', NULL,
 NULL, NULL, NULL, NULL, NULL, 'PENDING', 350000.00, 'CASH', 'UNPAID', NULL, NOW() + INTERVAL 2 DAY, NULL, NULL,
 NOW() - INTERVAL 20 HOUR, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 20 HOUR),
(10, 35, 6, 1, 'ECG', 8, 9, NULL, NULL, 'LAB-0010', 'Tầm soát rối loạn nhịp tim', 'Nghỉ ngơi 5 phút', NULL,
 NULL, NULL, NULL, NULL, NULL, 'PENDING', 120000.00, 'VNPAY', 'UNPAID', NULL, NOW() + INTERVAL 3 DAY, 'VNP-LAB-0010', NULL,
 NOW() - INTERVAL 18 HOUR, NULL, NULL, NULL, NULL, NULL, NOW() - INTERVAL 18 HOUR);

-- ============================================================================
-- 22. LAB_RESULTS
-- ============================================================================
INSERT INTO lab_results
(id, lab_order_id, test_id, service_name_snapshot, price_snapshot, result, unit, reference_range,
 findings, conclusion, measurements, note, created_by, created_at, updated_at) VALUES
(1, 1, 1, 'Tổng phân tích máu (CBC)', 150000.00,
 'Hemoglobin 13.8; WBC 7.2; PLT 250', 'g/dL', 'Hb 12-16; WBC 4-10; PLT 150-400',
 'Các dòng tế bào máu trong giới hạn bình thường.', 'Không phát hiện bất thường huyết học.',
 '{"hemoglobin":13.8,"wbc":7.2,"platelet":250}', NULL, 18, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(2, 1, 2, 'Đường huyết lúc đói (Glucose)', 60000.00,
 '5.2', 'mmol/L', '3.9-5.6',
 'Đường huyết lúc đói bình thường.', 'Không có dấu hiệu rối loạn glucose máu.',
 '{"glucose":5.2}', NULL, 18, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(3, 2, 2, 'Đường huyết lúc đói (Glucose)', 60000.00,
 '6.1', 'mmol/L', '3.9-5.6',
 'Đường huyết lúc đói tăng nhẹ.', 'Cần theo dõi và kiểm tra HbA1c.',
 '{"glucose":6.1}', 'Bệnh nhân cần tái khám nội tiết.', 18, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(4, 3, 8, 'Siêu âm bụng tổng quát', 350000.00,
 'Gan, mật, tụy, lách, thận không bất thường', NULL, NULL,
 'Nhu mô gan đều, túi mật không sỏi, thận hai bên bình thường.', 'Không phát hiện bất thường trên siêu âm.',
 '{"liver":"normal","gallbladder":"normal","kidneys":"normal"}', NULL, 18, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(5, 4, 7, 'X-quang phổi thẳng', 220000.00,
 'Phổi hai bên trong, tim không to', NULL, NULL,
 'Không thấy tổn thương phổi, bóng tim trong giới hạn bình thường.', 'Không phát hiện bất thường trên X-quang ngực.',
 '{"lung":"normal","heart_size":"normal"}', NULL, 18, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY),
(6, 5, 3, 'Men gan (AST/ALT)', 120000.00,
 'AST 28; ALT 32', 'U/L', 'AST 10-40; ALT 7-56',
 'Men gan trong giới hạn bình thường.', 'Chức năng gan bình thường.',
 '{"ast":28,"alt":32}', NULL, 18, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY),
(7, 5, 4, 'Chức năng thận (Urea/Creatinine)', 140000.00,
 'Urea 5.1; Creatinine 82', 'mmol/L', 'Urea 2.5-7.1; Creatinine 62-106',
 'Chức năng thận bình thường.', 'Không có dấu hiệu suy thận.',
 '{"urea":5.1,"creatinine":82}', NULL, 18, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY),
(8, 6, 4, 'Chức năng thận (Urea/Creatinine)', 140000.00,
 'Urea 4.8; Creatinine 78', 'mmol/L', 'Urea 2.5-7.1; Creatinine 62-106',
 'Chức năng thận trong giới hạn bình thường.', 'Kết quả bình thường.',
 '{"urea":4.8,"creatinine":78}', NULL, 18, NOW() - INTERVAL 3 DAY, NOW() - INTERVAL 3 DAY);

-- ============================================================================
-- 23. CLINICAL_ORDER_EVENTS
-- ============================================================================
INSERT INTO clinical_order_events (id, lab_order_id, event_type, from_status, to_status, actor_id, reason, metadata, created_at) VALUES
(1,  1,  'CREATED',        NULL,          'PENDING',     18, 'Tạo phiếu xét nghiệm', NULL, NOW() - INTERVAL 11 DAY),
(2,  1,  'STATUS_CHANGED', 'PENDING',     'IN_PROGRESS', 18, 'Bắt đầu lấy mẫu', NULL, NOW() - INTERVAL 10 DAY),
(3,  1,  'STATUS_CHANGED', 'IN_PROGRESS', 'COMPLETED',   18, 'Đã có kết quả', NULL, NOW() - INTERVAL 10 DAY),
(4,  2,  'CREATED',        NULL,          'PENDING',     18, 'Tạo phiếu xét nghiệm', NULL, NOW() - INTERVAL 11 DAY),
(5,  2,  'STATUS_CHANGED', 'IN_PROGRESS', 'COMPLETED',   18, 'Đã có kết quả', NULL, NOW() - INTERVAL 10 DAY),
(6,  3,  'CREATED',        NULL,          'PENDING',     16, 'Tạo phiếu siêu âm', NULL, NOW() - INTERVAL 11 DAY),
(7,  3,  'STATUS_CHANGED', 'IN_PROGRESS', 'COMPLETED',   18, 'Đã có kết quả siêu âm', NULL, NOW() - INTERVAL 10 DAY),
(8,  4,  'CREATED',        NULL,          'PENDING',     16, 'Tạo phiếu X-quang', NULL, NOW() - INTERVAL 8 DAY),
(9,  4,  'STATUS_CHANGED', 'IN_PROGRESS', 'COMPLETED',   18, 'Đã có kết quả X-quang', NULL, NOW() - INTERVAL 7 DAY),
(10, 5,  'CREATED',        NULL,          'PENDING',     16, 'Tạo phiếu xét nghiệm', NULL, NOW() - INTERVAL 8 DAY),
(11, 5,  'STATUS_CHANGED', 'IN_PROGRESS', 'COMPLETED',   18, 'Đã có kết quả', NULL, NOW() - INTERVAL 7 DAY),
(12, 6,  'CREATED',        NULL,          'PENDING',     16, 'Tạo phiếu xét nghiệm định kỳ', NULL, NOW() - INTERVAL 4 DAY),
(13, 6,  'STATUS_CHANGED', 'PENDING',     'IN_PROGRESS', 18, 'Đang xử lý mẫu', NULL, NOW() - INTERVAL 3 DAY),
(14, 7,  'CREATED',        NULL,          'PENDING',     16, 'Tạo phiếu xét nghiệm', NULL, NOW() - INTERVAL 1 DAY),
(15, 8,  'CREATED',        NULL,          'PENDING',     18, 'Bệnh nhân tự đặt lịch xét nghiệm', NULL, NOW() - INTERVAL 12 HOUR),
(16, 9,  'CREATED',        NULL,          'PENDING',     16, 'Tạo phiếu siêu âm theo lịch hẹn', NULL, NOW() - INTERVAL 20 HOUR),
(17, 10, 'CREATED',        NULL,          'PENDING',     16, 'Tạo phiếu điện tâm đồ', NULL, NOW() - INTERVAL 18 HOUR);

-- ============================================================================
-- 24. CONSULTATION_SESSIONS (tư vấn trực tuyến)
-- ============================================================================
INSERT INTO consultation_sessions
(id, appointment_id, room_id, status, started_at, ended_at, duration_seconds, created_at, updated_at) VALUES
(1, 35, 'consult-appointment-35', 'WAITING', NULL, NULL, NULL, NOW() - INTERVAL 20 HOUR, NOW() - INTERVAL 20 HOUR),
(2, 41, 'consult-appointment-41', 'WAITING', NULL, NULL, NULL, NOW() - INTERVAL 12 HOUR, NOW() - INTERVAL 12 HOUR);

-- ============================================================================
-- 25. PATIENT_MEDICAL_HISTORY
-- ============================================================================
INSERT INTO patient_medical_history
(id, patient_profile_id, title, discovered_at, description, surgery_history, family_history, source,
 reported_by, confirmation_status, confirmed_by, confirmed_at, deleted_at, created_at, updated_at) VALUES
(1, 1, 'Tăng huyết áp', CURDATE() - INTERVAL 5 YEAR,
 'Huyết áp dao động 130-140/85-90 mmHg, đang theo dõi tại nhà.', NULL,
 'Bố ruột bị tăng huyết áp và đột quỵ năm 2018.', 'CLINICIAN', 3, 'CONFIRMED', 3, NOW() - INTERVAL 10 DAY, NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(2, 6, 'Đái tháo đường type 2', CURDATE() - INTERVAL 8 YEAR,
 'Đường huyết lúc đói 6.1-7.0 mmol/L, đang điều chỉnh chế độ ăn.', NULL,
 'Mẹ ruột bị đái tháo đường type 2.', 'CLINICIAN', 4, 'CONFIRMED', 4, NOW() - INTERVAL 10 DAY, NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(3, 8, 'Viêm dạ dày', CURDATE() - INTERVAL 3 YEAR,
 'Đau thượng vị tái phát khi căng thẳng, đã nội soi năm 2023.', NULL, NULL,
 'CLINICIAN', 4, 'CONFIRMED', 4, NOW() - INTERVAL 7 DAY, NULL, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY),
(4, 3, 'Phẫu thuật viêm ruột thừa', CURDATE() - INTERVAL 12 YEAR,
 'Đã mổ nội soi cắt ruột thừa năm 2014, hồi phục tốt.',
 'Cắt ruột thừa nội soi năm 2014.', NULL,
 'PATIENT', 12, 'PENDING', NULL, NULL, NULL, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 9 DAY),
(5, 7, 'Rối loạn lipid máu', CURDATE() - INTERVAL 4 YEAR,
 'Cholesterol toàn phần tăng nhẹ, đang kiểm soát bằng chế độ ăn.', NULL,
 'Bố ruột bị rối loạn lipid máu.', 'CLINICIAN', 4, 'CONFIRMED', 4, NOW() - INTERVAL 7 DAY, NULL, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY);

-- ============================================================================
-- 26. PATIENT_ALLERGIES
-- ============================================================================
INSERT INTO patient_allergies
(id, patient_profile_id, allergen, allergy_type, source, reported_by, reaction, severity, reported_at,
 confirmation_status, confirmed_by, confirmed_at, deleted_at, created_at, updated_at) VALUES
(1, 1, 'Penicillin', 'MEDICATION', 'CLINICIAN', 3, 'Phát ban, ngứa sau khi dùng kháng sinh.', 'MODERATE',
 NOW() - INTERVAL 10 DAY, 'CONFIRMED', 3, NOW() - INTERVAL 10 DAY, NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(2, 4, 'Hải sản', 'FOOD', 'PATIENT', 12, 'Nổi mề đay, ngứa toàn thân.', 'SEVERE',
 NOW() - INTERVAL 9 DAY, 'PENDING', NULL, NULL, NULL, NOW() - INTERVAL 9 DAY, NOW() - INTERVAL 9 DAY),
(3, 6, 'Aspirin', 'MEDICATION', 'CLINICIAN', 4, 'Đau dạ dày, buồn nôn khi dùng aspirin.', 'MODERATE',
 NOW() - INTERVAL 7 DAY, 'CONFIRMED', 4, NOW() - INTERVAL 7 DAY, NULL, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY),
(4, 2, 'Đậu phộng', 'FOOD', 'CLINICIAN', 5, 'Nổi mẩn đỏ vùng mặt và tay.', 'SEVERE',
 NOW() - INTERVAL 6 DAY, 'CONFIRMED', 5, NOW() - INTERVAL 6 DAY, NULL, NOW() - INTERVAL 6 DAY, NOW() - INTERVAL 6 DAY);

-- ============================================================================
-- 27. PATIENT_CONDITIONS
-- ============================================================================
INSERT INTO patient_conditions
(id, patient_profile_id, name, recorded_at, status, note, medical_record_id, recorded_by,
 confirmed_by, confirmed_at, confirmation_status, deleted_at, created_at, updated_at) VALUES
(1, 1, 'Tăng huyết áp', NOW() - INTERVAL 10 DAY, 'MONITORING',
 'Đang theo dõi huyết áp tại nhà, hạn chế muối.', 1, 3, 3, NOW() - INTERVAL 10 DAY, 'CONFIRMED', NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(2, 6, 'Đái tháo đường type 2', NOW() - INTERVAL 10 DAY, 'CONTROLLED',
 'Kiểm soát đường huyết bằng chế độ ăn và thuốc.', 3, 4, 4, NOW() - INTERVAL 10 DAY, 'CONFIRMED', NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY),
(3, 8, 'Viêm dạ dày', NOW() - INTERVAL 7 DAY, 'MONITORING',
 'Tránh thức ăn cay nóng, tái khám nếu đau tăng.', 6, 4, 4, NOW() - INTERVAL 7 DAY, 'CONFIRMED', NULL, NOW() - INTERVAL 7 DAY, NOW() - INTERVAL 7 DAY),
(4, 3, 'Thoái hóa cột sống thắt lưng', NOW() - INTERVAL 1 DAY, 'MONITORING',
 'Đau lưng khi ngồi lâu, đang tập vật lý trị liệu.', 14, 10, 10, NOW() - INTERVAL 1 DAY, 'CONFIRMED', NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(5, 7, 'Rối loạn lipid máu', NOW() - INTERVAL 10 DAY, 'MONITORING',
 'Kiểm soát bằng chế độ ăn ít mỡ động vật.', 4, 4, 4, NOW() - INTERVAL 10 DAY, 'CONFIRMED', NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY);

-- ============================================================================
-- 28. PATIENT_VITALS
-- ============================================================================
INSERT INTO patient_vitals
(id, patient_profile_id, type, value, secondary_value, unit, measured_at, source, recorded_by, deleted_at, created_at) VALUES
(1,  1, 'BLOOD_PRESSURE', 130.00, 85.00, 'mmHg',   NOW() - INTERVAL 10 DAY, 'CLINICIAN', 3, NULL, NOW() - INTERVAL 10 DAY),
(2,  1, 'HEART_RATE',      82.00, NULL,  'bpm',    NOW() - INTERVAL 10 DAY, 'CLINICIAN', 3, NULL, NOW() - INTERVAL 10 DAY),
(3,  1, 'WEIGHT',          52.00, NULL,  'kg',     NOW() - INTERVAL 10 DAY, 'CLINICIAN', 3, NULL, NOW() - INTERVAL 10 DAY),
(4,  6, 'BLOOD_PRESSURE', 140.00, 90.00, 'mmHg',   NOW() - INTERVAL 10 DAY, 'CLINICIAN', 4, NULL, NOW() - INTERVAL 10 DAY),
(5,  6, 'BLOOD_GLUCOSE',    7.20, NULL,  'mmol/L', NOW() - INTERVAL 10 DAY, 'CLINICIAN', 4, NULL, NOW() - INTERVAL 10 DAY),
(6,  8, 'BLOOD_PRESSURE', 118.00, 75.00, 'mmHg',   NOW() - INTERVAL 7 DAY,  'CLINICIAN', 4, NULL, NOW() - INTERVAL 7 DAY),
(7,  8, 'WEIGHT',          50.00, NULL,  'kg',     NOW() - INTERVAL 7 DAY,  'CLINICIAN', 4, NULL, NOW() - INTERVAL 7 DAY),
(8,  1, 'BLOOD_PRESSURE', 128.00, 82.00, 'mmHg',   NOW() - INTERVAL 3 DAY,  'PATIENT',   NULL, NULL, NOW() - INTERVAL 3 DAY),
(9,  6, 'BLOOD_GLUCOSE',    6.80, NULL,  'mmol/L', NOW() - INTERVAL 2 DAY,  'PATIENT',   NULL, NULL, NOW() - INTERVAL 2 DAY),
(10, 3, 'SPO2',            98.00, NULL,  '%',      NOW() - INTERVAL 1 DAY,  'CLINICIAN', 10, NULL, NOW() - INTERVAL 1 DAY);

-- ============================================================================
-- 29. ARTICLES
-- ============================================================================
INSERT INTO articles
(id, title, slug, content_markdown, content_html, description, image, author_id, article_type, reference_id, created_at, updated_at) VALUES
(1, '5 dấu hiệu cảnh báo bệnh tim mạch không nên bỏ qua',
 '5-dau-hieu-canh-bao-benh-tim-mach',
 '# 5 dấu hiệu cảnh báo bệnh tim mạch\n\nĐau ngực, khó thở, hồi hộp, ngất và phù chân là những dấu hiệu cần đi khám sớm.\n\n## Khi nào cần đi khám ngay?\n\nNếu đau ngực kéo dài trên 15 phút, kèm vã mồ hôi hoặc khó thở, hãy gọi cấp cứu ngay.',
 '<h1>5 dấu hiệu cảnh báo bệnh tim mạch</h1><p>Đau ngực, khó thở, hồi hộp, ngất và phù chân là những dấu hiệu cần đi khám sớm.</p><h2>Khi nào cần đi khám ngay?</h2><p>Nếu đau ngực kéo dài trên 15 phút, kèm vã mồ hôi hoặc khó thở, hãy gọi cấp cứu ngay.</p>',
 'Nhận biết sớm các dấu hiệu bệnh tim mạch giúp giảm nguy cơ biến chứng nguy hiểm.',
 'https://images.unsplash.com/photo-1628348070889-cb656235b4eb?auto=format&fit=crop&w=1200&q=80', 1, 'DOCTOR', 3, NOW() - INTERVAL 30 DAY, NOW() - INTERVAL 30 DAY),
(2, 'Hướng dẫn chuẩn bị trước khi đi xét nghiệm máu',
 'huong-dan-chuan-bi-xet-nghiem-mau',
 '# Chuẩn bị trước khi xét nghiệm máu\n\n- Nhịn ăn 8-12 giờ nếu xét nghiệm đường huyết hoặc mỡ máu.\n- Uống đủ nước.\n- Tránh rượu bia và vận động mạnh trước 24 giờ.\n- Thông báo các thuốc đang dùng cho nhân viên y tế.',
 '<h1>Chuẩn bị trước khi xét nghiệm máu</h1><ul><li>Nhịn ăn 8-12 giờ nếu xét nghiệm đường huyết hoặc mỡ máu.</li><li>Uống đủ nước.</li><li>Tránh rượu bia và vận động mạnh trước 24 giờ.</li><li>Thông báo các thuốc đang dùng cho nhân viên y tế.</li></ul>',
 'Những lưu ý đơn giản giúp kết quả xét nghiệm máu chính xác hơn.',
 'https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=1200&q=80', 1, 'NEWS', NULL, NOW() - INTERVAL 25 DAY, NOW() - INTERVAL 25 DAY),
(3, 'Phòng khám MediUTE Quận 1 nâng cấp hệ thống siêu âm',
 'mediute-quan-1-nang-cap-sieu-am',
 '# Nâng cấp hệ thống siêu âm\n\nPhòng khám MediUTE Quận 1 vừa đưa vào vận hành hệ thống siêu âm 4D thế hệ mới, giúp hình ảnh rõ nét hơn và giảm thời gian chờ cho bệnh nhân.',
 '<h1>Nâng cấp hệ thống siêu âm</h1><p>Phòng khám MediUTE Quận 1 vừa đưa vào vận hành hệ thống siêu âm 4D thế hệ mới, giúp hình ảnh rõ nét hơn và giảm thời gian chờ cho bệnh nhân.</p>',
 'Hệ thống siêu âm 4D mới giúp nâng cao chất lượng chẩn đoán hình ảnh.',
 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80', 1, 'CLINIC', 1, NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY),
(4, 'Chuyên khoa Nhi: chăm sóc trẻ trong mùa lạnh',
 'chuyen-khoa-nhi-cham-soc-tre-mua-lanh',
 '# Chăm sóc trẻ trong mùa lạnh\n\nGiữ ấm cho trẻ, rửa tay thường xuyên, bổ sung dinh dưỡng và tiêm phòng đầy đủ giúp giảm nguy cơ mắc bệnh hô hấp.',
 '<h1>Chăm sóc trẻ trong mùa lạnh</h1><p>Giữ ấm cho trẻ, rửa tay thường xuyên, bổ sung dinh dưỡng và tiêm phòng đầy đủ giúp giảm nguy cơ mắc bệnh hô hấp.</p>',
 'Các biện pháp đơn giản bảo vệ sức khỏe trẻ trong mùa lạnh.',
 'https://images.unsplash.com/photo-1632053002928-1919f7a0f7c0?auto=format&fit=crop&w=1200&q=80', 1, 'SPECIALTY', 3, NOW() - INTERVAL 18 DAY, NOW() - INTERVAL 18 DAY),
(5, 'Bác sĩ Trần Thị Bích: 16 năm kinh nghiệm Nội tổng quát',
 'bac-si-tran-thi-bich',
 '# Bác sĩ Trần Thị Bích\n\nThS. Bác sĩ Trần Thị Bích hiện là Phó khoa Nội tổng quát tại MediUTE Quận 1, với 16 năm kinh nghiệm khám và quản lý bệnh lý nội khoa mạn tính.',
 '<h1>Bác sĩ Trần Thị Bích</h1><p>ThS. Bác sĩ Trần Thị Bích hiện là Phó khoa Nội tổng quát tại MediUTE Quận 1, với 16 năm kinh nghiệm khám và quản lý bệnh lý nội khoa mạn tính.</p>',
 'Giới thiệu bác sĩ Trần Thị Bích, chuyên khoa Nội tổng quát.',
 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=1200&q=80', 1, 'DOCTOR', 4, NOW() - INTERVAL 15 DAY, NOW() - INTERVAL 15 DAY),
(6, 'Ăn uống lành mạnh cho người tăng huyết áp',
 'an-uong-lanh-manh-tang-huyet-ap',
 '# Ăn uống lành mạnh cho người tăng huyết áp\n\nGiảm muối, tăng rau xanh, chọn chất béo lành mạnh và hạn chế rượu bia giúp kiểm soát huyết áp tốt hơn.',
 '<h1>Ăn uống lành mạnh cho người tăng huyết áp</h1><p>Giảm muối, tăng rau xanh, chọn chất béo lành mạnh và hạn chế rượu bia giúp kiểm soát huyết áp tốt hơn.</p>',
 'Chế độ ăn hỗ trợ kiểm soát huyết áp hiệu quả.',
 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80', 1, 'SPECIALTY', 1, NOW() - INTERVAL 12 DAY, NOW() - INTERVAL 12 DAY);

-- ============================================================================
-- 30. APPOINTMENT_REMINDER_EMAILS
-- ============================================================================
INSERT INTO appointment_reminder_emails
(id, appointment_id, reminder_key, status, attempts, last_error, sent_at, created_at, updated_at) VALUES
(1, 26, '24H', 'SENT',    1, NULL, NOW() - INTERVAL 20 HOUR, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 20 HOUR),
(2, 28, '24H', 'PENDING', 0, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(3, 30, '2H',  'PENDING', 0, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY),
(4, 35, '24H', 'SENT',    1, NULL, NOW() - INTERVAL 18 HOUR, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 18 HOUR),
(5, 1,  '2H',  'SENT',    1, NULL, NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 11 DAY, NOW() - INTERVAL 10 DAY),
(6, 24, '24H', 'PENDING', 0, NULL, NULL, NOW() - INTERVAL 1 DAY, NOW() - INTERVAL 1 DAY);

-- ============================================================================
-- 31. AUDIT_LOGS
-- ============================================================================
INSERT INTO audit_logs
(id, user_id, action, resource, resource_id, old_value, new_value, ip_address, user_agent, metadata, created_at) VALUES
(1, 1,  'CREATE', 'CLINIC',      '1', NULL, '{"name":"Phòng khám Đa khoa MediUTE - Quận 1"}', '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', '{"source":"seed"}', NOW() - INTERVAL 30 DAY),
(2, 1,  'UPDATE', 'SPECIALTY',   '1', '{"description":"Tim mạch"}', '{"description":"Chẩn đoán và điều trị các bệnh lý tim mạch"}', '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', '{"source":"seed"}', NOW() - INTERVAL 25 DAY),
(3, 3,  'CREATE', 'MEDICAL_RECORD', '1', NULL, '{"diagnosis":"Theo dõi tăng huyết áp độ 1"}', '192.168.1.10', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', '{"appointment_id":1}', NOW() - INTERVAL 10 DAY),
(4, 18, 'UPDATE', 'LAB_ORDER',   '1', '{"status":"IN_PROGRESS"}', '{"status":"COMPLETED"}', '192.168.1.18', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', '{"lab_order_id":1}', NOW() - INTERVAL 10 DAY),
(5, 16, 'UPDATE', 'APPOINTMENT', '22', '{"status":"CONFIRMED"}', '{"status":"CHECKED_IN"}', '192.168.1.16', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', '{"queue_key":"S18-TODAY","queue_number":1}', NOW() - INTERVAL 70 MINUTE),
(6, 1,  'UPDATE', 'SYSTEM_SETTING', '1', '{"hotline":"1900 0000"}', '{"hotline":"1900 1234"}', '127.0.0.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', '{"source":"seed"}', NOW() - INTERVAL 5 DAY);

-- ----------------------------------------------------------------------------
-- 31.1. Tương thích với schema Prisma (các cột mở rộng có thể chưa tồn tại
--       nếu database mới chỉ chạy db.txt). Chỉ UPDATE khi cột thực sự có.
-- ----------------------------------------------------------------------------
SET @has_col := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'articles' AND column_name = 'is_published');
SET @sql := IF(@has_col > 0, 'UPDATE articles SET is_published = TRUE, is_active = TRUE', 'DO 0');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_col := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'specialties' AND column_name = 'is_active');
SET @sql := IF(@has_col > 0, 'UPDATE specialties SET is_active = TRUE', 'DO 0');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 32. KIỂM TRA NHANH SAU KHI IMPORT
-- ============================================================================
SELECT 'roles' AS table_name, COUNT(*) AS total FROM roles
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'clinics', COUNT(*) FROM clinics
UNION ALL SELECT 'specialties', COUNT(*) FROM specialties
UNION ALL SELECT 'doctor_profiles', COUNT(*) FROM doctor_profiles
UNION ALL SELECT 'doctor_workplaces', COUNT(*) FROM doctor_workplaces
UNION ALL SELECT 'patient_profiles', COUNT(*) FROM patient_profiles
UNION ALL SELECT 'schedules', COUNT(*) FROM schedules
UNION ALL SELECT 'appointments', COUNT(*) FROM appointments
UNION ALL SELECT 'invoices', COUNT(*) FROM invoices
UNION ALL SELECT 'medical_records', COUNT(*) FROM medical_records
UNION ALL SELECT 'prescriptions', COUNT(*) FROM prescriptions
UNION ALL SELECT 'prescription_details', COUNT(*) FROM prescription_details
UNION ALL SELECT 'medicines', COUNT(*) FROM medicines
UNION ALL SELECT 'inventory_batches', COUNT(*) FROM inventory_batches
UNION ALL SELECT 'lab_tests', COUNT(*) FROM lab_tests
UNION ALL SELECT 'lab_orders', COUNT(*) FROM lab_orders
UNION ALL SELECT 'lab_results', COUNT(*) FROM lab_results
UNION ALL SELECT 'reviews', COUNT(*) FROM reviews
UNION ALL SELECT 'notifications', COUNT(*) FROM notifications
UNION ALL SELECT 'articles', COUNT(*) FROM articles
UNION ALL SELECT 'patient_vitals', COUNT(*) FROM patient_vitals
UNION ALL SELECT 'patient_allergies', COUNT(*) FROM patient_allergies
UNION ALL SELECT 'patient_conditions', COUNT(*) FROM patient_conditions
UNION ALL SELECT 'patient_medical_history', COUNT(*) FROM patient_medical_history
UNION ALL SELECT 'consultation_sessions', COUNT(*) FROM consultation_sessions
UNION ALL SELECT 'clinical_order_events', COUNT(*) FROM clinical_order_events
UNION ALL SELECT 'appointment_reminder_emails', COUNT(*) FROM appointment_reminder_emails
UNION ALL SELECT 'audit_logs', COUNT(*) FROM audit_logs
UNION ALL SELECT 'system_settings', COUNT(*) FROM system_settings;
