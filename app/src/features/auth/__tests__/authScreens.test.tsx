import {
  act,
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';

import { APP_NAME } from '@/constants/app';
import { DEMO_CREDENTIALS } from '@/constants/auth';
import { TestIds } from '@/constants/testIds';
import { selectIsAuthenticated, useAuthStore } from '@/features/auth/authStore';
import { AuthError } from '@/features/auth/authTypes';
import * as fakeAuthService from '@/features/auth/fakeAuthService';
import { LoginScreen } from '@/screens/LoginScreen';
import { SettingsScreen } from '@/screens/SettingsScreen';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockGoBack = jest.fn();
const settingsNavigation = { goBack: mockGoBack } as never;
const activeRenderers: ReactTestRenderer[] = [];

const demoSession = {
  user: {
    id: 'demo-user',
    email: DEMO_CREDENTIALS.email,
    name: 'Demo User',
  },
  token: 'demo-session-token',
};

function flushPromises(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

async function render(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer: ReactTestRenderer | null = null;

  await act(async () => {
    renderer = create(element);
    await flushPromises();
  });

  if (!renderer) {
    throw new Error('Expected a rendered component');
  }

  activeRenderers.push(renderer);

  return renderer;
}

function byTestId(root: ReactTestInstance, testID: string): ReactTestInstance {
  return root.findByProps({ testID });
}

function exists(root: ReactTestInstance, testID: string): boolean {
  return root.findAllByProps({ testID }).length > 0;
}

function textOf(node: ReactTestInstance): string {
  const { children } = node.props as { children?: unknown };

  return Array.isArray(children) ? children.join('') : String(children);
}

function propOf<T>(node: ReactTestInstance, name: string): T {
  return (node.props as Record<string, T>)[name] as T;
}

async function typeInto(
  root: ReactTestInstance,
  testID: string,
  value: string,
): Promise<void> {
  await act(async () => {
    propOf<(text: string) => void>(
      byTestId(root, testID),
      'onChangeText',
    )(value);
    await flushPromises();
  });
}

async function pressAndSettle(
  root: ReactTestInstance,
  testID: string,
): Promise<void> {
  await act(async () => {
    propOf<() => void>(byTestId(root, testID), 'onPress')();
    await flushPromises();
    await flushPromises();
  });
}

describe('auth screens', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    mockGoBack.mockClear();
    useAuthStore.setState({
      user: null,
      token: null,
      isSubmitting: false,
      authError: null,
      hasHydrated: true,
    });
  });

  afterEach(() => {
    act(() => {
      activeRenderers.forEach(renderer => {
        renderer.unmount();
      });
      activeRenderers.length = 0;
    });
  });

  describe('LoginScreen', () => {
    it('shows the sign-in form with the demo credentials', async () => {
      const { root } = await render(<LoginScreen />);

      expect(textOf(byTestId(root, TestIds.loginTitle))).toBe(APP_NAME);
      expect(exists(root, TestIds.loginEmailInput)).toBe(true);
      expect(exists(root, TestIds.loginPasswordInput)).toBe(true);
      expect(textOf(byTestId(root, TestIds.demoCredentialsEmail))).toBe(
        `Email: ${DEMO_CREDENTIALS.email}`,
      );
      expect(textOf(byTestId(root, TestIds.demoCredentialsPassword))).toBe(
        `Password: ${DEMO_CREDENTIALS.password}`,
      );
      expect(exists(root, TestIds.authErrorBanner)).toBe(false);
    });

    it('blocks an empty form and explains both missing fields', async () => {
      const authenticate = jest.spyOn(fakeAuthService, 'authenticate');
      const { root } = await render(<LoginScreen />);

      await pressAndSettle(root, TestIds.loginSubmitButton);

      expect(textOf(byTestId(root, TestIds.loginEmailError))).toBe(
        'Email is required.',
      );
      expect(textOf(byTestId(root, TestIds.loginPasswordError))).toBe(
        'Password is required.',
      );
      expect(authenticate).not.toHaveBeenCalled();
    });

    it('rejects an email address with an invalid format', async () => {
      const authenticate = jest.spyOn(fakeAuthService, 'authenticate');
      const { root } = await render(<LoginScreen />);

      await typeInto(root, TestIds.loginEmailInput, 'not-an-email');
      await typeInto(root, TestIds.loginPasswordInput, 'any-password');
      await pressAndSettle(root, TestIds.loginSubmitButton);

      expect(textOf(byTestId(root, TestIds.loginEmailError))).toBe(
        'Enter a valid email address.',
      );
      expect(exists(root, TestIds.loginPasswordError)).toBe(false);
      expect(authenticate).not.toHaveBeenCalled();
    });

    it('signs the user in with valid credentials', async () => {
      const authenticate = jest
        .spyOn(fakeAuthService, 'authenticate')
        .mockResolvedValue(demoSession);
      const { root } = await render(<LoginScreen />);

      await typeInto(root, TestIds.loginEmailInput, DEMO_CREDENTIALS.email);
      await typeInto(
        root,
        TestIds.loginPasswordInput,
        DEMO_CREDENTIALS.password,
      );
      await pressAndSettle(root, TestIds.loginSubmitButton);

      expect(authenticate).toHaveBeenCalledWith({
        email: DEMO_CREDENTIALS.email,
        password: DEMO_CREDENTIALS.password,
      });
      expect(selectIsAuthenticated(useAuthStore.getState())).toBe(true);
    });

    it('shows the auth error banner when sign-in is rejected', async () => {
      jest
        .spyOn(fakeAuthService, 'authenticate')
        .mockRejectedValue(
          new AuthError('Invalid email or password. Please try again.'),
        );
      const { root } = await render(<LoginScreen />);

      await typeInto(root, TestIds.loginEmailInput, DEMO_CREDENTIALS.email);
      await typeInto(root, TestIds.loginPasswordInput, 'wrong-password');
      await pressAndSettle(root, TestIds.loginSubmitButton);

      expect(textOf(byTestId(root, TestIds.authErrorMessage))).toBe(
        'Invalid email or password. Please try again.',
      );
      expect(selectIsAuthenticated(useAuthStore.getState())).toBe(false);
    });

    it('clears the auth error as soon as a field is edited', async () => {
      useAuthStore.setState({ authError: 'Invalid email or password.' });
      const { root } = await render(<LoginScreen />);
      expect(exists(root, TestIds.authErrorBanner)).toBe(true);

      await typeInto(root, TestIds.loginPasswordInput, 'p');

      expect(exists(root, TestIds.authErrorBanner)).toBe(false);
      expect(useAuthStore.getState().authError).toBeNull();
    });

    it('locks the form and shows progress while signing in', async () => {
      useAuthStore.setState({ isSubmitting: true });
      const { root } = await render(<LoginScreen />);

      expect(
        propOf<boolean>(byTestId(root, TestIds.loginSubmitButton), 'disabled'),
      ).toBe(true);
      expect(exists(root, TestIds.loginSubmitLoading)).toBe(true);
      expect(exists(root, TestIds.loginSubmitButtonText)).toBe(false);
      expect(
        propOf<boolean>(byTestId(root, TestIds.loginEmailInput), 'editable'),
      ).toBe(false);
      expect(
        propOf<boolean>(byTestId(root, TestIds.loginPasswordInput), 'editable'),
      ).toBe(false);
    });

    it('drops a stale auth error when the screen is left', async () => {
      useAuthStore.setState({ authError: 'Stale error' });
      const renderer = await render(<LoginScreen />);

      act(() => {
        renderer.unmount();
      });
      activeRenderers.splice(activeRenderers.indexOf(renderer), 1);

      expect(useAuthStore.getState().authError).toBeNull();
    });
  });

  describe('SettingsScreen', () => {
    it('shows the signed-in account', async () => {
      useAuthStore.setState(demoSession);
      const { root } = await render(
        <SettingsScreen navigation={settingsNavigation} route={{} as never} />,
      );

      expect(textOf(byTestId(root, TestIds.settingsAccountName))).toBe(
        'Demo User',
      );
      expect(textOf(byTestId(root, TestIds.settingsAccountEmail))).toBe(
        DEMO_CREDENTIALS.email,
      );
    });

    it('falls back to placeholders when no account is loaded', async () => {
      const { root } = await render(
        <SettingsScreen navigation={settingsNavigation} route={{} as never} />,
      );

      expect(textOf(byTestId(root, TestIds.settingsAccountName))).toBe('User');
      expect(textOf(byTestId(root, TestIds.settingsAccountEmail))).toBe('');
    });

    it('returns to the previous screen from the back button', async () => {
      const { root } = await render(
        <SettingsScreen navigation={settingsNavigation} route={{} as never} />,
      );

      await pressAndSettle(root, TestIds.settingsBackButton);

      expect(mockGoBack).toHaveBeenCalledTimes(1);
    });

    it('ends the session from the logout button', async () => {
      useAuthStore.setState(demoSession);
      const { root } = await render(
        <SettingsScreen navigation={settingsNavigation} route={{} as never} />,
      );

      await pressAndSettle(root, TestIds.logoutButton);

      const state = useAuthStore.getState();
      expect(selectIsAuthenticated(state)).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
    });
  });
});
