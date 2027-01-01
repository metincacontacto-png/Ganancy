// Servicio de datos financieros y archivos respaldado por Cloudflare D1 + R2.
import { apiFetch, apiUpload, dataUrlToBlob } from "./apiClient";

export const fetchAllUserData = async () => {
  return apiFetch("/api/data", { method: "GET", timeoutMs: 12000 });
};

export const clearAllUserData = async () => {
  return apiFetch("/api/data/clear", { method: "POST" });
};

export const initializeDefaultUserData = async () => {
  return apiFetch("/api/data/seed-demo", { method: "POST" });
};

// --- Landing Config ---
export const fetchLandingConfigApi = async () => {
  const res = await apiFetch("/api/landing-config", { method: "GET", timeoutMs: 8000 });
  return res?.data || null;
};

export const saveLandingConfigApi = async (data) => {
  return apiFetch("/api/landing-config", { method: "PUT", body: { data } });
};

// --- Profile ---
export const updateUserProfileApi = async (payload) => {
  return apiFetch("/api/profile", { method: "PATCH", body: payload });
};

// --- Activos ---
export const createAssetApi = async (payload) => {
  const res = await apiFetch("/api/activos", { method: "POST", body: payload });
  return res.item;
};
export const updateAssetApi = async (payload) =>
  apiFetch("/api/activos", { method: "PATCH", body: payload });
export const deleteAssetApi = async (id) =>
  apiFetch(`/api/activos?id=${encodeURIComponent(id)}`, { method: "DELETE" });
export const deleteAssetCategoryApi = async (categoryId) =>
  apiFetch(`/api/activos?category_id=${encodeURIComponent(categoryId)}`, { method: "DELETE" });

// --- Deudas ---
export const createDebtApi = async (payload) =>
  apiFetch("/api/deudas", { method: "POST", body: payload });
export const updateDebtApi = async (payload) =>
  apiFetch("/api/deudas", { method: "PATCH", body: payload });
export const deleteDebtApi = async (id) =>
  apiFetch(`/api/deudas?id=${encodeURIComponent(id)}`, { method: "DELETE" });

// --- Ingresos / Egresos Fijos y Variables ---
export const createFixedItemApi = async (payload) => {
  const res = await apiFetch("/api/fijos", { method: "POST", body: payload });
  return res.item;
};
export const updateFixedItemApi = async (payload) =>
  apiFetch("/api/fijos", { method: "PATCH", body: payload });
export const deleteFixedItemApi = async (id) =>
  apiFetch(`/api/fijos?id=${encodeURIComponent(id)}`, { method: "DELETE" });

// --- Flujos Históricos ---
export const createFlowApi = async (payload) => {
  const res = await apiFetch("/api/flujos", { method: "POST", body: payload });
  return res.flow;
};
export const updateFlowApi = async (payload) =>
  apiFetch("/api/flujos", { method: "PATCH", body: payload });
export const deleteFlowByMonthApi = async (month) =>
  apiFetch(`/api/flujos?month=${encodeURIComponent(month)}`, { method: "DELETE" });

// --- Detalles Mensuales ---
export const createDetailApi = async (payload) => {
  const res = await apiFetch("/api/detalles", { method: "POST", body: payload });
  return res.item;
};
export const createDetailsBatchApi = async (items) => {
  const res = await apiFetch("/api/detalles", { method: "POST", body: { items } });
  return res.items || [];
};
export const updateDetailApi = async (payload) =>
  apiFetch("/api/detalles", { method: "PATCH", body: payload });
export const deleteDetailApi = async (id) =>
  apiFetch(`/api/detalles?id=${encodeURIComponent(id)}`, { method: "DELETE" });
export const deleteDetailsByMonthApi = async (month, type = null) => {
  const qs = type
    ? `month=${encodeURIComponent(month)}&type=${encodeURIComponent(type)}`
    : `month=${encodeURIComponent(month)}`;
  return apiFetch(`/api/detalles?${qs}`, { method: "DELETE" });
};

// --- R2 File Upload (Boletas y Avatares) ---
export const uploadFileToR2 = async (fileOrDataUrl, kind = "receipt", filename = "archivo.jpg") => {
  const formData = new FormData();
  if (typeof fileOrDataUrl === "string" && fileOrDataUrl.startsWith("data:")) {
    const blob = dataUrlToBlob(fileOrDataUrl);
    formData.append("file", blob, filename);
  } else {
    formData.append("file", fileOrDataUrl, fileOrDataUrl?.name || filename);
  }
  formData.append("kind", kind);
  return apiUpload("/api/files/upload", formData);
};
