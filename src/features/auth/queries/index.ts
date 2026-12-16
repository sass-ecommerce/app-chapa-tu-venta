import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';

import { authLog } from '../utils/auth-logger';
import { authStorage } from '../utils/storage';

import {
  registerUser,
  confirmRegistration,
  resendCode,
  loginUser,
  logoutUser,
  forgotPasswordRequest,
  resetPasswordRequest,
  getOnboardingStatus,
  getMe,
  updateMe,
} from '../api';
import type {
  RegisterPayload,
  LoginPayload,
  MeResponse,
  UpdateProfilePayload,
  User,
} from '../types';

export const authKeys = {
  me: ['auth', 'me'] as const,
};

function toUser(me: MeResponse): User {
  return {
    userSlug: me.email.split('@')[0],
    email: me.email,
    firstName: me.firstName ?? '',
    lastName: me.lastName ?? '',
  };
}

// Trae el perfil desde /users/me y lo persiste. Si la API falla, se conserva
// lo que ya estaba guardado para no bloquear el login.
async function fetchAndStoreUser(): Promise<User | null> {
  try {
    const user = toUser(await getMe());
    await authStorage.saveUser(user);
    return user;
  } catch (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    authLog.warn(
      `/users/me falló (status ${status ?? 'sin respuesta'}); se usa el usuario guardado`
    );
    return authStorage.getUser();
  }
}

export async function syncCurrentUser(queryClient: QueryClient): Promise<void> {
  const user = await fetchAndStoreUser();
  queryClient.setQueryData(authKeys.me, user);
}

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: fetchAndStoreUser,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: UpdateProfilePayload) => updateMe(data),
    onSuccess: async (me) => {
      const user = toUser(me);
      await authStorage.saveUser(user);
      queryClient.setQueryData(authKeys.me, user);
    },
  });
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: (data: RegisterPayload) => registerUser(data),
  });
}

export function useConfirmRegistrationMutation() {
  return useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      confirmRegistration(email, code),
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: LoginPayload) => loginUser(data),
    onSuccess: async (result, variables) => {
      if (result.signInStep !== 'DONE') return;
      await authStorage.saveUser({
        userSlug: variables.email.split('@')[0],
        email: variables.email,
        firstName: '',
        lastName: '',
      });
      await syncCurrentUser(queryClient);
    },
  });
}

export function useResendCodeMutation() {
  return useMutation({
    mutationFn: (email: string) => resendCode(email),
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (email: string) => forgotPasswordRequest(email),
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: ({
      email,
      code,
      newPassword,
    }: {
      email: string;
      code: string;
      newPassword: string;
    }) => resetPasswordRequest(email, code, newPassword),
  });
}

export function useOnboardingStatusMutation() {
  return useMutation({
    mutationFn: () => getOnboardingStatus(),
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => logoutUser(),
    onSettled: () => {
      queryClient.removeQueries({ queryKey: authKeys.me });
      router.replace('/(auth)/sign-in');
    },
  });
}
