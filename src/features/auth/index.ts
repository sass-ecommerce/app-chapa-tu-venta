// Utils
export { authStorage } from './utils/storage';
export { routeAfterLogin } from './utils/navigation';
export { getShareableTenantDomain } from './utils/tenant';
export { getAuthErrorMessage, getAuthErrorName } from './utils/auth-errors';

// Types
export type { RegisterPayload, LoginPayload, MeResponse, User } from './types';

// API
export {
  registerUser,
  confirmRegistration,
  resendCode,
  loginUser,
  logoutUser,
  getAccessToken,
  hasSession,
  refreshSession,
  forgotPasswordRequest,
  resetPasswordRequest,
  getOnboardingStatus,
  getMe,
  updateMe,
} from './api';

// Queries
export {
  authKeys,
  useCurrentUserQuery,
  useUpdateProfileMutation,
  useRegisterMutation,
  useLoginMutation,
  useConfirmRegistrationMutation,
  useResendCodeMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useOnboardingStatusMutation,
  useLogoutMutation,
} from './queries';

// Hooks
export { useGoogleSignIn } from './hooks/use-google-sign-in';
