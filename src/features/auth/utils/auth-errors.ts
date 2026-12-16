const MESSAGES: Record<string, string> = {
  NotAuthorizedException: 'Correo o contraseña incorrectos.',
  UsernameExistsException: 'Ya existe una cuenta con este correo.',
  CodeMismatchException: 'El código ingresado es incorrecto.',
  ExpiredCodeException: 'El código expiró. Solicita uno nuevo.',
  LimitExceededException: 'Demasiados intentos. Inténtalo de nuevo más tarde.',
  TooManyRequestsException: 'Demasiados intentos. Inténtalo de nuevo más tarde.',
  InvalidPasswordException: 'La contraseña no cumple con los requisitos de seguridad.',
  UserNotFoundException:
    'No encontramos una cuenta con este correo y contraseña. Si te registraste con Google, usa "Continuar con Google".',
  UserNotConfirmedException: 'Tu cuenta aún no está confirmada. Revisa tu correo.',
  PasswordResetRequiredException: 'Debes restablecer tu contraseña antes de iniciar sesión.',
};

export const GENERIC_AUTH_ERROR = 'Ocurrió un error. Inténtalo de nuevo.';

export function getAuthErrorName(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const name = (error as { name?: unknown }).name;
  return typeof name === 'string' ? name : undefined;
}

// Errores que lanzan los triggers de Cognito (lambda-users-products-v1). Cognito los
// devuelve como UserLambdaValidationException con el texto del trigger en el mensaje.
// Solo se listan los que son reglas de negocio; cualquier otra falla de un trigger
// (p. ej. post-confirmation sin poder llamar al backend) sigue siendo inesperada.
const TRIGGER_MESSAGES: { match: string; message: string }[] = [
  {
    // trigger-pre-signup: el correo ya pertenece a una cuenta de Google.
    match: 'already exists via social sign-in',
    message: 'Este correo ya está registrado con Google. Usa "Continuar con Google" para ingresar.',
  },
];

function getTriggerMessage(error: unknown): string | undefined {
  if (getAuthErrorName(error) !== 'UserLambdaValidationException') return undefined;
  const text = (error as { message?: unknown }).message;
  if (typeof text !== 'string') return undefined;
  return TRIGGER_MESSAGES.find(({ match }) => text.includes(match))?.message;
}

/** Errores de negocio de Cognito que la UI ya explica al usuario (no son bugs de la app). */
export function isExpectedAuthError(error: unknown): boolean {
  const name = getAuthErrorName(error);
  return (!!name && name in MESSAGES) || getTriggerMessage(error) !== undefined;
}

export function getAuthErrorMessage(error: unknown): string {
  const name = getAuthErrorName(error);
  return getTriggerMessage(error) ?? ((name && MESSAGES[name]) || GENERIC_AUTH_ERROR);
}
