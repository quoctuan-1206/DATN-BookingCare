import prisma from "../config/prisma.js";

class UserRepository {
  async createStaff(data, roleId) {
    return prisma.users.create({
      data: { ...data, role_id: roleId, is_active: true },
      include: { role: true, clinics: true },
    });
  }

  findRoleByName(name) {
    return prisma.roles.findUnique({ where: { name } });
  }

  findByEmail(email) {
    return prisma.users.findUnique({ where: { email } });
  }

  // Lấy danh sách người dùng (lọc + phân trang) — Admin
  async findAll({ search, role, is_active, clinic_id, unassigned, page = 1, limit = 10 }) {
    const skip = (page - 1) * limit;

    const where = {};

    if (typeof is_active === "boolean") {
      where.is_active = is_active;
    }

    if (role) {
      where.role = { name: role };
    }
    if (clinic_id !== undefined) where.clinic_id = clinic_id;
    if (unassigned) {
      where.clinic_id = null;
      where.role = { name: "STAFF" };
    }

    if (search) {
      where.OR = [
        { email: { contains: search, mode: "insensitive" } },
        { first_name: { contains: search, mode: "insensitive" } },
        { last_name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
      ];
    }

    const [total, users] = await prisma.$transaction([
      prisma.users.count({ where }),
      prisma.users.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: "desc" },
        select: {
          id: true,
          email: true,
          first_name: true,
          last_name: true,
          phone: true,
          gender: true,
          date_of_birth: true,
          address: true,
          avatar: true,
          is_active: true,
          created_at: true,
          updated_at: true,
          role: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          clinics: { select: { id: true, name: true, address: true, is_active: true } },
        },
      }),
    ]);

    return { total, users, page, limit };
  }

  // Lấy chi tiết 1 người dùng theo ID
  async findById(id) {
    return prisma.users.findFirst({
      where: { id: Number(id) },
      select: {
        id: true,
        email: true,
        first_name: true,
        last_name: true,
        phone: true,
        gender: true,
        date_of_birth: true,
        address: true,
        avatar: true,
        is_active: true,
        created_at: true,
        updated_at: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
          },
        },
        clinics: { select: { id: true, name: true, address: true, is_active: true } },
        doctor_profiles: {
          select: {
            id: true,
            position: true,
            degree: true,
            experience_years: true,
          },
        },
        patient_profiles: {
          select: {
            id: true,
            full_name: true,
            relationship: true,
          },
        },
      },
    });
  }

  findActiveClinicById(id) {
    return prisma.clinics.findFirst({
      where: { id: Number(id), is_active: true },
      select: { id: true, name: true, address: true },
    });
  }

  async updateStaffClinic(id, clinicId) {
    return prisma.users.update({
      where: { id: Number(id) },
      data: { clinic_id: clinicId, updated_at: new Date() },
      include: { role: true, clinics: true },
    });
  }

  // Cập nhật trạng thái hoạt động
  async updateStatus(id, isActive) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.users.update({
        where: { id: Number(id) },
        data: {
          is_active: isActive,
          updated_at: new Date(),
        },
        select: {
          id: true,
          email: true,
          first_name: true,
          last_name: true,
          phone: true,
          gender: true,
          date_of_birth: true,
          address: true,
          avatar: true,
          is_active: true,
          created_at: true,
          updated_at: true,
          role: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
          clinics: { select: { id: true, name: true, address: true, is_active: true } },
        },
      });

      // Khóa tài khoản → thu hồi refresh token đang còn hiệu lực
      if (!isActive) {
        await tx.refresh_tokens.deleteMany({
          where: { user_id: Number(id) },
        });
      }

      return user;
    });
  }

  // Lấy danh sách ID người dùng theo tên vai trò
  async findIdsByRole(roleName) {
    const users = await prisma.users.findMany({
      where: {
        is_active: true,
        role: { name: roleName },
      },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }
}

export default new UserRepository();
