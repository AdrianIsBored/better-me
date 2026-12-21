import { useState } from 'react';
import { Pressable, Switch, TextInput, View } from 'react-native';

import { useCore, useRefreshKey } from '../CoreProvider';
import type { SettingField, SettingValue } from '../settingsSchema';
import { radius, spacing, useTheme } from '../theme';
import { Group, Row, Txt } from './primitives';

/** Renders a settings namespace from its schema. Used for core and every module. */
export function SettingsForm({ namespace }: { namespace: string }) {
  const core = useCore();
  const refresh = useRefreshKey(['settings:changed', 'backup:imported']);
  const fields = core.settings.schema(namespace);
  const values = core.settings.all(namespace);
  void refresh;

  const visible = fields.filter((f) => !f.visibleIf || values[f.visibleIf.key] === f.visibleIf.equals);
  return (
    <Group>
      {visible.map((f, i) => (
        <Field
          key={f.key}
          field={f}
          value={values[f.key]}
          last={i === visible.length - 1}
          onChange={(v) => core.settings.set(namespace, f.key, v)}
        />
      ))}
    </Group>
  );
}

function Field({
  field,
  value,
  onChange,
  last,
}: {
  field: SettingField;
  value: SettingValue;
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
          right={<Switch value={value as boolean} onValueChange={onChange} trackColor={{ true: t.accent }} />}
        />
      );
    case 'select':
      return (
        <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm, borderBottomWidth: last ? 0 : 0.5, borderBottomColor: t.separator }}>
          <Txt>{field.label}</Txt>
          {field.help ? <Txt variant="caption">{field.help}</Txt> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {field.options.map((o) => {
              const on = o.value === value;
              return (
                <Pressable
                  key={o.value}
                  onPress={() => onChange(o.value)}
                  style={{
                    paddingHorizontal: spacing.md,
                    paddingVertical: 7,
                    borderRadius: radius.pill,
                    backgroundColor: on ? t.accent : t.track,
                  }}>
                  <Txt style={{ color: on ? '#fff' : t.text, fontSize: 14, fontWeight: '500' }}>{o.label}</Txt>
                </Pressable>
              );
            })}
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
          right={<InlineInput key={String(value)} field={field} value={value} onCommit={onChange} />}
        />
      );
  }
}

function InlineInput({
  field,
  value,
  onCommit,
}: {
  field: SettingField;
  value: SettingValue;
  onCommit: (v: SettingValue) => void;
}) {
  const t = useTheme();
  const [text, setText] = useState(String(value));
  const [bad, setBad] = useState(false);

  const commit = () => {
    if (field.type === 'number') {
      const n = Number(text.replace(',', '.'));
      if (!Number.isFinite(n)) return reject();
      const clamped = Math.min(field.max ?? Infinity, Math.max(field.min ?? -Infinity, n));
      setBad(false);
      onCommit(clamped);
      setText(String(clamped));
    } else if (field.type === 'time') {
      const m = text.trim().match(/^(\d{1,2})[:.]?(\d{2})$/);
      if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return reject();
      const v = `${m[1].padStart(2, '0')}:${m[2]}`;
      setBad(false);
      onCommit(v);
      setText(v);
    } else {
      onCommit(text);
    }
  };
  const reject = () => {
    setBad(true);
    setText(String(value));
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <TextInput
        value={text}
        onChangeText={setText}
        onEndEditing={commit}
        returnKeyType="done"
        keyboardType={field.type === 'number' ? 'decimal-pad' : field.type === 'time' ? 'numbers-and-punctuation' : 'default'}
        placeholder={field.type === 'time' ? 'HH:MM' : undefined}
        style={{
          minWidth: 64,
          textAlign: 'right',
          fontSize: 16,
          color: bad ? t.danger : t.accent,
          fontVariant: ['tabular-nums'],
        }}
      />
      {field.type === 'number' && field.unit ? <Txt variant="secondary">{field.unit}</Txt> : null}
    </View>
  );
}
