import * as React from 'react';
import { Alert, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useColorScheme } from 'nativewind';
import { useForm, useStore } from '@tanstack/react-form';
import { z } from 'zod';
import { ImageOff, ImagePlus, Plus, Undo2 } from 'lucide-react-native';

import { CategoryPicker } from '@/features/categories';
import { useProductQuery, useSaveProductEditsMutation } from '@/features/products/queries';
import {
  keptPhotos,
  newPhoto,
  photoKey,
  photosChanged,
  photosFromProduct,
  type EditablePhoto,
} from '@/features/products/utils/photo-edits';
import {
  MAX_PRODUCT_IMAGES,
  pickProductImages,
} from '@/features/products/utils/pick-product-images';
import {
  AttributeRowsEditor,
  attributeRowsFromProduct,
  hasDuplicateAttributeRows,
  toAttributeInputs,
  type AttributeRowState,
} from '@/features/products/components/attribute-rows-editor';
import type { Product, UpdateProductData } from '@/features/products/types';
import { ScreenHeader } from '@/shared/components/screen-header';
import { Text } from '@/shared/components/ui/text';
import { Input } from '@/shared/components/ui/input';
import { Button } from '@/shared/components/ui/button';
import { Label } from '@/shared/components/ui/label';
import { Switch } from '@/shared/components/ui/switch';
import { Icon } from '@/shared/components/ui/icon';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { PriceTag } from '@/shared/components/ui/price-tag';
import { AnimatedCard } from '@/shared/components/ui/animated-card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/components/ui/alert-dialog';
import { ANIMATION } from '@/shared/config/constants';
import { getVitrinaTheme } from '@/shared/config/vitrina-palette';
import { cn } from '@/shared/utils/utils';

const DESCRIPTION_MIN_HEIGHT = 90;
const DESCRIPTION_MAX_HEIGHT = 200;
// Leaves room for the save bar so the last section can scroll above it.
const SAVE_BAR_SPACE = 96;

type FormValues = {
  name: string;
  categoryId: string;
  description: string;
  basePrice: number;
  isActive: boolean;
};

type ChangeKey = keyof Required<UpdateProductData> | 'images';

// With the article, so the summary reads "Actualizaste el precio y la descripción".
const CHANGE_LABELS: Record<ChangeKey, string> = {
  name: 'el nombre',
  categoryId: 'la categoría',
  description: 'la descripción',
  basePrice: 'el precio',
  isActive: 'la visibilidad',
  attributes: 'los atributos',
  images: 'las fotos',
};

const formatPrice = (value: number) => `S/ ${value.toFixed(2)}`;

function joinLabels(labels: string[]) {
  return labels.length <= 1
    ? labels.join('')
    : `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}`;
}

function categoryTrailLabel(product: Product) {
  const trail = product.categories?.length
    ? product.categories
    : product.category
      ? [product.category]
      : [];
  return trail.map((cat) => cat.name).join(' › ');
}

function valuesFromProduct(product: Product): FormValues {
  return {
    name: product.name,
    categoryId: product.categoryId ?? '',
    description: product.description ?? '',
    basePrice: product.basePrice,
    isActive: product.isActive,
  };
}

// Only the fields that differ from the saved product are sent, so the PATCH
// (and the product.updated event behind it) carries exactly what changed.
function buildChanges(
  product: Product,
  values: FormValues,
  rows: AttributeRowState[]
): UpdateProductData {
  const changes: UpdateProductData = {};
  const name = values.name.trim();
  if (name !== product.name) changes.name = name;
  if (values.categoryId !== (product.categoryId ?? '')) changes.categoryId = values.categoryId;
  const description = values.description.trim() || null;
  if (description !== (product.description?.trim() || null)) changes.description = description;
  if (values.basePrice !== product.basePrice) changes.basePrice = values.basePrice;
  if (values.isActive !== product.isActive) changes.isActive = values.isActive;
  const attributes = toAttributeInputs(rows);
  const savedAttributes = toAttributeInputs(attributeRowsFromProduct(product.attributes));
  if (JSON.stringify(attributes) !== JSON.stringify(savedAttributes)) {
    changes.attributes = attributes;
  }
  return changes;
}

function SectionLabel({ children, edited }: { children: string; edited?: boolean }) {
  return (
    <View className="mb-2 flex-row items-center justify-between px-1">
      <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {children}
      </Text>
      {edited && <EditedMark />}
    </View>
  );
}

function EditedMark() {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className="h-1.5 w-1.5 rounded-full bg-primary" />
      <Text className="text-xs font-medium text-primary">editado</Text>
    </View>
  );
}

function FieldLabel({
  nativeID,
  children,
  required,
  edited,
}: {
  nativeID: string;
  children: string;
  required?: boolean;
  edited?: boolean;
}) {
  return (
    <View className="mb-2 flex-row items-center justify-between">
      <Label nativeID={nativeID} className="text-sm font-medium">
        {children}
        {required && <Text className="text-destructive"> *</Text>}
      </Label>
      {edited && <EditedMark />}
    </View>
  );
}

// The old value stays visible, struck through, like a new price tag stuck
// over the previous one.
function PreviousValue({ children }: { children: string }) {
  return (
    <Text className="mt-1.5 text-xs text-muted-foreground">
      antes <Text className="text-xs text-muted-foreground line-through">{children}</Text>
    </Text>
  );
}

export default function EditProductScreen() {
  const { slug: productId } = useLocalSearchParams<{ slug: string }>();
  const { data: product, isLoading } = useProductQuery(productId);

  if (isLoading) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Editar producto" />
        <View className="gap-5 px-5 pt-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </View>
      </View>
    );
  }

  if (!product) {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader title="Editar producto" />
        <View className="flex-1 items-center justify-center p-4">
          <Text className="text-lg text-destructive">Producto no encontrado</Text>
        </View>
      </View>
    );
  }

  return <EditProductForm product={product} />;
}

function EditProductForm({ product }: { product: Product }) {
  const router = useRouter();
  const navigation = useNavigation();
  const { bottom } = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const theme = getVitrinaTheme(colorScheme === 'dark');
  const { width } = useWindowDimensions();
  const tileSize = (width - 40 - 32 - 16) / 3; // screen px-5 + card p-4 + 2 gaps
  const saveMutation = useSaveProductEditsMutation();
  const saving = saveMutation.isPending;
  const saveFailed = saveMutation.isError;

  const initialCategoryLabel = categoryTrailLabel(product);
  const initialRows = React.useMemo(
    () => attributeRowsFromProduct(product.attributes),
    [product.attributes]
  );
  const [attributeRows, setAttributeRows] = React.useState<AttributeRowState[]>(initialRows);
  const [categoryLabel, setCategoryLabel] = React.useState(initialCategoryLabel);
  // Kept as text so the seller can type "39." on the way to "39.90".
  const [priceText, setPriceText] = React.useState(product.basePrice.toFixed(2));
  const [descriptionHeight, setDescriptionHeight] = React.useState(DESCRIPTION_MIN_HEIGHT);
  const [photos, setPhotos] = React.useState<EditablePhoto[]>(() =>
    photosFromProduct(product.images)
  );
  const [pendingLeave, setPendingLeave] = React.useState<(() => void) | null>(null);
  const allowLeaveRef = React.useRef(false);

  const form = useForm({ defaultValues: valuesFromProduct(product) });
  const values = useStore(form.store, (state) => state.values);

  const changes = buildChanges(product, values, attributeRows);
  const imagesChanged = photosChanged(photos, product.images);
  const changedKeys: ChangeKey[] = [
    ...(Object.keys(changes) as ChangeKey[]),
    ...(imagesChanged ? (['images'] as const) : []),
  ];
  const changeCount = changedKeys.length;
  const hasChanges = changeCount > 0;
  const changeSummary = joinLabels(changedKeys.map((key) => CHANGE_LABELS[key]));

  const missing = [
    values.name.trim().length === 0 && 'nombre',
    values.categoryId.length === 0 && 'categoría',
    values.basePrice <= 0 && 'precio',
    hasDuplicateAttributeRows(attributeRows) && 'atributos duplicados',
  ].filter(Boolean) as string[];
  const blocked = missing.length > 0;

  usePreventRemove(hasChanges && !saving, ({ data }) => {
    if (allowLeaveRef.current) {
      navigation.dispatch(data.action);
      return;
    }
    setPendingLeave(() => () => navigation.dispatch(data.action));
  });

  const handleDiscard = () => {
    form.reset();
    setAttributeRows(initialRows);
    setCategoryLabel(initialCategoryLabel);
    setPriceText(product.basePrice.toFixed(2));
    setPhotos(photosFromProduct(product.images));
  };

  const kept = keptPhotos(photos);
  const coverKey = kept[0] ? photoKey(kept[0]) : null;
  const isSamePhoto = (a: EditablePhoto) => (b: EditablePhoto) => photoKey(a) === photoKey(b);

  const addPhotos = () =>
    pickProductImages(kept.length, (picked) =>
      setPhotos((prev) => [...prev, ...picked.map(newPhoto)])
    );

  const makeCover = (photo: EditablePhoto) =>
    setPhotos((prev) => [photo, ...prev.filter((p) => !isSamePhoto(photo)(p))]);

  // A saved photo stays in place, dimmed, until the seller saves (or undoes it).
  const removePhoto = (photo: EditablePhoto) =>
    setPhotos((prev) =>
      photo.kind === 'new'
        ? prev.filter((p) => !isSamePhoto(photo)(p))
        : prev.map((p) => (isSamePhoto(photo)(p) ? { ...photo, removed: true } : p))
    );

  const handlePhotoPress = (photo: EditablePhoto) => {
    if (photo.kind === 'saved' && photo.removed) {
      if (kept.length >= MAX_PRODUCT_IMAGES) {
        Alert.alert('Límite alcanzado', `Puedes tener un máximo de ${MAX_PRODUCT_IMAGES} fotos.`);
        return;
      }
      setPhotos((prev) =>
        prev.map((p) => (isSamePhoto(photo)(p) ? { ...photo, removed: false } : p))
      );
      return;
    }
    Alert.alert('Foto del producto', undefined, [
      ...(photoKey(photo) === coverKey
        ? []
        : [{ text: 'Usar como portada', onPress: () => makeCover(photo) }]),
      { text: 'Quitar', style: 'destructive' as const, onPress: () => removePhoto(photo) },
      { text: 'Cancelar', style: 'cancel' as const },
    ]);
  };

  // Fields and photos go in one request: they are saved together or not at
  // all. Photos already uploaded by a failed attempt aren't uploaded again.
  const handleSave = async () => {
    const summary = changeSummary;
    try {
      await saveMutation.mutateAsync({
        id: product.id,
        changes,
        photos: imagesChanged ? photos : undefined,
        onPhotosUploaded: setPhotos,
      });
    } catch {
      return; // The save bar shows the error and keeps the pending changes.
    }
    allowLeaveRef.current = true;
    router.back();
    Alert.alert(
      'Cambios guardados',
      `Actualizaste ${summary}. Tu tienda mostrará los cambios en unos segundos.`
    );
  };

  const coverUrl = kept[0]?.uri ?? null;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader title="Editar producto" disabled={saving} />

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: hasChanges ? SAVE_BAR_SPACE + bottom : 32 }}>
        <View className="gap-5 px-5 pt-4">
          {/* Ficha: cómo se ve el producto en la tienda, con los cambios en vivo */}
          <View>
            <SectionLabel>Así se ve en tu tienda</SectionLabel>
            <AnimatedCard className="flex-row gap-4 p-3">
              <View className="h-24 w-24 overflow-hidden rounded-xl bg-muted">
                {coverUrl ? (
                  <Image
                    source={{ uri: coverUrl }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                  />
                ) : (
                  <View className="flex-1 items-center justify-center">
                    <Icon as={ImageOff} size={22} className="text-muted-foreground" />
                  </View>
                )}
              </View>

              <View className="flex-1 justify-center gap-1.5">
                <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
                  {values.name.trim() || 'Sin nombre'}
                </Text>
                {categoryLabel ? (
                  <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                    {categoryLabel}
                  </Text>
                ) : null}
                <View className="flex-row items-center gap-2">
                  <PriceTag
                    fill={theme.accent + '14'}
                    stroke={theme.accent + '55'}
                    holeColor={theme.surface}
                    cut={10}
                    strokeWidth={1.5}
                    className="py-1 pl-5 pr-2.5">
                    <Text className="text-sm font-bold tabular-nums text-primary">
                      {formatPrice(values.basePrice)}
                    </Text>
                  </PriceTag>
                  {changes.basePrice !== undefined && (
                    <Text className="text-xs tabular-nums text-muted-foreground line-through">
                      {formatPrice(product.basePrice)}
                    </Text>
                  )}
                </View>
                <View className="flex-row items-center gap-1.5">
                  <View
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: values.isActive ? theme.ok : theme.muted }}
                  />
                  <Text className="text-xs font-medium text-muted-foreground">
                    {values.isActive ? 'Visible en tu tienda' : 'Pausado · no se muestra'}
                  </Text>
                </View>
              </View>
            </AnimatedCard>
          </View>

          {/* Información */}
          <View>
            <SectionLabel>Información</SectionLabel>
            <AnimatedCard delay={ANIMATION.STAGGER} className="gap-4 p-4">
              <form.Field
                name="name"
                validators={{
                  onChange: z
                    .string()
                    .min(1, 'El nombre es requerido')
                    .max(255, 'El nombre es muy largo'),
                }}>
                {(field) => (
                  <View>
                    <FieldLabel nativeID="name" required edited={changes.name !== undefined}>
                      Nombre
                    </FieldLabel>
                    <Input
                      value={field.state.value}
                      onChangeText={field.handleChange}
                      onBlur={field.handleBlur}
                      editable={!saving}
                      className="h-12"
                    />
                    {field.state.meta.errors.length > 0 ? (
                      <Text className="mt-1.5 text-xs font-medium text-destructive">
                        {String(field.state.meta.errors[0]?.message)}
                      </Text>
                    ) : changes.name !== undefined ? (
                      <PreviousValue>{product.name}</PreviousValue>
                    ) : null}
                  </View>
                )}
              </form.Field>

              <form.Field name="categoryId">
                {(field) => (
                  <View>
                    <FieldLabel
                      nativeID="categoryId"
                      required
                      edited={changes.categoryId !== undefined}>
                      Categoría
                    </FieldLabel>
                    <CategoryPicker
                      value={field.state.value || null}
                      valueName={categoryLabel || null}
                      onChange={(id, catName) => {
                        field.handleChange(id ?? '');
                        setCategoryLabel(catName ?? '');
                      }}
                    />
                    {field.state.value.length === 0 ? (
                      <Text className="mt-1.5 text-xs font-medium text-destructive">
                        Selecciona una categoría
                      </Text>
                    ) : changes.categoryId !== undefined && initialCategoryLabel ? (
                      <PreviousValue>{initialCategoryLabel}</PreviousValue>
                    ) : null}
                  </View>
                )}
              </form.Field>

              <form.Field name="description">
                {(field) => (
                  <View>
                    <FieldLabel nativeID="description" edited={changes.description !== undefined}>
                      Descripción
                    </FieldLabel>
                    <Input
                      placeholder="Descripción detallada del producto"
                      value={field.state.value}
                      onChangeText={field.handleChange}
                      onBlur={field.handleBlur}
                      editable={!saving}
                      multiline
                      scrollEnabled={descriptionHeight >= DESCRIPTION_MAX_HEIGHT}
                      onContentSizeChange={(e) =>
                        setDescriptionHeight(
                          Math.min(
                            DESCRIPTION_MAX_HEIGHT,
                            Math.max(DESCRIPTION_MIN_HEIGHT, e.nativeEvent.contentSize.height + 20)
                          )
                        )
                      }
                      style={{ textAlignVertical: 'top', height: descriptionHeight }}
                    />
                    {changes.description === null && (
                      <Text className="mt-1.5 text-xs text-muted-foreground">
                        Sin descripción, la pestaña “Descripción” no se mostrará en tu tienda.
                      </Text>
                    )}
                  </View>
                )}
              </form.Field>
            </AnimatedCard>
          </View>

          {/* Fotos */}
          <View>
            <SectionLabel edited={imagesChanged}>Fotos</SectionLabel>
            <AnimatedCard delay={ANIMATION.STAGGER * 2} className="p-4">
              {photos.length > 0 ? (
                <>
                  <View className="flex-row flex-wrap gap-2">
                    {photos.map((photo) => {
                      const removed = photo.kind === 'saved' && photo.removed;
                      const isCover = photoKey(photo) === coverKey;
                      return (
                        <Pressable
                          key={photoKey(photo)}
                          onPress={() => handlePhotoPress(photo)}
                          disabled={saving}
                          style={{ width: tileSize, height: tileSize }}
                          className="overflow-hidden rounded-xl bg-muted active:opacity-80">
                          {photo.uri ? (
                            <Image
                              source={{ uri: photo.uri }}
                              style={{
                                width: tileSize,
                                height: tileSize,
                                opacity: removed ? 0.35 : 1,
                              }}
                              contentFit="cover"
                            />
                          ) : (
                            <View className="flex-1 items-center justify-center">
                              <Icon as={ImageOff} size={20} className="text-muted-foreground" />
                            </View>
                          )}
                          {isCover ? (
                            <View className="absolute bottom-1 left-1 rounded-full bg-primary px-2 py-0.5">
                              <Text className="text-[10px] font-semibold text-primary-foreground">
                                Portada
                              </Text>
                            </View>
                          ) : photo.kind === 'new' ? (
                            <View className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5">
                              <Text className="text-[10px] font-semibold text-white">Nueva</Text>
                            </View>
                          ) : null}
                          {removed && (
                            <View className="absolute inset-0 items-center justify-center">
                              <View className="flex-row items-center gap-1 rounded-full bg-background px-2.5 py-1">
                                <Icon as={Undo2} size={11} className="text-foreground" />
                                <Text className="text-[10px] font-semibold text-foreground">
                                  Deshacer
                                </Text>
                              </View>
                            </View>
                          )}
                        </Pressable>
                      );
                    })}

                    {kept.length < MAX_PRODUCT_IMAGES && (
                      <Pressable
                        onPress={addPhotos}
                        disabled={saving}
                        style={{ width: tileSize, height: tileSize }}
                        className="items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 active:opacity-70">
                        <Icon as={Plus} className="text-muted-foreground" size={22} />
                      </Pressable>
                    )}
                  </View>
                  <Text className="mt-3 text-xs text-muted-foreground">
                    Toca una foto para usarla como portada o quitarla · {kept.length}/
                    {MAX_PRODUCT_IMAGES}
                  </Text>
                </>
              ) : (
                <Pressable
                  onPress={addPhotos}
                  disabled={saving}
                  className="items-center gap-3 rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-10 active:opacity-70">
                  <View className="rounded-2xl bg-primary/10 p-4">
                    <Icon as={ImagePlus} className="text-primary" size={28} />
                  </View>
                  <View className="items-center gap-1">
                    <Text className="text-sm font-semibold text-foreground">
                      Añadir fotos del producto
                    </Text>
                    <Text className="text-xs text-muted-foreground">
                      Hasta {MAX_PRODUCT_IMAGES} fotos · la primera será la portada
                    </Text>
                  </View>
                </Pressable>
              )}
            </AnimatedCard>
          </View>

          {/* Precio */}
          <View>
            <SectionLabel edited={changes.basePrice !== undefined}>Precio</SectionLabel>
            <AnimatedCard delay={ANIMATION.STAGGER * 3} className="p-4">
              <form.Field name="basePrice">
                {(field) => (
                  <View>
                    <View className="h-14 flex-row overflow-hidden rounded-xl border border-input bg-background shadow-sm shadow-black/5">
                      <View className="w-16 items-center justify-center border-r border-input bg-muted/40">
                        <Text className="text-sm font-bold text-primary">S/</Text>
                      </View>
                      <Input
                        placeholder="0.00"
                        value={priceText}
                        onChangeText={(text) => {
                          setPriceText(text);
                          field.handleChange(parseFloat(text.replace(',', '.')) || 0);
                        }}
                        onBlur={field.handleBlur}
                        editable={!saving}
                        keyboardType="decimal-pad"
                        className="h-14 flex-1 rounded-none border-0 text-xl font-semibold tabular-nums shadow-none"
                      />
                    </View>
                    {field.state.value <= 0 ? (
                      <Text className="mt-1.5 text-xs font-medium text-destructive">
                        El precio debe ser mayor a 0
                      </Text>
                    ) : changes.basePrice !== undefined ? (
                      <PreviousValue>{formatPrice(product.basePrice)}</PreviousValue>
                    ) : null}
                  </View>
                )}
              </form.Field>
            </AnimatedCard>
          </View>

          {/* Atributos */}
          <View>
            <SectionLabel edited={changes.attributes !== undefined}>Atributos</SectionLabel>
            <AnimatedCard delay={ANIMATION.STAGGER * 4} className="p-4">
              <AttributeRowsEditor rows={attributeRows} onChange={setAttributeRows} />
            </AnimatedCard>
          </View>

          {/* Visibilidad */}
          <View>
            <SectionLabel edited={changes.isActive !== undefined}>Visibilidad</SectionLabel>
            <AnimatedCard delay={ANIMATION.STAGGER * 5} className="p-4">
              <form.Field name="isActive">
                {(field) => (
                  <View className="flex-row items-center justify-between gap-4">
                    <View className="flex-1">
                      <Label nativeID="isActive" className="text-base font-medium">
                        Mostrar en mi tienda
                      </Label>
                      <Text className="text-xs text-muted-foreground">
                        {field.state.value
                          ? 'Tus clientes pueden verlo y comprarlo.'
                          : 'Pausado: deja de verse en tu tienda, pero no se elimina.'}
                      </Text>
                    </View>
                    <Switch
                      checked={field.state.value}
                      onCheckedChange={field.handleChange}
                      disabled={saving}
                    />
                  </View>
                )}
              </form.Field>
            </AnimatedCard>
          </View>
        </View>
      </ScrollView>

      {/* Barra de guardado: solo existe mientras haya cambios */}
      {hasChanges && (
        <Animated.View
          entering={SlideInDown.duration(ANIMATION.DURATION.NORMAL)}
          exiting={SlideOutDown.duration(ANIMATION.DURATION.FAST)}
          style={{ paddingBottom: bottom + 12 }}
          className="absolute bottom-0 left-0 right-0 border-t border-border bg-card px-5 pt-3">
          <View className="flex-row items-center gap-2">
            <View className="flex-1">
              <View className="flex-row items-center gap-1.5">
                <View className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.warn }} />
                <Text className="text-sm font-semibold text-foreground">
                  {changeCount === 1 ? '1 cambio' : `${changeCount} cambios`} sin guardar
                </Text>
              </View>
              <Text
                numberOfLines={1}
                className={cn(
                  'mt-0.5 text-xs',
                  saveFailed || blocked ? 'text-destructive' : 'text-muted-foreground'
                )}>
                {saveFailed
                  ? 'No se pudo guardar. Intenta de nuevo.'
                  : blocked
                    ? `Falta completar: ${joinLabels(missing)}`
                    : changeSummary.charAt(0).toUpperCase() + changeSummary.slice(1)}
              </Text>
            </View>
            <Button variant="ghost" size="sm" onPress={handleDiscard} disabled={saving}>
              <Text>Descartar</Text>
            </Button>
            <Button size="sm" onPress={handleSave} disabled={blocked || saving}>
              <Text className="font-semibold text-primary-foreground">
                {saving ? 'Guardando…' : 'Guardar'}
              </Text>
            </Button>
          </View>
        </Animated.View>
      )}

      <AlertDialog
        open={pendingLeave !== null}
        onOpenChange={(open) => !open && setPendingLeave(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {changeCount === 1 ? '¿Descartar 1 cambio?' : `¿Descartar ${changeCount} cambios?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Si sales ahora, se perderán los cambios en {changeSummary}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              <Text>Seguir editando</Text>
            </AlertDialogCancel>
            <AlertDialogAction
              onPress={() => {
                pendingLeave?.();
                setPendingLeave(null);
              }}
              style={{ backgroundColor: theme.bad }}>
              <Text className="font-semibold text-white">Descartar</Text>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </View>
  );
}
