import axios from "axios";

const api = axios.create({
  baseURL: "http://127.0.0.1:8001",
});

// Attach the current session's access token.
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("clario_access_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Let the browser set the multipart boundary for image uploads.
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  } else {
    config.headers["Content-Type"] = "application/json";
  }

  return config;
});

export default api;