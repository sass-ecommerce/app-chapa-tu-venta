import * as React from 'react';
import { Pressable, View } from 'react-native';
import { Plus, X } from 'lucide-react-native';

import {
  PRODUCT_ATTRIBUTE_OPTIONS,
  PRODUCT_ATTRIBUTE_VALUE_SUGGESTIONS,
} from '@/features/products/constants';
import type { ProductAttribute, ProductAttributeInput } from '@/features/products/types';
import { Text } from '@/shared/components/ui/text';
import { Input } from '@/shared/components/ui/input';
import { Icon } from '@/shared/components/ui/icon';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  type Option,
} from '@/shared/components/ui/select';
import { cn } from '@/shared/utils/utils';

const CUSTOM_ATTRIBUTE_VALUE = '__custom__';

export type AttributeRowState = {
  attributeKey: string;
  attributeLabel: string;
  value: string;
  isCustomValue: boolean;
};

const EMPTY_ROW: AttributeRowState = {
  attributeKey: '',
  attributeLabel: '',
  value: '',
  isCustomValue: false,
};

// A saved value that isn't one of the suggestions was typed by hand, so it
// reopens in the free-text input instead of the suggestions list.
export function attributeRowsFromProduct(attributes: ProductAttribute[] = []): AttributeRowState[] {
  return attributes.map(({ attributeKey, attributeLabel, value }) => {
    const suggestions = PRODUCT_ATTRIBUTE_VALUE_SUGGESTIONS[attributeKey] ?? [];
    return {
      attributeKey,
      attributeLabel,
      value,
      isCustomValue: suggestions.length > 0 && !suggestions.includes(value),
    };
  });
}

// Rows without a type or value are drafts and are not sent to the API.
export function toAttributeInputs(rows: AttributeRowState[]): ProductAttributeInput[] {
  return rows
    .filter((row) => row.attributeKey && row.value.trim().length > 0)
    .map(({ attributeKey, attributeLabel, value }) => ({
      attributeKey,
      attributeLabel,
      value: value.trim(),
    }));
}

function findDuplicateAttributeRowIndex(rows: AttributeRowState[], index: number) {
  const row = rows[index];
  if (!row.attributeKey || row.value.trim().length === 0) return -1;
  return rows.findIndex(
    (r, i) =>
      i !== index &&
      r.attributeKey === row.attributeKey &&
      r.value.trim().toLowerCase() === row.value.trim().toLowerCase()
  );
}

export function hasDuplicateAttributeRows(rows: AttributeRowState[]) {
  return rows.some((_, index) => findDuplicateAttributeRowIndex(rows, index) !== -1);
}

export function AttributeRowsEditor({
  rows,
  onChange,
}: {
  rows: AttributeRowState[];
  onChange: (rows: AttributeRowState[]) => void;
}) {
  const updateRow = (index: number, update: (row: AttributeRowState) => AttributeRowState) =>
    onChange(rows.map((row, i) => (i === index ? update(row) : row)));

  const updateAttributeType = (index: number, option: Option) =>
    updateRow(index, () => ({
      attributeKey: option?.value ?? '',
      attributeLabel: option?.label ?? '',
      value: '',
      isCustomValue: false,
    }));

  const updateAttributeValueOption = (index: number, option: Option) =>
    updateRow(index, (row) =>
      option?.value === CUSTOM_ATTRIBUTE_VALUE
        ? { ...row, value: '', isCustomValue: true }
        : { ...row, value: option?.value ?? '', isCustomValue: false }
    );

  const availableValueSuggestionsFor = (rowIndex: number, suggestions: string[]) => {
    const row = rows[rowIndex];
    return suggestions.filter(
      (s) =>
        s === row.value ||
        !rows.some((r, i) => i !== rowIndex && r.attributeKey === row.attributeKey && r.value === s)
    );
  };

  return (
    <>
      {rows.length > 0 && (
        <View className="mb-3 gap-2">
          {rows.map((row, index) => {
            const suggestions = PRODUCT_ATTRIBUTE_VALUE_SUGGESTIONS[row.attributeKey] ?? [];
            const showValueList = suggestions.length > 0 && !row.isCustomValue;
            const isDuplicateValue = findDuplicateAttributeRowIndex(rows, index) !== -1;

            return (
              <View key={index} className="gap-1.5">
                <View className="flex-row items-center gap-2">
                  <Select
                    value={
                      row.attributeKey
                        ? { value: row.attributeKey, label: row.attributeLabel }
                        : undefined
                    }
                    onValueChange={(option) => updateAttributeType(index, option)}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {PRODUCT_ATTRIBUTE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} label={opt.label} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  {showValueList ? (
                    <Select
                      value={row.value ? { value: row.value, label: row.value } : undefined}
                      onValueChange={(option) => updateAttributeValueOption(index, option)}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Valor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {availableValueSuggestionsFor(index, suggestions).map((suggestion) => (
                            <SelectItem key={suggestion} label={suggestion} value={suggestion}>
                              {suggestion}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                        <SelectSeparator />
                        <SelectItem label="Personalizado (escribir)" value={CUSTOM_ATTRIBUTE_VALUE}>
                          Personalizado (escribir)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      placeholder="Valor"
                      value={row.value}
                      onChangeText={(text) => updateRow(index, (r) => ({ ...r, value: text }))}
                      editable={!!row.attributeKey}
                      className={cn(
                        'h-10 flex-1',
                        !row.attributeKey && 'opacity-50',
                        isDuplicateValue && 'border-destructive'
                      )}
                    />
                  )}

                  <Pressable
                    onPress={() => onChange(rows.filter((_, i) => i !== index))}
                    className="h-10 w-10 items-center justify-center rounded-lg border border-border bg-muted/20 active:opacity-70">
                    <Icon as={X} className="text-muted-foreground" size={16} />
                  </Pressable>
                </View>

                {row.isCustomValue && suggestions.length > 0 && (
                  <Pressable
                    onPress={() =>
                      updateRow(index, (r) => ({ ...r, isCustomValue: false, value: '' }))
                    }
                    className="self-start active:opacity-70">
                    <Text className="text-xs font-medium text-primary">Volver a la lista</Text>
                  </Pressable>
                )}

                {isDuplicateValue && (
                  <Text className="text-xs font-medium text-destructive">
                    Este valor ya fue agregado para este atributo
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      )}

      <Pressable
        onPress={() => onChange([...rows, EMPTY_ROW])}
        className="flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20 px-4 py-3 active:opacity-70">
        <Icon as={Plus} className="text-primary" size={16} />
        <Text className="text-sm font-medium text-primary">Agregar atributo</Text>
      </Pressable>
    </>
  );
}
