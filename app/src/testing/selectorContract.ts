export type SelectorContract = {
  constants: Record<string, string>;
  helpers: Record<string, string>;
};

export type IdStrings = {
  literals: string[];
  prefixes: string[];
};

export type SourceFile = {
  path: string;
  text: string;
};

const ID_PATTERN = /^[a-z]+(?:-[a-z0-9]+)+$/;
const KEBAB_PATTERN = /^[a-z]+(?:-[a-z0-9]+)*$/;
const TEMPLATE_PREFIX_PATTERN = /^([a-z]+(?:-[a-z0-9]+)*-)\$\{/;
const STRING_LITERAL_PATTERN = /'([^'\\\n]*)'|"([^"\\\n]*)"|`([^`\\\n]*)`/g;
const IMPORT_PATTERN = /import\s[^;]*;/g;

function parseNative(
  file: string,
  source: string,
  constantPattern: RegExp,
  helperPattern: RegExp,
): SelectorContract {
  const constants: Record<string, string> = {};
  const helpers: Record<string, string> = {};

  for (const match of source.matchAll(constantPattern)) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) {
      constants[name] = value;
    }
  }
  for (const match of source.matchAll(helperPattern)) {
    const [, name, prefix] = match;
    if (name !== undefined && prefix !== undefined) {
      helpers[name] = prefix;
    }
  }

  if (Object.keys(constants).length === 0) {
    throw new Error(`${file}: no testID constants found`);
  }
  if (Object.keys(helpers).length === 0) {
    throw new Error(`${file}: no testID helpers found`);
  }

  return { constants, helpers };
}

export function parseSwiftTestIds(
  file: string,
  source: string,
): SelectorContract {
  return parseNative(
    file,
    source,
    /^\s*static let (\w+) = "([^"]*)"\s*$/gm,
    /^\s*static func (\w+)\(_ \w+: \w+\) -> String \{ "([^"\\]*)\\\(\w+\)" \}\s*$/gm,
  );
}

export function parseKotlinTestIds(
  file: string,
  source: string,
): SelectorContract {
  return parseNative(
    file,
    source,
    /^\s*const val (\w+) = "([^"]*)"\s*$/gm,
    /^\s*fun (\w+)\(\w+: \w+\): String = "([^"$]*)\$\w+"\s*$/gm,
  );
}

export function helperPrefix(
  helper: (argument: never) => string,
  sample: string | number,
): string {
  const id = (helper as (argument: string | number) => string)(sample);
  const suffix = String(sample);
  if (!id.endsWith(suffix)) {
    throw new Error(`"${id}" does not end with its argument "${suffix}"`);
  }
  return id.slice(0, id.length - suffix.length);
}

export function findNamingProblems(contract: SelectorContract): string[] {
  const problems: string[] = [];
  const seenValues = new Map<string, string>();
  const seenPrefixes = new Map<string, string>();

  for (const [name, value] of Object.entries(contract.constants)) {
    if (!KEBAB_PATTERN.test(value)) {
      problems.push(`${name} is "${value}", which is not kebab-case`);
    }
    const earlier = seenValues.get(value);
    if (earlier !== undefined) {
      problems.push(`${name} and ${earlier} are both "${value}"`);
    }
    seenValues.set(value, name);
  }

  for (const [name, prefix] of Object.entries(contract.helpers)) {
    if (!prefix.endsWith('-') || !KEBAB_PATTERN.test(prefix.slice(0, -1))) {
      problems.push(
        `${name} builds "${prefix}…", which is not a kebab-case prefix`,
      );
    }
    const earlier = seenPrefixes.get(prefix);
    if (earlier !== undefined) {
      problems.push(`${name} and ${earlier} both build "${prefix}…"`);
    }
    seenPrefixes.set(prefix, name);
  }

  return problems;
}

function compareEntries(
  file: string,
  kind: string,
  expected: Record<string, string>,
  actual: Record<string, string>,
): string[] {
  const problems: string[] = [];

  for (const [name, value] of Object.entries(expected)) {
    const found = actual[name];
    if (found === undefined) {
      problems.push(`${file}: ${kind} ${name} is missing`);
    } else if (found !== value) {
      problems.push(
        `${file}: ${name} is "${found}", testIds.ts says "${value}"`,
      );
    }
  }
  for (const name of Object.keys(actual)) {
    if (expected[name] === undefined) {
      problems.push(`${file}: ${kind} ${name} is not in testIds.ts`);
    }
  }

  return problems;
}

export function compareWithNative(
  file: string,
  expected: SelectorContract,
  actual: SelectorContract,
): string[] {
  return [
    ...compareEntries(file, 'constant', expected.constants, actual.constants),
    ...compareEntries(file, 'helper', expected.helpers, actual.helpers),
  ];
}

export function collectIdStrings(source: string): IdStrings {
  const literals = new Set<string>();
  const prefixes = new Set<string>();

  for (const match of source.matchAll(STRING_LITERAL_PATTERN)) {
    const text = match[1] ?? match[2] ?? match[3] ?? '';
    const prefix = TEMPLATE_PREFIX_PATTERN.exec(text)?.[1];
    if (prefix !== undefined) {
      prefixes.add(prefix);
    } else if (ID_PATTERN.test(text)) {
      literals.add(text);
    }
  }

  return { literals: [...literals], prefixes: [...prefixes] };
}

export function findUnknownIds(
  file: SourceFile,
  contract: SelectorContract,
  allowed: readonly string[],
): string[] {
  const values = Object.values(contract.constants);
  const helperPrefixes = Object.values(contract.helpers);
  const valuePrefixes = values.map(value => `${value}-`);
  const { literals, prefixes } = collectIdStrings(file.text);
  const problems: string[] = [];

  for (const literal of literals) {
    const known =
      allowed.includes(literal) ||
      values.includes(literal) ||
      helperPrefixes.some(prefix => literal.startsWith(prefix));
    if (!known) {
      problems.push(`${file.path}: "${literal}" is not in testIds.ts`);
    }
  }
  for (const prefix of prefixes) {
    if (!helperPrefixes.includes(prefix) && !valuePrefixes.includes(prefix)) {
      problems.push(
        `${file.path}: "${prefix}…" matches no helper or constant in testIds.ts`,
      );
    }
  }

  return problems;
}

export function findUnusedIds(
  contract: SelectorContract,
  sources: readonly SourceFile[],
): string[] {
  const code = sources
    .map(source => source.text.replace(IMPORT_PATTERN, ''))
    .join('\n');
  const mentions = (pattern: string): boolean => new RegExp(pattern).test(code);
  const problems: string[] = [];
  const usedPrefixes: string[] = [];

  for (const [name, prefix] of Object.entries(contract.helpers)) {
    if (mentions(`\\b${name}\\b`)) {
      usedPrefixes.push(prefix);
    } else {
      problems.push(`helper ${name} is used by no testID`);
    }
  }
  for (const [name, value] of Object.entries(contract.constants)) {
    const used =
      mentions(`\\bTestIds\\.${name}\\b`) || usedPrefixes.includes(`${value}-`);
    if (!used) {
      problems.push(`constant ${name} is used by no testID`);
    }
  }

  return problems;
}
