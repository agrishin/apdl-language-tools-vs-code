// Developer tool: build commands.json from a local Ansys help install.
//
//   npm run extract                     lists installs found, uses the newest
//   npm run extract -- <installDir>     e.g. "C:\Program Files\ANSYS Inc\v261"
//
// Writes to generated/ (git-ignored: the output contains Ansys content
// and must not be committed).

import * as fs from 'fs';
import * as path from 'path';
import { extractCommands } from './extractCommands';
import { AnsysInstallation, findInstallations, helpRootFor, releaseName } from './installations';

function pick(arg: string | undefined): AnsysInstallation {
    if (arg) {
        const helpRoot = helpRootFor(arg);
        const match = /v(\d{3})[\\/]?$/i.exec(arg);
        if (!helpRoot || !match) {
            throw new Error(`No local help found under ${arg}. Expected an install folder such as ...\\ANSYS Inc\\v261.`);
        }
        return { version: match[1], release: releaseName(match[1]), helpRoot };
    }
    const found = findInstallations();
    for (const i of found) {
        console.log(`found ${i.release}: ${i.helpRoot}`);
    }
    if (found.length === 0) {
        throw new Error('No Ansys release with local help was found. Pass an install folder as an argument.');
    }
    return found[0];
}

async function main(): Promise<void> {
    const install = pick(process.argv[2]);
    const started = Date.now();
    const db = await extractCommands(install.helpRoot, install.release);

    const missing = db.commands.flatMap(c => c.args).filter(a => a.name !== '--' && !a.description).length;
    const outDir = path.join(__dirname, '..', '..', 'generated');
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(outDir, `commands-v${install.version}.json`);
    fs.writeFileSync(outFile, JSON.stringify(db, null, 2));

    console.log(`${install.release}: ${db.commands.length} commands, ${missing} arguments without a description, ` +
        `${Date.now() - started} ms`);
    console.log(`wrote ${outFile}`);
}

main().catch(err => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
});
