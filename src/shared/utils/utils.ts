import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import axios from 'axios';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function logError(label: string, err: unknown) {
  if (axios.isAxiosError(err)) {
    console.error(label, err.response?.data);
  } else {
    console.error(label, err);
  }
}

/** Código de negocio de una respuesta de error de la API (`{ code, message, errors }`). */
export function getApiErrorCode(err: unknown): number | undefined {
  if (!axios.isAxiosError(err)) return undefined;
  const code = (err.response?.data as { code?: unknown } | undefined)?.code;
  return typeof code === 'number' ? code : undefined;
}
