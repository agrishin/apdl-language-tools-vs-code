import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { pageTitle, resolveLink, webviewHtml } from './helpHtml';

// One reused panel beside the editor shows Ansys help pages.
let panel: vscode.WebviewPanel | undefined;
let panelRoot = '';
let currentFile = '';

/** Shows a help page (an absolute path inside helpRoot) in the side panel. */
export async function showHelpPage(helpRoot: string, file: string, anchor?: string): Promise<void> {
    if (panel && panelRoot !== helpRoot) {
        panel.dispose(); // another release: the panel may only load from its own help folder
    }
    if (!panel) {
        panelRoot = helpRoot;
        panel = vscode.window.createWebviewPanel(
            'apdlHelp',
            'APDL Help',
            { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
            { enableScripts: true, enableFindWidget: true, localResourceRoots: [vscode.Uri.file(helpRoot)] },
        );
        panel.onDidDispose(() => { panel = undefined; });
        panel.webview.onDidReceiveMessage(async (msg: { type?: string; href?: string }) => {
            if (msg.type !== 'open' || typeof msg.href !== 'string') {
                return;
            }
            const target = resolveLink(msg.href, currentFile, panelRoot);
            if (target.kind === 'external') {
                await vscode.env.openExternal(vscode.Uri.parse(target.url));
            } else if (target.kind === 'page') {
                await showHelpPage(panelRoot, target.file, target.anchor);
            }
        });
    }

    let html: string;
    try {
        html = await fs.promises.readFile(file, 'utf8');
    } catch {
        vscode.window.showWarningMessage(`APDL: help page not found: ${file}`);
        return;
    }
    currentFile = file;
    const webview = panel.webview;
    const baseHref = webview.asWebviewUri(vscode.Uri.file(path.dirname(file) + path.sep)).toString();
    panel.title = `APDL Help: ${pageTitle(html) || path.basename(file)}`;
    webview.html = webviewHtml(html, {
        baseHref: baseHref.endsWith('/') ? baseHref : baseHref + '/',
        cspSource: webview.cspSource,
        nonce: crypto.randomBytes(16).toString('base64'),
        anchor,
    });
    panel.reveal(panel.viewColumn, true); // keep it where the user put it
}
