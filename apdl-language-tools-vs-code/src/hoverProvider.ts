import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

interface CommandInfo {
    name: string;
    syntax: string;
    summary: string;
}

// An APDL command name, including its leading / or * if it has one
// (e.g. /PREP7, *DO, ET). VS Code's default word pattern stops at / and *.
const COMMAND_PATTERN = /[\/*]?[A-Za-z][A-Za-z0-9_]*/;

export function registerHoverProvider(
    context: vscode.ExtensionContext
) {
    const dbPath = path.join(
        context.extensionPath,
        'database',
        'commands.json'
    );

    const commands: CommandInfo[] =
        JSON.parse(fs.readFileSync(dbPath, 'utf8'));

    const lookup = new Map<string, CommandInfo>();

    commands.forEach(cmd => {
        lookup.set(cmd.name.toUpperCase(), cmd);
    });

    const provider = vscode.languages.registerHoverProvider(
        'apdl',
        {
            provideHover(document, position) {

                const range =
                    document.getWordRangeAtPosition(position, COMMAND_PATTERN);

                if (!range) {
                    return undefined;
                }

                const word =
                    document.getText(range).toUpperCase();

                const cmd = lookup.get(word);

                if (!cmd) {
                    return undefined;
                }

                const markdown =
                    new vscode.MarkdownString(
`### ${cmd.name}

**Syntax**

\`${cmd.syntax}\`

${cmd.summary}`
                    );

                return new vscode.Hover(markdown);
            }
        }
    );

    context.subscriptions.push(provider);
}