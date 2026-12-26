import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const prisma = new PrismaClient();

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

const TIME_SLOTS = [
  { start: "08:00:00", end: "09:00:00", type: "IN_PERSON", maxPatients: 10 },
  { start: "09:30:00", end: "10:30:00", type: "IN_PERSON", maxPatients: 10 },
  { start: "13:30:00", end: "14:30:00", type: "IN_PERSON", maxPatients: 10 },
  { start: "15:00:00", end: "16:00:00", type: "ONLINE", maxPatients: 6 },
];

function makeTimeDate(timeStr) {
  return new Date(`1970-01-01T${timeStr}.000Z`);
}

function formatDateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function formatTimeOnly(date) {
  return date.toISOString().slice(11, 19);
}

function parseDateArg(value, flagName) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`Giá trị ${flagName} không hợp lệ (định dạng YYYY-MM-DD): ${value}`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || formatDateOnly(date) !== value) {
    throw new Error(`Ngày không tồn tại cho ${flagName}: ${value}`);
  }
  return date;
}

function getVietnamTodayUtcMidnight() {
  const vnNow = new Date(Date.now() + VIETNAM_OFFSET_MS);
  const dateStr = vnNow.toISOString().slice(0, 10);
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function getDefaultDateRange() {
  const start = getVietnamTodayUtcMidnight();
  const dayOfWeek = start.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const daysUntilThisSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + daysUntilThisSunday + 7);
  return { start, end };
}

function resolveDateRange(argv) {
  const defaults = getDefaultDateRange();
  let start = defaults.start;
  let end = defaults.end;

  for (const arg of argv) {
    if (arg.startsWith("--start=")) {
      start = parseDateArg(arg.slice("--start=".length), "--start");
    } else if (arg.startsWith("--end=")) {
      end = parseDateArg(arg.slice("--end=".length), "--end");
    }
  }

  if (end < start) {
    throw new Error("Ngày kết thúc (--end) phải lớn hơn hoặc bằng ngày bắt đầu (--start)");
  }

  return { start, end };
}

function enumerateDates(start, end) {
  const dates = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    dates.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}

async function main() {
  const { start, end } = resolveDateRange(process.argv.slice(2));
  const dates = enumerateDates(start, end);

  const workplaces = await prisma.doctor_workplaces.findMany({
    where: {
      is_active: true,
      doctor_profiles: {
        users: {
          is_active: true,
        },
      },
      clinics: {
        is_active: true,
      },
      specialties: {
        is_active: true,
      },
    },
    select: {
      id: true,
      doctor_id: true,
      clinic_id: true,
      specialty_id: true,
    },
    orderBy: [{ doctor_id: "asc" }, { id: "asc" }],
  });

  if (workplaces.length === 0) {
    console.log("Không tìm thấy nơi làm việc (doctor_workplaces) đang hoạt động nào để tạo lịch.");
    return;
  }

  const workplaceIds = workplaces.map((wp) => wp.id);
  const existingSchedules = await prisma.schedules.findMany({
    where: {
      doctor_workplace_id: { in: workplaceIds },
      work_date: {
        gte: start,
        lte: end,
      },
    },
    select: {
      doctor_workplace_id: true,
      work_date: true,
      start_time: true,
      end_time: true,
    },
  });

  const existingByKey = new Map();
  for (const s of existingSchedules) {
    const key = `${s.doctor_workplace_id}|${formatDateOnly(s.work_date)}`;
    if (!existingByKey.has(key)) {
      existingByKey.set(key, []);
    }
    existingByKey.get(key).push({
      start: formatTimeOnly(s.start_time),
      end: formatTimeOnly(s.end_time),
    });
  }

  const rowsToInsert = [];
  let skippedOverlap = 0;

  for (const wp of workplaces) {
    for (const workDate of dates) {
      const dateStr = formatDateOnly(workDate);
      const key = `${wp.id}|${dateStr}`;
      const existingSlots = existingByKey.get(key) || [];

      for (const slot of TIME_SLOTS) {
        const overlaps = existingSlots.some(
          (item) => slot.start < item.end && slot.end > item.start
        );
        if (overlaps) {
          skippedOverlap += 1;
          continue;
        }

        rowsToInsert.push({
          doctor_workplace_id: wp.id,
          work_date: workDate,
          start_time: makeTimeDate(slot.start),
          end_time: makeTimeDate(slot.end),
          max_patients: slot.maxPatients,
          booked_patients: 0,
          consultation_type: slot.type,
        });
      }
    }
  }

  let createdCount = 0;
  const CHUNK_SIZE = 500;
  for (let i = 0; i < rowsToInsert.length; i += CHUNK_SIZE) {
    const chunk = rowsToInsert.slice(i, i + CHUNK_SIZE);
    const result = await prisma.schedules.createMany({
      data: chunk,
      skipDuplicates: true,
    });
    createdCount += result.count;
  }

  const uniqueDoctors = new Set(workplaces.map((wp) => wp.doctor_id)).size;
  const totalSchedulesInRange = await prisma.schedules.count({
    where: {
      work_date: {
        gte: start,
        lte: end,
      },
    },
  });
  const totalSchedulesAll = await prisma.schedules.count();

  console.log("Seed schedules completed:", {
    dateRange: {
      start: formatDateOnly(start),
      end: formatDateOnly(end),
      days: dates.length,
    },
    activeDoctors: uniqueDoctors,
    activeWorkplaces: workplaces.length,
    existingBeforeRunInRange: existingSchedules.length,
    skippedOverlap,
    created: createdCount,
    totals: {
      inRange: totalSchedulesInRange,
      allSchedules: totalSchedulesAll,
    },
  });
}

main()
  .catch((error) => {
    console.error("Seed schedules failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
