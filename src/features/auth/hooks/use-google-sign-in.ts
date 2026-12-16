import { fetchAuthSession, signInWithRedirect } from 'aws-amplify/auth';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import * as React from 'react';

import { getOnboardingStatus } from '../api';
import { syncCurrentUser } from '../queries';
import { routeAfterLogin } from '../utils/navigation';
import { authLog, maskEmail, traced } from '../utils/auth-logger';
import { hasSession } from '../utils/session';
import { authStorage } from '../utils/storage';

// Un solo login con Google a la vez en toda la app. El hook está montado en
// varias pantallas (sign-in, sign-up) y cada instancia completaba el login por
// su cuenta, lo que duplicaba llamadas y navegaciones.
let inFlight: Promise<void> | null = null;

/** El usuario cerró el navegador sin terminar: no es un error que mostrar. */
function isCancellation(error: unknown): boolean {
  const e = error as { name?: string; message?: string } | null;
  return e?.name === 'OAuthSignInException' && e.message === 'canceled';
}

/**
 * Completa el login con la sesión que Amplify ya guardó. Los datos del usuario
 * salen de los claims del ID token: fetchUserAttributes (GetUser) exige el
 * scope aws.cognito.signin.user.admin, que el login con Google no pide.
 */
async function completeSignIn(queryClient: QueryClient): Promise<void> {
  authLog.info('Google: completando el login');
  const { tokens } = await traced('Google: fetchAuthSession', () => fetchAuthSession());
  const claims = tokens?.idToken?.payload;
  if (!claims) throw new Error('Sesión sin ID token después del login con Google');

  const email = typeof claims.email === 'string' ? claims.email : '';
  const firstName = typeof claims.given_name === 'string' ? claims.given_name : '';
  const lastName = typeof claims.family_name === 'string' ? claims.family_name : '';
  authLog.info('Google: datos del ID token', {
    email: maskEmail(email),
    given_name: firstName ? 'sí' : 'no',
    family_name: lastName ? 'sí' : 'no',
  });

  await authStorage.saveUser({ userSlug: email.split('@')[0], email, firstName, lastName });
  await syncCurrentUser(queryClient);

  const onboarding = await traced('Google: getOnboardingStatus', () => getOnboardingStatus());
  authLog.info('Google: onboarding', { tiendaCreada: onboarding.createTenant.completed });
  await routeAfterLogin(onboarding);
  authLog.info('Google: login completo, navegando');
}

async function runGoogleSignIn(queryClient: QueryClient): Promise<void> {
  // Si ya hay sesión (p. ej. un intento anterior guardó los tokens pero falló
  // después), se reutiliza. No se llama a signOut(): con una sesión de Google
  // abre el navegador en el logout de Cognito (la "página en blanco").
  if (await hasSession()) {
    authLog.info('Google: ya hay una sesión activa, se reutiliza');
  } else {
    // preferPrivateSession evita que iOS reutilice las cookies de la sesión
    // anterior (Cognito Hosted UI / Google) entre intentos de login: sin esto,
    // luego de un logout Google no vuelve a mostrar el selector de cuenta
    // porque ASWebAuthenticationSession comparte el cookie store con Safari.
    await traced('Google: signInWithRedirect', () =>
      signInWithRedirect({ provider: 'Google', options: { preferPrivateSession: true } })
    );
  }
  await completeSignIn(queryClient);
}

export function useGoogleSignIn() {
  const queryClient = useQueryClient();
  const [error, setError] = React.useState(false);
  const [isPending, setIsPending] = React.useState(false);

  const promptGoogleSignIn = React.useCallback(async () => {
    authLog.info('Google: botón presionado');
    if (inFlight) {
      authLog.info('Google: ya hay un login en curso, se ignora');
      return;
    }
    setError(false);
    setIsPending(true);
    inFlight = runGoogleSignIn(queryClient);
    try {
      await inFlight;
    } catch (err) {
      if (isCancellation(err)) {
        authLog.info('Google: el usuario canceló el login');
      } else {
        authLog.error('Google: el login falló', err);
        setError(true);
      }
    } finally {
      inFlight = null;
      setIsPending(false);
    }
  }, [queryClient]);

  return {
    promptAsync: promptGoogleSignIn,
    isLoading: isPending,
    error,
    clearError: () => setError(false),
  };
}
