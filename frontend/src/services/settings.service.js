import axiosClient from "../api/axios.js";

export const settingsService = {
  async getSettings() {
    const res = await axiosClient.get("/settings");
    return res.data?.data;
  },

  async updateSettings(payload) {
    const res = await axiosClient.put("/settings", payload);
    return res.data?.data;
  },
};

export default settingsService;
