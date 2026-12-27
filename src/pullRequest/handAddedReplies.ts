import { Finding } from './finding';

/** What a pull request did to one file under tests/test_cases. */
export interface ReplyFileChange {
  path: string;
  added: boolean;
  /** Lines the pull request added, without the leading "+". */
  addedLines: string[];
}

const REPLY_FILE = /^tests\/test_cases\/[^/]+\/commands\//;

/**
 * Replies the pull request adds or edits. Correcting a formula changes only
 * the expected values, so those edits are left alone.
 */
export function handAddedReplies(changes: ReplyFileChange[]): Finding[] {
  const touched = changes.filter(change => REPLY_FILE.test(change.path)
    && (change.added || change.addedLines.some(line => /^\s*(- )?response:/.test(line))));
  if (touched.length === 0) {
    return [];
  }
  return [{
    check: 'hand-added-replies',
    message: `This pull request adds or changes recorded replies in ${touched.length === 1 ? 'one file' : `${touched.length} files`} under \`tests/test_cases/\`. The OBDb builds these files from replies recorded in real cars, so there's no need to add them. Please remove them from this pull request. If you have a real reply, paste it in the description. Thank you!`,
    file: touched[0].path,
  }];
}
