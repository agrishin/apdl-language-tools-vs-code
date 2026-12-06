import * as fs from 'fs';
import * as path from 'path';

export interface AnsysInstallation {
    /** Folder version, e.g. "261" */
    version: string;
    /** Release name, e.g. "2026 R1" */
    release: string;
    /** <install>/commonfiles/help/en-us/help, the folder that holds ans_cmd */
    helpRoot: string;
}

/** "261" -> "2026 R1" */
export function releaseName(version: string): string {
    return `20${version.slice(0, 2)} R${version.slice(2)}`;
}

/** The help folder for one install folder (e.g. ...\ANSYS Inc\v261), if local help is installed. */
export function helpRootFor(installDir: string): string | undefined {
    const helpRoot = path.join(installDir, 'commonfiles', 'help', 'en-us', 'help');
    return fs.existsSync(path.join(helpRoot, 'ans_cmd')) ? helpRoot : undefined;
}

/** Standard places Ansys installs to, plus any AWP_ROOTxxx environment variables. */
function candidateInstallDirs(env: NodeJS.ProcessEnv): string[] {
    const dirs = new Set<string>();

    for (const [key, value] of Object.entries(env)) {
        if (/^AWP_ROOT\d{3}$/i.test(key) && value) {
            dirs.add(path.resolve(value));
        }
    }

    const parents = [
        path.join(env.ProgramFiles ?? 'C:\\Program Files', 'ANSYS Inc'),
        '/ansys_inc',
        '/usr/ansys_inc',
    ];
    for (const parent of parents) {
        let names: string[] = [];
        try {
            names = fs.readdirSync(parent);
        } catch {
            continue; // not on this machine
        }
        for (const name of names) {
            if (/^v\d{3}$/i.test(name)) {
                dirs.add(path.join(parent, name));
            }
        }
    }
    return [...dirs];
}

/** Ansys releases on this machine that have local help installed, newest first. */
export function findInstallations(env: NodeJS.ProcessEnv = process.env): AnsysInstallation[] {
    const found = new Map<string, AnsysInstallation>();
    for (const dir of candidateInstallDirs(env)) {
        const match = /v(\d{3})$/i.exec(dir);
        const helpRoot = helpRootFor(dir);
        if (match && helpRoot && !found.has(match[1])) {
            found.set(match[1], { version: match[1], release: releaseName(match[1]), helpRoot });
        }
    }
    return [...found.values()].sort((a, b) => b.version.localeCompare(a.version));
}
