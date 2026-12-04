import * as vscode from 'vscode';
import { registerHoverProvider } from './hoverProvider';

export function activate(context: vscode.ExtensionContext) {
    registerHoverProvider(context);
}

export function deactivate() {}
