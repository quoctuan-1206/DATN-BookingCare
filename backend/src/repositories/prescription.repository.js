import prisma from "../config/prisma.js";

const userSelect = { id: true, first_name: true, last_name: true, email: true };

const prescriptionInclude = {
  medical_records: {
    include: {
      appointments: {
        include: {
          patient_profiles: {
            select: { id: true, account_id: true, full_name: true },
          },
          schedules: {
            include: {
              doctor_workplaces: {
                include: {
                  doctor_profiles: {
                    select: {
                      user_id: true,
                      users: { select: { id: true } },
                    },
                  },
                },
              },
            },
          },
          lab_orders: { select: { status: true } },
        },
      },
    },
  },
  prescription_details: {
    include: { medicines: true },
    orderBy: { id: "asc" },
  },
  created_by_user: { select: userSelect },
  issued_by_user: { select: userSelect },
  voided_by_user: { select: userSelect },
  previous_prescription: {
    select: { id: true, version_number: true, status: true },
  },
  next_prescription: {
    select: { id: true, version_number: true, status: true },
  },
};

class PrescriptionRepository {
  async findById(id, db = prisma) {
    return db.prescriptions.findFirst({
      where: { id: Number(id) },
      include: prescriptionInclude,
    });
  }

  async findCurrentByMedicalRecordId(medicalRecordId, db = prisma) {
    return db.prescriptions.findFirst({
      where: { medical_record_id: Number(medicalRecordId) },
      include: prescriptionInclude,
      orderBy: [{ version_number: "desc" }, { id: "desc" }],
    });
  }

  async findVersionsByMedicalRecordId(medicalRecordId, db = prisma) {
    return db.prescriptions.findMany({
      where: { medical_record_id: Number(medicalRecordId) },
      include: prescriptionInclude,
      orderBy: [{ version_number: "asc" }, { id: "asc" }],
    });
  }

  async lock(id, db) {
    await db.$queryRaw`SELECT id FROM prescriptions WHERE id = ${Number(id)} FOR UPDATE`;
  }

  async lockMedicalRecord(id, db) {
    await db.$queryRaw`SELECT id FROM medical_records WHERE id = ${Number(id)} FOR UPDATE`;
  }

  async maxVersion(medicalRecordId, db = prisma) {
    const result = await db.prescriptions.aggregate({
      where: { medical_record_id: Number(medicalRecordId) },
      _max: { version_number: true },
    });
    return result._max.version_number || 0;
  }

  async create(data, items = [], db = prisma) {
    const prescription = await db.prescriptions.create({
      data: {
        medical_record_id: Number(data.medical_record_id),
        note: data.note || null,
        status: data.status || "DRAFT",
        status_source: data.status_source || "USER",
        version_number: data.version_number ?? 1,
        previous_prescription_id:
          data.previous_prescription_id != null
            ? Number(data.previous_prescription_id)
            : null,
        created_by: data.created_by != null ? Number(data.created_by) : null,
        issued_by: data.issued_by != null ? Number(data.issued_by) : null,
        issued_at: data.issued_at || null,
        voided_by: data.voided_by != null ? Number(data.voided_by) : null,
        voided_at: data.voided_at || null,
        void_reason: data.void_reason || null,
        late_entry_reason: data.late_entry_reason || null,
      },
    });

    if (items.length > 0) {
      await db.prescription_details.createMany({
        data: items.map((item) => ({
          prescription_id: prescription.id,
          medicine_id: item.medicine_id,
          quantity: item.quantity,
          price_at_sale: item.price_at_sale,
          dosage: item.dosage || null,
          instruction: item.instruction || null,
        })),
      });
    }

    return this.findById(prescription.id, db);
  }

  async updateDraft(id, data, items = null, db = prisma) {
    await db.prescriptions.update({
      where: { id: Number(id) },
      data: { note: data.note ?? null },
    });

    if (items !== null) {
      await db.prescription_details.deleteMany({
        where: { prescription_id: Number(id) },
      });

      if (items.length > 0) {
        await db.prescription_details.createMany({
          data: items.map((item) => ({
            prescription_id: Number(id),
            medicine_id: item.medicine_id,
            quantity: item.quantity,
            price_at_sale: item.price_at_sale,
            dosage: item.dosage || null,
            instruction: item.instruction || null,
          })),
        });
      }
    }

    return this.findById(id, db);
  }

  async issue(id, userId, db = prisma) {
    await db.prescriptions.update({
      where: { id: Number(id) },
      data: {
        status: "ISSUED",
        status_source: "USER",
        issued_by: Number(userId),
        issued_at: new Date(),
      },
    });
    return this.findById(id, db);
  }

  async voidPrescription(id, userId, reason, db = prisma) {
    await db.prescriptions.update({
      where: { id: Number(id) },
      data: {
        status: "VOIDED",
        status_source: "USER",
        voided_by: Number(userId),
        voided_at: new Date(),
        void_reason: reason,
      },
    });
    return this.findById(id, db);
  }

  async copyDetails(sourceId, targetId, db = prisma) {
    const details = await db.prescription_details.findMany({
      where: { prescription_id: Number(sourceId) },
      orderBy: { id: "asc" },
    });

    if (details.length > 0) {
      await db.prescription_details.createMany({
        data: details.map((item) => ({
          prescription_id: Number(targetId),
          medicine_id: item.medicine_id,
          quantity: item.quantity,
          price_at_sale: item.price_at_sale,
          dosage: item.dosage || null,
          instruction: item.instruction || null,
        })),
      });
    }

    return details.length;
  }
}

export default new PrescriptionRepository();
