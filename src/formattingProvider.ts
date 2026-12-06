import * as vscode from 'vscode';
import { formatApdl } from './apdlFormat';

/** Format Document (Shift+Alt+F): re-indents control blocks, changing nothing else. */
export function registerFormattingProvider(context: vscode.ExtensionContext) {
    const provider = vscode.languages.registerDocumentFormattingEditProvider('apdl', {
        provideDocumentFormattingEdits(document, options) {
            const unit = options.insertSpaces ? ' '.repeat(options.tabSize) : '\t';
            const lines: string[] = [];
            for (let i = 0; i < document.lineCount; i++) {
                lines.push(document.lineAt(i).text);
            }
            const formatted = formatApdl(lines, unit);
            const edits: vscode.TextEdit[] = [];
            formatted.forEach((text, i) => {
                if (text !== lines[i]) {
                    edits.push(vscode.TextEdit.replace(document.lineAt(i).range, text));
                }
            });
            return edits;
        },
    });
    context.subscriptions.push(provider);
}
