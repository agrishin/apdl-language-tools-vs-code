import * as vscode from 'vscode';
import { findVariables } from './apdlVariables';
import { CommandStore } from './commandStore';

// Standard token type and modifier names, so colour themes know how to colour them.
/** Above this many lines (large Workbench .dat files), variables are not highlighted. */
const MAX_LINES = 500_000;

export const LEGEND = new vscode.SemanticTokensLegend(['variable', 'type'], ['declaration']);

/** Marks user parameters as variables and element names as types, so the theme colours them. */
export function registerSemanticTokensProvider(context: vscode.ExtensionContext, store: CommandStore) {
    const provider = vscode.languages.registerDocumentSemanticTokensProvider('apdl', {
        onDidChangeSemanticTokens: store.onDidChange, // recolour once element names are loaded
        provideDocumentSemanticTokens(document) {
            if (document.lineCount > MAX_LINES) {
                return new vscode.SemanticTokensBuilder(LEGEND).build(); // keep typing fast in huge files
            }
            const lines: string[] = [];
            for (let i = 0; i < document.lineCount; i++) {
                lines.push(document.lineAt(i).text);
            }
            const builder = new vscode.SemanticTokensBuilder(LEGEND);
            for (const t of findVariables(lines, store.elementNames)) {
                builder.push(t.line, t.start, t.length, t.kind === 'variable' ? 0 : 1, t.declaration ? 1 : 0);
            }
            return builder.build();
        },
    }, LEGEND);
    context.subscriptions.push(provider);
}
