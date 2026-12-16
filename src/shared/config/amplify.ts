import { Amplify } from 'aws-amplify';
import { cognitoUserPoolsTokenProvider } from 'aws-amplify/auth/cognito';
import { ConsoleLogger, Hub } from 'aws-amplify/utils';

import { authLog, maskId } from '@/features/auth/utils/auth-logger';
import { secureTokenStorage } from '@/features/auth/utils/secure-token-storage';

const APP_SCHEME_URL = 'app-chapa-tu-venta://';
const USER_POOL_ID_PATTERN = /^[\w-]+_[0-9a-zA-Z]+$/;

const hubGlobal = globalThis as typeof globalThis & { __ctvAuthHubUnsubscribe?: () => void };

export function configureAmplify(): void {
  const userPoolId = process.env.EXPO_PUBLIC_COGNITO_USER_POOL_ID ?? '';
  const userPoolClientId = process.env.EXPO_PUBLIC_COGNITO_CLIENT_ID ?? '';
  // Amplify espera el dominio sin protocolo.
  const domain = (process.env.EXPO_PUBLIC_COGNITO_DOMAIN ?? '').replace(/^https?:\/\//, '');

  authLog.info('Configurando Amplify', {
    userPoolId: userPoolId || '(vacío)',
    userPoolClientId: maskId(userPoolClientId),
    oauthDomain: domain || '(vacío)',
    redirect: APP_SCHEME_URL,
  });

  if (!USER_POOL_ID_PATTERN.test(userPoolId)) {
    authLog.warn(
      `EXPO_PUBLIC_COGNITO_USER_POOL_ID inválido ("${userPoolId}"). ` +
        'Debe tener el formato us-east-1_XXXXXXXXX (SSM /dev/ctv/cognito/user-pool-id). ' +
        'Sin esto, todas las llamadas de auth fallan.'
    );
  }
  if (!userPoolClientId) authLog.warn('EXPO_PUBLIC_COGNITO_CLIENT_ID está vacío.');
  if (!domain) authLog.warn('EXPO_PUBLIC_COGNITO_DOMAIN está vacío: el login con Google fallará.');

  // Logs internos de Amplify en desarrollo. DEBUG imprime cada evento de Hub una vez
  // por listener; para más detalle, cambiar a 'DEBUG'.
  if (__DEV__ || process.env.EXPO_PUBLIC_ENVIRONMENT === 'development') {
    ConsoleLogger.LOG_LEVEL = 'INFO';
  }

  try {
    Amplify.configure({
      Auth: {
        Cognito: {
          userPoolId,
          userPoolClientId,
          loginWith: {
            email: true,
            oauth: {
              domain,
              scopes: ['openid', 'email', 'profile'],
              redirectSignIn: [APP_SCHEME_URL],
              redirectSignOut: [APP_SCHEME_URL],
              responseType: 'code',
            },
          },
        },
      },
    });
    cognitoUserPoolsTokenProvider.setKeyValueStorage(secureTokenStorage);
    authLog.info('Amplify configurado (tokens en SecureStore)');
  } catch (error) {
    authLog.error('Amplify.configure falló', error);
  }

  // Todos los eventos de auth de Amplify: signedIn, signedOut, tokenRefresh,
  // tokenRefresh_failure, signInWithRedirect, signInWithRedirect_failure, etc.
  // Un solo listener aunque el módulo se vuelva a ejecutar (Fast Refresh):
  // antes cada recarga sumaba uno y cada evento se imprimía varias veces.
  hubGlobal.__ctvAuthHubUnsubscribe?.();
  hubGlobal.__ctvAuthHubUnsubscribe = Hub.listen('auth', ({ payload }) => {
    const { event } = payload;
    const data = 'data' in payload ? payload.data : undefined;
    if (event.endsWith('_failure')) {
      authLog.error(`Hub: ${event}`, (data as { error?: unknown } | undefined)?.error ?? data);
    } else {
      authLog.info(`Hub: ${event}`);
    }
  });
}
