import * as React from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';
import { useColorScheme } from 'nativewind';

import { Text } from '@/shared/components/ui/text';

// Mismo --primary de global.css (claro / oscuro).
const PRIMARY = { light: 'hsl(251 86% 63%)', dark: 'hsl(253 87% 70%)' };

type AuthLoadingViewProps = {
  title: string;
  message: string;
};

/** Pantalla completa de carga para los pasos de auth (entrar, salir). */
export function AuthLoadingView({ title, message }: AuthLoadingViewProps) {
  const { colorScheme } = useColorScheme();

  return (
    <View className="flex-1 items-center justify-center gap-6 bg-background px-8">
      <ActivityIndicator size="large" color={PRIMARY[colorScheme === 'dark' ? 'dark' : 'light']} />
      <View className="items-center gap-2">
        <Text className="text-center text-lg font-semibold">{title}</Text>
        <Text className="text-center text-sm text-muted-foreground">{message}</Text>
      </View>
    </View>
  );
}

type AuthLoadingOverlayProps = {
  visible: boolean;
  message: string;
};

/**
 * Carga a pantalla completa mientras se termina de iniciar sesión (tokens,
 * /users/me, onboarding). Tapa el formulario para que no parezca que se volvió
 * al login.
 */
export function AuthLoadingOverlay({ visible, message }: AuthLoadingOverlayProps) {
  return (
    <Modal visible={visible} animationType="fade" statusBarTranslucent onRequestClose={() => {}}>
      <AuthLoadingView title="Iniciando sesión" message={message} />
    </Modal>
  );
}
