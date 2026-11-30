import { createTaskId } from '@/features/tasks/taskIds';

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');

function stubCrypto(value: unknown): void {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value,
  });
}

describe('createTaskId', () => {
  afterEach(() => {
    if (originalCrypto) {
      Object.defineProperty(globalThis, 'crypto', originalCrypto);
    }
  });

  it('uses the platform randomUUID when it is available', () => {
    const randomUUID = jest.fn(() => 'platform-generated-id');
    stubCrypto({ randomUUID });

    expect(createTaskId()).toBe('platform-generated-id');
    expect(randomUUID).toHaveBeenCalledTimes(1);
  });

  it('falls back to a version 4 UUID when crypto is unavailable', () => {
    stubCrypto(undefined);

    const ids = Array.from({ length: 50 }, () => createTaskId());

    ids.forEach(id => {
      expect(id).toMatch(UUID_V4);
    });
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('falls back to a version 4 UUID when randomUUID is missing', () => {
    stubCrypto({});

    expect(createTaskId()).toMatch(UUID_V4);
  });
});
