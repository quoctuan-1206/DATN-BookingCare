import prisma from "../config/prisma.js";

const clinicInvoiceInclude = {
  appointments: {
    include: {
      patient_profiles: {
        select: { id: true, account_id: true, full_name: true },
      },
      schedules: {
        select: { id: true, work_date: true, start_time: true, end_time: true },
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

  // Lấy hóa đơn phí khám theo mã giao dịch vnp_txn_ref
  async findClinicInvoiceByTxnRef(txnRef) {
    if (!txnRef) return null;
    return this.prisma.invoices.findFirst({
      where: {
        vnp_txn_ref: txnRef,
        invoice_type: "CLINIC_FEE",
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

  // Danh sách nguồn giao dịch cho Admin: hóa đơn phí khám + đơn cận lâm sàng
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
            { appointments: { booking_code: { contains: term } } },
            { appointments: { patient_profiles: { full_name: { contains: term } } } },
            { appointments: { patient_profiles: { phone: { contains: term } } } },
            { appointments: { patient_profiles: { users: { email: { contains: term } } } } },
          ],
        }
      : {};

    const clinicalSearch = term
      ? {
          OR: [
            { booking_code: { contains: term } },
            { patient_profiles: { full_name: { contains: term } } },
            { patient_profiles: { phone: { contains: term } } },
            { patient_profiles: { users: { email: { contains: term } } } },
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
      const invoice = await tx.invoices.findFirst({
        where: {
          vnp_txn_ref: normalizedTxnRef,
          invoice_type: "CLINIC_FEE",
        },
        include: {
          appointments: true,
        },
      });

      if (!invoice) {
        const order = await tx.lab_orders.findFirst({
          where: { vnp_txn_ref: normalizedTxnRef, payment_amount: { not: null } },
          include: { patient_profiles: true },
        });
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
        message: "Confirm Success",
        invoice: updated,
      };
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
