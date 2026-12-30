import type { ModuleContext } from '@/core/module';
import { fromDateKey, type DateKey } from '@/core/time';
import { haptics } from '@/core/ui/haptics';
import { Button } from '@/core/ui/primitives';
import { YearGrid } from '@/core/ui/YearGrid';

import { markWent, unmarkWent } from './data';
import { GYM_COLOR } from './GymCard';
import { count, setLevels } from './logic';
import { shortDate } from './parts';

/** A year of gym days. Tap a square to see or fill in that day. */
export function GymGrid({ ctx, today, sets }: { ctx: ModuleContext; today: DateKey; sets: ReadonlyMap<DateKey, number> }) {
  const describe = (date: DateKey) => {
    const n = sets.get(date);
    return `${shortDate(fromDateKey(date))} · ${n === undefined ? 'no gym' : n ? count(n, 'set') : 'went'}`;
  };

  return (
    <YearGrid
      today={today}
      levels={setLevels(sets)}
      color={GYM_COLOR}
      label={`Gym calendar, ${count(sets.size, 'day')} in the last year`}
      describe={describe}
      hint="Darker means more sets. Tap a day to see it or mark that you went.">
      {(date) => {
        const n = sets.get(date);
        if (n) return null;
        return (
          <Button
            title={n === undefined ? 'I went' : 'Remove'}
            kind={n === undefined ? 'soft' : 'plain'}
            color={GYM_COLOR}
            onPress={() => {
              haptics.success();
              void (n === undefined ? markWent : unmarkWent)(ctx, date);
            }}
          />
        );
      }}
    </YearGrid>
  );
}
