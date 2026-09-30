import { openDatabaseSync } from 'expo-sqlite';
import { bind } from 'store';

bind(openDatabaseSync('skillstreak.db'));
export * from 'store';
