import type { SourceFile } from '@/testing/selectorContract';

export const SUITES = ['Appium', 'XCUITest', 'Espresso'] as const;

export type Suite = (typeof SUITES)[number];

export type CatalogueCase = {
  file: string;
  id: string;
  automation: string[];
};

export type SuiteCase = {
  suite: Suite;
  source: string;
  id: string;
  skipped: boolean;
  only: boolean;
};

export type Readmes = {
  catalogue: SourceFile;
  root: SourceFile;
  android: SourceFile;
};

type NamedSuites = Partial<Record<Suite, string>>;

const HEADING_PATTERN = /^### (TC-[A-Z]+-\d+) — /gm;
const AUTOMATION_PATTERN = /^\*\*Automation:\*\*(.*)$/gm;
const NOT_AUTOMATED_PATTERN = /^Not automated(?: — \S.*)?$/;
const NAMED_SUITE_PATTERN = /^(\w+) — (\S+)$/;
const CASE_ID_PATTERN = /^TC-[A-Z]+-\d{3}$/;
const APPIUM_PATTERN = /^\s*(it(?:\.\w+)?)\(\s*['"`](TC-[A-Z]+-\d+)\b/gm;
const XCUITEST_PATTERN = /^\s*(func) test_(TC_[A-Z]+_\d+)_/gm;
const ESPRESSO_PATTERN = /^\s*(fun) (TC_[A-Z]+_\d+)_/gm;
const TOTAL_PATTERN = /\*\*Total: (\d+) test cases\*\*/;
const SMOKE_ROW_PATTERN = /^\| TC-[A-Z]+-\d+ +\|/gm;
const SUMMARY_PATTERN =
  /\*\*(\d+) cross-platform · (\d+) native iOS · (\d+) native Android\*\*/;
const SHARE_PATTERN = /\*\*(\d+) of the (\d+) cases\*\*/;
const SUITE_ROWS: Record<Suite, { root: RegExp; android: RegExp }> = {
  Appium: {
    root: /\| (\d+) +\| `appium-tests\/`/,
    android: /^\| Appium +\| (\d+) +\|$/m,
  },
  XCUITest: {
    root: /\| (\d+) +\| `ios-tests\/`/,
    android: /^\| iOS +\| (\d+) +\|$/m,
  },
  Espresso: {
    root: /\| (\d+) +\| `android-tests\/`/,
    android: /^\| Android +\| (\d+) +\|$/m,
  },
};

export function parseCatalogue(file: string, text: string): CatalogueCase[] {
  const headings = Array.from(text.matchAll(HEADING_PATTERN));
  if (headings.length === 0) {
    throw new Error(`${file}: no test cases found`);
  }

  return headings.map((heading, position) => {
    const section = text.slice(heading.index, headings[position + 1]?.index);
    const lines = Array.from(section.matchAll(AUTOMATION_PATTERN));
    return {
      file,
      id: heading[1] ?? '',
      automation: lines.map(match => (match[1] ?? '').trim()),
    };
  });
}

function readAutomation(line: string): NamedSuites | undefined {
  if (NOT_AUTOMATED_PATTERN.test(line)) {
    return {};
  }
  if (!line.startsWith('✅ ')) {
    return undefined;
  }

  const named: NamedSuites = {};
  for (const part of line.slice(2).split(' · ')) {
    const [, name, source] = NAMED_SUITE_PATTERN.exec(part) ?? [];
    const suite = SUITES.find(candidate => candidate === name);
    if (suite === undefined || source === undefined || suite in named) {
      return undefined;
    }
    named[suite] = source;
  }
  return named;
}

function readOnlyLine(entry: CatalogueCase): NamedSuites | undefined {
  const [line, ...extra] = entry.automation;
  if (line === undefined || extra.length > 0) {
    return undefined;
  }
  return readAutomation(line);
}

function readSuite(
  suite: Suite,
  files: readonly SourceFile[],
  pattern: RegExp,
): SuiteCase[] {
  const cases = files.flatMap(file => {
    const name = file.path.slice(file.path.lastIndexOf('/') + 1);
    const source = suite === 'Appium' ? name : name.replace(/\.\w+$/, '');
    return Array.from(file.text.matchAll(pattern), match => ({
      suite,
      source,
      id: (match[2] ?? '').replace(/_/g, '-'),
      skipped: match[1] === 'it.skip',
      only: match[1] === 'it.only',
    }));
  });

  if (cases.length === 0) {
    throw new Error(`${suite}: no test case ids found`);
  }
  return cases;
}

export function appiumCases(files: readonly SourceFile[]): SuiteCase[] {
  return readSuite('Appium', files, APPIUM_PATTERN);
}

export function xcuitestCases(files: readonly SourceFile[]): SuiteCase[] {
  return readSuite('XCUITest', files, XCUITEST_PATTERN);
}

export function espressoCases(files: readonly SourceFile[]): SuiteCase[] {
  return readSuite('Espresso', files, ESPRESSO_PATTERN);
}

export function findCatalogueProblems(
  catalogue: readonly CatalogueCase[],
): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const numbers = new Map<string, number[]>();

  for (const { file, id, automation } of catalogue) {
    const dash = id.lastIndexOf('-');
    const home = `${id.slice(0, dash)}.md`;
    const earlier = numbers.get(file) ?? [];
    const [line, ...extra] = automation;

    if (seen.has(id)) {
      problems.push(`${file}: ${id} is used twice`);
    }
    seen.add(id);
    if (home !== file) {
      problems.push(`${file}: ${id} belongs in ${home}`);
    }
    numbers.set(file, [...earlier, Number(id.slice(dash + 1))]);

    if (line === undefined) {
      problems.push(`${file}: ${id} has no Automation line`);
    } else if (extra.length > 0) {
      problems.push(
        `${file}: ${id} has ${String(automation.length)} Automation lines`,
      );
    } else if (readAutomation(line) === undefined) {
      problems.push(
        `${file}: ${id} has an Automation line that cannot be read: "${line}"`,
      );
    }
  }

  for (const [file, found] of numbers) {
    for (let number = 1; number <= Math.max(...found); number += 1) {
      if (!found.includes(number)) {
        const missing = String(number).padStart(3, '0');
        problems.push(`${file}: no case is numbered ${missing}`);
      }
    }
  }

  return problems;
}

export function findSuiteProblems(
  catalogue: readonly CatalogueCase[],
  cases: readonly SuiteCase[],
): string[] {
  const problems: string[] = [];
  const known = new Set(catalogue.map(entry => entry.id));
  const seen = new Set<string>();

  for (const { suite, source, id, skipped, only } of cases) {
    const where = `${suite} ${source}`;
    const key = `${suite} ${id}`;

    if (only) {
      problems.push(`${where}: ${id} is it.only, so nothing else runs`);
    }
    if (!CASE_ID_PATTERN.test(id)) {
      problems.push(`${where}: ${id} is not TC-AREA-NNN`);
    } else if (!known.has(id)) {
      problems.push(`${where}: ${id} is not in the catalogue`);
    }
    if (!skipped) {
      if (seen.has(key)) {
        problems.push(`${where}: ${id} is implemented twice`);
      }
      seen.add(key);
    }
  }

  return problems;
}

export function compareAutomation(
  catalogue: readonly CatalogueCase[],
  cases: readonly SuiteCase[],
): string[] {
  const problems: string[] = [];

  for (const entry of catalogue) {
    const named = readOnlyLine(entry);
    if (named === undefined) {
      continue;
    }

    const where = `${entry.file}: ${entry.id}`;
    const found = cases.filter(item => item.id === entry.id);
    const implemented = found.filter(item => !item.skipped);

    if (Object.keys(named).length === 0) {
      if (implemented.length > 0) {
        const by = implemented.map(item => `${item.suite} — ${item.source}`);
        problems.push(
          `${where} says Not automated, but is implemented by ${by.join(' · ')}`,
        );
      }
      continue;
    }

    for (const suite of SUITES) {
      const name = named[suite];
      const sources = implemented
        .filter(item => item.suite === suite)
        .map(item => item.source);
      const [source] = sources;

      if (name === undefined) {
        if (source !== undefined) {
          problems.push(`${where} leaves out ${suite} — ${source}`);
        }
      } else if (source === undefined) {
        const skips = found.some(item => item.suite === suite);
        const verb = skips ? 'only skips' : 'does not implement';
        problems.push(`${where} names ${suite}, which ${verb} it`);
      } else if (!sources.includes(name)) {
        problems.push(
          `${where} names ${name} for ${suite}, but the case is in ${source}`,
        );
      }
    }
  }

  return problems;
}

function cellAfter(text: string, marker: string): string | undefined {
  return text.split(marker)[1]?.split('|')[1]?.trim();
}

function checkCount(
  file: SourceFile,
  what: string,
  found: string | undefined,
  counted: number,
): string[] {
  if (found === undefined) {
    return [`${file.path}: ${what} is not there`];
  }
  if (Number(found) !== counted) {
    return [`${file.path}: ${what} is ${found}, counted ${String(counted)}`];
  }
  return [];
}

export function findCountProblems(
  readmes: Readmes,
  catalogue: readonly CatalogueCase[],
  cases: readonly SuiteCase[],
): string[] {
  const { catalogue: index, root, android } = readmes;
  const ids = new Set(catalogue.map(entry => entry.id));
  const files = [...new Set(catalogue.map(entry => entry.file))];
  const total = TOTAL_PATTERN.exec(index.text)?.[1];
  const smoke = index.text.match(SMOKE_ROW_PATTERN) ?? [];
  const summary = SUMMARY_PATTERN.exec(root.text) ?? [];
  const share = SHARE_PATTERN.exec(android.text) ?? [];
  const implemented = cases.filter(item => !item.skipped);
  const countSuite = (suite: Suite): number => {
    const ours = implemented.filter(item => item.suite === suite);
    return new Set(ours.map(item => item.id)).size;
  };

  const problems = files.flatMap(file =>
    checkCount(
      index,
      `the count of ${file}`,
      cellAfter(index.text, `](./${file})`),
      catalogue.filter(entry => entry.file === file).length,
    ),
  );
  problems.push(...checkCount(index, 'the total', total, catalogue.length));

  if (smoke.length === 0) {
    problems.push(`${index.path}: the smoke table is not there`);
  }
  for (const row of smoke) {
    const id = row.replace(/[| ]/g, '');
    if (!ids.has(id)) {
      problems.push(
        `${index.path}: the smoke table has ${id}, which is not in the catalogue`,
      );
    }
  }

  SUITES.forEach((suite, position) => {
    const counted = countSuite(suite);
    const rows = SUITE_ROWS[suite];
    problems.push(
      ...checkCount(
        root,
        `the ${suite} count in the summary`,
        summary[position + 1],
        counted,
      ),
      ...checkCount(
        root,
        `the ${suite} row of the suites table`,
        rows.root.exec(root.text)?.[1],
        counted,
      ),
      ...checkCount(
        android,
        `the ${suite} row of the coverage table`,
        rows.android.exec(android.text)?.[1],
        counted,
      ),
    );
  });
  problems.push(
    ...checkCount(
      android,
      'the number of cases the suite executes',
      share[1],
      countSuite('Espresso'),
    ),
    ...checkCount(
      android,
      'the number of cases the other suites run',
      share[2],
      countSuite('Appium'),
    ),
  );

  return problems;
}
