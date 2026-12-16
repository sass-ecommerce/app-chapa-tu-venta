import { isExpectedAuthError } from './auth-errors';

// Logger del flujo de auth (Amplify/Cognito). Nunca imprime tokens ni contraseñas:
// solo pasos, resultados y el detalle de los errores.

const VERBOSE = __DEV__ || process.env.EXPO_PUBLIC_ENVIRONMENT === 'development';
const PREFIX = '[Auth]';

type ErrorDetail = {
  name?: string;
  message?: string;
  recoverySuggestion?: string;
  underlyingError?: { name?: string; message?: string };
  httpStatusCode?: number;
  requestId?: string;
};

/** Extrae lo útil de un AuthError/AmplifyError (o cualquier error) para el log. */
export function describeError(error: unknown): ErrorDetail | string {
  if (!(error instanceof Error)) return String(error);
  const e = error as Error & {
    recoverySuggestion?: string;
    underlyingError?: unknown;
    metadata?: { httpStatusCode?: number; requestId?: string };
  };
  const underlying = e.underlyingError instanceof Error ? e.underlyingError : undefined;
  return {
    name: e.name,
    message: e.message,
    recoverySuggestion: e.recoverySuggestion,
    underlyingError: underlying
      ? { name: underlying.name, message: underlying.message }
      : undefined,
    httpStatusCode: e.metadata?.httpStatusCode,
    requestId: e.metadata?.requestId,
  };
}

/** g***@dominio.com: suficiente para reconocer la cuenta en los logs. */
export function maskEmail(email: string | undefined): string {
  if (!email) return '(vacío)';
  const [user, domain] = email.split('@');
  return `${user.slice(0, 1)}***@${domain ?? '?'}`;
}

/** abcd…wxyz: para IDs que no son secretos pero no hace falta mostrar completos. */
export function maskId(value: string | undefined): string {
  if (!value) return '(vacío)';
  return value.length <= 8 ? value : `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export const authLog = {
  info(step: string, data?: unknown) {
    if (VERBOSE) console.log(`${PREFIX} ${step}`, data ?? '');
  },
  warn(step: string, data?: unknown) {
    console.warn(`${PREFIX} ⚠️ ${step}`, data ?? '');
  },
  error(step: string, error: unknown) {
    // Errores esperados de Cognito (usuario no existe, contraseña incorrecta, código
    // inválido...): solo a la consola. console.error abre el LogBox rojo en desarrollo
    // y tapa el diálogo que ve el usuario; se reserva para fallas inesperadas.
    if (isExpectedAuthError(error)) {
      console.log(`${PREFIX} ❌ ${step}`, describeError(error));
      return;
    }
    console.error(`${PREFIX} ❌ ${step}`, describeError(error));
  },
};

/**
 * Envuelve una llamada a Amplify con logs de inicio, éxito (con duración) y error.
 * Relanza el error para que la UI lo maneje igual que antes.
 */
export async function traced<T>(step: string, fn: () => Promise<T>, data?: unknown): Promise<T> {
  const start = Date.now();
  authLog.info(`→ ${step}`, data);
  try {
    const result = await fn();
    authLog.info(`✓ ${step} (${Date.now() - start} ms)`);
    return result;
  } catch (error) {
    authLog.error(`${step} falló (${Date.now() - start} ms)`, error);
    throw error;
  }
}
