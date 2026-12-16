import { useMutation } from '@tanstack/react-query';

import { createTenant } from '../api';
import type { CreateTenantPayload } from '../api';
import { authStorage, refreshSession } from '@/features/auth';

export function useCreateTenantMutation() {
  return useMutation({
    mutationFn: (data: CreateTenantPayload) => createTenant(data),
    onSuccess: async (tenant, variables) => {
      await authStorage.saveTenantId(tenant.tenantId);
      await authStorage.saveTenantDomain(variables.domain);

      // El access token vigente no incluye el tenant recién creado. Se
      // refresca antes de golpear cualquier otra API para que el nuevo
      // token ya lleve el tenantId y evite 401/403 en (tabs).
      // refreshSession registra en el log si el nuevo token ya trae el tenantId.
      await refreshSession();
    },
  });
}
