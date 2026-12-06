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
            const word = document.getText(range);
            const markdown = new vscode.MarkdownString();
            let helpPage: string;
            const element = store.lookupElement(word);
            const cmd = element ? undefined : store.lookup(word);
            if (element) {
                markdown.appendMarkdown(`**${element.name}** element`);
                if (element.summary) {
                    markdown.appendText(`: ${element.summary}`);
                }
                helpPage = element.helpPage;
            } else if (cmd) {
                markdown.appendCodeblock(cmd.syntax, 'apdl');
                markdown.appendText(cmd.summary);
                helpPage = cmd.helpPage;
            } else {
                return undefined;
            }
            const args = encodeURIComponent(JSON.stringify([db.helpRoot, helpPage]));
            markdown.appendMarkdown(`\n\n[Open full help](command:${OPEN_HELP_COMMAND}?${args}) · Ansys ${db.ansysRelease}`);
            markdown.isTrusted = { enabledCommands: [OPEN_HELP_COMMAND] };

            return new vscode.Hover(markdown, range);
        },
    });
    context.subscriptions.push(provider);
}
