import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { expandAbbreviation } from './apdlLine';
import { EXTRACTOR_VERSION, extractCommands } from './extractor/extractCommands';
import { AnsysInstallation } from './extractor/installations';
import { CommandDatabase, CommandInfo, ElementInfo } from './extractor/types';

interface CacheFile {
    extractorVersion: number;
    /** Modification time of the help's ans_cmd folder when the cache was built. */
    sourceStamp: number;
    database: CommandDatabase;
}

/** The commands database for the selected Ansys release, as the editor features see it. */
export class CommandStore {
    private byName = new Map<string, CommandInfo>();
    private elementsByName = new Map<string, ElementInfo>();
    private names: ReadonlySet<string> = new Set();
    private changed = new vscode.EventEmitter<void>();
    /** Fires when a database is loaded or cleared. */
    readonly onDidChange = this.changed.event;
    private db: CommandDatabase | undefined;

    get database(): CommandDatabase | undefined {
        return this.db;
    }

    /** By exact name, or by an abbreviation MAPDL accepts (FINI for FINISH). */
    lookup(name: string): CommandInfo | undefined {
        const exact = this.byName.get(name.toUpperCase());
        if (exact) {
            return exact;
        }
        const full = expandAbbreviation(name, this.byName.keys());
        return full ? this.byName.get(full) : undefined;
    }

    lookupElement(name: string): ElementInfo | undefined {
        return this.elementsByName.get(name.toUpperCase());
    }

    /** Uppercase names of all element types, for highlighting. */
    get elementNames(): ReadonlySet<string> {
        return this.names;
    }

    set(db: CommandDatabase | undefined): void {
        this.db = db;
        this.byName = new Map((db?.commands ?? []).map(c => [c.name.toUpperCase(), c]));
        this.elementsByName = new Map((db?.elements ?? []).map(e => [e.name.toUpperCase(), e]));
        this.names = new Set(this.elementsByName.keys());
        this.changed.fire();
    }
}

/**
 * The database for one release: read from the cache in the extension's
 * global storage, or extracted from local help (with a progress notification)
 * when there is no cache, the help has changed, or the extractor has.
 */
export async function loadDatabase(
    context: vscode.ExtensionContext,
    install: AnsysInstallation,
): Promise<CommandDatabase> {
    const cacheDir = context.globalStorageUri.fsPath;
    const cachePath = path.join(cacheDir, `commands-v${install.version}.json`);
    const sourceStamp = (await fs.promises.stat(path.join(install.helpRoot, 'ans_cmd'))).mtimeMs;

    try {
        const cached = JSON.parse(await fs.promises.readFile(cachePath, 'utf8')) as CacheFile;
        if (cached.extractorVersion === EXTRACTOR_VERSION && cached.sourceStamp === sourceStamp) {
            return cached.database;
        }
    } catch {
        // no cache yet, or unreadable: extract below
    }

    const database = await vscode.window.withProgress(
        {
            location: vscode.ProgressLocation.Notification,
            title: `APDL: reading Ansys ${install.release} help`,
        },
        async progress => {
            let reported = 0;
            return extractCommands(install.helpRoot, install.release, fraction => {
                const percent = Math.round(fraction * 100);
                progress.report({ increment: percent - reported });
                reported = percent;
            });
        },
    );

    const cache: CacheFile = { extractorVersion: EXTRACTOR_VERSION, sourceStamp, database };
    await fs.promises.mkdir(cacheDir, { recursive: true });
    await fs.promises.writeFile(cachePath, JSON.stringify(cache));
    return database;
}
