// expo-sqlite's hooks.js imports `Asset` for `importDatabaseFromAssetAsync`, which the web never calls.
export class Asset {
  static fromModule(): never {
    throw new Error('expo-asset is not available on the web');
  }
}
