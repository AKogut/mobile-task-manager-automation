/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

import * as testIdsModule from '@/constants/testIds';
import {
  collectIdStrings,
  compareWithNative,
  findNamingProblems,
  findUnknownIds,
  findUnusedIds,
  helperPrefix,
  parseKotlinTestIds,
  parseSwiftTestIds,
} from '@/testing/selectorContract';
import type { SelectorContract, SourceFile } from '@/testing/selectorContract';

const REPO_ROOT = path.join(__dirname, '..', '..', '..', '..');
const SWIFT_FILE = 'ios-tests/MobileTaskManagerUITests/TestIds.swift';
const KOTLIN_FILE =
  'android-tests/src/androidTest/kotlin/com/mobiletaskmanager/TestIds.kt';
const APPIUM_DIRECTORIES = [
  'appium-tests/src/pages',
  'appium-tests/src/helpers',
];
const NOT_TEST_IDS = [
  'showing-hint',
  'content-desc',
  'next-week',
  'uitest-authed',
  'uitest-tasks',
];
const SAMPLE_ARGUMENT = 7;

function read(file: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, file), 'utf8');
}

function listSources(directory: string): string[] {
  return fs
    .readdirSync(path.join(REPO_ROOT, directory), { withFileTypes: true })
    .flatMap(entry => {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        return entry.name === '__tests__' ? [] : listSources(file);
      }
      return /\.tsx?$/.test(entry.name) ? [file] : [];
    });
}

function readSources(files: readonly string[]): SourceFile[] {
  return files.map(file => ({ path: file, text: read(file) }));
}

function readHelpers(): Record<string, string> {
  const helpers: Record<string, string> = {};
  for (const [name, exported] of Object.entries(testIdsModule)) {
    if (typeof exported === 'function') {
      helpers[name] = helperPrefix(exported, SAMPLE_ARGUMENT);
    }
  }
  return helpers;
}

const contract: SelectorContract = {
  constants: { ...testIdsModule.TestIds },
  helpers: readHelpers(),
};

const sample: SelectorContract = {
  constants: {
    loginTitle: 'login-title',
    taskSortButton: 'task-sort-button',
    taskItemTitle: 'task-item-title',
  },
  helpers: {
    testIdForTask: 'task-list-item-',
    testIdForTaskSort: 'task-sort-button-',
  },
};

describe('the testID contract', () => {
  it('reads every constant and helper of testIds.ts', () => {
    expect(Object.keys(contract.constants).length).toBeGreaterThan(0);
    expect(Object.keys(contract.helpers).length).toBeGreaterThan(0);
  });

  it('has unique kebab-case values and helper prefixes', () => {
    expect(findNamingProblems(contract)).toEqual([]);
  });

  it('is what TestIds.swift holds', () => {
    const swift = parseSwiftTestIds(SWIFT_FILE, read(SWIFT_FILE));

    expect(compareWithNative(SWIFT_FILE, contract, swift)).toEqual([]);
  });

  it('is what TestIds.kt holds', () => {
    const kotlin = parseKotlinTestIds(KOTLIN_FILE, read(KOTLIN_FILE));

    expect(compareWithNative(KOTLIN_FILE, contract, kotlin)).toEqual([]);
  });

  it('covers every ID string in the Appium page objects and helpers', () => {
    const sources = readSources(APPIUM_DIRECTORIES.flatMap(listSources));

    expect(sources.length).toBeGreaterThan(0);
    expect(
      sources.flatMap(source => findUnknownIds(source, contract, NOT_TEST_IDS)),
    ).toEqual([]);
  });

  it('holds no ID that the app does not use', () => {
    const sources = readSources([
      'app/App.tsx',
      ...listSources('app/src').filter(
        file => file !== 'app/src/constants/testIds.ts',
      ),
    ]);

    expect(findUnusedIds(contract, sources)).toEqual([]);
  });
});

describe('the contract checks, on broken samples', () => {
  it('reports a value or a prefix that is not kebab-case or not unique', () => {
    expect(
      findNamingProblems({
        constants: {
          loginTitle: 'Login_Title',
          mainTitle: 'main-title',
          homeTitle: 'main-title',
        },
        helpers: {
          testIdForTask: 'task-list-item',
          testIdForRow: 'Row-',
          testIdForSort: 'task-sort-button-',
          testIdForOrder: 'task-sort-button-',
        },
      }),
    ).toEqual([
      'loginTitle is "Login_Title", which is not kebab-case',
      'homeTitle and mainTitle are both "main-title"',
      'testIdForTask builds "task-list-item…", which is not a kebab-case prefix',
      'testIdForRow builds "Row-…", which is not a kebab-case prefix',
      'testIdForOrder and testIdForSort both build "task-sort-button-…"',
    ]);
  });

  it('reports a renamed Swift value', () => {
    const swift = parseSwiftTestIds(
      'TestIds.swift',
      [
        'enum TestIds {',
        '  static let loginTitle = "login-heading"',
        '  static let taskSortButton = "task-sort-button"',
        '  static let taskItemTitle = "task-item-title"',
        '',
        '  static func testIdForTask(_ index: Int) -> String { "task-list-item-\\(index)" }',
        '  static func testIdForTaskSort(_ sort: String) -> String { "task-sort-button-\\(sort)" }',
        '}',
      ].join('\n'),
    );

    expect(compareWithNative('TestIds.swift', sample, swift)).toEqual([
      'TestIds.swift: loginTitle is "login-heading", testIds.ts says "login-title"',
    ]);
  });

  it('reports a missing Kotlin helper and a constant testIds.ts does not have', () => {
    const kotlin = parseKotlinTestIds(
      'TestIds.kt',
      [
        'object TestIds {',
        '  const val loginTitle = "login-title"',
        '  const val taskSortButton = "task-sort-button"',
        '  const val taskItemTitle = "task-item-title"',
        '  const val legacyBanner = "legacy-banner"',
        '',
        '  fun testIdForTask(index: Int): String = "task-list-item-$index"',
        '}',
      ].join('\n'),
    );

    expect(compareWithNative('TestIds.kt', sample, kotlin)).toEqual([
      'TestIds.kt: constant legacyBanner is not in testIds.ts',
      'TestIds.kt: helper testIdForTaskSort is missing',
    ]);
  });

  it('refuses a generated file it cannot read, rather than passing it', () => {
    expect(() => parseSwiftTestIds('TestIds.swift', 'enum TestIds {}')).toThrow(
      'TestIds.swift: no testID constants found',
    );
    expect(() =>
      parseKotlinTestIds(
        'TestIds.kt',
        '  const val loginTitle = "login-title"',
      ),
    ).toThrow('TestIds.kt: no testID helpers found');
  });

  it('refuses a helper whose ID does not end with its argument', () => {
    expect(() => helperPrefix(() => 'task-list-item', 7)).toThrow(
      '"task-list-item" does not end with its argument "7"',
    );
  });

  it('collects ID strings and template prefixes from every kind of quote', () => {
    const source = [
      "const title = 'login-title';",
      'const sort = "task-sort-button";',
      'const row = `task-list-item-${String(index)}`;',
      "const label = 'Sign in';",
      "const word = 'login';",
    ].join('\n');

    expect(collectIdStrings(source)).toEqual({
      literals: ['login-title', 'task-sort-button'],
      prefixes: ['task-list-item-'],
    });
  });

  it('reports a page-object string that is not in the contract', () => {
    const page: SourceFile = {
      path: 'pages/HomePage.ts',
      text: [
        "const title = 'login-title';",
        "const sorted = 'task-sort-button-newest';",
        'const row = `task-list-item-${String(index)}`;',
        'const rowTitle = `task-item-title-${String(index)}`;',
        "const attribute = 'content-desc';",
        "const heading = 'login-heading';",
        'const card = `task-card-${String(index)}`;',
      ].join('\n'),
    };

    expect(findUnknownIds(page, sample, ['content-desc'])).toEqual([
      'pages/HomePage.ts: "login-heading" is not in testIds.ts',
      'pages/HomePage.ts: "task-card-…" matches no helper or constant in testIds.ts',
    ]);
  });

  it('reports an ID no testID uses, and counts one reached through its helper', () => {
    const screen: SourceFile = {
      path: 'screens/HomeScreen.tsx',
      text: [
        "import { TestIds, testIdForTask, testIdForTaskSort } from '@/constants/testIds';",
        '<Text testID={TestIds.loginTitle} />',
        '<SegmentedControl testIdForOption={testIdForTaskSort} />',
      ].join('\n'),
    };

    expect(findUnusedIds(sample, [screen])).toEqual([
      'helper testIdForTask is used by no testID',
      'constant taskItemTitle is used by no testID',
    ]);
  });
});
