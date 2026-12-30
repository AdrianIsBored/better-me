import { useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Switch, TextInput, View } from 'react-native';

import { useCore, useRefreshKey } from '../CoreProvider';
import type { SettingField, SettingValue } from '../settingsSchema';
import { spacing, useTheme } from '../theme';
import { Chip } from './Chip';
import { textIn } from './contrast';
import { Group, Row, SectionTitle, Txt } from './primitives';
import { parseSetting } from './settingsInput';

/** Renders a settings namespace from its schema, one group per section. Used for core and every module. */
export function SettingsForm({
  namespace,
  footer,
}: {
  namespace: string;
  /** Extra rows at the end of a section's group. */
  footer?: { section: string; rows: ReactNode };
}) {
  'use no memo'; // Settings are read while drawing, which the compiler would cache.
  const core = useCore();
  useRefreshKey(['settings:changed', 'backup:imported']);
  const fields = core.settings.schema(namespace);
  const values = core.settings.all(namespace);

  const visible = fields.filter((f) => !f.visibleIf || values[f.visibleIf.key] === f.visibleIf.equals);
  const sections = [...new Set(visible.map((f) => f.section))];
  return (
    <>
      {sections.map((section) => {
        const inSection = visible.filter((f) => f.section === section);
        const extra = footer && footer.section === section ? footer.rows : null;
        return (
          <Fragment key={section ?? ''}>
            {section ? <SectionTitle>{section}</SectionTitle> : null}
            <Group>
              {inSection.map((f, i) => (
                <Field
                  key={f.key}
                  field={f}
                  value={values[f.key]}
                  stored={() => core.settings.get(namespace, f.key)}
                  last={!extra && i === inSection.length - 1}
                  onChange={(v) => core.settings.set(namespace, f.key, v)}
                />
              ))}
              {extra}
            </Group>
          </Fragment>
        );
      })}
    </>
  );
}

function Field({
  field,
  value,
  stored,
  onChange,
  last,
}: {
  field: SettingField;
  value: SettingValue;
  stored: () => SettingValue;
  onChange: (v: SettingValue) => void;
  last: boolean;
}) {
  const t = useTheme();
  switch (field.type) {
    case 'boolean':
      return (
        <Row
          title={field.label}
          subtitle={field.help}
          last={last}
          right={<Switch accessibilityLabel={field.label} value={value as boolean} onValueChange={onChange} trackColor={{ true: t.accent }} />}
        />
      );
    case 'select':
      return (
        <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm, borderBottomWidth: last ? 0 : 0.5, borderBottomColor: t.separator }}>
          <Txt>{field.label}</Txt>
          {field.help ? <Txt variant="caption">{field.help}</Txt> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {field.options.map((o) => (
              <Chip
                key={o.value}
                label={o.label}
                accessibilityLabel={`${field.label}: ${o.label}`}
                selected={o.value === value}
                onPress={() => onChange(o.value)}
              />
            ))}
          </View>
        </View>
      );
    case 'number':
    case 'time':
    case 'text':
      return (
        <Row
          title={field.label}
          subtitle={field.help}
          last={last}
          right={<InlineInput key={String(value)} field={field} value={value} stored={stored} onCommit={onChange} />}
        />
      );
  }
}

function InlineInput({
  field,
  value,
  stored,
  onCommit,
}: {
  field: SettingField;
  value: SettingValue;
  /** The value saved right now, which may be newer than `value`. */
  stored: () => SettingValue;
  onCommit: (v: SettingValue) => void;
}) {
  const t = useTheme();
  const [text, setText] = useState(String(value));
  const [bad, setBad] = useState(false);
  /** Typed but not saved yet. */
  const unsaved = useRef<string | null>(null);

  const commit = () => {
    const typed = unsaved.current;
    unsaved.current = null;
    // Nothing typed, or the setting was changed elsewhere meanwhile: the newer value wins.
    if (typed === null || stored() !== value) return;
    const parsed = parseSetting(field, typed);
    setBad(parsed === null);
    setText(String(parsed ?? value));
    if (parsed !== null && parsed !== value) onCommit(parsed);
  };

  // Leaving mid-typing (back, another tab) doesn't always end editing first, so save then too.
  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  });
  useFocusEffect(useCallback(() => () => latest.current(), []));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <TextInput
        accessibilityLabel={field.type === 'number' && field.unit ? `${field.label}, ${field.unit}` : field.label}
        value={text}
        onChangeText={(v) => {
          unsaved.current = v;
          setText(v);
        }}
        onEndEditing={commit}
        returnKeyType="done"
        // Number pads have no return key; iOS shows this button above them instead.
        inputAccessoryViewButtonLabel="Done"
        selectTextOnFocus={field.type !== 'text'}
        keyboardType={field.type === 'number' ? 'decimal-pad' : field.type === 'time' ? 'numbers-and-punctuation' : 'default'}
        placeholder={field.type === 'time' ? 'HH:MM' : undefined}
        placeholderTextColor={t.textTertiary}
        style={{
          minWidth: 64,
          minHeight: 44,
          textAlign: 'right',
          fontSize: 16,
          color: textIn(bad ? t.danger : t.accent, t),
          fontVariant: ['tabular-nums'],
        }}
      />
      {field.type === 'number' && field.unit ? <Txt variant="secondary">{field.unit}</Txt> : null}
    </View>
  );
}
