import axios from "axios";

const api = axios.create({
  baseURL: "/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    const headers = (config.headers ?? {}) as any;
    const value = `Bearer ${token}`;
    // Axios v1 may use AxiosHeaders; support both shapes.
    if (typeof headers.set === "function") {
      headers.set("Authorization", value);
    } else {
      headers.Authorization = value;
    }
    config.headers = headers;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const isAuthEndpoint = typeof error.config?.url === "string" && error.config.url.includes("/auth/");
    const skipAuthRedirect = Boolean((error.config as any)?.skipAuthRedirect);

    if ((status === 401 || status === 403) && skipAuthRedirect && (import.meta as any)?.env?.DEV) {
      const headers = (error.config as any)?.headers;
      const authValue =
        typeof headers?.get === "function"
          ? headers.get("Authorization")
          : headers?.Authorization ?? headers?.authorization;
      console.warn("API auth rejected", {
        url: error.config?.url,
        status,
        hasAuthorizationHeader: Boolean(authValue),
      });
    }

    // Only auto-logout on 401 (unauthenticated). A 403 can also be caused by CORS/config issues and shouldn't wipe auth.
    if (status === 401 && !isAuthEndpoint && !skipAuthRedirect) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
