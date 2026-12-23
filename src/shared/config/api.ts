import axios, { type InternalAxiosRequestConfig } from 'axios';
import { router } from 'expo-router';
import { signOut } from 'aws-amplify/auth';
import { authStorage } from '@/features/auth/utils/storage';
import { getAccessToken, refreshSession } from '@/features/auth/utils/session';
import { useNetworkLogStore } from '@/shared/utils/network-log-store';

export const API_CONFIG = {
  baseUrl: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001/api',
};

// APIs serverless con el mismo contrato que Nest. Sin la variable se usa Nest.
// users: lambda-users-v1 (output api_users_base_url).
// tenants: lambda-tenants-v1 (output api_tenants_base_url, con authorizer).
// products: lambda-products-v1 (output api_products_base_url).
// collections: lambda-collections-v1 (output api_collections_base_url).
export const USERS_API = { baseURL: process.env.EXPO_PUBLIC_USERS_API_URL || API_CONFIG.baseUrl };
export const TENANTS_API = {
  baseURL: process.env.EXPO_PUBLIC_TENANTS_API_URL || API_CONFIG.baseUrl,
};
export const PRODUCTS_API = {
  baseURL: process.env.EXPO_PUBLIC_PRODUCTS_API_URL || API_CONFIG.baseUrl,
};
export const COLLECTIONS_API = {
  baseURL: process.env.EXPO_PUBLIC_COLLECTIONS_API_URL || API_CONFIG.baseUrl,
};

const isDevelopment = process.env.EXPO_PUBLIC_ENVIRONMENT === 'development';

export const apiClient = axios.create({
  baseURL: API_CONFIG.baseUrl,
  headers: { 'Content-Type': 'application/json' },
});

type TrackedRequestConfig = InternalAxiosRequestConfig & {
  _logId?: string;
  _startTime?: number;
  /** La petición salió sin token porque no había sesión. */
  _anonymous?: boolean;
};

// ─── Request interceptor ─────────────────────────────────────────────────────
// Inyecta el access token en cada petición saliente (Amplify lo refresca si expiró).

apiClient.interceptors.request.use(async (config: TrackedRequestConfig) => {
  const token = await getAccessToken().catch(() => null);
  config._anonymous = !token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    console.log(`[API] ➡️  ${config.method?.toUpperCase()} ${config.url}`);
  } else {
    console.warn(`[API] ⚠️  ${config.method?.toUpperCase()} ${config.url} — sin access token`);
  }

  if (isDevelopment) {
    config._logId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    config._startTime = Date.now();
    useNetworkLogStore.getState().startLog({
      id: config._logId,
      method: config.method?.toUpperCase() ?? 'GET',
      url: `${config.baseURL ?? ''}${config.url ?? ''}`,
      path: config.url ?? '',
      timestamp: config._startTime,
      requestHeaders: config.headers,
      requestData: config.data,
    });
  }

  return config;
});

// ─── Response interceptor ────────────────────────────────────────────────────
//
// Regla 1 — 401: un solo reintento tras refrescar la sesión con Amplify. Si el
//           refresh falla, cierra la sesión y redirige al login.
//
// Regla 2 — Otros errores (4xx, 5xx, red): los deja pasar sin intervenir para
//           que el catch de cada mutation/query los maneje según su contexto.

const clearSessionAndRedirect = async () => {
  console.log('[API] 🔒 Sesión cerrada — redirigiendo a sign-in');
  await signOut().catch(() => undefined);
  await Promise.allSettled([
    authStorage.clearUser(),
    authStorage.clearTenantId(),
    authStorage.clearTenantDomain(),
  ]);
  router.replace('/(auth)/sign-in');
};

apiClient.interceptors.response.use(
  (response) => {
    console.log(`[API] ✅ ${response.status} ${response.config.url}`);

    const config = response.config as TrackedRequestConfig;
    if (isDevelopment && config._logId) {
      useNetworkLogStore.getState().resolveLog(config._logId, {
        state: 'success',
        status: response.status,
        statusText: response.statusText,
        duration: config._startTime ? Date.now() - config._startTime : undefined,
        responseData: response.data,
      });
    }

    return response;
  },
  async (error) => {
    const originalRequest = error.config as TrackedRequestConfig & { _retry?: boolean };
    const status = error.response?.status;
    const url = originalRequest?.url ?? 'unknown';

    if (isDevelopment && originalRequest?._logId) {
      useNetworkLogStore.getState().resolveLog(originalRequest._logId, {
        state: 'error',
        status,
        statusText: error.response?.statusText,
        duration: originalRequest._startTime ? Date.now() - originalRequest._startTime : undefined,
        responseData: error.response?.data,
        error: error.message,
      });
    }

    // ── Regla 2: cualquier error que no sea 401 (o sin config) pasa directo ──
    // console.warn y no console.error: en desarrollo console.error abre LogBox
    // por cada error HTTP que la pantalla ya maneja.
    if (!originalRequest || status !== 401 || originalRequest._retry) {
      console.warn(
        `[API] ❌ ${status ?? 'SIN_RESPUESTA'} ${url} — propagando error al caller`,
        error.response?.data ?? error.message ?? error
      );
      return Promise.reject(error);
    }

    // ── 401 sin sesión: no hay nada que refrescar ni que cerrar ──
    // Pasa justo después del logout: una pantalla que sigue montada vuelve a
    // pedir datos (p. ej. /users/me al recuperar el foco) y sale sin token.
    if (originalRequest._anonymous) {
      console.log(`[API] 401 en ${url} sin sesión activa — no se intenta refresh`);
      return Promise.reject(error);
    }

    console.log(`[API] 🔑 401 en ${url} — refrescando sesión`);
    originalRequest._retry = true;

    try {
      await refreshSession();
      const token = await getAccessToken();
      if (!token) throw new Error('Sin access token tras el refresh');
      originalRequest.headers.Authorization = `Bearer ${token}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      console.warn('[API] 🚨 Refresh falló — cerrando sesión', refreshError);
      await clearSessionAndRedirect();
      return Promise.reject(refreshError);
    }
  }
);
