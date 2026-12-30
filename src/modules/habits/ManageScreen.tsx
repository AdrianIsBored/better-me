import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { useAsync, useRefreshKey } from '@/core/CoreProvider';
import type { ModuleContext } from '@/core/module';
import { radius, spacing, useTheme } from '@/core/theme';
import { toDateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button, Card, Icon, IconButton, Screen, Txt } from '@/core/ui/primitives';

import { allHabits, deleteHabit, HABITS_COLOR, moveHabit, saveHabit, setArchived } from './data';
import { draftFrom, latestSchedule, scheduleFrom, type Habit, type HabitSlot } from './logic';
import { Chips, ScheduleEditor } from './ScheduleEditor';

const ICONS: SFSymbol[] = ['checkmark.circle', 'mouth', 'drop', 'moon.stars', 'sun.max', 'pills', 'shower', 'book', 'bed.double', 'heart', 'leaf', 'figure.walk'];
const COLORS = ['#7C6BD6', '#4F7DF3', '#3FA7C9', '#2FA36B', '#E08A3C', '#D9668B'];
const SLOT_OPTIONS: { value: HabitSlot; label: string }[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
  { value: 'both', label: 'Both' },
];

export function ManageScreen({ ctx }: { ctx: ModuleContext }) {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const refreshKey = useRefreshKey();
  const habits = useAsync(() => allHabits(ctx), [refreshKey]);
  /** A habit id, 'new', or null when nothing is open. */
  const [editing, setEditing] = useState<number | 'new' | null>(edit ? Number(edit) : null);

  if (!habits) return <Screen><Txt variant="secondary">Loading…</Txt></Screen>;
  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);
  const close = () => setEditing(null);

  return (
    <Screen>
      {active.map((h, i) =>
        editing === h.id ? (
          <Editor key={h.id} ctx={ctx} habit={h} onClose={close} />
        ) : (
          <Card key={h.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${h.name}`}
                onPress={() => setEditing(h.id)}
                style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <Icon name={h.icon as SFSymbol} color={h.color} />
                <View style={{ flex: 1 }}>
                  <Txt>{h.name}</Txt>
                  <Txt variant="caption">{describe(h)}</Txt>
                </View>
              </Pressable>
              <IconButton icon="chevron.up" accessibilityLabel={`Move ${h.name} up`} disabled={i === 0} onPress={() => void moveHabit(ctx, h.id, -1)} />
              <IconButton
                icon="chevron.down"
                accessibilityLabel={`Move ${h.name} down`}
                disabled={i === active.length - 1}
                onPress={() => void moveHabit(ctx, h.id, 1)}
              />
            </View>
          </Card>
        ),
      )}
      {editing === 'new' ? (
        <Editor ctx={ctx} onClose={close} />
      ) : (
        <Button title="Add habit" icon="plus" color={HABITS_COLOR} onPress={() => setEditing('new')} />
      )}
      {archived.length ? <Txt variant="caption">Archived</Txt> : null}
      {archived.map((h) => (
        <Card key={h.id}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Txt style={{ flex: 1 }}>{h.name}</Txt>
            <Button title="Restore" kind="soft" color={HABITS_COLOR} onPress={() => void setArchived(ctx, h.id, false)} />
            <Button title="Delete" kind="danger" onPress={() => confirmDelete(ctx, h)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

function describe(h: Habit): string {
  const slot = SLOT_OPTIONS.find((o) => o.value === h.slot)!.label.replace('Both', 'Morning and evening');
  const s = latestSchedule(h);
  if (!s) return `${slot} · not set up`;
  const when =
    s.kind === 'daily' ? 'every day' : s.kind === 'weekly' ? 'chosen weekdays' : s.kind === 'phases' ? 'phases' : `every ${s.n} days`;
  return `${slot} · ${when}`;
}

function confirmDelete(ctx: ModuleContext, h: Habit) {
  Alert.alert(`Delete ${h.name}?`, 'Its history is deleted too. This cannot be undone.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => void deleteHabit(ctx, h.id) },
  ]);
}

function Editor({ ctx, habit, onClose }: { ctx: ModuleContext; habit?: Habit; onClose: () => void }) {
  const t = useTheme();
  const rx = habit?.rx ?? false;
  const [name, setName] = useState(habit?.name ?? '');
  const [icon, setIcon] = useState(habit?.icon ?? ICONS[0]);
  const [color, setColor] = useState(habit?.color ?? COLORS[0]);
  const [slot, setSlot] = useState<HabitSlot>(habit?.slot ?? 'morning');
  const [draft, setDraft] = useState(() => {
    const today = toDateKey(new Date());
    // A new ordinary habit starts as daily; a prescription one starts with nothing picked.
    return draftFrom(habit ? latestSchedule(habit) : { kind: 'daily' }, today);
  });
  const schedule = scheduleFrom(draft);

  const save = async () => {
    await saveHabit(ctx, habit?.id ?? null, { name, icon, color, slot, schedule });
    haptics.success();
    onClose();
  };

  return (
    <Card>
      <TextInput
        accessibilityLabel="Habit name"
        placeholder="Name"
        placeholderTextColor={t.textTertiary}
        value={name}
        onChangeText={setName}
        returnKeyType="done"
        style={{ backgroundColor: t.track, color: t.text, borderRadius: radius.sm, padding: spacing.md, fontSize: 16 }}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {ICONS.map((i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Icon ${i.replace(/\./g, ' ')}`}
            accessibilityState={{ selected: i === icon }}
            onPress={() => setIcon(i)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: i === icon ? t.track : 'transparent' }}>
            <Icon name={i} size={22} color={color} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {COLORS.map((c, n) => (
          <Pressable
            key={c}
            accessibilityRole="button"
            accessibilityLabel={`Colour ${n + 1}`}
            accessibilityState={{ selected: c === color }}
            onPress={() => setColor(c)}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View
              style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c, borderWidth: c === color ? 3 : 0, borderColor: t.text }}
            />
          </Pressable>
        ))}
      </View>
      {rx ? (
        <>
          <Txt variant="headline">Your nights</Txt>
          <Txt variant="caption">{'Follow your prescriber\u2019s or the leaflet\u2019s instructions.'}</Txt>
        </>
      ) : (
        <Chips color={color} options={SLOT_OPTIONS} isOn={(v) => v === slot} onPress={setSlot} />
      )}
      <ScheduleEditor draft={draft} onChange={setDraft} rx={rx} color={color} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button title="Save" color={color} disabled={!name.trim() || !schedule} style={{ flex: 1 }} onPress={() => void save()} />
        <Button title="Cancel" kind="plain" color={color} onPress={onClose} />
      </View>
      {habit ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <Button
            title="Archive"
            kind="soft"
            color={color}
            onPress={() => {
              void setArchived(ctx, habit.id, true);
              onClose();
            }}
          />
          <Button title="Delete" kind="danger" onPress={() => confirmDelete(ctx, habit)} />
        </View>
      ) : null}
    </Card>
  );
}
