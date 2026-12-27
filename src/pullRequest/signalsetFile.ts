import * as jsonc from 'jsonc-parser';

export interface CommandEntry {
  value: any;
  node: jsonc.Node;
}

/** A parsed signalset, with the line each node starts on. */
export class SignalsetFile {
  public readonly root: jsonc.Node | undefined;
  public readonly commands: CommandEntry[];

  constructor(public readonly path: string, private readonly text: string) {
    this.root = jsonc.parseTree(text);
    const nodes = this.root ? jsonc.findNodeAtLocation(this.root, ['commands'])?.children ?? [] : [];
    this.commands = nodes.map(node => ({ node, value: jsonc.getNodeValue(node) }));
  }

  public lineOf(node: jsonc.Node | undefined): number | undefined {
    return node ? this.text.slice(0, node.offset).split('\n').length : undefined;
  }

  /** What makes two commands the same question to the same module. */
  public static keyOf(command: any): string {
    return JSON.stringify([command.hdr, command.eax ?? null, command.tst ?? null, command.cmd]);
  }
}
