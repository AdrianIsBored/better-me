import { useCore, useRefreshKey } from '../CoreProvider';
import { Screen, Txt } from './primitives';

/** A module's own tab. Tab routes stay one line long. */
export function ModuleTab({ id, title }: { id: string; title: string }) {
  const core = useCore();
  useRefreshKey(['module:toggled', 'backup:imported']);
  const Page = core.registry.isEnabled(id) ? core.registry.get(id)?.page : undefined;
  if (!Page) return <Screen title={title}><Txt variant="secondary">Switch {title} on in Settings.</Txt></Screen>;
  return <Page ctx={core.ctx(id)} />;
}
