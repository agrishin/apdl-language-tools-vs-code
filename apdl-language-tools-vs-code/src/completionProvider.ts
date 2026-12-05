import * as vscode from 'vscode';
import { commandPrefix, matchCase } from './apdlLine';
import { CommandStore } from './commandStore';
import { CommandDatabase } from './extractor/types';

/** Command-name completion where a command goes: the start of a line, or after $. */
export function registerCompletionProvider(context: vscode.ExtensionContext, store: CommandStore) {
    // Items are built once per database and letter case, then reused.
    let builtFor: CommandDatabase | undefined;
    const cache = new Map<boolean, vscode.CompletionItem[]>();

    function items(db: CommandDatabase, lower: boolean): vscode.CompletionItem[] {
        if (builtFor !== db) {
            builtFor = db;
            cache.clear();
        }
        let list = cache.get(lower);
        if (!list) {
            list = db.commands.map(cmd => {
                const item = new vscode.CompletionItem(
                    { label: cmd.name, description: cmd.summary },
                    /^[\/*]/.test(cmd.name) ? vscode.CompletionItemKind.Keyword : vscode.CompletionItemKind.Function,
                );
                item.insertText = lower ? cmd.name.toLowerCase() : cmd.name;
                item.filterText = cmd.name;
                item.documentation = new vscode.MarkdownString().appendCodeblock(cmd.syntax, 'apdl');
                return item;
            });
            cache.set(lower, list);
        }
        return list;
    }

    const provider = vscode.languages.registerCompletionItemProvider('apdl', {
        provideCompletionItems(document, position) {
            const db = store.database;
            const textBefore = document.lineAt(position.line).text.slice(0, position.character);
            const at = commandPrefix(textBefore);
            if (!db || !at) {
                return undefined;
            }
            const lower = matchCase('A', at.prefix) === 'a';
            const range = new vscode.Range(position.line, at.start, position.line, position.character);
            const list = items(db, lower);
            for (const item of list) {
                item.range = range; // includes a typed / or *, which VS Code's word range leaves out
            }
            return list;
        },
    }, '/', '*');
    context.subscriptions.push(provider);
}
