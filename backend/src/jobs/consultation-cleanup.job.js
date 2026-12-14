import prisma from "../config/prisma.js";
import { formatDateOnly, formatTimeOnly } from "../utils/datetime.js";
import notificationService from "../services/notification.service.js";
import auditLogService from "../services/audit-log.service.js";

const ACTIVE_STATUSES = ["WAITING", "CONNECTING", "IN_PROGRESS"];
const DEFAULT_GRACE_MINUTES = 30;
const DEFAULT_INTERVAL_MS = 5 * 60 * 1000;

const defaultRepository = {
  async findActiveSessions() {
    return prisma.consultation_sessions.findMany({
      where: { status: { in: ACTIVE_STATUSES } },
      select: {
        id: true,
        status: true,
        started_at: true,
        appointments: {
          select: {
            id: true,
            booking_code: true,
            patient_profiles: { select: { account_id: true } },
            schedules: { select: { work_date: true, end_time: true } },
          },
        },
      },
    });
  },
  async closeSession(id, activeStatuses, data) {
    return prisma.consultation_sessions.updateMany({
      where: { id, status: { in: activeStatuses } },
      data,
    });
  },
  async markAppointmentNoShow(appointmentId, now) {
    const result = await prisma.appointments.updateMany({
      where: { id: appointmentId, status: "CONFIRMED", consultation_type: "ONLINE" },
      data: { status: "NO_SHOW", no_show_at: now, updated_at: now },
    });
    return result.count;
  },
};

async function markNeverStartedAppointment(session, now, repository, { notifications, audit }) {
  const appointment = session.appointments;
  if (!appointment?.id || typeof repository.markAppointmentNoShow !== "function") return;

  try {
    const count = await repository.markAppointmentNoShow(appointment.id, now);
    if (!count) return;

    await audit.record({
      userId: null,
      action: "UPDATE",
      resource: "APPOINTMENT",
      resourceId: appointment.id,
      oldValue: { status: "CONFIRMED" },
      newValue: { status: "NO_SHOW" },
      metadata: { source: "CONSULTATION_CLEANUP", reason: "SESSION_NEVER_STARTED" },
    });

    const accountId = appointment.patient_profiles?.account_id;
    if (accountId) {
      await notifications.notify(accountId, {
        title: "Lịch tư vấn được ghi nhận vắng mặt",
        content: `Buổi tư vấn ${appointment.booking_code || `#${appointment.id}`} không được bắt đầu nên đã được ghi nhận vắng mặt.`,
        link: `/patient/appointments/${appointment.id}`,
        type: "APPOINTMENT",
      });
    }
  } catch (error) {
    console.error("[ConsultationCleanupJob] Không thể cập nhật lịch vắng mặt:", error);
  }
}

function sessionEndTime(session) {
  const schedule = session?.appointments?.schedules;
  if (!schedule) return null;
  const date = formatDateOnly(schedule.work_date);
  const time = formatTimeOnly(schedule.end_time);
  if (!date || !time) return null;
  const value = new Date(`${date}T${time}:00+07:00`).getTime();
  return Number.isNaN(value) ? null : value;
}

export async function closeStaleConsultationSessions({
  now = new Date(),
  repository = defaultRepository,
  graceMinutes = DEFAULT_GRACE_MINUTES,
  notifications = notificationService,
  audit = auditLogService,
} = {}) {
  const sessions = await repository.findActiveSessions();
  let closed = 0;

  for (const session of sessions) {
    const end = sessionEndTime(session);
    if (end === null || now.getTime() <= end + graceMinutes * 60_000) continue;

    const data = session.started_at
      ? {
          status: "COMPLETED",
          ended_at: now,
          duration_seconds: Math.max(
            0,
            Math.floor(
              (now.getTime() - new Date(session.started_at).getTime()) / 1000,
            ),
          ),
        }
      : { status: "CANCELLED", ended_at: now };

    const result = await repository.closeSession(
      session.id,
      ACTIVE_STATUSES,
      data,
    );
    if (result?.count) {
      closed += 1;
      if (data.status === "CANCELLED") {
        await markNeverStartedAppointment(session, now, repository, { notifications, audit });
      }
    }
  }

  return closed;
}

export function startConsultationCleanupJob({
  intervalMs = DEFAULT_INTERVAL_MS,
  repository = defaultRepository,
} = {}) {
  let running = false;

  const run = async () => {
    if (running) return 0;
    running = true;
    try {
      return await closeStaleConsultationSessions({ repository });
    } catch (error) {
      console.error(
        "[ConsultationCleanupJob] Không thể đóng phiên tư vấn quá hạn:",
        error,
      );
      return 0;
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), intervalMs);
  timer.unref?.();
  return { run, stop: () => clearInterval(timer) };
}
