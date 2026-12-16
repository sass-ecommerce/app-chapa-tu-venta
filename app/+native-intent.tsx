// Reescribe los deep links que llegan al sistema antes de que expo-router navegue.
//
// El login con Google (Amplify signInWithRedirect) y el logout de Cognito vuelven
// a la app con `app-chapa-tu-venta://` (con ?code=&state= o sin nada). En React
// Native, Amplify recibe esa URL directo del navegador de autenticación, pero el
// sistema también la entrega a expo-router, que la toma como una navegación a
// "/" y remonta la pantalla inicial: se veía una página en blanco y se volvía al
// login. Con la app abierta, un link a la raíz no tiene nada que abrir, así que se
// ignora (devolver '' hace que expo-router descarte el link).

const SCHEME_PREFIX = /^[a-z][\w+.-]*:\/\//i;

function isRootLink(path: string): boolean {
  const rest = path.replace(SCHEME_PREFIX, '');
  return rest === '' || rest === '/' || rest.startsWith('?') || rest.startsWith('/?');
}

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  try {
    if (!initial && isRootLink(path)) {
      console.log('[Auth] Deep link a la raíz ignorado (vuelta de OAuth/logout)');
      return '';
    }
    return path;
  } catch {
    return '/';
  }
}
