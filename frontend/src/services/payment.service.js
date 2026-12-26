import axiosClient from "../api/axios.js";

export const paymentService = {
  // Tạo link thanh toán VNPAY
  async createPaymentUrl(invoiceId) {
    const res = await axiosClient.post(`/payments/vnpay/${invoiceId}/create`);
    return res.data?.data;
  },

  // Danh sách giao dịch thanh toán (Admin)
  async getTransactions(params = {}) {
    const res = await axiosClient.get("/payments", { params });
    return res.data;
  },

  // Xuất CSV đối soát giao dịch thanh toán (Admin)
  async exportTransactionsCsv(params = {}) {
    const res = await axiosClient.get("/payments/export", {
      params,
      responseType: "blob",
    });
    return res.data;
  },

  // Tạo link thanh toán đơn thuốc VNPAY
  async createMedicinePaymentUrl(prescriptionId) {
    const res = await axiosClient.post(`/payments/medicine/${prescriptionId}/create`);
    return res.data?.data;
  },

  // Chọn thanh toán đơn thuốc tại quầy (CASH)
  async selectMedicineCashPayment(prescriptionId) {
    const res = await axiosClient.post(`/payments/medicine/${prescriptionId}/cash`);
    return res.data?.data;
  },

  // Lấy trạng thái thanh toán đơn thuốc
  async getMedicineStatus(prescriptionId) {
    const res = await axiosClient.get(`/payments/medicine/${prescriptionId}/status`);
    return res.data?.data;
  },

  // Chủ động đồng bộ trạng thái từ VNPAY (querydr)
  async queryTransaction(source, id) {
    const res = await axiosClient.post(`/payments/query/${String(source).toLowerCase()}/${id}`);
    return res.data?.data;
  },

  // Xác nhận đã thu tiền mặt tại quầy (STAFF / Admin)
  async confirmCashPayment(source, id) {
    const res = await axiosClient.post(
      `/payments/cash/${String(source).toLowerCase()}/${id}/confirm`,
    );
    return res.data?.data;
  },

  // Hoàn tiền giao dịch (Admin)
  async refundTransaction(source, id, payload) {
    const res = await axiosClient.post(
      `/payments/refund/${String(source).toLowerCase()}/${id}`,
      payload,
    );
    return res.data?.data;
  },

  // Lấy trạng thái thanh toán hóa đơn
  async getStatus(invoiceId) {
    const res = await axiosClient.get(`/payments/${invoiceId}/status`);
    return res.data?.data;
  },

  async createClinicalPaymentUrl(orderId) {
    const res = await axiosClient.post(`/payments/clinical/${orderId}/create`);
    return res.data?.data;
  },

  async getClinicalStatus(orderId) {
    const res = await axiosClient.get(`/payments/clinical/${orderId}/status`);
    return res.data?.data;
  },
};

export default paymentService;
