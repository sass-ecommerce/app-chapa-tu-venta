import {
  confirmResetPassword,
  confirmSignUp,
  resendSignUpCode,
  resetPassword,
  signIn,
  signOut,
  signUp,
} from 'aws-amplify/auth';

import { apiClient, TENANTS_API, USERS_API } from '@/shared/config/api';
import type { ApiResponse } from '@/src/shared/interfaces/api-response';
import type { LoginPayload, MeResponse, RegisterPayload, UpdateProfilePayload } from '../types';
import { authLog, maskEmail, traced } from '../utils/auth-logger';
import { hasSession } from '../utils/session';
import { authStorage } from '../utils/storage';

export async function registerUser(
  data: RegisterPayload
): Promise<{ userSub: string | undefined }> {
  const { userId, nextStep } = await traced(
    'signUp',
    () =>
      signUp({
        username: data.email,
        password: data.password,
        options: {
          userAttributes: {
            email: data.email,
            given_name: data.firstName,
            family_name: data.lastName,
            name: `${data.firstName} ${data.lastName}`,
          },
        },
      }),
    { email: maskEmail(data.email) }
  );
  authLog.info('signUp nextStep', { signUpStep: nextStep.signUpStep, userId });
  return { userSub: userId };
}

export async function confirmRegistration(email: string, code: string): Promise<void> {
  const { nextStep } = await traced(
    'confirmSignUp',
    () => confirmSignUp({ username: email, confirmationCode: code }),
    { email: maskEmail(email) }
  );
  authLog.info('confirmSignUp nextStep', { signUpStep: nextStep.signUpStep });
}

export async function resendCode(email: string): Promise<void> {
  await traced('resendSignUpCode', () => resendSignUpCode({ username: email }), {
    email: maskEmail(email),
  });
}

// signIn lanza UserAlreadyAuthenticatedException si ya hay sesión.
export async function loginUser(data: LoginPayload): Promise<{ signInStep: string }> {
  // Solo si quedó una sesión previa (signOut con una sesión de Google abre el navegador).
  if (await hasSession()) {
    authLog.info('Hay una sesión previa: se cierra antes del login');
    await signOut().catch((error) => authLog.warn('signOut previo al login falló', error));
  }
  const { isSignedIn, nextStep } = await traced(
    'signIn',
    () => signIn({ username: data.email, password: data.password }),
    { email: maskEmail(data.email) }
  );
  authLog.info('signIn nextStep', { isSignedIn, signInStep: nextStep.signInStep });
  return { signInStep: nextStep.signInStep };
}

export { getAccessToken, hasSession, refreshSession } from '../utils/session';

export async function getMe(): Promise<MeResponse> {
  const { data: result } = await apiClient.get<ApiResponse<MeResponse>>('/users/me', USERS_API);
  return result.data;
}

export async function updateMe(data: UpdateProfilePayload): Promise<MeResponse> {
  const { data: result } = await apiClient.patch<ApiResponse<MeResponse>>(
    '/users/me',
    data,
    USERS_API
  );
  return result.data;
}

export async function logoutUser(): Promise<void> {
  try {
    await traced('signOut (global)', () => signOut({ global: true }));
  } catch {
    authLog.warn('signOut global falló; se cierra solo la sesión local');
    await signOut().catch((error) => authLog.error('signOut local falló', error));
  } finally {
    await Promise.allSettled([
      authStorage.clearUser(),
      authStorage.clearTenantId(),
      authStorage.clearTenantDomain(),
    ]);
  }
}

export async function forgotPasswordRequest(email: string): Promise<void> {
  const { nextStep } = await traced('resetPassword', () => resetPassword({ username: email }), {
    email: maskEmail(email),
  });
  authLog.info('resetPassword nextStep', { resetPasswordStep: nextStep.resetPasswordStep });
}

export async function resetPasswordRequest(
  email: string,
  code: string,
  newPassword: string
): Promise<void> {
  await traced(
    'confirmResetPassword',
    () => confirmResetPassword({ username: email, confirmationCode: code, newPassword }),
    { email: maskEmail(email) }
  );
}

export interface Tenant {
  id: string;
  name: string;
  domain: string;
  createdAt: string;
}

export interface OnboardingStatus {
  createTenant: {
    completed: boolean;
    tenant: Tenant | null;
  };
}

export async function getOnboardingStatus(): Promise<OnboardingStatus> {
  const { data: result } = await apiClient.get<ApiResponse<OnboardingStatus>>(
    '/tenants/onboarding',
    TENANTS_API
  );
  return result.data;
}
