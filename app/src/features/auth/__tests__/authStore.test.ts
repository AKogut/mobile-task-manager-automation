import AsyncStorage from '@react-native-async-storage/async-storage';

import { AUTH_STORAGE_KEY, DEMO_CREDENTIALS } from '@/constants/auth';
import { selectIsAuthenticated, useAuthStore } from '@/features/auth/authStore';
import { appStorage } from '@/services/appStorage';
import * as fakeAuthService from '@/features/auth/fakeAuthService';

const initialAuthState = {
  user: null,
  token: null,
  isSubmitting: false,
  authError: null,
  hasHydrated: true,
};

async function waitForPersistedState(): Promise<void> {
  await new Promise(resolve => {
    setTimeout(() => {
      resolve(undefined);
    }, 0);
  });
}

describe('authStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useAuthStore.setState(initialAuthState);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs in with valid credentials and marks the user authenticated', async () => {
    await useAuthStore
      .getState()
      .login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);

    const state = useAuthStore.getState();
    expect(state.user?.email).toBe(DEMO_CREDENTIALS.email);
    expect(state.token).toBe('demo-session-token');
    expect(state.authError).toBeNull();
    expect(selectIsAuthenticated(state)).toBe(true);
  });

  it('stores a readable auth error for invalid credentials', async () => {
    await useAuthStore
      .getState()
      .login(DEMO_CREDENTIALS.email, 'wrong-password');

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.authError).toBe(
      'Invalid email or password. Please try again.',
    );
    expect(selectIsAuthenticated(state)).toBe(false);
  });

  it('clears the current session on logout', async () => {
    await useAuthStore
      .getState()
      .login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);

    useAuthStore.getState().logout();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.authError).toBeNull();
    expect(selectIsAuthenticated(state)).toBe(false);
  });

  it('persists only the session fields needed for restore', async () => {
    await useAuthStore
      .getState()
      .login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);
    await waitForPersistedState();

    const persistedState = await appStorage.getItem(AUTH_STORAGE_KEY);

    expect(persistedState).toContain(DEMO_CREDENTIALS.email);
    expect(persistedState).toContain('demo-session-token');
    expect(persistedState).not.toContain('isSubmitting');
    expect(persistedState).not.toContain('authError');
  });

  it('clears a displayed auth error', async () => {
    await useAuthStore
      .getState()
      .login(DEMO_CREDENTIALS.email, 'wrong-password');
    expect(useAuthStore.getState().authError).not.toBeNull();

    useAuthStore.getState().clearAuthError();

    expect(useAuthStore.getState().authError).toBeNull();
  });

  it('flags the submission while the credentials are being checked', async () => {
    const pendingLogin = useAuthStore
      .getState()
      .login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);

    expect(useAuthStore.getState().isSubmitting).toBe(true);

    await pendingLogin;

    expect(useAuthStore.getState().isSubmitting).toBe(false);
  });

  it('shows a generic message when the auth service fails without an Error', async () => {
    jest
      .spyOn(fakeAuthService, 'authenticate')
      .mockRejectedValueOnce('network unavailable');

    await useAuthStore
      .getState()
      .login(DEMO_CREDENTIALS.email, DEMO_CREDENTIALS.password);

    const state = useAuthStore.getState();
    expect(state.authError).toBe('Something went wrong. Please try again.');
    expect(state.isSubmitting).toBe(false);
    expect(selectIsAuthenticated(state)).toBe(false);
  });

  it('restores a persisted session and marks the store hydrated', async () => {
    useAuthStore.setState({ ...initialAuthState, hasHydrated: false });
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

    await useAuthStore.persist.rehydrate();

    const state = useAuthStore.getState();
    expect(state.hasHydrated).toBe(true);
    expect(state.user?.email).toBe('returning@example.com');
    expect(state.token).toBe('persisted-token');
    expect(selectIsAuthenticated(state)).toBe(true);
  });
});
