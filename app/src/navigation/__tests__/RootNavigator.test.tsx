import {
  act,
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';

import { TestIds } from '@/constants/testIds';
import { useAuthStore } from '@/features/auth/authStore';
import { RootNavigator } from '@/navigation/RootNavigator';

jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: unknown }) => children,
}));

jest.mock('@react-navigation/native-stack', () => {
  const React = require('react');
  const ReactNative = jest.requireActual('react-native');

  return {
    createNativeStackNavigator: () => ({
      Navigator: ({ children }: { children: unknown }) =>
        React.createElement(React.Fragment, null, children),
      Screen: ({ name }: { name: string }) =>
        React.createElement(
          ReactNative.Text,
          { testID: `screen-${name}` },
          name,
        ),
    }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const signedInSession = {
  user: { id: 'demo-user', email: 'demo@example.com', name: 'Demo User' },
  token: 'demo-session-token',
};

const activeRenderers: ReactTestRenderer[] = [];

function render(): ReactTestInstance {
  let renderer: ReactTestRenderer | null = null;

  act(() => {
    renderer = create(<RootNavigator />);
  });

  if (!renderer) {
    throw new Error('Expected the navigator to render');
  }

  activeRenderers.push(renderer);

  return (renderer as ReactTestRenderer).root;
}

function exists(root: ReactTestInstance, testID: string): boolean {
  return root.findAllByProps({ testID }).length > 0;
}

describe('RootNavigator', () => {
  beforeEach(() => {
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
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('shows the session loader while the auth state is restoring', () => {
    useAuthStore.setState({ hasHydrated: false });

    const root = render();

    expect(exists(root, TestIds.authLoading)).toBe(true);
    expect(exists(root, TestIds.authLoadingIndicator)).toBe(true);
    expect(exists(root, TestIds.navigationRoot)).toBe(false);
  });

  it('finishes at once when the persisted session has already been restored', () => {
    jest.spyOn(useAuthStore.persist, 'hasHydrated').mockReturnValue(true);
    useAuthStore.setState({ hasHydrated: false });

    const root = render();

    expect(useAuthStore.getState().hasHydrated).toBe(true);
    expect(exists(root, TestIds.navigationRoot)).toBe(true);
  });

  it('stops waiting for the persisted session after 1.5 seconds', () => {
    jest.useFakeTimers();
    useAuthStore.setState({ hasHydrated: false });

    const root = render();

    act(() => {
      jest.advanceTimersByTime(1499);
    });
    expect(exists(root, TestIds.authLoading)).toBe(true);

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(exists(root, TestIds.authLoading)).toBe(false);
    expect(exists(root, TestIds.navigationRoot)).toBe(true);
  });

  it('sends a signed-out user to the login screen', () => {
    const root = render();

    expect(exists(root, 'screen-Login')).toBe(true);
    expect(exists(root, 'screen-Authenticated')).toBe(false);
  });

  it('sends a signed-in user to the authenticated stack', () => {
    useAuthStore.setState(signedInSession);

    const root = render();

    expect(exists(root, 'screen-Authenticated')).toBe(true);
    expect(exists(root, 'screen-Login')).toBe(false);
  });

  it('returns to the login screen when the session ends', () => {
    useAuthStore.setState(signedInSession);
    const root = render();

    act(() => {
      useAuthStore.getState().logout();
    });

    expect(exists(root, 'screen-Login')).toBe(true);
    expect(exists(root, 'screen-Authenticated')).toBe(false);
  });
});
