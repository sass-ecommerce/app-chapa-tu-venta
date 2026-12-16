import * as React from 'react';
import { BackHandler } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';

import { logoutUser } from '@/features/auth/api';
import { AuthLoadingView } from '@/features/auth/components/auth-loading-overlay';
import { authLog } from '@/features/auth/utils/auth-logger';

// Un solo cierre de sesión aunque la pantalla se monte dos veces (StrictMode,
// Fast Refresh).
let inFlight: Promise<void> | null = null;

async function signOutAndGoToSignIn(queryClient: QueryClient): Promise<void> {
  try {
    // Con una sesión de Google, Amplify abre la página de logout de Cognito y
    // al terminar el sistema vuelve a esta pantalla (no a la app): el deep link
    // app-chapa-tu-venta:// lo ignora +native-intent.
    await logoutUser();
  } catch (error) {
    // logoutUser ya limpia lo local aunque falle la llamada a Cognito.
    authLog.warn('SignOut: logoutUser falló; se continúa al login', error);
  }
  // Toda la caché: los datos de esta cuenta no deben verse con la siguiente.
  queryClient.clear();
  authLog.info('SignOut: sesión cerrada → sign-in');
  router.replace('/(auth)/sign-in');
}

/**
 * Pantalla de "Cerrando sesión". Se llega con router.replace('/sign-out'):
 * saca al usuario de las pantallas con datos (así nada vuelve a pedir
 * /users/me sin token) y es donde aterriza al volver de la página de logout.
 */
export default function SignOutScreen() {
  const queryClient = useQueryClient();

  React.useEffect(() => {
    // No se puede volver atrás a mitad del cierre de sesión.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    if (!inFlight) {
      inFlight = signOutAndGoToSignIn(queryClient).finally(() => {
        inFlight = null;
      });
    }
    return () => sub.remove();
  }, [queryClient]);

  return (
    <AuthLoadingView
      title="Cerrando sesión"
      message="Estamos cerrando tu sesión de forma segura..."
    />
  );
}
