import { changedCommandChecks } from './changeChecks';
import { Finding } from './finding';
import { handAddedReplies, ReplyFileChange } from './handAddedReplies';
import { newLint } from './newLint';
import { SignalsetFile } from './signalsetFile';

export interface SignalsetChange {
  path: string;
  /** Undefined for a file the pull request adds. */
  base?: string;
  head: string;
}

export interface PullRequest {
  /** The repository's name, such as "Nissan-LEAF". */
  repo: string;
  signalsets: SignalsetChange[];
  replies: ReplyFileChange[];
  /** Whether it comes from a fork, and not from the OBDb's own update job. */
  isFromFork: boolean;
}

const EMPTY = '{"commands": []}';

/** Everything worth telling the person who opened a pull request. */
export function checkPullRequest(pullRequest: PullRequest): Finding[] {
  const findings = pullRequest.signalsets.flatMap(({ path, base, head }) => {
    const before = new SignalsetFile(path, base ?? EMPTY);
    const after = new SignalsetFile(path, head);
    return after.root ? [
      ...changedCommandChecks(before, after, pullRequest.repo),
      ...newLint(before, after),
    ] : [];
  });
  return pullRequest.isFromFork ? [...handAddedReplies(pullRequest.replies), ...findings] : findings;
}
