import prisma from "../config/prisma.js";

const userSelect = { id: true, first_name: true, last_name: true, email: true };

const addendumInclude = {
  users: { select: userSelect },
};

const recordInclude = {
  appointments: {
    include: {
      patient_profiles: {
        select: {
          id: true,
          account_id: true,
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
                  users: {
                    select: {
                      id: true,
                      first_name: true,
                      last_name: true,
                      avatar: true,
                    },
                  },
                },
              },
            },
          },
        },
      },
      lab_orders: {
        orderBy: [{ ordered_at: "desc" }, { id: "desc" }],
        include: {
          performed_by_user: {
            select: { id: true, first_name: true, last_name: true },
          },
          lab_results: {
            orderBy: { id: "asc" },
            include: { lab_tests: true },
          },
          clinical_attachments: {
            orderBy: { created_at: "asc" },
            select: {
              id: true,
              kind: true,
              original_name: true,
              mime_type: true,
              file_size: true,
              created_at: true,
            },
          },
        },
      },
    },
  },
  prescriptions: {
    include: {
      prescription_details: {
        include: {
          medicines: {
            select: {
              id: true,
              name: true,
              unit: true,
            },
          },
        },
        orderBy: { id: "asc" },
      },
    },
    orderBy: [{ version_number: "desc" }, { id: "desc" }],
  },
  created_by_user: { select: userSelect },
  finalized_by_user: { select: userSelect },
  medical_record_addenda: {
    include: addendumInclude,
    orderBy: [{ created_at: "asc" }, { id: "asc" }],
  },
};

class MedicalRecordRepository {
  // Lấy danh sách bệnh án kèm lọc và phân trang
  async findAll(where, { page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;

    const [total, records] = await prisma.$transaction([
      prisma.medical_records.count({ where }),
      prisma.medical_records.findMany({
        where,
        skip,
        take: limit,
        orderBy: { id: "desc" },
        include: recordInclude,
      }),
    ]);

    return { total, records, page, limit };
  }

  // Lấy chi tiết 1 bệnh án theo ID
  async findById(id, db = prisma) {
    return db.medical_records.findFirst({
      where: { id: Number(id) },
      include: recordInclude,
    });
  }

  // Lấy bệnh án theo ID lịch hẹn
  async findByAppointmentId(appointmentId, db = prisma) {
    return db.medical_records.findFirst({
      where: { appointment_id: Number(appointmentId) },
      include: recordInclude,
    });
  }

  // Tạo bệnh án mới. Việc hoàn thành lịch là một state transition riêng.
  async create(data, db = prisma) {
    const record = await db.medical_records.create({
      data: {
        appointment_id: Number(data.appointment_id),
        symptoms: data.symptoms || null,
        blood_pressure: data.blood_pressure || null,
        heart_rate: data.heart_rate ?? null,
        temperature: data.temperature ?? null,
        spo2: data.spo2 ?? null,
        respiratory_rate: data.respiratory_rate ?? null,
        weight: data.weight ?? null,
        height: data.height ?? null,
        clinical_examination: data.clinical_examination || null,
        diagnosis: data.diagnosis,
        icd10_code: data.icd10_code || null,
        secondary_diagnosis: data.secondary_diagnosis || null,
        assessment: data.assessment || null,
        follow_up_date: data.follow_up_date
          ? new Date(`${data.follow_up_date}T00:00:00.000Z`)
          : null,
        conclusion: data.conclusion || null,
        note: data.note || null,
        status: "DRAFT",
        created_by: data.created_by ?? null,
        late_entry_reason: data.late_entry_reason || null,
      },
    });

    return db.medical_records.findFirst({
      where: { id: record.id },
      include: recordInclude,
    });
  }

  // Cập nhật bệnh án DRAFT
  async update(id, data, db = prisma) {
    const payload = {};
    if (data.symptoms !== undefined) payload.symptoms = data.symptoms;
    if (data.blood_pressure !== undefined) payload.blood_pressure = data.blood_pressure;
    if (data.heart_rate !== undefined) payload.heart_rate = data.heart_rate;
    if (data.temperature !== undefined) payload.temperature = data.temperature;
    if (data.spo2 !== undefined) payload.spo2 = data.spo2;
    if (data.respiratory_rate !== undefined) payload.respiratory_rate = data.respiratory_rate;
    if (data.weight !== undefined) payload.weight = data.weight;
    if (data.height !== undefined) payload.height = data.height;
    if (data.clinical_examination !== undefined) payload.clinical_examination = data.clinical_examination;
    if (data.diagnosis !== undefined) payload.diagnosis = data.diagnosis;
    if (data.icd10_code !== undefined) payload.icd10_code = data.icd10_code;
    if (data.secondary_diagnosis !== undefined) payload.secondary_diagnosis = data.secondary_diagnosis;
    if (data.assessment !== undefined) payload.assessment = data.assessment;
    if (data.follow_up_date !== undefined) {
      payload.follow_up_date = data.follow_up_date
        ? new Date(`${data.follow_up_date}T00:00:00.000Z`)
        : null;
    }
    if (data.conclusion !== undefined) payload.conclusion = data.conclusion;
    if (data.note !== undefined) payload.note = data.note;

    await db.medical_records.update({
      where: { id: Number(id) },
      data: payload,
    });

    return this.findById(id, db);
  }

  async finalize(id, userId, db = prisma) {
    await db.medical_records.update({
      where: { id: Number(id) },
      data: {
        status: "FINALIZED",
        finalized_at: new Date(),
        finalized_by: Number(userId),
      },
    });

    return this.findById(id, db);
  }

  async updateFollowUp(id, followUpDate, db = prisma) {
    await db.medical_records.update({
      where: { id: Number(id) },
      data: {
        follow_up_date: followUpDate
          ? new Date(`${followUpDate}T00:00:00.000Z`)
          : null,
      },
    });

    return this.findById(id, db);
  }

  async createAddendum(data, db = prisma) {
    const addendum = await db.medical_record_addenda.create({
      data: {
        medical_record_id: Number(data.medical_record_id),
        content: data.content,
        reason: data.reason,
        created_by: Number(data.created_by),
        references_addendum_id:
          data.references_addendum_id != null
            ? Number(data.references_addendum_id)
            : null,
      },
    });

    return db.medical_record_addenda.findFirst({
      where: { id: addendum.id },
      include: addendumInclude,
    });
  }

  async findAddenda(medicalRecordId, db = prisma) {
    return db.medical_record_addenda.findMany({
      where: { medical_record_id: Number(medicalRecordId) },
      include: addendumInclude,
      orderBy: [{ created_at: "asc" }, { id: "asc" }],
    });
  }

  async findAddendum(medicalRecordId, addendumId, db = prisma) {
    return db.medical_record_addenda.findFirst({
      where: {
        id: Number(addendumId),
        medical_record_id: Number(medicalRecordId),
      },
      include: addendumInclude,
    });
  }
}

export default new MedicalRecordRepository();
