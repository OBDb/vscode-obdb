import { execFileSync } from 'child_process';
import { PullRequest } from './checkPullRequest';

const SIGNALSET = /^signalsets\/v3\/[^/]+\.json$/;
const TEST_CASES = 'tests/test_cases';

/**
 * Reads what the checked out pull request changes since `base`, a commit that
 * has to be in the clone.
 */
export function readPullRequest(workspace: string, base: string, repo: string, isFromFork: boolean): PullRequest {
  const git = (...args: string[]): string =>
    execFileSync('git', ['-C', workspace, ...args], { encoding: 'utf8', maxBuffer: 1 << 30 });
  const changed = (...filter: string[]): string[] =>
    git('diff', '--name-only', '--no-renames', '-z', ...filter, base, 'HEAD').split('\0').filter(name => name !== '');

  const added = new Set(changed('--diff-filter=A'));
  const kept = changed('--diff-filter=AM');
  return {
    repo,
    isFromFork,
    signalsets: kept.filter(name => SIGNALSET.test(name)).map(name => ({
      path: name,
      base: added.has(name) ? undefined : git('show', `${base}:${name}`),
      head: git('show', `HEAD:${name}`),
    })),
    replies: kept.filter(name => name.startsWith(`${TEST_CASES}/`)).map(name => ({
      path: name,
      added: added.has(name),
      addedLines: git('diff', '--unified=0', base, 'HEAD', '--', name).split('\n')
        .filter(line => line.startsWith('+') && !line.startsWith('+++ ')).map(line => line.slice(1)),
    })),
  };
}
