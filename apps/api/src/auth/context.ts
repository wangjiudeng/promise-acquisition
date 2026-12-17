import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * 当前请求是谁。
 *
 * 用 AsyncLocalStorage 而不是把 userId 一层层往下传：
 * 少写几十个参数，也不会出现某个查询忘了带 user_id 就串号的灾难。
 */
const als = new AsyncLocalStorage<{ userId: string }>();

export function runAsUser<T>(userId: string, fn: () => T): T {
  return als.run({ userId }, fn);
}

export function currentUserId(): string | undefined {
  return als.getStore()?.userId;
}
