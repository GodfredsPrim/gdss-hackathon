import axios from "axios";

const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({ baseURL: BASE });

export const extractSingle = (file) => {
  const form = new FormData();
  form.append("file", file);
  return api.post("/api/extract", form);
};

export const extractMulti = (files) => {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  return api.post("/api/extract-multi", form);
};

export const getProducts = () => api.get("/api/products");
export const createProduct = (data) => api.post("/api/products", data);
export const updateProduct = (id, data) => api.put(`/api/products/${id}`, data);
export const deleteProduct = (id) => api.delete(`/api/products/${id}`);
export const checkDuplicate = (data) => api.post("/api/check-duplicate", data);

export const exportCatalog = (format) =>
  api.get(`/api/export?format=${format}`, { responseType: "blob" });

export const startBatch = (imagesFolder) =>
  api.post(`/api/batch`, null, { params: imagesFolder ? { images_folder: imagesFolder } : {} });

export const getBatchStatus = () => api.get("/api/batch/status");

export const exportBatch = (format) =>
  api.get(`/api/batch/export?format=${format}`, { responseType: "blob" });

export const getMetrics = () => api.get("/api/metrics");
export const getScore = () => api.get("/api/score");
export const chatWithAI = (data) => api.post("/api/chat", data);

export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
