import AsyncStorage from '@react-native-async-storage/async-storage';

import { AUTH_STORAGE_KEY, DEMO_CREDENTIALS } from '@/constants/auth';
import { TASKS_STORAGE_KEY } from '@/constants/tasks';
import { selectIsAuthenticated, useAuthStore } from '@/features/auth/authStore';
import { useTaskStore } from '@/features/tasks/taskStore';
import type { Task } from '@/features/tasks/taskTypes';
import { appStorage } from '@/services/appStorage';
import {
  bootstrapPersistence,
  getUITestSeedTasks,
  isUITestAuthedRun,
  isUITestRun,
} from '@/testing/uiTestHarness';

const seededTask: Task = {
  id: 'seeded-task',
  title: 'Seeded task',
  description: 'Injected through the launch arguments.',
  priority: 'high',
  dueDate: '2026-12-01',
  completed: false,
  createdAt: '2026-11-30T09:00:00.000Z',
};

const persistedTask: Task = {
  ...seededTask,
  id: 'persisted-task',
  title: 'Persisted task',
};

function percentEncode(character: string): string {
  return `%${character.charCodeAt(0).toString(16).toUpperCase()}`;
}

function encodeLaunchValue(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, percentEncode);
}

async function persistPreviousSession(): Promise<void> {
  await appStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      state: {
        user: {
          id: 'returning-user',
          email: 'returning@example.com',
          name: 'Returning User',
        },
        token: 'persisted-token',
      },
      version: 0,
    }),
  );
  await appStorage.setItem(
    TASKS_STORAGE_KEY,
    JSON.stringify({ state: { tasks: [persistedTask] }, version: 0 }),
  );
}

describe('uiTestHarness', () => {
  describe('launch flags', () => {
    it('treats only an explicit true as a UI test run', () => {
      expect(isUITestRun({ isUITest: true })).toBe(true);
      expect(isUITestRun({ isUITest: false })).toBe(false);
      expect(isUITestRun({})).toBe(false);
    });

    it('treats only an explicit true as an authenticated UI test run', () => {
      expect(isUITestAuthedRun({ isUITestAuthed: true })).toBe(true);
      expect(isUITestAuthedRun({ isUITestAuthed: false })).toBe(false);
      expect(isUITestAuthedRun({})).toBe(false);
    });
  });

  describe('getUITestSeedTasks', () => {
    it('returns the tasks encoded in the launch argument', () => {
      expect(
        getUITestSeedTasks({ uiTestTasks: JSON.stringify([seededTask]) }),
      ).toEqual([seededTask]);
    });

    it('returns the tasks of a percent-encoded list, as Android sends it', () => {
      const task: Task = { ...seededTask, title: 'Buy "oat" milk (Zoë\'s)!' };
      const encoded = encodeLaunchValue(JSON.stringify([task]));

      expect(encoded).toMatch(/^%5B[A-Za-z0-9_.~%-]+%5D$/);
      expect(getUITestSeedTasks({ uiTestTasks: encoded })).toEqual([task]);
    });

    it.each([
      ['a missing argument', undefined],
      ['an empty argument', ''],
      ['malformed JSON', '[{"id":'],
      ['JSON that is not a list', JSON.stringify({ id: 'single-task' })],
      ['a broken percent sequence', '%5B%7B%22id%'],
      [
        'an encoded value that is not a list',
        encodeLaunchValue(JSON.stringify({ id: 'single-task' })),
      ],
    ])('returns no tasks for %s', (_, uiTestTasks) => {
      expect(getUITestSeedTasks({ uiTestTasks })).toEqual([]);
    });
  });

  describe('bootstrapPersistence', () => {
    beforeEach(async () => {
      await AsyncStorage.clear();
      useAuthStore.setState({
        user: null,
        token: null,
        isSubmitting: false,
        authError: null,
        hasHydrated: false,
      });
      useTaskStore.setState({ tasks: [] });
      await persistPreviousSession();
    });

    it('restores the persisted session and tasks outside UI tests', async () => {
      await bootstrapPersistence(false);

      const auth = useAuthStore.getState();
      expect(auth.hasHydrated).toBe(true);
      expect(auth.token).toBe('persisted-token');
      expect(selectIsAuthenticated(auth)).toBe(true);
      expect(useTaskStore.getState().tasks).toEqual([persistedTask]);
    });

    it('starts a UI test from a clean, signed-out state', async () => {
      await bootstrapPersistence(true);

      expect(selectIsAuthenticated(useAuthStore.getState())).toBe(false);
      expect(useTaskStore.getState().tasks).toEqual([]);
      expect((await appStorage.getItem(AUTH_STORAGE_KEY)) ?? '').not.toContain(
        'persisted-token',
      );
      expect((await appStorage.getItem(TASKS_STORAGE_KEY)) ?? '').not.toContain(
        persistedTask.id,
      );
    });

    it('signs in the demo user for an authenticated UI test', async () => {
      await bootstrapPersistence(true, true);

      const auth = useAuthStore.getState();
      expect(selectIsAuthenticated(auth)).toBe(true);
      expect(auth.user?.email).toBe(DEMO_CREDENTIALS.email);
      expect(auth.token).toBe('demo-session-token');
    });

    it('seeds the launch-argument tasks instead of persisted ones', async () => {
      await bootstrapPersistence(true, true, [seededTask]);

      expect(useTaskStore.getState().tasks).toEqual([seededTask]);
    });
  });
});
