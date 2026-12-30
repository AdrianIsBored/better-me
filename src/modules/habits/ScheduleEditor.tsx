import { View } from 'react-native';

import { spacing, useTheme } from '@/core/theme';
import { addDays, daysBetween, fromDateKey, toDateKey, type DateKey } from '@/core/time';
import { Chip } from '@/core/ui/Chip';
import { Button, Txt } from '@/core/ui/primitives';
import { RulerWheel } from '@/core/ui/wheels';

import { emptyRule, type Choice, type RuleDraft, type ScheduleDraft } from './logic';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function Chips<T extends string | number>({
  options,
  isOn,
  onPress,
  color,
}: {
  options: { value: T; label: string }[];
  isOn: (v: T) => boolean;
  onPress: (v: T) => void;
  color: string;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} selected={isOn(o.value)} color={color} onPress={() => onPress(o.value)} />
      ))}
    </View>
  );
}

function choices(rx: boolean): { value: Choice; label: string }[] {
  const night = rx ? 'night' : 'day';
  return [
    { value: 'daily', label: `Every ${night}` },
    { value: 'everyOther', label: `Every other ${night}` },
    { value: 'weekly', label: 'Chosen weekdays' },
    ...(rx ? [] : [{ value: 'everyN' as const, label: 'Every few days' }]),
  ];
}

function DateWheel({ label, value, onChange, color }: { label: string; value: DateKey; onChange: (d: DateKey) => void; color: string }) {
  const today = toDateKey(new Date());
  const offset = daysBetween(today, value);
  const format = (v: number) =>
    fromDateKey(addDays(today, v)).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <RulerWheel
      label={label}
      accessibilityLabel={label}
      value={offset}
      min={Math.min(-365, offset)}
      max={Math.max(365, offset)}
      step={1}
      color={color}
      formatValue={format}
      onChange={(v) => onChange(addDays(today, v))}
    />
  );
}

/** Weekday chips or the "every few days" wheel, depending on the choice. */
function RuleDetail({ draft, onChange, color }: { draft: RuleDraft; onChange: (patch: Partial<RuleDraft>) => void; color: string }) {
  if (draft.choice === 'weekly') {
    return (
      <Chips
        color={color}
        options={DAYS.map((label, value) => ({ value, label }))}
        isOn={(d) => draft.days.includes(d)}
        onPress={(d) =>
          onChange({ days: draft.days.includes(d) ? draft.days.filter((x) => x !== d) : [...draft.days, d] })
        }
      />
    );
  }
  if (draft.choice === 'everyN') {
    return (
      <RulerWheel
        label="Every"
        accessibilityLabel="Days between"
        value={draft.n}
        min={2}
        max={30}
        step={1}
        color={color}
        formatValue={(v) => `${v} days`}
        onChange={(n) => onChange({ n })}
      />
    );
  }
  return null;
}

export function ScheduleEditor({
  draft,
  onChange,
  rx,
  color,
}: {
  draft: ScheduleDraft;
  onChange: (d: ScheduleDraft) => void;
  rx: boolean;
  color: string;
}) {
  const t = useTheme();
  const setPhase = (i: number, patch: Partial<RuleDraft>) =>
    onChange({ ...draft, phases: draft.phases.map((p, n) => (n === i ? { ...p, ...patch } : p)) });
  const addPhase = () => onChange({ ...draft, phases: [...draft.phases, emptyRule(toDateKey(new Date()))] });
  const first = rx ? 'First on night' : 'First day';

  return (
    <View style={{ gap: spacing.md }}>
      <Chips
        color={color}
        options={[...choices(rx), { value: 'phases' as const, label: 'Phases' }]}
        isOn={(v) => draft.choice === v}
        onPress={(choice) =>
          onChange({
            ...draft,
            choice,
            phases: choice === 'phases' && !draft.phases.length ? [emptyRule(toDateKey(new Date()))] : draft.phases,
          })
        }
      />
      {draft.choice === 'phases' ? (
        <>
          {draft.phases.map((p, i) => (
            <View key={i} style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: t.separator, paddingTop: spacing.sm }}>
              <Txt variant="caption">{`Phase ${i + 1}`}</Txt>
              <DateWheel label="Starts" value={p.start} color={color} onChange={(start) => setPhase(i, { start })} />
              <Chips color={color} options={choices(rx)} isOn={(v) => p.choice === v} onPress={(choice) => setPhase(i, { choice })} />
              <RuleDetail draft={p} color={color} onChange={(patch) => setPhase(i, patch)} />
              {draft.phases.length > 1 ? (
                <Button
                  title="Remove phase"
                  kind="plain"
                  color={color}
                  onPress={() => onChange({ ...draft, phases: draft.phases.filter((_, n) => n !== i) })}
                />
              ) : null}
            </View>
          ))}
          <Button title="Add phase" icon="plus" kind="soft" color={color} onPress={addPhase} />
          <Txt variant="caption">Each phase needs its own start date and schedule.</Txt>
        </>
      ) : (
        <>
          <RuleDetail
            draft={{ ...draft, choice: draft.choice }}
            color={color}
            onChange={(patch) => onChange({ ...draft, ...patch, choice: draft.choice })}
          />
          {draft.choice === 'everyOther' || draft.choice === 'everyN' ? (
            <DateWheel label={first} value={draft.start} color={color} onChange={(start) => onChange({ ...draft, start })} />
          ) : null}
        </>
      )}
    </View>
  );
}
