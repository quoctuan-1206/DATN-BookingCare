import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcrypt";
import { PrismaClient } from "@prisma/client";
import { SYSTEM_ROLES, getSystemRole } from "./system-roles.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const prisma = new PrismaClient();
const DEFAULT_DOCTOR_PASSWORD = process.env.SEED_DOCTOR_PASSWORD || "Doctor@123456";

const CLINICS = [
  {
    name: "Phòng khám Đa khoa MediUTE Quận 1",
    address: "128 Nguyễn Thị Minh Khai, Phường Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh",
    phone: "02838221101",
    email: "quan1@mediute.vn",
    description:
      "Cơ sở trung tâm của hệ thống MediUTE, chuyên khám và điều trị đa chuyên khoa với hệ thống xét nghiệm, chẩn đoán hình ảnh hiện đại.",
    specialties_content:
      "Tim mạch, Nội tổng quát, Tiêu hóa, Thần kinh, Tai Mũi Họng, Da liễu, Nam khoa - Tiết niệu.",
    equipment_content:
      "Máy siêu âm Doppler màu 4D, điện tâm đồ gắng sức, nội soi tiêu hóa ống mềm, máy xét nghiệm sinh hóa tự động.",
    image: null,
  },
  {
    name: "Trung tâm Y khoa MediUTE Thủ Đức",
    address: "01 Võ Văn Ngân, Phường Linh Chiểu, TP. Thủ Đức, TP. Hồ Chí Minh",
    phone: "02837222202",
    email: "thuduc@mediute.vn",
    description:
      "Cơ sở phục vụ khu vực TP. Thủ Đức và lân cận, nổi bật về Cơ Xương Khớp, Hô hấp, Nhi khoa và khám từ xa.",
    specialties_content:
      "Cơ Xương Khớp, Hô hấp, Nhi khoa, Tai Mũi Họng, Nội tổng quát, Thần kinh.",
    equipment_content:
      "Máy X-quang kỹ thuật số, đo chức năng hô hấp, phòng phục hồi chức năng và vật lý trị liệu.",
    image: null,
  },
  {
    name: "Phòng khám Chuyên khoa MediUTE Phú Mỹ Hưng",
    address: "45 Nguyễn Đức Cảnh, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh",
    phone: "02854123303",
    email: "quan7@mediute.vn",
    description:
      "Không gian khám chữa bệnh thân thiện, thời gian chờ ngắn, hỗ trợ tư vấn trực tuyến và theo dõi sức khỏe định kỳ.",
    specialties_content:
      "Tim mạch, Da liễu, Nhi khoa, Tiêu hóa, Cơ Xương Khớp, Nam khoa - Tiết niệu.",
    equipment_content:
      "Hệ thống soi da kỹ thuật số, siêu âm bụng tổng quát, điện tim 12 cần, phòng tư vấn Telemedicine riêng tư.",
    image: null,
  },
];

const SPECIALTIES = [
  {
    name: "Nội tổng quát",
    description: "Khám, tầm soát và quản lý các bệnh lý nội khoa thông thường, huyết áp, đái tháo đường và khám sức khỏe định kỳ.",
  },
  {
    name: "Tim mạch",
    description: "Chẩn đoán và theo dõi tăng huyết áp, rối loạn nhịp tim, bệnh mạch vành và đánh giá nguy cơ tim mạch.",
  },
  {
    name: "Cơ Xương Khớp",
    description: "Khám đau nhức xương khớp, chấn thương thể thao, bong gân, thoái hóa khớp và đau cột sống.",
  },
  {
    name: "Tai Mũi Họng",
    description: "Điều trị viêm họng, viêm amidan, viêm xoang, viêm mũi dị ứng, ù tai và các bệnh lý vùng cổ họng.",
  },
  {
    name: "Tiêu hóa",
    description: "Khám đau dạ dày, trào ngược, rối loạn tiêu hóa, đau bụng cấp/mạn và tư vấn nội soi tiêu hóa.",
  },
  {
    name: "Thần kinh",
    description: "Tư vấn đau đầu, đau nửa đầu, chóng mặt, rối loạn giấc ngủ, tê bì tay chân và theo dõi sau tai biến.",
  },
  {
    name: "Hô hấp",
    description: "Khám ho kéo dài, hen phế quản, viêm phế quản, khó thở nhẹ và đánh giá chức năng hô hấp.",
  },
  {
    name: "Nhi khoa",
    description: "Chăm sóc sức khỏe trẻ em, khám sốt, ho, tiêu hóa, dinh dưỡng và theo dõi phát triển định kỳ.",
  },
  {
    name: "Da liễu",
    description: "Khám viêm da, dị ứng, mề đay, mụn trứng cá, nấm da và tư vấn chăm sóc da an toàn.",
  },
  {
    name: "Nam khoa - Tiết niệu",
    description: "Khám các vấn đề tiết niệu, tiểu buốt, sỏi thận, viêm nhiễm đường tiết niệu và sức khỏe nam giới.",
  },
];

const DOCTORS = [
  {
    email: "bs.nguyenvanan@mediute.vn",
    first_name: "An",
    last_name: "Nguyễn Văn",
    phone: "0901000101",
    gender: "Male",
    dob: "1976-04-12",
    address: "Quận 3, TP. HCM",
    position: "Trưởng khoa Tim mạch",
    degree: "PGS.TS.BS",
    experience_years: 22,
    consultation_fee: 650000,
    biography:
      "Hơn 22 năm kinh nghiệm chẩn đoán và quản lý bệnh tăng huyết áp, rối loạn lipid máu và bệnh mạch vành. Từng tu nghiệp tim mạch can thiệp tại Nhật Bản.",
    workplaces: [
      { clinic: CLINICS[0].name, specialty: "Tim mạch", room: "P.201", fee: 650000 },
      { clinic: CLINICS[2].name, specialty: "Tim mạch", room: "P.302", fee: 650000 },
    ],
  },
  {
    email: "bs.tranthibinh@mediute.vn",
    first_name: "Bình",
    last_name: "Trần Thị",
    phone: "0901000102",
    gender: "Female",
    dob: "1983-09-21",
    address: "Quận 1, TP. HCM",
    position: "Bác sĩ chuyên khoa",
    degree: "BSCKII",
    experience_years: 15,
    consultation_fee: 450000,
    biography:
      "Chuyên khám và điều trị nội tổng quát, đái tháo đường, rối loạn tuyến giáp và tư vấn tầm soát sức khỏe định kỳ cho người trưởng thành.",
    workplaces: [
      { clinic: CLINICS[0].name, specialty: "Nội tổng quát", room: "P.102", fee: 450000 },
      { clinic: CLINICS[1].name, specialty: "Nội tổng quát", room: "P.105", fee: 400000 },
    ],
  },
  {
    email: "bs.leminhcuong@mediute.vn",
    first_name: "Cường",
    last_name: "Lê Minh",
    phone: "0901000103",
    gender: "Male",
    dob: "1980-02-08",
    address: "TP. Thủ Đức, TP. HCM",
    position: "Phó trưởng khoa Cơ Xương Khớp",
    degree: "TS.BS",
    experience_years: 18,
    consultation_fee: 500000,
    biography:
      "Chuyên sâu về chấn thương thể thao, bong gân cổ chân, đau vai gáy, thoái hóa khớp gối và phục hồi chức năng sau chấn thương.",
    workplaces: [
      { clinic: CLINICS[1].name, specialty: "Cơ Xương Khớp", room: "P.204", fee: 500000 },
      { clinic: CLINICS[2].name, specialty: "Cơ Xương Khớp", room: "P.208", fee: 520000 },
    ],
  },
  {
    email: "bs.phamthidung@mediute.vn",
    first_name: "Dung",
    last_name: "Phạm Thị",
    phone: "0901000104",
    gender: "Female",
    dob: "1987-11-15",
    address: "Quận Bình Thạnh, TP. HCM",
    position: "Bác sĩ điều trị",
    degree: "ThS.BS",
    experience_years: 11,
    consultation_fee: 380000,
    biography:
      "Tập trung điều trị viêm xoang, viêm mũi dị ứng, viêm họng tái phát và các bệnh lý Tai Mũi Họng ở người lớn lẫn trẻ em.",
    workplaces: [
      { clinic: CLINICS[0].name, specialty: "Tai Mũi Họng", room: "P.108", fee: 380000 },
      { clinic: CLINICS[1].name, specialty: "Tai Mũi Họng", room: "P.112", fee: 350000 },
    ],
  },
  {
    email: "bs.hoangquoce@mediute.vn",
    first_name: "Đức",
    last_name: "Hoàng Quốc",
    phone: "0901000105",
    gender: "Male",
    dob: "1981-07-03",
    address: "Quận 5, TP. HCM",
    position: "Bác sĩ chuyên khoa",
    degree: "BSCKII",
    experience_years: 16,
    consultation_fee: 480000,
    biography:
      "Giàu kinh nghiệm trong khám và điều trị trào ngược dạ dày thực quản, viêm loét dạ dày tá tràng, hội chứng ruột kích thích và bệnh lý gan mật.",
    workplaces: [
      { clinic: CLINICS[0].name, specialty: "Tiêu hóa", room: "P.305", fee: 480000 },
      { clinic: CLINICS[2].name, specialty: "Tiêu hóa", room: "P.301", fee: 480000 },
    ],
  },
  {
    email: "bs.vuthihanh@mediute.vn",
    first_name: "Hạnh",
    last_name: "Vũ Thị",
    phone: "0901000106",
    gender: "Female",
    dob: "1979-12-27",
    address: "Quận 3, TP. HCM",
    position: "Trưởng đơn vị Thần kinh",
    degree: "TS.BS",
    experience_years: 19,
    consultation_fee: 550000,
    biography:
      "Chuyên khám đau đầu kéo dài, đau nửa đầu (migraine), rối loạn tiền đình, mất ngủ và tê yếu thần kinh ngoại biên.",
    workplaces: [
      { clinic: CLINICS[0].name, specialty: "Thần kinh", room: "P.206", fee: 550000 },
      { clinic: CLINICS[1].name, specialty: "Thần kinh", room: "P.210", fee: 500000 },
    ],
  },
  {
    email: "bs.danggiahuy@mediute.vn",
    first_name: "Huy",
    last_name: "Đặng Gia",
    phone: "0901000107",
    gender: "Male",
    dob: "1986-03-19",
    address: "TP. Thủ Đức, TP. HCM",
    position: "Bác sĩ điều trị",
    degree: "ThS.BS",
    experience_years: 12,
    consultation_fee: 400000,
    biography:
      "Chuyên khoa Hô hấp, tập trung đánh giá ho kéo dài, hen phế quản, viêm phế quản cấp/mạn và tư vấn phục hồi hô hấp.",
    workplaces: [
      { clinic: CLINICS[1].name, specialty: "Hô hấp", room: "P.115", fee: 400000 },
    ],
  },
  {
    email: "bs.buithilan@mediute.vn",
    first_name: "Lan",
    last_name: "Bùi Thị",
    phone: "0901000108",
    gender: "Female",
    dob: "1985-06-11",
    address: "Quận 7, TP. HCM",
    position: "Phó khoa Nhi",
    degree: "BSCKII",
    experience_years: 14,
    consultation_fee: 420000,
    biography:
      "Tận tâm trong thăm khám nhi khoa, tư vấn hạ sốt an toàn, chăm sóc bệnh đường hô hấp, tiêu hóa và dinh dưỡng cho trẻ từ sơ sinh đến 15 tuổi.",
    workplaces: [
      { clinic: CLINICS[1].name, specialty: "Nhi khoa", room: "P.101", fee: 400000 },
      { clinic: CLINICS[2].name, specialty: "Nhi khoa", room: "P.104", fee: 420000 },
    ],
  },
  {
    email: "bs.ngothiminh@mediute.vn",
    first_name: "Minh",
    last_name: "Ngô Thị",
    phone: "0901000109",
    gender: "Female",
    dob: "1990-08-05",
    address: "Quận 7, TP. HCM",
    position: "Bác sĩ chuyên khoa",
    degree: "BSCKI",
    experience_years: 9,
    consultation_fee: 350000,
    biography:
      "Chuyên điều trị viêm da cơ địa, mề đay dị ứng, nấm da, mụn trứng cá và tư vấn phác đồ chăm sóc da nhạy cảm an toàn.",
    workplaces: [
      { clinic: CLINICS[0].name, specialty: "Da liễu", room: "P.110", fee: 350000 },
      { clinic: CLINICS[2].name, specialty: "Da liễu", room: "P.111", fee: 360000 },
    ],
  },
  {
    email: "bs.dinhquangnam@mediute.vn",
    first_name: "Nam",
    last_name: "Đinh Quang",
    phone: "0901000110",
    gender: "Male",
    dob: "1982-10-30",
    address: "Quận 10, TP. HCM",
    position: "Bác sĩ chuyên khoa",
    degree: "BSCKII",
    experience_years: 15,
    consultation_fee: 500000,
    biography:
      "Chuyên sâu về Nam khoa và Tiết niệu: viêm đường tiết niệu, tiểu buốt, sỏi thận, đau vùng bìu/bẹn và tư vấn sức khỏe sinh sản nam giới kín đáo.",
    workplaces: [
      { clinic: CLINICS[0].name, specialty: "Nam khoa - Tiết niệu", room: "P.308", fee: 500000 },
      { clinic: CLINICS[2].name, specialty: "Nam khoa - Tiết niệu", room: "P.306", fee: 520000 },
    ],
  },
  {
    email: "bs.lythanhphong@mediute.vn",
    first_name: "Phong",
    last_name: "Lý Thanh",
    phone: "0901000111",
    gender: "Male",
    dob: "1988-01-14",
    address: "Quận Gò Vấp, TP. HCM",
    position: "Bác sĩ điều trị",
    degree: "ThS.BS",
    experience_years: 10,
    consultation_fee: 380000,
    biography:
      "Bác sĩ Cơ Xương Khớp & Y học thể thao, kinh nghiệm xử trí chấn thương cổ chân, đầu gối, căng cơ và tư vấn bài tập phục hồi tại nhà.",
    workplaces: [
      { clinic: CLINICS[1].name, specialty: "Cơ Xương Khớp", room: "P.205", fee: 380000 },
    ],
  },
  {
    email: "bs.trinhkimquyen@mediute.vn",
    first_name: "Quyên",
    last_name: "Trịnh Kim",
    phone: "0901000112",
    gender: "Female",
    dob: "1989-05-22",
    address: "Quận 4, TP. HCM",
    position: "Bác sĩ điều trị",
    degree: "BSCKI",
    experience_years: 8,
    consultation_fee: 320000,
    biography:
      "Chuyên khám Nội tổng quát, tư vấn trực tuyến các triệu chứng cấp tính nhẹ, theo dõi huyết áp tại nhà và giải thích kết quả xét nghiệm cơ bản.",
    workplaces: [
      { clinic: CLINICS[2].name, specialty: "Nội tổng quát", room: "P.106", fee: 320000 },
    ],
  },
];

const TIME_SLOTS = [
  { start: "08:00:00", end: "09:00:00", type: "IN_PERSON" },
  { start: "09:30:00", end: "10:30:00", type: "IN_PERSON" },
  { start: "13:30:00", end: "14:30:00", type: "IN_PERSON" },
  { start: "15:00:00", end: "16:00:00", type: "ONLINE" },
];

function makeTimeDate(timeStr) {
  return new Date(`1970-01-01T${timeStr}.000Z`);
}

function getUpcomingDates(days = 7) {
  const result = [];
  const base = new Date();
  base.setUTCHours(0, 0, 0, 0);
  for (let i = 1; i <= days; i += 1) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + i);
    result.push(d);
  }
  return result;
}

async function ensureRoles() {
  for (const role of SYSTEM_ROLES) {
    const existing = await prisma.roles.findUnique({ where: { id: role.id } });
    if (!existing) {
      await prisma.roles.create({
        data: { id: role.id, name: role.name, description: role.description },
      });
    }
  }
  return getSystemRole("Doctor").id;
}

async function seedClinics() {
  const clinicMap = new Map();
  for (const item of CLINICS) {
    let clinic = await prisma.clinics.findFirst({ where: { name: item.name } });
    if (!clinic) {
      clinic = await prisma.clinics.create({
        data: { ...item, is_active: true },
      });
    }
    clinicMap.set(item.name, clinic);
  }
  return clinicMap;
}

async function seedSpecialties() {
  const specialtyMap = new Map();
  for (const item of SPECIALTIES) {
    let specialty = await prisma.specialties.findFirst({ where: { name: item.name } });
    if (!specialty) {
      specialty = await prisma.specialties.create({
        data: { ...item, is_active: true },
      });
    }
    specialtyMap.set(item.name, specialty);
  }
  return specialtyMap;
}

async function seedDoctorsAndSchedules({ doctorRoleId, clinicMap, specialtyMap }) {
  const passwordHash = await bcrypt.hash(DEFAULT_DOCTOR_PASSWORD, 10);
  const upcomingDates = getUpcomingDates(7);
  let doctorsCreated = 0;
  let doctorsExisting = 0;
  let workplacesEnsured = 0;
  let schedulesCreated = 0;

  for (const doc of DOCTORS) {
    const primaryClinic = clinicMap.get(doc.workplaces[0].clinic);
    let user = await prisma.users.findUnique({ where: { email: doc.email } });
    if (!user) {
      user = await prisma.users.create({
        data: {
          email: doc.email,
          password: passwordHash,
          first_name: doc.first_name,
          last_name: doc.last_name,
          phone: doc.phone,
          gender: doc.gender,
          date_of_birth: new Date(`${doc.dob}T00:00:00.000Z`),
          address: doc.address,
          role_id: doctorRoleId,
          clinic_id: primaryClinic?.id ?? null,
          is_active: true,
        },
      });
      doctorsCreated += 1;
    } else {
      doctorsExisting += 1;
    }

    await prisma.doctor_profiles.upsert({
      where: { user_id: user.id },
      update: {
        position: doc.position,
        degree: doc.degree,
        experience_years: doc.experience_years,
        consultation_fee: doc.consultation_fee,
        biography: doc.biography,
      },
      create: {
        user_id: user.id,
        position: doc.position,
        degree: doc.degree,
        experience_years: doc.experience_years,
        consultation_fee: doc.consultation_fee,
        biography: doc.biography,
      },
    });

    for (const wp of doc.workplaces) {
      const clinic = clinicMap.get(wp.clinic);
      const specialty = specialtyMap.get(wp.specialty);
      if (!clinic || !specialty) continue;

      const workplace = await prisma.doctor_workplaces.upsert({
        where: {
          doctor_id_clinic_id_specialty_id: {
            doctor_id: user.id,
            clinic_id: clinic.id,
            specialty_id: specialty.id,
          },
        },
        update: {
          consultation_fee: wp.fee,
          room: wp.room,
          position: doc.position,
          is_active: true,
        },
        create: {
          doctor_id: user.id,
          clinic_id: clinic.id,
          specialty_id: specialty.id,
          consultation_fee: wp.fee,
          room: wp.room,
          position: doc.position,
          is_active: true,
        },
      });
      workplacesEnsured += 1;

      const scheduleRows = [];
      for (const workDate of upcomingDates) {
        for (const slot of TIME_SLOTS) {
          scheduleRows.push({
            doctor_workplace_id: workplace.id,
            work_date: workDate,
            start_time: makeTimeDate(slot.start),
            end_time: makeTimeDate(slot.end),
            max_patients: slot.type === "ONLINE" ? 6 : 10,
            booked_patients: 0,
            consultation_type: slot.type,
          });
        }
      }
      const inserted = await prisma.schedules.createMany({
        data: scheduleRows,
        skipDuplicates: true,
      });
      schedulesCreated += inserted.count;
    }
  }

  return { doctorsCreated, doctorsExisting, workplacesEnsured, schedulesCreated };
}

async function main() {
  const doctorRoleId = await ensureRoles();
  const clinicMap = await seedClinics();
  const specialtyMap = await seedSpecialties();
  const stats = await seedDoctorsAndSchedules({ doctorRoleId, clinicMap, specialtyMap });

  const [clinicCount, specialtyCount, doctorCount, workplaceCount, scheduleCount] = await Promise.all([
    prisma.clinics.count(),
    prisma.specialties.count(),
    prisma.doctor_profiles.count(),
    prisma.doctor_workplaces.count(),
    prisma.schedules.count(),
  ]);

  console.log("Seed doctor data completed:", {
    ...stats,
    totals: {
      clinics: clinicCount,
      specialties: specialtyCount,
      doctors: doctorCount,
      workplaces: workplaceCount,
      schedules: scheduleCount,
    },
  });
}

main()
  .catch((error) => {
    console.error("Seed doctors failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
