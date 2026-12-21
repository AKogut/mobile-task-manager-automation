import AsyncStorage from '@react-native-async-storage/async-storage';

import { AUTH_STORAGE_KEY } from '@/constants/auth';
import { inOrder } from '@/services/appStorage';
import { bootstrapPersistence } from '@/testing/uiTestHarness';

function storageWithDelays(delays: number[]) {
  const values = new Map<string, string>();
  const wait = () =>
    new Promise(resolve => {
      setTimeout(resolve, delays.shift() ?? 0);
    });

  return {
    getItem: async (key: string) => {
      await wait();
      return values.get(key) ?? null;
    },
    setItem: async (key: string, value: string) => {
      await wait();
      values.set(key, value);
    },
    removeItem: async (key: string) => {
      await wait();
      values.delete(key);
    },
  };
}

describe('appStorage', () => {
  it('keeps the last value when the first write takes longer', async () => {
    const storage = inOrder(storageWithDelays([20, 0]));

    await Promise.all([
      storage.setItem('key', 'first'),
      storage.setItem('key', 'second'),
    ]);

    await expect(storage.getItem('key')).resolves.toBe('second');
  });

  it('reads and removes after the writes that came before', async () => {
    const storage = inOrder(storageWithDelays([20, 10, 0]));

    const written = storage.setItem('key', 'value');
    const read = storage.getItem('key');
    const removed = storage.removeItem('key');

    await expect(read).resolves.toBe('value');
    await Promise.all([written, removed]);
    await expect(storage.getItem('key')).resolves.toBeNull();
  });

  it('goes on after a write that failed, and reports the failure', async () => {
    const values = storageWithDelays([]);
    const storage = inOrder({
      ...values,
      setItem: async (key, value) => {
        if (value === 'too large') {
          throw new Error('database or disk is full');
        }
        await values.setItem(key, value);
      },
    });

    const failed = storage.setItem('key', 'too large');
    const written = storage.setItem('key', 'small');

    await expect(failed).rejects.toThrow('database or disk is full');
    await written;
    await expect(storage.getItem('key')).resolves.toBe('small');
  });

  it('keeps a sign-in that follows the start at once', async () => {
    const saved = new Map<string, string>();
    const delays = [30, 0];
    jest.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => {
      const delay = key === AUTH_STORAGE_KEY ? delays.shift() : 0;
      await new Promise(resolve => {
        setTimeout(resolve, delay);
      });
      saved.set(key, value);
    });

    await bootstrapPersistence(true, true);
    await new Promise(resolve => {
      setTimeout(resolve, 60);
    });

    expect(delays).toEqual([]);
    expect(saved.get(AUTH_STORAGE_KEY)).toContain('demo-session-token');
  });
});
