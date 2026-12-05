import * as path from 'path';
import * as vscode from 'vscode';
import { CommandStore } from './commandStore';

// An APDL command name, including its leading / or * if it has one
// (e.g. /PREP7, *DO, ET). VS Code's default word pattern stops at / and *.
const COMMAND_PATTERN = /[\/*]?[A-Za-z][A-Za-z0-9_]*/;

export const OPEN_HELP_COMMAND = 'apdl.openHelp';

export function registerHoverProvider(context: vscode.ExtensionContext, store: CommandStore) {
    const provider = vscode.languages.registerHoverProvider('apdl', {
        provideHover(document, position) {
            const range = document.getWordRangeAtPosition(position, COMMAND_PATTERN);
            const db = store.database;
            if (!range || !db) {
                return undefined;
            }
            const cmd = store.lookup(document.getText(range));
            if (!cmd) {
                return undefined;
            }

            const markdown = new vscode.MarkdownString();
            markdown.appendCodeblock(cmd.syntax, 'apdl');
            markdown.appendText(cmd.summary);
            const page = path.join(db.helpRoot, cmd.helpPage);
            const args = encodeURIComponent(JSON.stringify([page]));
            markdown.appendMarkdown(`\n\n[Open full help](command:${OPEN_HELP_COMMAND}?${args}) · Ansys ${db.ansysRelease}`);
            markdown.isTrusted = { enabledCommands: [OPEN_HELP_COMMAND] };

            return new vscode.Hover(markdown, range);
        },
    });
    context.subscriptions.push(provider);
}
