// Định nghĩa 5 system roles với ID cố định. Đây là hằng số thuần, KHÔNG ghi DB.
// Chỉ scripts/bootstrap-roles.js được phép tạo các role này.
// Runtime code phụ thuộc ID (ví dụ DOCTOR_ROLE_ID = 2), không được đổi.
export const SYSTEM_ROLES = Object.freeze([
  Object.freeze({ id: 1, name: "Admin", description: "Quản trị viên" }),
  Object.freeze({ id: 2, name: "Doctor", description: "Bác sĩ" }),
  Object.freeze({ id: 3, name: "Patient", description: "Bệnh nhân" }),
  Object.freeze({ id: 4, name: "Receptionist", description: "Tiếp tân" }),
  Object.freeze({ id: 5, name: "STAFF", description: "Nhân viên cận lâm sàng" }),
]);

export function getSystemRole(name) {
  const role = SYSTEM_ROLES.find((item) => item.name === name);
  if (!role) throw new Error(`Không có system role tên "${name}"`);
  return role;
}
