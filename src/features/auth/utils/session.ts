import { fetchAuthSession } from 'aws-amplify/auth';

import { authLog, maskId } from './auth-logger';

type AuthSession = Awaited<ReturnType<typeof fetchAuthSession>>;

// Resumen de la sesión para el log: nunca el token, solo sus claims relevantes.
function summarize(session: AuthSession) {
  const access = session.tokens?.accessToken?.payload;
  if (!access) return { tokens: false };
  const exp = typeof access.exp === 'number' ? access.exp * 1000 : undefined;
  return {
    tokens: true,
    sub: maskId(access.sub as string | undefined),
    tenantId: access.tenantId ?? '(sin tenant)',
    expiraEn: exp ? `${Math.round((exp - Date.now()) / 1000)} s` : '?',
  };
}

// Vive aparte de api/ para que el interceptor de axios pueda usarlo sin ciclos.
export async function getAccessToken(): Promise<string | null> {
  try {
    const session = await fetchAuthSession();
    const token = session.tokens?.accessToken?.toString() ?? null;
    if (!token) authLog.info('getAccessToken: sin sesión');
    return token;
  } catch (error) {
    authLog.error('getAccessToken: fetchAuthSession falló', error);
    throw error;
  }
}

export async function hasSession(): Promise<boolean> {
  try {
    const session = await fetchAuthSession();
    const summary = summarize(session);
    authLog.info('hasSession', summary);
    return summary.tokens;
  } catch (error) {
    authLog.error('hasSession: fetchAuthSession falló', error);
    return false;
  }
}

export async function refreshSession(): Promise<void> {
  authLog.info('→ refreshSession (forceRefresh)');
  try {
    const session = await fetchAuthSession({ forceRefresh: true });
    authLog.info('✓ refreshSession', summarize(session));
  } catch (error) {
    authLog.error('refreshSession falló', error);
    throw error;
  }
}
