import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Stack } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { Alert } from 'react-native';

import { createBackup, restoreBackup, validateBackup } from '@/core/backup';
import { useCore, useRefreshKey } from '@/core/CoreProvider';
import { toDateKey } from '@/core/time';
import { Button, Card, Screen, Txt } from '@/core/ui/primitives';

export default function BackupScreen() {
  const core = useCore();
  useRefreshKey(['settings:changed']);
  const [busy, setBusy] = useState(false);
  const lastExport = core.settings.getRaw<number | null>('core.state', 'lastBackupAt', null);

  const exportNow = async () => {
    setBusy(true);
    try {
      const backup = await createBackup(core.db, core.backupTables());
      const file = new File(Paths.cache, `better-me-backup-${toDateKey(new Date())}.json`);
      file.create({ overwrite: true });
      await file.write(JSON.stringify(backup));
      await Sharing.shareAsync(file.uri, { UTI: 'public.json', mimeType: 'application/json' });
      await core.settings.set('core.state', 'lastBackupAt', Date.now());
    } catch (e) {
      Alert.alert('Export failed', String(e));
    } finally {
      setBusy(false);
    }
  };

  const importNow = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
      if (res.canceled) return;
      const text = await new File(res.assets[0].uri).text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('That file is not valid JSON.');
      }
      const backup = validateBackup(parsed, await core.schemaVersions());
      Alert.alert(
        'Replace all data?',
        `This replaces everything in the app with the backup from ${new Date(backup.exportedAt).toLocaleString()}. This cannot be undone — export a backup first if unsure.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Replace',
            style: 'destructive',
            onPress: async () => {
              setBusy(true);
              try {
                const r = await restoreBackup(core.db, backup, core.backupTables());
                await core.settings.load();
                await core.registry.load();
                core.events.emit('backup:imported', {});
                Alert.alert('Restored', `${r.rows} records restored.`);
              } catch (e) {
                Alert.alert('Import failed', String(e));
              } finally {
                setBusy(false);
              }
            },
          },
        ],
      );
    } catch (e) {
      Alert.alert('Import failed', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Backup & restore' }} />
      <Card>
        <Txt variant="headline">Export</Txt>
        <Txt variant="secondary">
          Sideloaded apps lose their data if deleted or if a signature can&apos;t be refreshed in time. Save a backup to Files,
          iCloud Drive or send it to yourself.
        </Txt>
        <Txt variant="caption">Last export: {lastExport ? new Date(lastExport).toLocaleString() : 'never'}</Txt>
        <Button title="Export backup" icon="square.and.arrow.up" onPress={exportNow} disabled={busy} />
      </Card>
      <Card>
        <Txt variant="headline">Restore</Txt>
        <Txt variant="secondary">Pick a Better Me backup (.json). All current data is replaced.</Txt>
        <Button title="Import backup" icon="square.and.arrow.down" kind="soft" onPress={importNow} disabled={busy} />
      </Card>
    </Screen>
  );
}
