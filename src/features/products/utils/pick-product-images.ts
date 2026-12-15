import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { LocalProductImage } from '../api/product-images';

export const MAX_PRODUCT_IMAGES = 6;

const EXT_TO_MIME: Record<string, string> = {
  heic: 'image/heic',
  heif: 'image/heif',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function toLocalImage(asset: ImagePicker.ImagePickerAsset): LocalProductImage {
  const uriExt = asset.uri.split('.').pop()?.toLowerCase();
  const mimeType = asset.mimeType ?? EXT_TO_MIME[uriExt ?? ''] ?? 'image/jpeg';
  const ext = mimeType.split('/')[1] ?? uriExt ?? 'jpeg';
  return {
    uri: asset.uri,
    mimeType,
    fileName: asset.fileName ?? `product_${Date.now()}.${ext}`,
  };
}

async function openCamera(): Promise<LocalProductImage[]> {
  const { status } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Permiso necesario', 'Necesitamos acceso a tu cámara para tomar fotos.');
    return [];
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
  return result.canceled ? [] : [toLocalImage(result.assets[0])];
}

async function openLibrary(remaining: number): Promise<LocalProductImage[]> {
  const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Permiso necesario', 'Necesitamos acceso a tu biblioteca de fotos.');
    return [];
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
    allowsMultipleSelection: true,
    selectionLimit: remaining,
  });
  return result.canceled ? [] : result.assets.map(toLocalImage);
}

/**
 * Asks camera vs. library and calls `onPicked` with the chosen photos.
 * `currentCount` is how many photos the product already has.
 */
export function pickProductImages(
  currentCount: number,
  onPicked: (images: LocalProductImage[]) => void
) {
  const remaining = MAX_PRODUCT_IMAGES - currentCount;
  if (remaining <= 0) {
    Alert.alert('Límite alcanzado', `Puedes subir un máximo de ${MAX_PRODUCT_IMAGES} imágenes.`);
    return;
  }
  Alert.alert('Imagen del producto', 'Elige una opción', [
    { text: 'Cámara', onPress: () => openCamera().then(onPicked) },
    { text: 'Biblioteca de fotos', onPress: () => openLibrary(remaining).then(onPicked) },
    { text: 'Cancelar', style: 'cancel' },
  ]);
}
