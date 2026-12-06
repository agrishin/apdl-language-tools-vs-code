import * as vscode from 'vscode';
import { argumentPosition } from './apdlLine';
import { CommandStore } from './commandStore';

/** Argument hints: the command's synopsis with the argument being typed highlighted. */
export function registerSignatureHelpProvider(context: vscode.ExtensionContext, store: CommandStore) {
    const provider = vscode.languages.registerSignatureHelpProvider('apdl', {
        provideSignatureHelp(document, position) {
            const textBefore = document.lineAt(position.line).text.slice(0, position.character);
            const at = argumentPosition(textBefore);
            const cmd = at && store.lookup(at.command);
            if (!at || !cmd || cmd.args.length === 0) {
                return undefined;
            }

            const signature = new vscode.SignatureInformation(cmd.syntax, cmd.summary);
            // Parameters are given as offsets into the synopsis, because names
            // can repeat (unused fields are all "--").
            let offset = cmd.syntax.indexOf(',') + 1;
            for (const arg of cmd.args) {
                const start = cmd.syntax.indexOf(arg.name, offset);
                const end = start < 0 ? offset : start + arg.name.length;
                signature.parameters.push(new vscode.ParameterInformation(
                    start < 0 ? arg.name : [start, end],
                    arg.name === '--' ? 'Unused field.' : arg.description || undefined,
                ));
                offset = end;
            }

            const help = new vscode.SignatureHelp();
            help.signatures = [signature];
            help.activeSignature = 0;
            help.activeParameter = at.index; // past the last argument: nothing highlighted
            return help;
        },
    }, { triggerCharacters: [','], retriggerCharacters: [','] });
    context.subscriptions.push(provider);
}
