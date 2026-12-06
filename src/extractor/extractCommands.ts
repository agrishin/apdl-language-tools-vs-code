import * as fs from 'fs';
import * as path from 'path';
import { HTMLElement, parse } from 'node-html-parser';
import { ArgumentInfo, CommandDatabase, CommandInfo, ElementInfo, SCHEMA_VERSION } from './types';

const MAX_DESCRIPTION = 600;

/** Bump when the extractor's output changes, so cached databases are rebuilt. */
export const EXTRACTOR_VERSION = 2; // 2: adds element types

function clean(text: string): string {
    return text.replace(/\s+/g, ' ').trim();
}

function truncate(text: string): string {
    return text.length <= MAX_DESCRIPTION ? text : text.slice(0, MAX_DESCRIPTION - 1).trimEnd() + '…';
}

/**
 * Argument descriptions from every top-level argument list on the page.
 * Lists nested inside a description (e.g. TB's labels) are part of that
 * description, not arguments. One <dt> can name several arguments ("X, Y, Z").
 */
function argumentDescriptions(page: HTMLElement): Map<string, string> {
    const descriptions = new Map<string, string>();
    for (const dl of page.querySelectorAll('div.variablelist > dl')) {
        if (dl.closest('dd')) {
            continue;
        }
        let names: string[] = [];
        for (const child of dl.childNodes) {
            if (!(child instanceof HTMLElement)) {
                continue;
            }
            const tag = child.rawTagName.toLowerCase();
            if (tag === 'dt') {
                names = child.querySelectorAll('code').map(c => clean(c.text).replace(/:$/, ''));
            } else if (tag === 'dd') {
                const firstParagraph = child.querySelector('p');
                const text = truncate(clean((firstParagraph ?? child).text));
                for (const name of names) {
                    const key = name.toUpperCase();
                    if (key && !descriptions.has(key)) {
                        descriptions.set(key, text);
                    }
                }
                names = [];
            }
        }
    }
    return descriptions;
}

/**
 * The help describes ranges by their ends ("P1, P2, P3, . . . , P18"), so
 * P4..P17 get no description of their own. Give an unnamed member the
 * description of the nearest named one below it, when a named one with the
 * same prefix also exists above it.
 */
function fillNumberedRanges(args: ArgumentInfo[]): void {
    const numbered = (a: ArgumentInfo) => /^(.*?)(\d+)$/.exec(a.name);
    for (const arg of args) {
        const m = numbered(arg);
        if (arg.description || !m) {
            continue;
        }
        const [, prefix, n] = m;
        const peers = args
            .map(a => ({ a, m: numbered(a) }))
            .filter(p => p.a.description && p.m && p.m[1] === prefix);
        const below = peers.filter(p => Number(p.m![2]) < Number(n)).at(-1);
        const above = peers.some(p => Number(p.m![2]) > Number(n));
        if (below && above) {
            arg.description = below.a.description;
        }
    }
}

/** One command page, or undefined for pages that are not commands (chapters, indexes). */
export function parseCommandPage(html: string, helpPage: string): CommandInfo | undefined {
    const page = parse(html);
    const nameDiv = page.querySelector('div.refnamediv');
    const name = clean(page.querySelector('title')?.text ?? '');
    if (!nameDiv || !name) {
        return undefined;
    }

    // The synopsis is everything in the name block before the purpose line.
    const purpose = nameDiv.querySelector('b.refpurpose');
    const summary = clean(purpose?.text ?? '');
    const synopsisHtml = nameDiv.innerHTML.split(/<b class="refpurpose"/)[0];
    const syntax = clean(parse(synopsisHtml).text)
        .replace(/\s*,\s*/g, ', ')
        .replace(/,\s*$/, '')
        .replace(/(^|, )[\u2013\u2014](?=,|$)/g, '$1--'); // some pages use an en dash for an unused field

    // Argument order comes from the synopsis, which is complete; the
    // argument list sometimes leaves fields out or describes them elsewhere.
    const descriptions = argumentDescriptions(page);
    const args: ArgumentInfo[] = syntax
        .split(',')
        .slice(1)
        .map(a => a.trim())
        .filter(a => a.length > 0)
        .map(a => ({ name: a, description: descriptions.get(a.toUpperCase()) ?? '' }));
    fillNumberedRanges(args);

    return { name, syntax, summary, args, helpPage };
}

/** One element page (title such as SHELL181), or undefined for other pages in the element reference. */
export function parseElementPage(html: string, helpPage: string): ElementInfo | undefined {
    const page = parse(html);
    const name = clean(page.querySelector('title')?.text ?? '');
    if (!/^[A-Z]+[0-9]+$/.test(name)) {
        return undefined;
    }
    return { name, summary: clean(page.querySelector('b.refpurpose')?.text ?? ''), helpPage };
}

async function extractElements(helpRoot: string): Promise<ElementInfo[]> {
    const dir = path.join(helpRoot, 'ans_elem');
    let files: string[];
    try {
        files = (await fs.promises.readdir(dir)).filter(f => /^Hlp_E_.*\.html$/i.test(f)).sort();
    } catch {
        return []; // element reference not installed
    }
    const elements: ElementInfo[] = [];
    for (const file of files) {
        const element = parseElementPage(await fs.promises.readFile(path.join(dir, file), 'utf8'), `ans_elem/${file}`);
        if (element) {
            elements.push(element);
        }
    }
    return elements;
}

/**
 * Builds the commands database from a help folder (<install>/commonfiles/help/en-us/help).
 * Asynchronous so that a full extraction (about 10 s) does not block the editor.
 * onProgress receives the fraction done, 0 to 1.
 */
export async function extractCommands(
    helpRoot: string,
    ansysRelease: string,
    onProgress?: (fraction: number) => void,
): Promise<CommandDatabase> {
    const cmdDir = path.join(helpRoot, 'ans_cmd');
    const files = (await fs.promises.readdir(cmdDir)).filter(f => /^Hlp_C_.*\.html$/i.test(f)).sort();

    const commands: CommandInfo[] = [];
    const seen = new Set<string>();
    for (const [i, file] of files.entries()) {
        if (i % 50 === 0) {
            onProgress?.(i / files.length);
        }
        const html = await fs.promises.readFile(path.join(cmdDir, file), 'utf8');
        const command = parseCommandPage(html, `ans_cmd/${file}`);
        if (command && !seen.has(command.name.toUpperCase())) {
            seen.add(command.name.toUpperCase());
            commands.push(command);
        }
    }

    const elements = await extractElements(helpRoot);
    onProgress?.(1);
    return { schemaVersion: SCHEMA_VERSION, ansysRelease, helpRoot, commands, elements };
}
