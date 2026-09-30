// expo-sqlite 57.0.3 web/SQLiteModule.ts (MIT, Copyright 2015-present 650 Industries) for a Vite
// build: the worker is created from a module-relative URL so the bundler emits it, and the 'expo'
// imports come from the shim next to this file. Every method is the original's call into the worker.
import { invokeWorkerAsync, invokeWorkerSync, workerMessageHandler } from 'expo-sqlite-web/WorkerChannel';
import { NativeModule, registerWebModule } from './expo';

let worker: Worker | null = null;
let nextNativeDatabaseId = 0;
let nextNativeStatementId = 0;
let nextNativeSessionId = 0;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../sqlite.worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event) => {
      if (event.data.type === 'onDatabaseChange') {
        SQLiteModuleInstance.emit(event.data.type, event.data.data);
        return;
      }
      workerMessageHandler(event);
    });
  }
  return worker;
}

const callAsync = (type: string, data: unknown) => invokeWorkerAsync(getWorker(), type, data);
const callSync = (type: string, data: unknown) => invokeWorkerSync(getWorker(), type, data);

// web worker works on Uint8Array, but session methods accept ArrayBuffer too
function convertChangesetInput(changeset: Uint8Array | ArrayBuffer): Uint8Array {
  return ArrayBuffer.isView(changeset) ? changeset : new Uint8Array(changeset);
}

class NativeDatabase {
  public readonly id: number;

  constructor(
    public readonly databasePath: string,
    public readonly options?: Record<string, unknown>,
    private serializedData?: Uint8Array,
  ) {
    this.id = nextNativeDatabaseId++;
  }

  private open() {
    return { nativeDatabaseId: this.id, databasePath: this.databasePath, options: this.options ?? {}, serializedData: this.serializedData };
  }
  initAsync = () => callAsync('open', this.open());
  initSync = () => void callSync('open', this.open());
  isInTransactionAsync = (): Promise<boolean> => callAsync('isInTransaction', { nativeDatabaseId: this.id });
  isInTransactionSync = (): boolean => callSync('isInTransaction', { nativeDatabaseId: this.id });
  closeAsync = () => callAsync('close', { nativeDatabaseId: this.id });
  closeSync = () => void callSync('close', { nativeDatabaseId: this.id });
  execAsync = (source: string) => callAsync('exec', { nativeDatabaseId: this.id, source });
  execSync = (source: string) => void callSync('exec', { nativeDatabaseId: this.id, source });
  serializeAsync = (schemaName: string): Promise<Uint8Array> => callAsync('serialize', { nativeDatabaseId: this.id, schemaName });
  serializeSync = (schemaName: string): Uint8Array => callSync('serialize', { nativeDatabaseId: this.id, schemaName });
  prepareAsync = (s: NativeStatement, source: string) => callAsync('prepare', { nativeDatabaseId: this.id, nativeStatementId: s.id, source });
  prepareSync = (s: NativeStatement, source: string) => void callSync('prepare', { nativeDatabaseId: this.id, nativeStatementId: s.id, source });
  createSessionAsync = (s: NativeSession, dbName: string) => callAsync('sessionCreate', { nativeDatabaseId: this.id, nativeSessionId: s.id, dbName });
  createSessionSync = (s: NativeSession, dbName: string) => void callSync('sessionCreate', { nativeDatabaseId: this.id, nativeSessionId: s.id, dbName });
  loadExtensionAsync(): Promise<void> {
    throw new Error('Not implemented on web');
  }
  loadExtensionSync(): void {
    throw new Error('Not implemented on web');
  }
}

class NativeStatement {
  public readonly id: number;

  constructor() {
    this.id = nextNativeStatementId++;
  }

  private with(database: NativeDatabase, extra: Record<string, unknown> = {}) {
    return { nativeDatabaseId: database.id, nativeStatementId: this.id, ...extra };
  }
  runAsync = (db: NativeDatabase, bindParams: unknown, bindBlobParams: unknown, shouldPassAsArray: boolean) =>
    callAsync('run', this.with(db, { bindParams, bindBlobParams, shouldPassAsArray }));
  runSync = (db: NativeDatabase, bindParams: unknown, bindBlobParams: unknown, shouldPassAsArray: boolean) =>
    callSync('run', this.with(db, { bindParams, bindBlobParams, shouldPassAsArray }));
  stepAsync = (db: NativeDatabase) => callAsync('step', this.with(db));
  stepSync = (db: NativeDatabase) => callSync('step', this.with(db));
  getAllAsync = (db: NativeDatabase) => callAsync('getAll', this.with(db));
  getAllSync = (db: NativeDatabase) => callSync('getAll', this.with(db));
  resetAsync = (db: NativeDatabase) => callAsync('reset', this.with(db));
  resetSync = (db: NativeDatabase) => void callSync('reset', this.with(db));
  getColumnNamesAsync = () => callAsync('getColumnNames', { nativeStatementId: this.id });
  getColumnNamesSync = () => callSync('getColumnNames', { nativeStatementId: this.id });
  finalizeAsync = (db: NativeDatabase) => callAsync('finalize', this.with(db));
  finalizeSync = (db: NativeDatabase) => void callSync('finalize', this.with(db));
}

export class NativeSession {
  public readonly id: number;

  constructor() {
    this.id = nextNativeSessionId++;
  }

  private with(database: NativeDatabase, extra: Record<string, unknown> = {}) {
    return { nativeDatabaseId: database.id, nativeSessionId: this.id, ...extra };
  }
  attachAsync = (db: NativeDatabase, table: string | null) => callAsync('sessionAttach', this.with(db, { table }));
  attachSync = (db: NativeDatabase, table: string | null) => void callSync('sessionAttach', this.with(db, { table }));
  enableAsync = (db: NativeDatabase, enabled: boolean) => callAsync('sessionEnable', this.with(db, { enabled }));
  enableSync = (db: NativeDatabase, enabled: boolean) => void callSync('sessionEnable', this.with(db, { enabled }));
  closeAsync = (db: NativeDatabase) => callAsync('sessionClose', this.with(db));
  closeSync = (db: NativeDatabase) => void callSync('sessionClose', this.with(db));
  createChangesetAsync = async (db: NativeDatabase): Promise<ArrayBuffer> => (await callAsync('sessionCreateChangeset', this.with(db))).buffer;
  createChangesetSync = (db: NativeDatabase): ArrayBuffer => callSync('sessionCreateChangeset', this.with(db)).buffer;
  createInvertedChangesetAsync = async (db: NativeDatabase): Promise<ArrayBuffer> =>
    (await callAsync('sessionCreateInvertedChangeset', this.with(db))).buffer;
  createInvertedChangesetSync = (db: NativeDatabase): ArrayBuffer => callSync('sessionCreateInvertedChangeset', this.with(db)).buffer;
  applyChangesetAsync = (db: NativeDatabase, changeset: Uint8Array | ArrayBuffer) =>
    callAsync('sessionApplyChangeset', this.with(db, { changeset: convertChangesetInput(changeset) }));
  applyChangesetSync = (db: NativeDatabase, changeset: Uint8Array | ArrayBuffer) =>
    void callSync('sessionApplyChangeset', this.with(db, { changeset: convertChangesetInput(changeset) }));
  invertChangesetAsync = async (db: NativeDatabase, changeset: Uint8Array | ArrayBuffer): Promise<ArrayBuffer> =>
    (await callAsync('sessionInvertChangeset', this.with(db, { changeset: convertChangesetInput(changeset) }))).buffer;
  invertChangesetSync = (db: NativeDatabase, changeset: Uint8Array | ArrayBuffer): ArrayBuffer =>
    callSync('sessionInvertChangeset', this.with(db, { changeset: convertChangesetInput(changeset) })).buffer;
}

export class SQLiteModule extends NativeModule {
  readonly defaultDatabaseDirectory = '.';
  readonly bundledExtensions = {};

  deleteDatabaseAsync = (databasePath: string) => callAsync('deleteDatabase', { databasePath });
  deleteDatabaseSync = (databasePath: string) => void callSync('deleteDatabase', { databasePath });
  async ensureDatabasePathExistsAsync(): Promise<void> {}
  ensureDatabasePathExistsSync(): void {}
  backupDatabaseAsync = (dest: NativeDatabase, destDatabaseName: string, source: NativeDatabase, sourceDatabaseName: string) =>
    callAsync('backupDatabase', { destNativeDatabaseId: dest.id, destDatabaseName, sourceNativeDatabaseId: source.id, sourceDatabaseName });
  backupDatabaseSync = (dest: NativeDatabase, destDatabaseName: string, source: NativeDatabase, sourceDatabaseName: string) =>
    void callSync('backupDatabase', { destNativeDatabaseId: dest.id, destDatabaseName, sourceNativeDatabaseId: source.id, sourceDatabaseName });
  importAssetDatabaseAsync = (databasePath: string, assetDatabasePath: string, forceOverwrite: boolean) =>
    callAsync('importAssetDatabase', { databasePath, assetDatabasePath, forceOverwrite });

  readonly NativeDatabase = NativeDatabase;
  readonly NativeStatement = NativeStatement;
  readonly NativeSession = NativeSession;
}

const SQLiteModuleInstance = registerWebModule(SQLiteModule, 'SQLiteModule');
export default SQLiteModuleInstance;
