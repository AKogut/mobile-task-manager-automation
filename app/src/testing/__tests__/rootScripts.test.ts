/// <reference types="node" />
import * as fs from 'fs';
import * as path from 'path';

const REPO_ROOT = path.join(__dirname, '..', '..', '..', '..');
const ROOT_PACKAGE = 'package.json';
const APPIUM_PACKAGE = 'appium-tests/package.json';
const HOOK = '.husky/pre-push';
const WORKFLOW = '.github/workflows/pr-checks.yml';
const APPIUM_JOB = 'Appium tests lint and typecheck';
const TYPECHECK_APPIUM = 'npm run typecheck --prefix appium-tests';
const APPIUM_LINT = 'npm run lint:appium --prefix ..';
const HOOK_SCRIPTS = ['lint:appium', 'typecheck:appium'];
const SAMPLE_LINT = 'eslint --max-warnings 0 "appium-tests/**/*.ts"';

type Sources = {
  rootPackage: string;
  appiumPackage: string;
  hook: string;
  workflow: string;
};

type Manifest = {
  scripts?: Record<string, string>;
};

function read(file: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, file), 'utf8');
}

function readScript(manifest: string, name: string): string | undefined {
  const { scripts } = JSON.parse(manifest) as Manifest;
  return scripts?.[name];
}

function show(script: string | undefined): string {
  return script === undefined ? 'missing' : `"${script}"`;
}

function workflowLintCommand(workflow: string): string | undefined {
  const [, afterName] = workflow.split(`name: ${APPIUM_JOB}\n`);
  const [job] = (afterName ?? '').split(/^ {2}\S/m);
  return /^ +- name: Lint\n +run: (.+)$/m.exec(job ?? '')?.[1];
}

function findProblems(sources: Sources): string[] {
  const problems: string[] = [];
  const lintAppium = readScript(sources.rootPackage, 'lint:appium');
  const typecheckAppium = readScript(sources.rootPackage, 'typecheck:appium');
  const appiumLint = readScript(sources.appiumPackage, 'lint');
  const workflowLint = workflowLintCommand(sources.workflow);
  const hookLines = sources.hook.split('\n').map(line => line.trim());

  if (workflowLint === undefined) {
    problems.push(`${WORKFLOW}: the job "${APPIUM_JOB}" has no Lint step`);
  } else if (lintAppium !== workflowLint.replace(/^npx /, '')) {
    problems.push(
      `${ROOT_PACKAGE}: lint:appium is ${show(lintAppium)}, but ${WORKFLOW} runs "${workflowLint}"`,
    );
  }
  if (typecheckAppium !== TYPECHECK_APPIUM) {
    problems.push(
      `${ROOT_PACKAGE}: typecheck:appium is ${show(typecheckAppium)}, not "${TYPECHECK_APPIUM}"`,
    );
  }
  if (appiumLint !== APPIUM_LINT) {
    problems.push(
      `${APPIUM_PACKAGE}: lint is ${show(appiumLint)}, not "${APPIUM_LINT}"`,
    );
  }
  for (const script of HOOK_SCRIPTS) {
    if (!hookLines.includes(`npm run ${script}`)) {
      problems.push(`${HOOK}: does not run npm run ${script}`);
    }
  }

  return problems;
}

function samplePackage(scripts: Record<string, string>): string {
  return JSON.stringify({ scripts });
}

function sampleWorkflow(step: string, command: string): string {
  return [
    'jobs:',
    '  app-quality:',
    '    name: App lint, typecheck, and unit tests',
    '',
    '    steps:',
    '      - name: Lint',
    '        run: npm run lint',
    '',
    '  appium-tests-quality:',
    `    name: ${APPIUM_JOB}`,
    '',
    '    steps:',
    `      - name: ${step}`,
    `        run: ${command}`,
    '',
    '      - name: Typecheck',
    '        working-directory: appium-tests',
    '        run: npm run typecheck',
    '',
    '  later-job:',
    '    name: A later job',
    '',
    '    steps:',
    '      - name: Lint',
    '        run: npx eslint .',
  ].join('\n');
}

const sources: Sources = {
  rootPackage: read(ROOT_PACKAGE),
  appiumPackage: read(APPIUM_PACKAGE),
  hook: read(HOOK),
  workflow: read(WORKFLOW),
};

const sample: Sources = {
  rootPackage: samplePackage({
    'lint:appium': SAMPLE_LINT,
    'typecheck:appium': TYPECHECK_APPIUM,
  }),
  appiumPackage: samplePackage({ lint: APPIUM_LINT }),
  hook: [
    'npm run lint',
    '',
    'if [ -d appium-tests/node_modules ]; then',
    '  npm run lint:appium',
    '  npm run typecheck:appium',
    'fi',
  ].join('\n'),
  workflow: sampleWorkflow('Lint', `npx ${SAMPLE_LINT}`),
};

describe('the root scripts for the Appium checks', () => {
  it('finds the lint command of the Appium job in the workflow', () => {
    expect(workflowLintCommand(sources.workflow)).toMatch(/^npx eslint /);
  });

  it('agree with the workflow, the Appium package and the hook', () => {
    expect(findProblems(sources)).toEqual([]);
  });
});

describe('the script checks, on broken samples', () => {
  it('finds nothing wrong with a sample that agrees', () => {
    expect(findProblems(sample)).toEqual([]);
  });

  it('reports a lint script that is not the command of the workflow', () => {
    const broken: Sources = {
      ...sample,
      rootPackage: samplePackage({
        'lint:appium': 'eslint "appium-tests/**/*.ts"',
        'typecheck:appium': TYPECHECK_APPIUM,
      }),
    };

    expect(findProblems(broken)).toEqual([
      'package.json: lint:appium is "eslint "appium-tests/**/*.ts"", but .github/workflows/pr-checks.yml runs "npx eslint --max-warnings 0 "appium-tests/**/*.ts""',
    ]);
  });

  it('reports a script that is missing or points somewhere else', () => {
    const broken: Sources = {
      ...sample,
      rootPackage: samplePackage({ 'lint:appium': SAMPLE_LINT }),
      appiumPackage: samplePackage({ lint: 'eslint "src/**/*.ts"' }),
    };

    expect(findProblems(broken)).toEqual([
      'package.json: typecheck:appium is missing, not "npm run typecheck --prefix appium-tests"',
      'appium-tests/package.json: lint is "eslint "src/**/*.ts"", not "npm run lint:appium --prefix .."',
    ]);
  });

  it('reports a hook that runs neither script', () => {
    const broken: Sources = {
      ...sample,
      hook: ['npm run lint', 'npm run typecheck'].join('\n'),
    };

    expect(findProblems(broken)).toEqual([
      '.husky/pre-push: does not run npm run lint:appium',
      '.husky/pre-push: does not run npm run typecheck:appium',
    ]);
  });

  it('reports a renamed lint step, rather than passing it', () => {
    const broken: Sources = {
      ...sample,
      workflow: sampleWorkflow('ESLint', `npx ${SAMPLE_LINT}`),
    };

    expect(findProblems(broken)).toEqual([
      '.github/workflows/pr-checks.yml: the job "Appium tests lint and typecheck" has no Lint step',
    ]);
  });
});
