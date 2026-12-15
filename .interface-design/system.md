# Interface system — app-chapa-tu-venta (seller app)

## Direction
- **Who:** the store owner, phone in hand, often between customers. Creating is a guided path; editing is a quick, targeted fix.
- **Feel:** "Escaparate" — modern retail polish. Calm, precise, changes always visible.
- **Signature — the "re-etiqueta":** when a value changes, the previous one stays visible struck through, like a new price tag stuck over the old one.

## Tokens
- Colors come from `src/shared/config/vitrina-palette.ts` (`getVitrinaTheme(isDark)`) or the Tailwind theme classes. No ad-hoc hex values.
  - `accent` / `text-primary` / `bg-primary`: brand, and "this was edited".
  - `warn`: unsaved state (dot in the save bar).
  - `ok`: visible/published in the store. `muted`: paused/inactive.
  - `bad`: destructive actions (delete, discard), applied via `style={{ backgroundColor: theme.bad }}` on `AlertDialogAction`.
- Accent tints: `theme.accent + '14'` for fills, `theme.accent + '55'` for strokes.

## Depth
- Borders plus a whisper shadow: `Card` (`rounded-xl border border-border bg-card shadow-sm shadow-black/5`). Use `AnimatedCard` with `delay={ANIMATION.STAGGER * n}` to stagger the sections of a screen.
- No other shadow styles, no gradients on surfaces.

## Spacing
- Screen gutter `px-5`, top `pt-4`. Between sections `gap-5`. Card padding `p-4` (compact rows `p-3`). Inside a card, fields `gap-4`.
- Label → control `mb-2`. Helper/error text under a control `mt-1.5`.

## Typography
- Section label: `text-xs font-semibold uppercase tracking-wide text-muted-foreground`, `mb-2 px-1`.
- Field label: `Label` `text-sm font-medium`; required marker `<Text className="text-destructive"> *</Text>`.
- Prices: `tabular-nums`, formatted `S/ 0.00`.
- Errors: `text-xs font-medium text-destructive`.

## Patterns

### Screen header
- `ScreenHeader` (back chevron + centered title) with `Stack.Screen options={{ headerShown: false }}`. Pass `disabled` while a mutation is pending.

### Edited mark
- Right side of a field/section label: `h-1.5 w-1.5 rounded-full bg-primary` dot + `text-xs font-medium text-primary` "editado".

### Previous value (re-etiqueta)
- Under the control, `mt-1.5 text-xs text-muted-foreground`: "antes" + the old value with `line-through`. Errors take precedence over it.

### Store preview card ("Así se ve en tu tienda")
- `AnimatedCard flex-row gap-4 p-3`: 96px cover (`h-24 w-24 rounded-xl`, `ImageOff` placeholder), then name (2 lines), category trail (`›`), price inside `PriceTag` (`cut={10}`, `strokeWidth={1.5}`, `py-1 pl-5 pr-2.5`, hole = `theme.surface`) with the old price struck through beside it, and a status dot (`ok`/`muted`).

### Save bar (dirty forms)
- Rendered only while there are changes. Absolute bottom, `border-t border-border bg-card px-5 pt-3`, `paddingBottom: insets.bottom + 12`; enters with `SlideInDown` (`ANIMATION.DURATION.NORMAL`), exits `SlideOutDown` (`FAST`).
- Left: `warn` dot + "N cambios sin guardar"; second line lists what changed, or "Falta completar: …" / the save error in `text-destructive`.
- Right: `Button variant="ghost" size="sm"` "Descartar" + `Button size="sm"` "Guardar" ("Guardando…" while pending).
- The scroll content reserves `96 + insets.bottom` at the bottom while the bar is shown.
- Leaving with unsaved changes: `usePreventRemove` + `AlertDialog` "¿Descartar N cambios?" ("Seguir editando" / "Descartar").

### Photo grid
- 3 columns inside a `p-4` card: `tileSize = (width - 40 - 32 - 16) / 3`, `gap-2`, tiles `rounded-xl`. Max 6 (`MAX_PRODUCT_IMAGES`); pick via `pickProductImages`.
- First kept photo shows a `bg-primary` "Portada" pill (`text-[10px]`, bottom-left). New, unsaved photos show a `bg-black/60` "Nueva" pill.
- Add tile: dashed `border-border bg-muted/20` with `Plus`. Empty state: large dashed block with `ImagePlus` in a `bg-primary/10` square.
- In edit flows, removing a saved photo dims it (opacity 0.35) with a "Deshacer" pill until saved; tapping a photo offers "Usar como portada" / "Quitar".

### Confirmation dialogs
- `AlertDialog` (not `Alert.alert`) for destructive confirmations. Close any open `Popover` first (`TriggerRef.close()`): on iOS it renders in a full-window overlay above the dialog.

### Step cards (create flows)
- `StepCard` in `app/products/create.tsx`: numbered accordion, `border-primary/35` when open, check circle when complete, progress bar of `h-1.5` segments above. Use for guided creation, not for editing.
