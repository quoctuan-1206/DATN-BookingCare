import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";

const clinicInvoiceInclude = {
  appointments: {
    include: {
      patient_profiles: {
        select: { id: true, account_id: true, full_name: true },
      },
      schedules: {
        select: {
          id: true,
          work_date: true,
          start_time: true,
          end_time: true,
          consultation_type: true,
          doctor_workplaces: {
            select: { clinic_id: true },
          },
        },
      },
    },
  },
};

class PaymentRepository {
  constructor(prismaClient = prisma) {
    this.prisma = prismaClient;
  }

  // Lấy hóa đơn phí khám theo ID kèm lịch hẹn, hồ sơ bệnh nhân và khung giờ
  async findClinicInvoiceById(invoiceId) {
    return this.prisma.invoices.findFirst({
      where: {
        id: Number(invoiceId),
        invoice_type: "CLINIC_FEE",
      },
      include: clinicInvoiceInclude,
    });
  }

  // Lấy hóa đơn bất kỳ (CLINIC_FEE hoặc MEDICINE_FEE) theo ID
  async findInvoiceById(invoiceId) {
    return this.prisma.invoices.findFirst({
      where: {
        id: Number(invoiceId),
      },
      include: clinicInvoiceInclude,
    });
  }

  // Lấy đơn thuốc đã phát hành theo ID phục vụ tạo hóa đơn tiền thuốc
  async findIssuedPrescriptionForPayment(prescriptionId) {
    return this.prisma.prescriptions.findUnique({
      where: { id: Number(prescriptionId) },
      include: {
        prescription_details: {
          select: {
            id: true,
            medicine_id: true,
            quantity: true,
            price_at_sale: true,
          },
        },
        medical_records: {
          include: {
            appointments: {
              include: {
                patient_profiles: {
                  select: { id: true, account_id: true, full_name: true },
                },
              },
            },
          },
        },
      },
    });
  }

  // Lấy hóa đơn tiền thuốc của một lịch hẹn
  async findMedicineInvoiceByAppointmentId(appointmentId) {
    return this.prisma.invoices.findFirst({
      where: {
        appointment_id: Number(appointmentId),
        invoice_type: "MEDICINE_FEE",
      },
      orderBy: { id: "desc" },
      include: clinicInvoiceInclude,
    });
  }

  // Tạo hoặc làm mới hóa đơn tiền thuốc chưa thanh toán
  async upsertMedicineInvoice({ appointmentId, amount, expiresAt, txnRef }) {
    const existing = await this.findMedicineInvoiceByAppointmentId(appointmentId);
    if (existing) {
      if (existing.payment_status === "PAID") {
        return existing;
      }
      return this.prisma.invoices.update({
        where: { id: existing.id },
        data: {
          amount,
          payment_expires_at: expiresAt,
          vnp_txn_ref: txnRef,
          updated_at: new Date(),
        },
        include: clinicInvoiceInclude,
      });
    }
    return this.prisma.invoices.create({
      data: {
        appointment_id: Number(appointmentId),
        invoice_type: "MEDICINE_FEE",
        amount,
        payment_method: "VNPAY",
        payment_status: "UNPAID",
        payment_expires_at: expiresAt,
        vnp_txn_ref: txnRef,
      },
      include: clinicInvoiceInclude,
    });
  }

  // Tạo hoặc chuyển hóa đơn tiền thuốc chưa thanh toán sang thanh toán tại quầy (CASH)
  async upsertMedicineCashInvoice({ appointmentId, amount, now = new Date() }) {
    const existing = await this.findMedicineInvoiceByAppointmentId(appointmentId);
    if (existing) {
      if (existing.payment_status === "PAID") {
        return existing;
      }
      return this.prisma.invoices.update({
        where: { id: existing.id },
        data: {
          amount,
          payment_method: "CASH",
          payment_expires_at: null,
          updated_at: now,
        },
        include: clinicInvoiceInclude,
      });
    }
    return this.prisma.invoices.create({
      data: {
        appointment_id: Number(appointmentId),
        invoice_type: "MEDICINE_FEE",
        amount,
        payment_method: "CASH",
        payment_status: "UNPAID",
        payment_expires_at: null,
      },
      include: clinicInvoiceInclude,
    });
  }

  // Lấy hóa đơn theo mã giao dịch vnp_txn_ref (phí khám hoặc tiền thuốc)
  async findClinicInvoiceByTxnRef(txnRef) {
    if (!txnRef) return null;
    return this.prisma.invoices.findFirst({
      where: {
        vnp_txn_ref: txnRef,
        invoice_type: { in: ["CLINIC_FEE", "MEDICINE_FEE"] },
      },
      include: clinicInvoiceInclude,
    });
  }

  // Cập nhật mã tham chiếu thanh toán VNPAY (vnp_txn_ref)
  async setInvoiceTxnRef(invoiceId, txnRef) {
    return this.prisma.invoices.update({
      where: { id: Number(invoiceId) },
      data: {
        vnp_txn_ref: txnRef,
        updated_at: new Date(),
      },
      include: clinicInvoiceInclude,
    });
  }

  // Gia hạn thời điểm hết hạn thanh toán của hóa đơn
  async setInvoicePaymentExpiry(invoiceId, expiresAt) {
    return this.prisma.invoices.update({
      where: { id: Number(invoiceId) },
      data: {
        payment_expires_at: expiresAt,
        updated_at: new Date(),
      },
      include: clinicInvoiceInclude,
    });
  }

  // Danh sách giao dịch phân trang trực tiếp ở tầng Database (UNION ALL invoices + lab_orders)
  supportsDbPagination() {
    return typeof this.prisma?.$queryRaw === "function";
  }

  async listTransactionsPaginated({
    type = "ALL",
    status = "ALL",
    search = "",
    dateFrom = null,
    dateTo = null,
    now = new Date(),
    page = 1,
    limit = 20,
    exportAll = false,
  } = {}) {
    const term = typeof search === "string" ? search.trim() : "";
    const likeTerm = `%${term}%`;

    const invoiceUnion = Prisma.sql`
      SELECT
        CONCAT(CASE WHEN i.invoice_type = 'MEDICINE_FEE' THEN 'medicine-' ELSE 'clinic-' END, i.id) AS id,
        CASE WHEN i.invoice_type = 'MEDICINE_FEE' THEN 'MEDICINE' ELSE 'CLINIC' END AS source,
        i.id AS source_id,
        COALESCE(a.booking_code, CONCAT(CASE WHEN i.invoice_type = 'MEDICINE_FEE' THEN 'MED-' ELSE 'INV-' END, i.id)) AS reference,
        pp.full_name AS patient_name,
        pp.phone AS patient_phone,
        u.email AS patient_email,
        c.name AS clinic_name,
        CAST(i.amount AS DOUBLE PRECISION) AS amount,
        'VND' AS currency,
        i.payment_method::text AS payment_method,
        CASE
          WHEN i.payment_status::text IN ('PAID', 'REFUNDED') THEN i.payment_status::text
          WHEN i.payment_status IS NULL THEN 'UNPAID'
          WHEN a.status::text = 'CANCELLED' THEN 'EXPIRED'
          WHEN i.payment_expires_at IS NOT NULL AND i.payment_expires_at <= ${now} THEN 'EXPIRED'
          ELSE i.payment_status::text
        END AS payment_status,
        i.transaction_id AS transaction_id,
        i.vnp_txn_ref AS vnp_txn_ref,
        i.payment_date AS paid_at,
        i.payment_expires_at AS expires_at,
        i.created_at AS created_at,
        COALESCE(i.appointment_id, a.id) AS appointment_id,
        NULL::integer AS order_id,
        NULL::text AS service_type
      FROM invoices i
      LEFT JOIN appointments a ON a.id = i.appointment_id
      LEFT JOIN patient_profiles pp ON pp.id = a.patient_profile_id
      LEFT JOIN users u ON u.id = pp.account_id
      LEFT JOIN schedules s ON s.id = a.schedule_id
      LEFT JOIN doctor_workplaces dw ON dw.id = s.doctor_workplace_id
      LEFT JOIN clinics c ON c.id = dw.clinic_id
      WHERE i.invoice_type IN ('CLINIC_FEE', 'MEDICINE_FEE')
    `;

    const clinicalUnion = Prisma.sql`
      SELECT
        CONCAT('clinical-', lo.id) AS id,
        'CLINICAL' AS source,
        lo.id AS source_id,
        COALESCE(lo.booking_code, CONCAT('CL-', lo.id)) AS reference,
        pp.full_name AS patient_name,
        pp.phone AS patient_phone,
        u.email AS patient_email,
        c.name AS clinic_name,
        CAST(lo.payment_amount AS DOUBLE PRECISION) AS amount,
        'VND' AS currency,
        lo.payment_method::text AS payment_method,
        CASE
          WHEN lo.payment_status::text IN ('PAID', 'REFUNDED') THEN lo.payment_status::text
          WHEN lo.payment_status IS NULL THEN 'UNPAID'
          WHEN lo.status::text = 'CANCELLED' THEN 'EXPIRED'
          WHEN lo.payment_expires_at IS NOT NULL AND lo.payment_expires_at <= ${now} THEN 'EXPIRED'
          ELSE lo.payment_status::text
        END AS payment_status,
        lo.transaction_id AS transaction_id,
        lo.vnp_txn_ref AS vnp_txn_ref,
        lo.payment_date AS paid_at,
        lo.payment_expires_at AS expires_at,
        lo.ordered_at AS created_at,
        lo.appointment_id AS appointment_id,
        lo.id AS order_id,
        lo.service_type::text AS service_type
      FROM lab_orders lo
      LEFT JOIN patient_profiles pp ON pp.id = lo.patient_id
      LEFT JOIN users u ON u.id = pp.account_id
      LEFT JOIN clinics c ON c.id = lo.clinic_id
      WHERE lo.payment_amount IS NOT NULL
    `;

    const conditions = [Prisma.sql`1 = 1`];
    if (type && type !== "ALL") {
      conditions.push(Prisma.sql`t.source = ${type}`);
    }
    if (status && status !== "ALL") {
      conditions.push(Prisma.sql`t.payment_status = ${status}`);
    }
    if (dateFrom) {
      conditions.push(Prisma.sql`t.created_at >= ${dateFrom}`);
    }
    if (dateTo) {
      conditions.push(Prisma.sql`t.created_at <= ${dateTo}`);
    }
    if (term) {
      conditions.push(
        Prisma.sql`(t.reference ILIKE ${likeTerm} OR t.patient_name ILIKE ${likeTerm} OR t.patient_phone ILIKE ${likeTerm} OR t.patient_email ILIKE ${likeTerm} OR t.transaction_id ILIKE ${likeTerm})`,
      );
    }

    const whereSql = Prisma.join(conditions, " AND ");
    const baseSubquery = Prisma.sql`(${invoiceUnion} UNION ALL ${clinicalUnion}) AS t`;

    const safeLimit = exportAll ? 10000 : Math.min(100, Math.max(1, Number(limit) || 20));
    const safeOffset = exportAll ? 0 : (Math.max(1, Number(page) || 1) - 1) * safeLimit;

    const [countRows, dataRows] = await Promise.all([
      exportAll
        ? Promise.resolve(null)
        : this.prisma.$queryRaw`
            SELECT COUNT(*) AS total
            FROM ${baseSubquery}
            WHERE ${whereSql}
          `,
      this.prisma.$queryRaw`
        SELECT
          t.id,
          t.source,
          t.source_id,
          t.reference,
          t.patient_name,
          t.patient_phone,
          t.patient_email,
          t.clinic_name,
          t.amount,
          t.currency,
          t.payment_method,
          t.payment_status,
          t.transaction_id,
          t.vnp_txn_ref,
          t.paid_at,
          t.expires_at,
          t.created_at,
          t.appointment_id,
          t.order_id,
          t.service_type
        FROM ${baseSubquery}
        WHERE ${whereSql}
        ORDER BY t.created_at DESC, t.id DESC
        LIMIT ${safeLimit} OFFSET ${safeOffset}
      `,
    ]);

    const rows = (dataRows || []).map((row) => ({
      ...row,
      source_id: Number(row.source_id),
      amount: Number(row.amount || 0),
      appointment_id: row.appointment_id != null ? Number(row.appointment_id) : null,
      order_id: row.order_id != null ? Number(row.order_id) : null,
    }));

    const total = exportAll ? rows.length : Number(countRows?.[0]?.total || 0);

    return {
      rows,
      total,
      page: exportAll ? 1 : Math.max(1, Number(page) || 1),
      limit: safeLimit,
      total_pages: exportAll ? 1 : Math.ceil(total / safeLimit),
    };
  }

  // Danh sách nguồn giao dịch cho Admin: hóa đơn phí khám + đơn cận lâm sàng (fallback cho mock/test)
  async listPaymentSources({
    type = "ALL",
    status = "ALL",
    search = "",
    dateFrom = null,
    dateTo = null,
    now = new Date(),
  } = {}) {
    const term = typeof search === "string" ? search.trim() : "";
    const wantsClinic = type === "ALL" || type === "CLINIC";
    const wantsClinical = type === "ALL" || type === "CLINICAL";

    const statusClause = (cancelFilter) => {
      if (status === "EXPIRED") {
        return {
          OR: [
            { payment_status: "UNPAID", payment_expires_at: { lte: now } },
            { payment_status: "UNPAID", ...cancelFilter },
          ],
        };
      }
      return status && status !== "ALL" ? { payment_status: status } : {};
    };

    // Tránh ghi đè khóa OR khi vừa lọc trạng thái hết hạn vừa tìm kiếm.
    const combineWhere = (base, clause, searchClause) => {
      const where = { ...base };
      if (
        clause && searchClause
        && Object.keys(clause).length && Object.keys(searchClause).length
      ) {
        where.AND = [clause, searchClause];
      } else {
        Object.assign(where, clause, searchClause);
      }
      return where;
    };

    const rangeWhere = (field) => {
      if (!dateFrom && !dateTo) return {};
      return {
        [field]: {
          ...(dateFrom ? { gte: dateFrom } : {}),
          ...(dateTo ? { lte: dateTo } : {}),
        },
      };
    };

    const clinicSearch = term
      ? {
          OR: [
            { appointments: { booking_code: { contains: term, mode: "insensitive" } } },
            { appointments: { patient_profiles: { full_name: { contains: term, mode: "insensitive" } } } },
            { appointments: { patient_profiles: { phone: { contains: term, mode: "insensitive" } } } },
            { appointments: { patient_profiles: { users: { email: { contains: term, mode: "insensitive" } } } } },
          ],
        }
      : {};

    const clinicalSearch = term
      ? {
          OR: [
            { booking_code: { contains: term, mode: "insensitive" } },
            { patient_profiles: { full_name: { contains: term, mode: "insensitive" } } },
            { patient_profiles: { phone: { contains: term, mode: "insensitive" } } },
            { patient_profiles: { users: { email: { contains: term, mode: "insensitive" } } } },
          ],
        }
      : {};

    const [invoices, clinicalOrders] = await Promise.all([
      wantsClinic
        ? this.prisma.invoices.findMany({
            where: combineWhere(
              { invoice_type: "CLINIC_FEE", ...rangeWhere("created_at") },
              statusClause({ appointments: { status: "CANCELLED" } }),
              clinicSearch,
            ),
            include: {
              appointments: {
                include: {
                  patient_profiles: { include: { users: { select: { email: true } } } },
                  schedules: {
                    include: {
                      doctor_workplaces: {
                        include: { clinics: { select: { id: true, name: true } } },
                      },
                    },
                  },
                },
              },
            },
            orderBy: { created_at: "desc" },
          })
        : Promise.resolve([]),
      wantsClinical
        ? this.prisma.lab_orders.findMany({
            where: combineWhere(
              { payment_amount: { not: null }, ...rangeWhere("ordered_at") },
              statusClause({ status: "CANCELLED" }),
              clinicalSearch,
            ),
            include: {
              patient_profiles: { include: { users: { select: { email: true } } } },
              clinics: { select: { id: true, name: true } },
            },
            orderBy: { ordered_at: "desc" },
          })
        : Promise.resolve([]),
    ]);

    return { invoices, clinicalOrders };
  }

  async findClinicalOrderPaymentById(orderId) {
    return this.prisma.lab_orders.findFirst({
      where: { id: Number(orderId), payment_amount: { not: null } },
      include: {
        patient_profiles: { select: { id: true, account_id: true, full_name: true } },
        clinics: { select: { id: true, name: true } },
      },
    });
  }

  async findClinicalOrderPaymentByTxnRef(txnRef) {
    if (!txnRef) return null;
    return this.prisma.lab_orders.findFirst({
      where: { vnp_txn_ref: txnRef, payment_amount: { not: null } },
      include: { patient_profiles: { select: { id: true, account_id: true, full_name: true } } },
    });
  }

  async setClinicalOrderTxnRef(orderId, txnRef) {
    return this.prisma.lab_orders.update({
      where: { id: Number(orderId) },
      data: { vnp_txn_ref: txnRef, updated_at: new Date() },
    });
  }

  // Xử lý cập nhật thanh toán từ IPN (đảm bảo an toàn giao dịch và idempotent)
  async markPaidFromIpn({
    txnRef,
    amount,
    transactionNo,
    paidAt = new Date(),
    now = new Date(),
  }) {
    const normalizedTxnRef = typeof txnRef === "string" ? txnRef.trim() : "";
    if (!normalizedTxnRef) {
      return { success: false, code: "NOT_FOUND", message: "Order not found" };
    }

    return this.prisma.$transaction(async (tx) => {
      let invoice = await tx.invoices.findFirst({
        where: {
          vnp_txn_ref: normalizedTxnRef,
          invoice_type: "CLINIC_FEE",
        },
        include: {
          appointments: true,
        },
      });

      if (!invoice) {
        invoice = await tx.invoices.findFirst({
          where: {
            vnp_txn_ref: normalizedTxnRef,
            invoice_type: "MEDICINE_FEE",
          },
          include: {
            appointments: true,
          },
        });
      }

      if (!invoice) {
        const order = tx.lab_orders?.findFirst
          ? await tx.lab_orders.findFirst({
              where: { vnp_txn_ref: normalizedTxnRef, payment_amount: { not: null } },
              include: { patient_profiles: true },
            })
          : null;
        if (!order) return { success: false, code: "NOT_FOUND", message: "Order not found" };
        const expectedAmount = Math.round(Number(order.payment_amount) * 100);
        if (Number(amount) !== expectedAmount) return { success: false, code: "INVALID_AMOUNT", message: "Invalid amount" };
        if (order.payment_status === "PAID") return { success: true, code: "ALREADY_PAID", kind: "CLINICAL", order };
        if ((order.payment_expires_at && order.payment_expires_at < now) || order.status === "CANCELLED") {
          return { success: false, code: "EXPIRED", message: "Order expired or cancelled" };
        }
        const updated = await tx.lab_orders.update({
          where: { id: order.id },
          data: { payment_status: "PAID", payment_method: "VNPAY", transaction_id: transactionNo != null ? String(transactionNo) : null, payment_date: paidAt, updated_at: now },
        });
        return { success: true, code: "SUCCESS", kind: "CLINICAL", order: updated };
      }

      const expectedAmount = Math.round(Number(invoice.amount) * 100);
      if (Number(amount) !== expectedAmount) {
        return { success: false, code: "INVALID_AMOUNT", message: "Invalid amount" };
      }

      if (invoice.payment_status === "PAID") {
        return {
          success: true,
          code: "ALREADY_PAID",
          message: "Order already confirmed",
          invoice,
        };
      }

      const isExpired =
        (invoice.payment_expires_at && invoice.payment_expires_at < now) ||
        invoice.appointments?.status === "CANCELLED";

      if (isExpired) {
        return {
          success: false,
          code: "EXPIRED",
          message: "Order expired or cancelled",
        };
      }

      const updated = await tx.invoices.update({
        where: { id: invoice.id },
        data: {
          payment_status: "PAID",
          payment_method: "VNPAY",
          transaction_id: transactionNo != null ? String(transactionNo) : null,
          payment_date: paidAt,
          updated_at: now,
        },
      });

      return {
        success: true,
        code: "SUCCESS",
        kind: invoice.invoice_type === "MEDICINE_FEE" ? "MEDICINE" : "CLINIC",
        message: "Confirm Success",
        invoice: updated,
      };
    });
  }

  async markInvoicePaidCash(
    invoiceId,
    { transactionId, paidAt = new Date(), confirmPendingAppointment = false } = {},
  ) {
    return this.prisma.$transaction(async (tx) => {
      const updatedInvoice = await tx.invoices.update({
        where: { id: Number(invoiceId) },
        data: {
          payment_method: "CASH",
          payment_status: "PAID",
          transaction_id: transactionId || null,
          payment_date: paidAt,
          payment_expires_at: null,
          updated_at: paidAt,
        },
        include: clinicInvoiceInclude,
      });

      if (
        confirmPendingAppointment &&
        updatedInvoice.appointment_id &&
        updatedInvoice.appointments?.status === "PENDING"
      ) {
        await tx.appointments.updateMany({
          where: { id: updatedInvoice.appointment_id, status: "PENDING" },
          data: { status: "CONFIRMED", updated_at: paidAt },
        });
        updatedInvoice.appointments.status = "CONFIRMED";
      }

      return updatedInvoice;
    });
  }

  async markClinicalOrderPaidCash(orderId, { transactionId, paidAt = new Date() } = {}) {
    return this.prisma.lab_orders.update({
      where: { id: Number(orderId) },
      data: {
        payment_method: "CASH",
        payment_status: "PAID",
        transaction_id: transactionId || null,
        payment_date: paidAt,
        payment_expires_at: null,
        updated_at: paidAt,
      },
      include: {
        patient_profiles: { select: { id: true, account_id: true, full_name: true } },
        clinics: { select: { id: true, name: true } },
      },
    });
  }

  async markInvoiceRefunded(invoiceId, now = new Date()) {
    return this.prisma.invoices.update({
      where: { id: Number(invoiceId) },
      data: {
        payment_status: "REFUNDED",
        updated_at: now,
      },
      include: clinicInvoiceInclude,
    });
  }

  async markClinicalOrderRefunded(orderId, now = new Date()) {
    return this.prisma.lab_orders.update({
      where: { id: Number(orderId) },
      data: {
        payment_status: "REFUNDED",
        updated_at: now,
      },
      include: {
        patient_profiles: { select: { id: true, account_id: true, full_name: true } },
        clinics: { select: { id: true, name: true } },
      },
    });
  }

  // Quét và hủy các lịch hẹn chưa thanh toán quá 10 phút, hoàn trả số chỗ đã đặt
  async expireUnpaidClinicInvoices(now = new Date()) {
    const candidates = await this.prisma.invoices.findMany({
      where: {
        invoice_type: "CLINIC_FEE",
        payment_status: "UNPAID",
        payment_expires_at: { lte: now },
        appointments: { status: "PENDING" },
      },
      select: {
        id: true,
        appointment_id: true,
        appointments: {
          select: { id: true, schedule_id: true, status: true },
        },
      },
    });

    let expiredCount = 0;

    for (const candidate of candidates) {
      await this.prisma.$transaction(async (tx) => {
        const updateResult = await tx.appointments.updateMany({
          where: {
            id: candidate.appointment_id,
            status: "PENDING",
          },
          data: {
            status: "CANCELLED",
            updated_at: now,
          },
        });

        if (updateResult.count === 1) {
          const scheduleId = candidate.appointments?.schedule_id;
          if (scheduleId) {
            await tx.schedules.updateMany({
              where: {
                id: scheduleId,
                booked_patients: { gt: 0 },
              },
              data: {
                booked_patients: { decrement: 1 },
                updated_at: now,
              },
            });
          }
          expiredCount++;
        }
      });
    }

    return expiredCount;
  }

  async expireUnpaidClinicalOrders(now = new Date()) {
    const candidates = await this.prisma.lab_orders.findMany({
      where: {
        payment_status: "UNPAID",
        payment_expires_at: { lte: now },
        status: "PENDING",
        lab_schedule_id: { not: null },
      },
      select: { id: true, lab_schedule_id: true },
    });
    let expiredCount = 0;
    for (const order of candidates) {
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.lab_orders.updateMany({
          where: { id: order.id, status: "PENDING", payment_status: "UNPAID" },
          data: { status: "CANCELLED", cancelled_at: now, cancellation_reason: "Payment expired", updated_at: now },
        });
        if (result.count === 1) {
          await tx.lab_schedules.updateMany({
            where: { id: order.lab_schedule_id, booked_orders: { gt: 0 } },
            data: { booked_orders: { decrement: 1 }, updated_at: now },
          });
          expiredCount += 1;
        }
      });
    }
    return expiredCount;
  }
}

export { PaymentRepository };
export default new PaymentRepository();
