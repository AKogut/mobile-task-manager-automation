/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

import {
  appiumCases,
  compareAutomation,
  espressoCases,
  findCatalogueProblems,
  findCountProblems,
  findSuiteProblems,
  parseCatalogue,
  xcuitestCases,
} from '@/testing/caseCatalogue';
import type { CatalogueCase, Readmes } from '@/testing/caseCatalogue';
import type { SourceFile } from '@/testing/selectorContract';

const REPO_ROOT = path.join(__dirname, '..', '..', '..', '..');
const CATALOGUE_DIRECTORY = 'docs/test-cases';
const CATALOGUE_README = 'docs/test-cases/README.md';
const ROOT_README = 'README.md';
const ANDROID_README = 'android-tests/README.md';
const APPIUM_DIRECTORY = 'appium-tests/src/tests';
const XCUITEST_DIRECTORY = 'ios-tests/MobileTaskManagerUITests';
const ESPRESSO_DIRECTORY = 'android-tests/src/androidTest/kotlin';

function read(file: string): SourceFile {
  const text = fs.readFileSync(path.join(REPO_ROOT, file), 'utf8');
  return { path: file, text };
}

function listFiles(directory: string, pattern: RegExp): string[] {
  return fs
    .readdirSync(path.join(REPO_ROOT, directory), { withFileTypes: true })
    .flatMap(entry => {
      const file = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        return listFiles(file, pattern);
      }
      return pattern.test(entry.name) ? [file] : [];
    });
}

function readAll(directory: string, pattern: RegExp): SourceFile[] {
  return listFiles(directory, pattern).sort().map(read);
}

function sampleFile(file: string, lines: readonly string[]): SourceFile {
  return { path: file, text: lines.join('\n') };
}

const catalogueFiles = readAll(CATALOGUE_DIRECTORY, /^TC-[A-Z]+\.md$/);
const catalogue = catalogueFiles.flatMap(file =>
  parseCatalogue(path.basename(file.path), file.text),
);

const cases = [
  ...appiumCases(readAll(APPIUM_DIRECTORY, /\.spec\.ts$/)),
  ...xcuitestCases(readAll(XCUITEST_DIRECTORY, /\.swift$/)),
  ...espressoCases(readAll(ESPRESSO_DIRECTORY, /\.kt$/)),
];

const readmes: Readmes = {
  catalogue: read(CATALOGUE_README),
  root: read(ROOT_README),
  android: read(ANDROID_README),
};

const sampleCatalogue: CatalogueCase[] = [
  {
    file: 'TC-AUTH.md',
    id: 'TC-AUTH-001',
    automation: [
      '✅ Appium — auth.smoke.spec.ts · XCUITest — AuthFlowUITests · Espresso — AuthFlowTest',
    ],
  },
  {
    file: 'TC-AUTH.md',
    id: 'TC-AUTH-002',
    automation: ['✅ Appium — auth.smoke.spec.ts · XCUITest — AuthFlowUITests'],
  },
  {
    file: 'TC-NAV.md',
    id: 'TC-NAV-001',
    automation: ['✅ Appium — task-nav.spec.ts'],
  },
];

const sampleCases = [
  ...appiumCases([
    sampleFile(`${APPIUM_DIRECTORY}/auth/auth.smoke.spec.ts`, [
      "  it('TC-AUTH-001 — Successful login', async () => {",
      "  it('TC-AUTH-002 — Login fails', async () => {",
    ]),
    sampleFile(`${APPIUM_DIRECTORY}/tasks/task-nav.spec.ts`, [
      "  it('TC-NAV-001 — Tapping a task card', async () => {",
    ]),
  ]),
  ...xcuitestCases([
    sampleFile(`${XCUITEST_DIRECTORY}/AuthFlowUITests.swift`, [
      '  func test_TC_AUTH_001_validLoginNavigatesToHome() {',
      '  func test_TC_AUTH_002_invalidPasswordShowsError() {',
    ]),
  ]),
  ...espressoCases([
    sampleFile(`${ESPRESSO_DIRECTORY}/AuthFlowTest.kt`, [
      '  fun TC_AUTH_001_successfulLoginWithValidCredentials() {',
    ]),
  ]),
];

const sampleReadmes: Readmes = {
  catalogue: sampleFile(CATALOGUE_README, [
    '| Suite          | File                       | Count | Area    |',
    '| -------------- | -------------------------- | ----- | ------- |',
    '| Authentication | [TC-AUTH.md](./TC-AUTH.md) | 2     | Login   |',
    '| Navigation     | [TC-NAV.md](./TC-NAV.md)   | 1     | Screens |',
    '',
    '**Total: 3 test cases**',
    '',
    '| TC          | Title            |',
    '| ----------- | ---------------- |',
    '| TC-AUTH-001 | Successful login |',
  ]),
  root: sampleFile(ROOT_README, [
    '- **3 cross-platform · 2 native iOS · 1 native Android** test cases',
    '',
    '| Suite          | Stack    | Cases | Path             |',
    '| -------------- | -------- | ----- | ---------------- |',
    '| Cross-platform | Appium   | 3     | `appium-tests/`  |',
    '| iOS native     | XCUITest | 2     | `ios-tests/`     |',
    '| Android native | Espresso | 1     | `android-tests/` |',
  ]),
  android: sampleFile(ANDROID_README, [
    'The suite executes **1 of the 3 cases** the other suites run.',
    '',
    '| Suite   | Executing cases |',
    '| ------- | --------------- |',
    '| Appium  | 3               |',
    '| iOS     | 2               |',
    '| Android | 1               |',
  ]),
};

describe('the test-case catalogue', () => {
  it('parses, with no duplicate, misplaced or missing number', () => {
    expect(catalogue.length).toBeGreaterThan(0);
    expect(findCatalogueProblems(catalogue)).toEqual([]);
  });

  it('has every case a suite implements, once per suite', () => {
    expect(findSuiteProblems(catalogue, cases)).toEqual([]);
  });

  it('names on each Automation line the suites that implement the case', () => {
    expect(compareAutomation(catalogue, cases)).toEqual([]);
  });

  it('says "Not automated" for a case no suite implements', () => {
    const implemented = new Set(
      cases.filter(item => !item.skipped).map(item => item.id),
    );
    const left = catalogue.filter(entry => !implemented.has(entry.id));

    expect(left.map(entry => entry.id)).toContain('TC-AUTH-013');
    expect(
      left.filter(entry => !/^Not automated/.test(entry.automation.join())),
    ).toEqual([]);
  });

  it('is counted right in the three READMEs', () => {
    expect(findCountProblems(readmes, catalogue, cases)).toEqual([]);
  });
});

describe('the catalogue checks, on broken samples', () => {
  it('finds nothing wrong with a sample that agrees', () => {
    expect(findCatalogueProblems(sampleCatalogue)).toEqual([]);
    expect(findSuiteProblems(sampleCatalogue, sampleCases)).toEqual([]);
    expect(compareAutomation(sampleCatalogue, sampleCases)).toEqual([]);
    expect(
      findCountProblems(sampleReadmes, sampleCatalogue, sampleCases),
    ).toEqual([]);
  });

  it('reports a duplicate, a misplaced case, a gap and a line it cannot read', () => {
    const broken = parseCatalogue(
      'TC-AUTH.md',
      [
        '# TC-AUTH — Authentication',
        '',
        '### TC-AUTH-001 — Successful login',
        '',
        '**Automation:** ✅ Appium — auth.smoke.spec.ts',
        '',
        '---',
        '',
        '### TC-AUTH-001 — Used twice, with no line',
        '',
        '### TC-NAV-003 — In the wrong file, with two lines',
        '',
        '**Automation:** Not automated',
        '**Automation:** Not automated — needs an app restart',
        '',
        '### TC-AUTH-004 — No tick',
        '',
        '**Automation:** Appium — auth.smoke.spec.ts',
        '',
        '### TC-AUTH-005 — No file',
        '',
        '**Automation:** ✅ Appium, XCUITest',
        '',
        '### TC-AUTH-006 — One suite twice',
        '',
        '**Automation:** ✅ Appium — auth.smoke.spec.ts · Appium — auth.negative.spec.ts',
        '',
        '### TC-AUTH-007 — A suite that does not exist',
        '',
        '**Automation:** ✅ Detox — auth.e2e.ts',
      ].join('\n'),
    );

    expect(findCatalogueProblems(broken)).toEqual([
      'TC-AUTH.md: TC-AUTH-001 is used twice',
      'TC-AUTH.md: TC-AUTH-001 has no Automation line',
      'TC-AUTH.md: TC-NAV-003 belongs in TC-NAV.md',
      'TC-AUTH.md: TC-NAV-003 has 2 Automation lines',
      'TC-AUTH.md: TC-AUTH-004 has an Automation line that cannot be read: "Appium — auth.smoke.spec.ts"',
      'TC-AUTH.md: TC-AUTH-005 has an Automation line that cannot be read: "✅ Appium, XCUITest"',
      'TC-AUTH.md: TC-AUTH-006 has an Automation line that cannot be read: "✅ Appium — auth.smoke.spec.ts · Appium — auth.negative.spec.ts"',
      'TC-AUTH.md: TC-AUTH-007 has an Automation line that cannot be read: "✅ Detox — auth.e2e.ts"',
      'TC-AUTH.md: no case is numbered 002',
    ]);
  });

  it('reports an ID the catalogue lacks, one used twice, a short number and it.only', () => {
    const appium = appiumCases([
      sampleFile(`${APPIUM_DIRECTORY}/auth/auth.smoke.spec.ts`, [
        "  it('TC-AUTH-001 — Successful login', async () => {",
        "  it('TC-AUTH-001 — Successful login, again', async () => {",
        "  it('TC-AUTH-099 — Not in the catalogue', async () => {",
        "  it('TC-AUTH-1 — A short number', async () => {",
        "  it.only('TC-AUTH-002 — Login fails', async () => {",
        "  it.skip('TC-AUTH-002 — Login fails, later');",
      ]),
    ]);
    const xcuitest = xcuitestCases([
      sampleFile(`${XCUITEST_DIRECTORY}/AuthFlowUITests.swift`, [
        '  func test_TC_AUTH_1_validLoginNavigatesToHome() {',
      ]),
    ]);

    expect(
      findSuiteProblems(sampleCatalogue, [...appium, ...xcuitest]),
    ).toEqual([
      'Appium auth.smoke.spec.ts: TC-AUTH-001 is implemented twice',
      'Appium auth.smoke.spec.ts: TC-AUTH-099 is not in the catalogue',
      'Appium auth.smoke.spec.ts: TC-AUTH-1 is not TC-AREA-NNN',
      'Appium auth.smoke.spec.ts: TC-AUTH-002 is it.only, so nothing else runs',
      'XCUITest AuthFlowUITests: TC-AUTH-1 is not TC-AREA-NNN',
    ]);
  });

  it('reports an Automation line that disagrees with the suites', () => {
    const allThree =
      '✅ Appium — task-nav.spec.ts · XCUITest — NavigationUITests · Espresso — TaskNavigationTest';
    const lines: Record<string, string[]> = {
      'TC-NAV-001': [
        '✅ Appium — task-nav.spec.ts · Espresso — TaskNavigationTest',
      ],
      'TC-NAV-002': ['✅ Appium — task-sort.spec.ts'],
      'TC-NAV-003': [],
      'TC-NAV-004': ['Not automated'],
      'TC-NAV-005': ['✅ Appium — task-nav.spec.ts'],
      'TC-NAV-006': ['Not automated — the window is too short to assert'],
      'TC-NAV-007': ['✅ XCUITest — NavigationUITests'],
      'TC-NAV-009': [allThree],
    };
    const broken = Object.entries(lines).map(([id, automation]) => ({
      file: 'TC-NAV.md',
      id,
      automation,
    }));
    const found = [
      ...appiumCases([
        sampleFile(`${APPIUM_DIRECTORY}/tasks/task-nav.spec.ts`, [
          "  it('TC-NAV-001 — Tapping a task card', async () => {",
          "  it('TC-NAV-002 — New task on Home', async () => {",
          "  it('TC-NAV-004 — Edit on Task Details', async () => {",
          "  it.skip('TC-NAV-005 — Home on Task Details');",
          "  it.skip('TC-NAV-006 — Saving a new task');",
          "  it('TC-NAV-009 — Tasks persist', async () => {",
        ]),
      ]),
      ...xcuitestCases([
        sampleFile(`${XCUITEST_DIRECTORY}/NavigationUITests.swift`, [
          '  func test_TC_NAV_001_tappingTaskCardNavigatesToTaskDetails() throws {',
          '  func test_TC_NAV_009_tasksPersistAfterAppRestart() {',
        ]),
      ]),
      ...espressoCases([
        sampleFile(`${ESPRESSO_DIRECTORY}/TaskNavigationTest.kt`, [
          '  fun TC_NAV_001_tappingTaskCardNavigatesToTaskDetails() {',
        ]),
      ]),
    ];

    expect(compareAutomation(broken, found)).toEqual([
      'TC-NAV.md: TC-NAV-001 leaves out XCUITest — NavigationUITests',
      'TC-NAV.md: TC-NAV-002 names task-sort.spec.ts for Appium, but the case is in task-nav.spec.ts',
      'TC-NAV.md: TC-NAV-004 says Not automated, but is implemented by Appium — task-nav.spec.ts',
      'TC-NAV.md: TC-NAV-005 names Appium, which only skips it',
      'TC-NAV.md: TC-NAV-007 names XCUITest, which does not implement it',
      'TC-NAV.md: TC-NAV-009 names Espresso, which does not implement it',
    ]);
  });

  it('reports a wrong count for a file, the total and a suite', () => {
    const broken: Readmes = {
      catalogue: sampleFile(CATALOGUE_README, [
        '| Authentication | [TC-AUTH.md](./TC-AUTH.md) | 5     | Login   |',
        '| Navigation     | [TC-NAV.md](./TC-NAV.md)   | 1     | Screens |',
        '',
        '**Total: 4 test cases**',
        '',
        '| TC-AUTH-001 | Successful login |',
        '| TC-AUTH-009 | Successful logout |',
      ]),
      root: sampleFile(ROOT_README, [
        '- **3 cross-platform · 2 native iOS · 2 native Android** test cases',
        '',
        '| Cross-platform | Appium   | 3     | `appium-tests/`  |',
        '| iOS native     | XCUITest | 3     | `ios-tests/`     |',
        '| Android native | Espresso | 1     | `android-tests/` |',
      ]),
      android: sampleFile(ANDROID_README, [
        'The suite executes **2 of the 4 cases** the other suites run.',
        '',
        '| Appium  | 3               |',
        '| iOS     | 2               |',
        '| Android | 2               |',
      ]),
    };

    expect(findCountProblems(broken, sampleCatalogue, sampleCases)).toEqual([
      'docs/test-cases/README.md: the count of TC-AUTH.md is 5, counted 2',
      'docs/test-cases/README.md: the total is 4, counted 3',
      'docs/test-cases/README.md: the smoke table has TC-AUTH-009, which is not in the catalogue',
      'README.md: the XCUITest row of the suites table is 3, counted 2',
      'README.md: the Espresso count in the summary is 2, counted 1',
      'android-tests/README.md: the Espresso row of the coverage table is 2, counted 1',
      'android-tests/README.md: the number of cases the suite executes is 2, counted 1',
      'android-tests/README.md: the number of cases the other suites run is 4, counted 3',
    ]);
  });

  it('reports a count it cannot find, rather than passing it', () => {
    const empty: Readmes = {
      catalogue: sampleFile(CATALOGUE_README, []),
      root: sampleFile(ROOT_README, []),
      android: sampleFile(ANDROID_README, []),
    };

    expect(findCountProblems(empty, sampleCatalogue, sampleCases)).toEqual([
      'docs/test-cases/README.md: the count of TC-AUTH.md is not there',
      'docs/test-cases/README.md: the count of TC-NAV.md is not there',
      'docs/test-cases/README.md: the total is not there',
      'docs/test-cases/README.md: the smoke table is not there',
      'README.md: the Appium count in the summary is not there',
      'README.md: the Appium row of the suites table is not there',
      'android-tests/README.md: the Appium row of the coverage table is not there',
      'README.md: the XCUITest count in the summary is not there',
      'README.md: the XCUITest row of the suites table is not there',
      'android-tests/README.md: the XCUITest row of the coverage table is not there',
      'README.md: the Espresso count in the summary is not there',
      'README.md: the Espresso row of the suites table is not there',
      'android-tests/README.md: the Espresso row of the coverage table is not there',
      'android-tests/README.md: the number of cases the suite executes is not there',
      'android-tests/README.md: the number of cases the other suites run is not there',
    ]);
  });

  it('refuses a source in which it finds nothing, rather than passing it', () => {
    const empty = [sampleFile(ROOT_README, ['# Mobile Task Manager'])];

    expect(() => parseCatalogue('TC-AUTH.md', '# TC-AUTH')).toThrow(
      'TC-AUTH.md: no test cases found',
    );
    expect(() => appiumCases(empty)).toThrow('Appium: no test case ids found');
    expect(() => xcuitestCases(empty)).toThrow(
      'XCUITest: no test case ids found',
    );
    expect(() => espressoCases(empty)).toThrow(
      'Espresso: no test case ids found',
    );
  });
});
