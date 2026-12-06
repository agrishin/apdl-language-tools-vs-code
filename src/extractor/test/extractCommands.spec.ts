// Run with: npm run test:extractor
// The sample pages below are hand-written to mimic the structure of the
// Ansys command reference. They are not copied from Ansys help.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { extractCommands, parseCommandPage, parseElementPage } from '../extractCommands';
import { findInstallations, releaseName } from '../installations';

function page(title: string, nameBlock: string, body = ''): string {
    return `<!DOCTYPE html><html><head><title>${title}</title></head><body>
<div class="refentry">
  <div class="refnamediv"><p>${nameBlock}
    <div class="refclass">Valid Products: Pro</div></p>
  </div>
  ${body}
</div></body></html>`;
}

const arg = (n: string) => `<em class="replaceable"><code>${n}</code></em>`;
const cmd = (n: string) => `<span class="command"><strong>${n}</strong></span>`;

// A plain command, with one <dt> naming three arguments.
const XPT = page('XPT',
    `${cmd('XPT')}, ${arg('NUM')}, ${arg('X')}, ${arg('Y')},\n ${arg('Z')}<br><b class="refpurpose">Defines a\n sample point.</b>`,
    `<div class="refsynopsisdiv"><div class="variablelist"><dl>
       <dt><span><b class="term">${arg('NUM')}</b></span></dt>
       <dd><p>Point number.</p><p>Second paragraph, not kept.</p></dd>
       <dt><span><b class="term">${arg('X')}, ${arg('Y')}, ${arg('Z')}</b></span></dt>
       <dd><p>Coordinates.</p></dd>
     </dl></div></div>`);

// A * command with an unused field (--), an argument whose description
// contains a nested list, and one described only in a later section.
const XTAB = page('*XTAB',
    `${cmd('*XTAB')}, ${arg('Lab')}, ${arg('--')}, ${arg('OPT')}<br><b class="refpurpose">Sample table.</b>`,
    `<div class="refsynopsisdiv"><div class="variablelist"><dl>
       <dt><span><b class="term">${arg('Lab')}</b></span></dt>
       <dd><p>Table label:</p><div class="variablelist"><dl>
         <dt>${arg('OPT')}</dt><dd><p>Nested, must not be taken as OPT.</p></dd>
       </dl></div></dd>
     </dl></div></div>
     <div class="refsect1"><div class="variablelist"><dl>
       <dt>${arg('OPT:')}</dt><dd><p>Option, described later on the page.</p></dd>
     </dl></div></div>`);

// A range described by its ends, and an en dash as an unused field.
const XRANGE = page('XRANGE',
    `${cmd('XRANGE')}, ${arg('N1')}, ${arg('N2')}, ${arg('N3')}, ${arg('N4')}, &#8211;, ${arg('K1')}, ${arg('K2')}<br><b class="refpurpose">Sample range.</b>`,
    `<div class="refsynopsisdiv"><div class="variablelist"><dl>
       <dt>${arg('N1')}, ${arg('N2')}, . . . , ${arg('N4')}</dt><dd><p>Items to use.</p></dd>
       <dt>${arg('K1')}</dt><dd><p>First key.</p></dd>
     </dl></div></div>`);

// A / command with no arguments.
const XGO = page('/XGO', `${cmd('/XGO')}<br><b class="refpurpose">Enters a sample processor.</b>`);

// A chapter page: not a command.
const CHAPTER = '<html><head><title>2.1. Sample Commands</title></head><body><p>Chapter</p></body></html>';

test('plain command: name, synopsis, summary, grouped arguments', () => {
    const c = parseCommandPage(XPT, 'ans_cmd/Hlp_C_XPT.html')!;
    assert.equal(c.name, 'XPT');
    assert.equal(c.syntax, 'XPT, NUM, X, Y, Z');
    assert.equal(c.summary, 'Defines a sample point.');
    assert.deepEqual(c.args, [
        { name: 'NUM', description: 'Point number.' },
        { name: 'X', description: 'Coordinates.' },
        { name: 'Y', description: 'Coordinates.' },
        { name: 'Z', description: 'Coordinates.' },
    ]);
});

test('unused fields kept in position; nested lists ignored; later sections used', () => {
    const c = parseCommandPage(XTAB, 'ans_cmd/Hlp_C_XTAB.html')!;
    assert.equal(c.name, '*XTAB');
    assert.deepEqual(c.args.map(a => a.name), ['Lab', '--', 'OPT']);
    assert.equal(c.args[0].description, 'Table label:');
    assert.equal(c.args[1].description, '');
    assert.equal(c.args[2].description, 'Option, described later on the page.');
});

test('ranges described by their ends; en dash as unused field', () => {
    const c = parseCommandPage(XRANGE, 'ans_cmd/Hlp_C_XRANGE.html')!;
    assert.equal(c.syntax, 'XRANGE, N1, N2, N3, N4, --, K1, K2');
    assert.deepEqual(c.args.map(a => [a.name, a.description]), [
        ['N1', 'Items to use.'], ['N2', 'Items to use.'], ['N3', 'Items to use.'], ['N4', 'Items to use.'],
        ['--', ''], ['K1', 'First key.'],
        ['K2', ''], // no named K above it: left empty rather than guessed
    ]);
});

test('command with no arguments', () => {
    const c = parseCommandPage(XGO, 'ans_cmd/Hlp_C_XGO_sl.html')!;
    assert.equal(c.name, '/XGO');
    assert.equal(c.syntax, '/XGO');
    assert.deepEqual(c.args, []);
});

test('non-command pages are skipped', () => {
    assert.equal(parseCommandPage(CHAPTER, 'ans_cmd/Hlp_C_CH2_1.html'), undefined);
});

function fakeInstall(root: string, version: string, pages: Record<string, string>): string {
    const installDir = path.join(root, `v${version}`);
    const cmdDir = path.join(installDir, 'commonfiles', 'help', 'en-us', 'help', 'ans_cmd');
    fs.mkdirSync(cmdDir, { recursive: true });
    for (const [file, html] of Object.entries(pages)) {
        fs.writeFileSync(path.join(cmdDir, file), html);
    }
    return installDir;
}

test('extractCommands reads a help folder', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'apdl-'));
    const installDir = fakeInstall(root, '261', {
        'Hlp_C_XPT.html': XPT, 'Hlp_C_XTAB.html': XTAB, 'Hlp_C_XGO_sl.html': XGO,
        'Hlp_C_CH2_1.html': CHAPTER, 'Hlp_A_TOC.html': CHAPTER,
    });
    const helpRoot = path.join(installDir, 'commonfiles', 'help', 'en-us', 'help');
    const db = await extractCommands(helpRoot, '2026 R1');
    assert.equal(db.schemaVersion, 1);
    assert.equal(db.ansysRelease, '2026 R1');
    assert.deepEqual(db.commands.map(c => c.name).sort(), ['*XTAB', '/XGO', 'XPT']);
    assert.equal(db.commands.find(c => c.name === 'XPT')!.helpPage, 'ans_cmd/Hlp_C_XPT.html');
});

test('findInstallations finds releases with local help, newest first', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'apdl-'));
    const v232 = fakeInstall(root, '232', { 'Hlp_C_XPT.html': XPT });
    const v261 = fakeInstall(root, '261', { 'Hlp_C_XPT.html': XPT });
    fs.mkdirSync(path.join(root, 'v251')); // installed without local help
    const env = {
        ProgramFiles: path.join(root, 'none'),
        AWP_ROOT232: v232, AWP_ROOT261: v261, AWP_ROOT251: path.join(root, 'v251'),
    };
    assert.deepEqual(findInstallations(env).map(i => i.release), ['2026 R1', '2023 R2']);
});

test('releaseName', () => {
    assert.equal(releaseName('232'), '2023 R2');
    assert.equal(releaseName('261'), '2026 R1');
});

test('element pages: name and one-line description; other pages skipped', () => {
    const el = '<html><head><title>XSHELL9</title></head><body><h3 class="refentrytitle">XSHELL9</h3><b class="refpurpose">Sample\n shell</b></body></html>';
    assert.deepEqual(parseElementPage(el, 'ans_elem/Hlp_E_XSHELL9.html'),
        { name: 'XSHELL9', summary: 'Sample shell', helpPage: 'ans_elem/Hlp_E_XSHELL9.html' });
    assert.equal(parseElementPage('<html><head><title>2.2. Summary of Element Types</title></head></html>', 'x'), undefined);
});
