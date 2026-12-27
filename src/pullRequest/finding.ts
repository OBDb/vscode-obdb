/** One thing to tell the person who opened a pull request. */
export interface Finding {
  check: string;
  message: string;
  file: string;
  line?: number;
}
