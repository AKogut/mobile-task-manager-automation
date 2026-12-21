import AsyncStorage from '@react-native-async-storage/async-storage';

type Storage = Pick<typeof AsyncStorage, 'getItem' | 'setItem' | 'removeItem'>;

export function inOrder(storage: Storage): Storage {
  let last: Promise<unknown> = Promise.resolve();

  function next<Result>(run: () => Promise<Result>): Promise<Result> {
    const result = last.then(run);
    last = result.catch(() => undefined);

    return result;
  }

  return {
    getItem: key => next(() => storage.getItem(key)),
    setItem: (key, value) => next(() => storage.setItem(key, value)),
    removeItem: key => next(() => storage.removeItem(key)),
  };
}

export const appStorage = inOrder(AsyncStorage);
