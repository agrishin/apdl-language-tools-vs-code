import * as path from 'path';
import * as vscode from 'vscode';
import { CommandStore, loadDatabase } from './commandStore';
import { AnsysInstallation, findInstallations } from './extractor/installations';
import { registerCompletionProvider } from './completionProvider';
import { registerFormattingProvider } from './formattingProvider';
import { showHelpPage } from './helpPanel';
import { OPEN_HELP_COMMAND, registerHoverProvider } from './hoverProvider';
import { registerSemanticTokensProvider } from './semanticTokensProvider';
import { registerSignatureHelpProvider } from './signatureHelpProvider';

const SELECT_RELEASE_COMMAND = 'apdl.selectAnsysRelease';
const VERSION_SETTING = 'ansysVersion'; // apdl.ansysVersion, e.g. "261"; empty = newest installed

export function activate(context: vscode.ExtensionContext) {
    const store = new CommandStore();
    registerHoverProvider(context, store);
    registerCompletionProvider(context, store);
    registerSignatureHelpProvider(context, store);
    registerFormattingProvider(context);
    registerSemanticTokensProvider(context, store);

    // Shows the release in use in the language status area while an APDL file is open.
    const status = vscode.languages.createLanguageStatusItem('apdl.ansysRelease', 'apdl');
    status.name = 'Ansys release';
    status.command = { title: 'Change', command: SELECT_RELEASE_COMMAND };
    context.subscriptions.push(status);

    let installs: AnsysInstallation[] = [];
    let generation = 0; // a newer refresh supersedes one still extracting

    async function refresh(): Promise<void> {
        const mine = ++generation;
        installs = findInstallations();
        const wanted = vscode.workspace.getConfiguration('apdl').get<string>(VERSION_SETTING, '');
        const install = installs.find(i => i.version === wanted) ?? installs[0];

        if (!install) {
            store.set(undefined);
            status.text = 'Ansys help: not found';
            status.detail = 'Install Ansys local help for command help on hover';
            status.severity = vscode.LanguageStatusSeverity.Warning;
            return;
        }

        status.text = `Ansys ${install.release}`;
        status.detail = wanted && wanted !== install.version
            ? `Release ${wanted} not found; using the newest installed`
            : 'Command help source';
        status.severity = vscode.LanguageStatusSeverity.Information;
        status.busy = true;
        try {
            const db = await loadDatabase(context, install);
            if (mine === generation) {
                store.set(db);
            }
        } catch (err) {
            if (mine !== generation) {
                return;
            }
            store.set(undefined);
            const reason = err instanceof Error ? err.message : String(err);
            vscode.window.showErrorMessage(`APDL: could not read the Ansys ${install.release} help: ${reason}`);
        } finally {
            if (mine === generation) {
                status.busy = false;
            }
        }
    }

    context.subscriptions.push(
        vscode.commands.registerCommand(SELECT_RELEASE_COMMAND, async () => {
            installs = findInstallations();
            if (installs.length === 0) {
                vscode.window.showWarningMessage(
                    'APDL: no Ansys release with local help was found. Install local help to get command help on hover.');
                return;
            }
            const choice = await vscode.window.showQuickPick(
                installs.map(i => ({ label: `Ansys ${i.release}`, description: i.helpRoot, version: i.version })),
                { placeHolder: 'Ansys release to use for command help' },
            );
            if (choice) {
                await vscode.workspace.getConfiguration('apdl')
                    .update(VERSION_SETTING, choice.version, vscode.ConfigurationTarget.Global);
            }
        }),
        vscode.commands.registerCommand(OPEN_HELP_COMMAND, (helpRoot: string, helpPage: string) =>
            showHelpPage(helpRoot, path.join(helpRoot, helpPage))),
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration(`apdl.${VERSION_SETTING}`)) {
                void refresh();
            }
        }),
    );

    void refresh();
}

export function deactivate() {}
