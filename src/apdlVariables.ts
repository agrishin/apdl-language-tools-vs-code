// Finds APDL parameters (user variables) and element type names for semantic highlighting.
// No VS Code dependency, so it can be unit-tested.
//
// A name counts as a variable once the script defines it, by assignment
// (x = 1, a(2) = 3) or as the first argument of a command that creates a
// parameter (*SET, *DIM, *GET, *DO, ...). Every later or earlier use of that
// name in code, and inside %name% substitutions in strings, is reported.
// Comments, /COM and C*** lines, *PYTHON blocks and the format lines after
// *VWRITE/*VREAD/*MWRITE/*MSG, and the data after *BLOCK commands are skipped.

import { ENDS_DATA_BLOCK } from './apdlFormat';

export interface VariableToken {
    line: number;
    start: number;
    length: number;
    kind: 'variable' | 'element';
    declaration: boolean;
}

// Commands that create a parameter, and which argument (1-based) names it.
const DEFINING: Record<string, number[]> = {
    '*SET': [1], '*DIM': [1], '*GET': [1], '*DO': [1], '*ASK': [1], '*VGET': [1], '*VFUN': [1],
    '*VOPER': [1], '*VFILL': [1], '*VREAD': [1], '*VSCFUN': [1], '*VITRP': [1], '*TREAD': [1],
    '*MFUN': [1], '*MOPER': [1], '*TOPER': [1], '*SREAD': [1],
    // APDL Math
    '*DMAT': [1], '*SMAT': [1], '*VEC': [1], '*MULT': [5], '*NRM': [3], '*DOT': [3, 4], '*EIGEN': [4, 5],
};

/** The defining argument positions for cmd (uppercase), allowing MAPDL's 4-character abbreviations. */
function definingArgs(cmd: string): number[] {
    if (DEFINING[cmd]) {
        return DEFINING[cmd];
    }
    if (cmd.length >= 5) {
        const full = Object.keys(DEFINING).filter(n => n.startsWith(cmd));
        if (full.length === 1) {
            return DEFINING[full[0]];
        }
    }
    return [];
}

/** The arguments of a statement with their offsets: commas inside strings or parentheses do not split. */
function splitArgs(statement: string): { text: string; start: number }[] {
    const parts: { text: string; start: number }[] = [];
    let start = 0, depth = 0, inString = false;
    for (let i = 0; i <= statement.length; i++) {
        const ch = statement[i];
        if (ch === "'") {
            inString = !inString;
        } else if (!inString && ch === '(') {
            depth++;
        } else if (!inString && ch === ')') {
            depth = Math.max(0, depth - 1);
        } else if (i === statement.length || (!inString && depth === 0 && ch === ',')) {
            parts.push({ text: statement.slice(start, i), start });
            start = i + 1;
        }
    }
    return parts;
}

interface Word { text: string; start: number; inString: boolean; commandPosition: boolean; }

/** Identifier-like words in a line's code, with where they are. */
function scanLine(line: string): { words: Word[]; statements: { text: string; start: number }[] } {
    const words: Word[] = [];
    const statements: { text: string; start: number }[] = [];
    let inString = false;
    let stmtStart = 0;
    let atCommand = true;
    let i = 0;
    for (; i < line.length; i++) {
        const ch = line[i];
        if (ch === "'") {
            inString = !inString;
            continue;
        }
        if (!inString && ch === '!') {
            break;
        }
        if (!inString && ch === '$') {
            statements.push({ text: line.slice(stmtStart, i), start: stmtStart });
            stmtStart = i + 1;
            atCommand = true;
            continue;
        }
        if (inString) {
            const m = /^%([A-Za-z_][A-Za-z0-9_]*)/.exec(line.slice(i));
            if (m && line[i + m[0].length] === '%') {
                words.push({ text: m[1], start: i + 1, inString: true, commandPosition: false });
                i += m[0].length;
            }
            continue;
        }
        if (atCommand && (ch === '/' || ch === '*' || ch === '~')) {
            const m = /^.[A-Za-z0-9_]*/.exec(line.slice(i))!;
            atCommand = false; // a /, * or ~ command: not a variable
            i += m[0].length - 1;
            continue;
        }
        if (/[A-Za-z_]/.test(ch) && !/[A-Za-z0-9_.:%]/.test(line[i - 1] ?? '')) {
            const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(line.slice(i))!;
            words.push({ text: m[0], start: i, inString: false, commandPosition: atCommand });
            atCommand = false;
            i += m[0].length - 1;
            continue;
        }
        if (!/\s/.test(ch)) {
            atCommand = false;
        }
    }
    statements.push({ text: line.slice(stmtStart, i), start: stmtStart });
    return { words, statements };
}

/** Lines that hold code (not comments, Python or format lines), by index. */
function codeLines(lines: string[]): boolean[] {
    const code: boolean[] = [];
    let inPython = false;
    let keepNext = 0;
    let inData = false;
    for (const line of lines) {
        if (inData) {
            if (!ENDS_DATA_BLOCK.test(line)) {
                code.push(false);
                continue;
            }
            inData = false;
        }
        const text = line.trim();
        const cmd = text.split(/[,\s$!]/, 1)[0].toUpperCase();
        if (inPython) {
            code.push(false);
            inPython = !/^\*ENDP\w*$/.test(cmd);
            continue;
        }
        if (keepNext > 0) {
            code.push(false);
            keepNext += text.endsWith('&') ? 0 : -1;
            continue;
        }
        if (/^(\/COM\b|C\*\*\*)/i.test(text)) {
            code.push(false);
            continue;
        }
        code.push(true);
        if (/^[A-Z]+BLOCK$/.test(cmd)) {
            inData = true;
        } else if (/^\*PYTH\w*$/.test(cmd)) {
            inPython = true;
        } else if (/^\*(VWRI\w*|VREA\w*|MWRI\w*|MSG)$/.test(cmd)) {
            keepNext = 1;
        }
    }
    return code;
}

/**
 * Variables (as described above) and element type names (any of `elementNames`,
 * uppercase, used as an argument), in document order.
 */
export function findVariables(lines: string[], elementNames: ReadonlySet<string> = new Set()): VariableToken[] {
    const isCode = codeLines(lines);
    const scanned = lines.map((l, i) => (isCode[i] ? scanLine(l) : { words: [], statements: [] }));

    // Pass 1: names the script defines, and where.
    const defined = new Set<string>();
    const declarations = new Set<string>(); // "line:start"
    scanned.forEach(({ statements }, lineNo) => {
        for (const s of statements) {
            const assign = /^(\s*)([A-Za-z_][A-Za-z0-9_]*)\s*(\([^)]*\))?\s*=/.exec(s.text);
            if (assign) {
                defined.add(assign[2].toUpperCase());
                declarations.add(`${lineNo}:${s.start + assign[1].length}`);
                continue;
            }
            const args = splitArgs(s.text);
            for (const n of definingArgs(args[0].text.trim().toUpperCase())) {
                const arg = args[n];
                const m = arg && /^(\s*)([A-Za-z_][A-Za-z0-9_]*)/.exec(arg.text);
                if (m) {
                    defined.add(m[2].toUpperCase());
                    declarations.add(`${lineNo}:${s.start + arg.start + m[1].length}`);
                }
            }
        }
    });

    // Pass 2: every use of those names.
    const tokens: VariableToken[] = [];
    scanned.forEach(({ words }, lineNo) => {
        for (const w of words) {
            const name = w.text.toUpperCase();
            const isDeclaration = declarations.has(`${lineNo}:${w.start}`);
            if (defined.has(name) && (!w.commandPosition || isDeclaration)) {
                tokens.push({ line: lineNo, start: w.start, length: w.text.length, kind: 'variable', declaration: isDeclaration });
            } else if (!w.commandPosition && !w.inString && elementNames.has(name)) {
                tokens.push({ line: lineNo, start: w.start, length: w.text.length, kind: 'element', declaration: false });
            }
        }
    });
    return tokens;
}
