import axios from "axios";
import ServerURL from "./data/config";
import { clearSession, getSessionToken } from "./idleSession";

const apiClient = axios.create({
  baseURL: ServerURL,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = getSessionToken();
  if (config.portfolioSession && config.portfolioSession !== token) {
    throw new Error("Your session changed. Sign in again before saving.");
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(response => response, error => {
  const current = localStorage.getItem("token");
  if (error.response?.status === 401 && current && error.config?.headers?.Authorization === `Bearer ${current}`) clearSession();
  return Promise.reject(error);
});

export const companiesApi = {
  list: async () => {
    const response = await apiClient.get("/stocks/companies/");
    return response.data;
  },
  update: async (id, payload) => {
    const response = await apiClient.put(`/stocks/companies/${id}/`, payload);
    return response.data;
  },
  remove: async (id) => {
    await apiClient.delete(`/stocks/companies/${id}/`);
  },
};

export default apiClient;
