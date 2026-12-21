import * as Clipboard from 'expo-clipboard';
import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useAsync, useCore } from '@/core/CoreProvider';
import { Button, Card, Group, Row, Screen, SectionTitle, Txt } from '@/core/ui/primitives';
import { isExpoGo, widgetSyncStatus } from '@/core/widgetSync';

interface NativeDiag {
  configured: string;
  resolved: string;
  resolvedHasContainer: boolean;
  provisioned: string[];
  provisionedWithContainer: string[];
  bundleId: string;
}

/** Reads app id + app groups out of an embedded.mobileprovision (a signed blob with a plain-text plist inside). */
async function readProfile(...parts: string[]): Promise<{ appId: string; groups: string[] } | string> {
  try {
    const file = new File(Paths.bundle, ...parts);
    if (!file.exists) return 'not found';
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
    const ents = text.match(/<key>Entitlements<\/key>\s*<dict>([\s\S]*?)<\/dict>/)?.[1] ?? '';
    const appId = ents.match(/<key>application-identifier<\/key>\s*<string>([^<]*)<\/string>/)?.[1] ?? '?';
    const groupsBlock = ents.match(/<key>com\.apple\.security\.application-groups<\/key>\s*<array>([\s\S]*?)<\/array>/)?.[1] ?? '';
    const groups = [...groupsBlock.matchAll(/<string>([^<]*)<\/string>/g)].map((m) => m[1]);
    return { appId, groups };
  } catch (e) {
    return `error: ${String(e)}`;
  }
}

/** Explains why the widget does (or doesn't) get data. Share the report with Claude. */
export default function WidgetDiagnostics() {
  const core = useCore();
  const [tick, setTick] = useState(0);

  const data = useAsync(async () => {
    const native = requireOptionalNativeModule<{ appGroupDiagnostics?: NativeDiag; widgetsDirectory?: string | null }>('ExpoWidgets');
    const app = await readProfile('embedded.mobileprovision');
    const ext = await readProfile('PlugIns', 'ExpoWidgetsTarget.appex', 'embedded.mobileprovision');
    let shared: string[] = [];
    try {
      shared = Object.keys(Paths.appleSharedContainers ?? {});
    } catch {
      shared = [];
    }
    return {
      native: native?.appGroupDiagnostics ?? null,
      nativeLoaded: !!native,
      widgetsDirectory: native?.widgetsDirectory ?? null,
      app,
      ext,
      shared,
    };
  }, [tick]);

  const s = widgetSyncStatus;
  const report = JSON.stringify(
    {
      expoGo: isExpoGo,
      ...data,
      lastPushAt: s.lastPushAt ? new Date(s.lastPushAt).toISOString() : null,
      lastError: s.lastError,
      loadError: s.loadError,
      lastItems: s.lastProps?.items.map((i) => `${i.name}: ${i.short}`) ?? null,
    },
    null,
    2,
  );

  const fmtProfile = (p: { appId: string; groups: string[] } | string | undefined) =>
    !p ? '…' : typeof p === 'string' ? p : `${p.appId}\ngroups: ${p.groups.join(', ') || 'NONE'}`;

  const n = data?.native;
  const verdict = !data
    ? 'Checking…'
    : isExpoGo
      ? 'Expo Go has no widgets.'
      : !data.nativeLoaded
        ? 'Widget module missing from this build.'
        : n && n.resolvedHasContainer
          ? n.resolved === n.configured
            ? '✓ App Group works as configured.'
            : `✓ Using renamed App Group "${n.resolved}" (patched lookup).`
          : '✗ No usable App Group — the widget cannot see app data.';

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Widget diagnostics' }} />
      <Card>
        <Txt variant="headline">{verdict}</Txt>
        <Txt variant="caption">
          Last widget update: {s.lastPushAt ? new Date(s.lastPushAt).toLocaleTimeString() : 'never'}
          {s.lastError ? ` · error: ${s.lastError}` : ''}
        </Txt>
        <Button
          title="Push widget data now"
          kind="soft"
          onPress={async () => {
            await core.syncProgress();
            setTick((t) => t + 1);
          }}
        />
        <Button
          title="Copy report"
          kind="plain"
          onPress={async () => {
            await Clipboard.setStringAsync(report);
            Alert.alert('Copied', 'Paste it to Claude.');
          }}
        />
      </Card>

      <SectionTitle>App Group</SectionTitle>
      <Group>
        <Row title="Configured" value={n?.configured || '—'} />
        <Row title="Resolved" value={n?.resolved || '—'} />
        <Row title="Has shared container" value={n ? (n.resolvedHasContainer ? 'yes' : 'NO') : '—'} />
        <Row title="Shared containers (app)" subtitle={data?.shared.join(', ') || 'none'} last />
      </Group>

      <SectionTitle>Signing (from Sideloadly)</SectionTitle>
      <Group>
        <Row title="App profile" subtitle={fmtProfile(data?.app)} />
        <Row title="Widget profile" subtitle={fmtProfile(data?.ext)} last />
      </Group>
    </Screen>
  );
}
