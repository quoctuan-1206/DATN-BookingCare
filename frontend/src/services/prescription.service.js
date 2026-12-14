import axiosClient from "../api/axios.js";

export const PRESCRIPTION_STATUS_LABEL = {
  DRAFT: "Đang soạn",
  ISSUED: "Đã phát hành",
  VOIDED: "Đã hủy",
};

export function mapPrescription(prescription) {
  if (!prescription) return null;
  return {
    ...prescription,
    status: prescription.status || "DRAFT",
    status_label:
      prescription.status_label ||
      PRESCRIPTION_STATUS_LABEL[prescription.status] ||
      prescription.status,
    version_number: prescription.version_number || 1,
    items: Array.isArray(prescription.items) ? prescription.items : [],
    total_amount: Number(prescription.total_amount || 0),
  };
}

export const prescriptionService = {
  getById: async (id) => {
    const res = await axiosClient.get(`/prescriptions/${id}`);
    return mapPrescription(res.data?.data);
  },

  getByMedicalRecordId: async (medicalRecordId) => {
    const res = await axiosClient.get(
      `/prescriptions/by-medical-record/${medicalRecordId}`,
    );
    return mapPrescription(res.data?.data);
  },

  getVersions: async (id) => {
    const res = await axiosClient.get(`/prescriptions/${id}/versions`);
    const payload = res.data?.data;
    return Array.isArray(payload) ? payload.map(mapPrescription) : [];
  },

  create: async (payload) => {
    const res = await axiosClient.post("/prescriptions", payload);
    return mapPrescription(res.data?.data);
  },

  update: async (id, payload) => {
    const res = await axiosClient.put(`/prescriptions/${id}`, payload);
    return mapPrescription(res.data?.data);
  },

  issue: async (id) => {
    const res = await axiosClient.post(`/prescriptions/${id}/issue`);
    return mapPrescription(res.data?.data);
  },

  voidPrescription: async (id, reason) => {
    const res = await axiosClient.post(`/prescriptions/${id}/void`, { reason });
    return mapPrescription(res.data?.data);
  },

  createVersion: async (id, payload = {}) => {
    const res = await axiosClient.post(`/prescriptions/${id}/versions`, payload);
    return mapPrescription(res.data?.data);
  },

  reissue: async (id, reason) => {
    const res = await axiosClient.post(`/prescriptions/${id}/reissue`, { reason });
    const payload = res.data?.data || {};
    return {
      voided: mapPrescription(payload.voided),
      replacement: mapPrescription(payload.replacement),
    };
  },
};

export default prescriptionService;
