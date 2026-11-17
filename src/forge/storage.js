/**
 * Forge KVS adapter — the only module that imports `@forge/kvs`.
 *
 * Keys are installation-scoped by Forge. The service layer owns the key layout
 * and all validation; this adapter only provides get/set/prefix-list.
 */

import { kvs, WhereConditions } from '@forge/kvs';
import { storageError } from './errors.js';

export function createKvsStore() {
  return {
    async get(key) {
      try {
        return await kvs.get(key);
      } catch {
        throw storageError();
      }
    },

    async set(key, value) {
      try {
        await kvs.set(key, value);
      } catch {
        throw storageError();
      }
    },

    async list(prefix, limit) {
      try {
        const result = await kvs
          .query()
          .where('key', WhereConditions.beginsWith(prefix))
          .limit(Math.min(Math.max(1, limit), 100))
          .getMany();
        return (Array.isArray(result.results) ? result.results : []).map((entry) => ({
          key: entry.key,
          value: entry.value
        }));
      } catch {
        throw storageError();
      }
    }
  };
}
