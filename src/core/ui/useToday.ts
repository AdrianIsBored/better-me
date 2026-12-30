import { useEffect, useState } from 'react';

import { useCore } from '../CoreProvider';
import { toDateKey, type DateKey } from '../time';

/** Today's date key, updating at midnight while the app is open. */
export function useToday(): DateKey {
  const core = useCore();
  const [today, setToday] = useState(() => toDateKey(new Date()));
  useEffect(() => {
    const check = () => setToday(toDateKey(new Date()));
    const off = core.events.on('app:foreground', check);
    const timer = setInterval(check, 60_000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, [core]);
  return today;
}
