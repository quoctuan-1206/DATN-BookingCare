import prisma from "../config/prisma.js";
import { formatDateOnly, formatTimeOnly } from "../utils/datetime.js";

const appointmentInclude = {
  schedules: {
    include: {
      doctor_workplaces: {
        include: {
          clinics: {
            select: { id: true, name: true, address: true },
          },
          specialties: {
            select: { id: true, name: true },
          },
          doctor_profiles: {
            select: {
              user_id: true,
              consultation_fee: true,
              users: {
                select: {
                  id: true,
                  first_name: true,
                  last_name: true,
                  avatar: true,
                  email: true,
                },
              },
            },
          },
        },
      },
    },
  },
  patient_profiles: {
    select: {
      id: true,
      account_id: true,
      users: { select: { id: true, email: true, first_name: true, last_name: true } },
      full_name: true,
      phone: true,
      gender: true,
      date_of_birth: true,
      relationship: true,
      blood_type: true,
      height: true,
      weight: true,
      insurance_number: true,
      emergency_contact: true,
    },
  },
  medical_records: {
    select: { id: true, diagnosis: true },
  },
  consultation_session: {
    select: { status: true },
  },
  lab_orders: {
    select: { id: true, status: true },
  },
  invoices: {
    select: {
      id: true,
      invoice_type: true,
      amount: true,
      payment_method: true,
      payment_status: true,
      payment_expires_at: true,
      vnp_txn_ref: true,
      transaction_id: true,
      payment_date: true,
    },
  },
};

class AppointmentRepository {
  constructor(prismaClient = prisma) {
    this.prisma = prismaClient;
  }

  // Lấy danh sách lịch hẹn kèm lọc và phân trang
  async findAll(where, { page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;

    const [total, appointments] = await this.prisma.$transaction([
      this.prisma.appointments.count({ where }),
      this.prisma.appointments.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: "desc" },
        include: appointmentInclude,
      }),
    ]);

    return { total, appointments, page, limit };
  }

  // Lấy chi tiết 1 lịch hẹn theo ID
  async findById(id) {
    return this.prisma.appointments.findFirst({
      where: { id: Number(id) },
      include: appointmentInclude,
    });
  }

  // Tìm lịch hẹn đang hiệu lực theo khung giờ và hồ sơ bệnh nhân
  async findActiveByScheduleAndProfile(scheduleId, profileId) {
    return this.prisma.appointments.findFirst({
      where: {
        schedule_id: Number(scheduleId),
        patient_profile_id: Number(profileId),
        status: {
          in: ["PENDING", "CONFIRMED", "CHECKED_IN", "WAITING", "CALLED", "IN_PROGRESS"],
        },
      },
    });
  }

  // Tạo lịch hẹn mới và tăng số chỗ đã đặt trên khung giờ
  async createWithBooking(data, now = new Date()) {
    return this.prisma.$transaction(async (tx) => {
      const schedule = await tx.schedules.findFirst({
        where: { id: Number(data.schedule_id) },
        include: {
          doctor_workplaces: {
            include: {
              doctor_profiles: true,
            },
          },
        },
      });

      if (!schedule) {
        const error = new Error("Không tìm thấy lịch khám");
        error.statusCode = 404;
        throw error;
      }

      const maxPatients = schedule.max_patients ?? 10;
      const booked = schedule.booked_patients ?? 0;

      if (booked >= maxPatients) {
        const error = new Error("Khung giờ đã hết chỗ");
        error.statusCode = 400;
        throw error;
      }

      const duplicate = await tx.appointments.findFirst({
        where: {
          schedule_id: Number(data.schedule_id),
          patient_profile_id: Number(data.patient_profile_id),
          status: {
            in: ["PENDING", "CONFIRMED", "CHECKED_IN", "WAITING", "CALLED", "IN_PROGRESS"],
          },
        },
      });

      if (duplicate) {
        const error = new Error(
          "Hồ sơ này đã đặt khung giờ này rồi",
        );
        error.statusCode = 409;
        throw error;
      }

      const appointment = await tx.appointments.create({
        data: {
          schedule_id: Number(data.schedule_id),
          patient_profile_id: Number(data.patient_profile_id),
          consultation_type: schedule.consultation_type || "IN_PERSON",
          reason: data.reason,
          status: "PENDING",
          booking_code: data.booking_code,
        },
      });

      const reserved = await tx.$executeRaw`
        UPDATE schedules
        SET booked_patients = COALESCE(booked_patients, 0) + 1, updated_at = NOW()
        WHERE id = ${schedule.id} AND COALESCE(booked_patients, 0) < ${maxPatients}
      `;
      if (reserved !== 1) {
        const error = new Error("Khung giá» vá»«a háº¿t chá»—, vui lĂ²ng chá»n khung giá» khĂ¡c");
        error.statusCode = 409;
        throw error;
      }

      const amount =
        schedule.doctor_workplaces?.consultation_fee ??
        schedule.doctor_workplaces?.doctor_profiles?.consultation_fee ??
        0;

      await tx.invoices.create({
        data: {
          appointment_id: appointment.id,
          invoice_type: "CLINIC_FEE",
          amount,
          payment_method: "VNPAY",
          payment_status: "UNPAID",
          payment_expires_at: new Date(now.getTime() + 10 * 60 * 1000),
        },
      });

      return tx.appointments.findFirst({
        where: { id: appointment.id },
        include: appointmentInclude,
      });
    });
  }

  // Cập nhật trạng thái lịch hẹn (có thể hoàn chỗ khi hủy)
  async updateStatus(id, status, { shouldReleaseSlot = false } = {}) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.appointments.findFirst({
        where: { id: Number(id) },
      });

      if (!existing) {
        const error = new Error("Không tìm thấy lịch hẹn");
        error.statusCode = 404;
        throw error;
      }

      const updated = await tx.appointments.update({
        where: { id: Number(id) },
        data: {
          status,
          updated_at: new Date(),
        },
        include: appointmentInclude,
      });

      if (status === "CANCELLED") {
        await tx.consultation_sessions.updateMany({
          where: { appointment_id: Number(id), status: { in: ["WAITING", "CONNECTING", "IN_PROGRESS"] } },
          data: { status: "CANCELLED", ended_at: new Date() },
        });
      }

      if (shouldReleaseSlot) {
        const schedule = await tx.schedules.findFirst({
          where: { id: existing.schedule_id },
        });

        if (schedule && (schedule.booked_patients || 0) > 0) {
          await tx.schedules.update({
            where: { id: schedule.id },
            data: {
              booked_patients: (schedule.booked_patients || 0) - 1,
              updated_at: new Date(),
            },
          });
        }
      }

      return updated;
    });
  }

  async deleteById(id) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.appointments.findUnique({
        where: { id: Number(id) },
        select: {
          id: true,
          schedule_id: true,
          status: true,
          booking_code: true,
          patient_profile_id: true,
        },
      });

      if (!existing) {
        const error = new Error("Không tìm thấy lịch hẹn");
        error.statusCode = 404;
        throw error;
      }

      // Reviews restrict appointment deletion, so remove the linked review first.
      await tx.reviews.deleteMany({ where: { appointment_id: existing.id } });
      const deleted = await tx.appointments.deleteMany({
        where: { id: existing.id },
      });
      if (deleted.count !== 1) {
        const error = new Error("Lịch hẹn đã được thay đổi bởi thao tác khác");
        error.statusCode = 409;
        throw error;
      }

      // The slot counter is released when a booking is cancelled. Preserve that
      // behavior and release the slot here for any appointment not yet cancelled.
      if (existing.status !== "CANCELLED") {
        await tx.schedules.updateMany({
          where: {
            id: existing.schedule_id,
            booked_patients: { gt: 0 },
          },
          data: {
            booked_patients: { decrement: 1 },
            updated_at: new Date(),
          },
        });
      }

      return existing;
    });
  }

  // Chuyển lịch hẹn sang khung giờ khác và cập nhật sức chứa trong một transaction.
  async reschedule(id, scheduleId, expectedStatus, nextStatus) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.appointments.findFirst({
        where: { id: Number(id) },
      });
      if (!existing || existing.status !== expectedStatus) {
        const error = new Error("Lịch hẹn đã được cập nhật bởi một thao tác khác");
        error.statusCode = existing ? 409 : 404;
        throw error;
      }

      const target = await tx.schedules.findFirst({
        where: { id: Number(scheduleId) },
        include: { doctor_workplaces: true },
      });
      if (!target) {
        const error = new Error("Không tìm thấy khung giờ mới");
        error.statusCode = 404;
        throw error;
      }
      const dateParts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());
      const timeParts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date());
      const nowParts = Object.fromEntries(
        [...dateParts, ...timeParts].map((part) => [part.type, part.value]),
      );
      const today = `${nowParts.year}-${nowParts.month}-${nowParts.day}`;
      const targetDate = formatDateOnly(target.work_date);
      const targetTime = formatTimeOnly(target.start_time);
      if (targetDate < today || (targetDate === today && targetTime <= `${nowParts.hour}:${nowParts.minute}`)) {
        const error = new Error("Chỉ có thể đổi sang khung giờ trong tương lai");
        error.statusCode = 400;
        throw error;
      }
      if (target.id === existing.schedule_id) {
        const error = new Error("Vui lòng chọn khung giờ khác");
        error.statusCode = 400;
        throw error;
      }

      const oldSchedule = await tx.schedules.findFirst({
        where: { id: existing.schedule_id },
        include: { doctor_workplaces: true },
      });
      if (
        oldSchedule?.doctor_workplaces?.doctor_id !==
        target.doctor_workplaces?.doctor_id
      ) {
        const error = new Error("Chỉ có thể đổi sang khung giờ của cùng bác sĩ");
        error.statusCode = 400;
        throw error;
      }
      const currentType =
        existing.consultation_type || oldSchedule?.consultation_type || "IN_PERSON";
      const targetType = target.consultation_type || "IN_PERSON";
      if (currentType !== targetType) {
        const error = new Error(
          "Chỉ có thể đổi sang khung giờ cùng hình thức khám",
        );
        error.statusCode = 400;
        throw error;
      }
      const maxPatients = target.max_patients ?? 10;
      if ((target.booked_patients ?? 0) >= maxPatients) {
        const error = new Error("Khung giờ đã hết chỗ");
        error.statusCode = 409;
        throw error;
      }

      const duplicate = await tx.appointments.findFirst({
        where: {
          id: { not: Number(id) },
          schedule_id: Number(scheduleId),
          patient_profile_id: existing.patient_profile_id,
          status: { in: ["PENDING", "CONFIRMED", "CHECKED_IN", "WAITING", "CALLED", "IN_PROGRESS"] },
        },
      });
      if (duplicate) {
        const error = new Error("Hồ sơ này đã đặt khung giờ mới rồi");
        error.statusCode = 409;
        throw error;
      }

      const updated = await tx.appointments.updateMany({
        where: { id: Number(id), status: expectedStatus },
        data: {
          schedule_id: Number(scheduleId),
          consultation_type: existing.consultation_type || targetType,
          status: nextStatus,
          queue_key: null,
          queue_number: null,
          check_in_at: null,
          called_at: null,
          started_at: null,
          completed_at: null,
          no_show_at: null,
          updated_at: new Date(),
        },
      });
      if (updated.count !== 1) {
        const error = new Error("Lịch hẹn đã được cập nhật bởi một thao tác khác");
        error.statusCode = 409;
        throw error;
      }

      const reserved = await tx.$executeRaw`
        UPDATE schedules
        SET booked_patients = COALESCE(booked_patients, 0) + 1, updated_at = NOW()
        WHERE id = ${target.id} AND COALESCE(booked_patients, 0) < ${maxPatients}
      `;
      if (reserved !== 1) {
        const error = new Error("Khung giờ vừa hết chỗ, vui lòng chọn khung giờ khác");
        error.statusCode = 409;
        throw error;
      }
      if (oldSchedule && (oldSchedule.booked_patients ?? 0) > 0) {
        await tx.schedules.updateMany({
          where: { id: oldSchedule.id, booked_patients: { gt: 0 } },
          data: { booked_patients: { decrement: 1 }, updated_at: new Date() },
        });
      }

      await tx.consultation_sessions.updateMany({
        where: { appointment_id: Number(id), status: { in: ["WAITING", "CONNECTING", "IN_PROGRESS"] } },
        data: { status: "CANCELLED", ended_at: new Date() },
      });

      return tx.appointments.findUnique({
        where: { id: Number(id) },
        include: appointmentInclude,
      });
    });
  }

  async findUpcomingForReminders(fromDate, toDate) {
    return this.prisma.appointments.findMany({
      where: {
        status: "CONFIRMED",
        schedules: {
          work_date: {
            gte: fromDate,
            lte: toDate,
          },
        },
      },
      include: appointmentInclude,
    });
  }

  // Chuyển trạng thái có điều kiện để hai thao tác đồng thời không thể cùng thắng.
  async transitionStatus(id, fromStatus, toStatus, data = {}) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.appointments.updateMany({
        where: { id: Number(id), status: fromStatus },
        data: { status: toStatus, ...data, updated_at: new Date() },
      });

      if (result.count !== 1) {
        const error = new Error("Lịch hẹn đã được cập nhật bởi một thao tác khác");
        error.statusCode = 409;
        throw error;
      }

      return tx.appointments.findUnique({
        where: { id: Number(id) },
        include: appointmentInclude,
      });
    });
  }

  // Check-in và cấp số trong cùng transaction để không tạo trạng thái dở dang.
  async checkInAndEnqueue(id, queueKey, checkedInAt = new Date()) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const last = await tx.appointments.findFirst({
          where: { queue_key: queueKey, queue_number: { not: null } },
          orderBy: { queue_number: "desc" },
          select: { queue_number: true },
        });
        const queueNumber = (last?.queue_number || 0) + 1;
        const result = await tx.appointments.updateMany({
          where: { id: Number(id), status: "CONFIRMED" },
          data: {
            status: "WAITING",
            check_in_at: checkedInAt,
            queue_key: queueKey,
            queue_number: queueNumber,
            updated_at: new Date(),
          },
        });

        if (result.count !== 1) {
          const error = new Error("Lịch hẹn không còn ở trạng thái đã xác nhận");
          error.statusCode = 409;
          throw error;
        }

        return tx.appointments.findUnique({
          where: { id: Number(id) },
          include: appointmentInclude,
        });
      });
    } catch (error) {
      if (error?.code === "P2002") {
        const conflict = new Error("Số thứ tự vừa được cấp, vui lòng thử lại");
        conflict.statusCode = 409;
        throw conflict;
      }
      throw error;
    }
  }

  // Cấp số trong đúng hàng đợi (ngày + bác sĩ + cơ sở).
  async enqueue(id, queueKey) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const last = await tx.appointments.findFirst({
          where: { queue_key: queueKey, queue_number: { not: null } },
          orderBy: { queue_number: "desc" },
          select: { queue_number: true },
        });
        const queueNumber = (last?.queue_number || 0) + 1;
        const result = await tx.appointments.updateMany({
          where: { id: Number(id), status: "CHECKED_IN" },
          data: {
            status: "WAITING",
            queue_key: queueKey,
            queue_number: queueNumber,
            updated_at: new Date(),
          },
        });

        if (result.count !== 1) {
          const error = new Error("Lịch hẹn không còn ở trạng thái đã check-in");
          error.statusCode = 409;
          throw error;
        }

        return tx.appointments.findUnique({
          where: { id: Number(id) },
          include: appointmentInclude,
        });
      });
    } catch (error) {
      if (error?.code === "P2002") {
        const conflict = new Error("Số thứ tự vừa được cấp, vui lòng thử lại");
        conflict.statusCode = 409;
        throw conflict;
      }
      throw error;
    }
  }

  async getQueuePosition(queueKey, queueNumber) {
    const activeStatuses = ["WAITING", "CALLED", "IN_PROGRESS"];
    const [peopleAhead, current] = await this.prisma.$transaction([
      this.prisma.appointments.count({
        where: {
          queue_key: queueKey,
          queue_number: { lt: queueNumber },
          status: { in: activeStatuses },
        },
      }),
      this.prisma.appointments.findFirst({
        where: {
          queue_key: queueKey,
          status: { in: ["CALLED", "IN_PROGRESS"] },
        },
        orderBy: { queue_number: "asc" },
        select: { queue_number: true },
      }),
    ]);
    return {
      queue_number: queueNumber,
      current_queue_number: current?.queue_number || null,
      people_ahead: peopleAhead,
    };
  }

  // Lưu thời điểm bác sĩ bắt đầu khám
  async markExamStarted(id, examStartedAt = new Date()) {
    return this.prisma.appointments.update({
      where: { id: Number(id) },
      data: {
        exam_started_at: examStartedAt,
        started_at: examStartedAt,
        updated_at: new Date(),
      },
      include: appointmentInclude,
    });
  }
}

export { AppointmentRepository };
export default new AppointmentRepository();
