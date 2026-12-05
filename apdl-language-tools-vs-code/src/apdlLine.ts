// Where the cursor is within an APDL line, from the text before the cursor.
// No VS Code dependency, so it can be unit-tested.
//
// A line can hold several statements separated by $. Within a statement,
// the command comes first and its arguments follow, separated by commas.
// Commas inside 'strings' or inside parentheses (array indexes such as
// a(1,2)) do not separate arguments. Everything after ! is a comment.

/**
 * Start offset of the statement the cursor is in, or undefined if the
 * cursor is inside a comment.
 */
function statementStart(textBefore: string): number | undefined {
    let start = 0;
    let inString = false;
    for (let i = 0; i < textBefore.length; i++) {
        const ch = textBefore[i];
        if (ch === "'") {
            inString = !inString;
        } else if (!inString && ch === '!') {
            return undefined;
        } else if (!inString && ch === '$') {
            start = i + 1;
        }
    }
    return start;
}

/**
 * When the cursor is where a command name goes (the start of a statement),
 * the command typed so far and where it starts. Otherwise undefined.
 */
export function commandPrefix(textBefore: string): { start: number; prefix: string } | undefined {
    const start = statementStart(textBefore);
    if (start === undefined) {
        return undefined;
    }
    const m = /^(\s*)([\/*]?[A-Za-z0-9_]*)$/.exec(textBefore.slice(start));
    return m ? { start: start + m[1].length, prefix: m[2] } : undefined;
}

/**
 * When the cursor is in a command's arguments, the command and the 0-based
 * index of the argument being typed. Otherwise undefined.
 */
export function argumentPosition(textBefore: string): { command: string; index: number } | undefined {
    const start = statementStart(textBefore);
    if (start === undefined) {
        return undefined;
    }
    const statement = textBefore.slice(start);
    let commas = 0;
    let firstComma = -1;
    let depth = 0;
    let inString = false;
    for (let i = 0; i < statement.length; i++) {
        const ch = statement[i];
        if (ch === "'") {
            inString = !inString;
        } else if (inString) {
            continue;
        } else if (ch === '(') {
            depth++;
        } else if (ch === ')') {
            depth = Math.max(0, depth - 1);
        } else if (ch === ',' && depth === 0) {
            if (firstComma < 0) {
                firstComma = i;
            }
            commas++;
        }
    }
    if (firstComma < 0) {
        return undefined;
    }
    const command = statement.slice(0, firstComma).trim();
    return /^[\/*]?[A-Za-z][A-Za-z0-9_]*$/.test(command) ? { command, index: commas - 1 } : undefined;
}

/** A command name in the case the user is typing: lowercase if they typed only lowercase letters. */
export function matchCase(name: string, typed: string): string {
    const letters = typed.replace(/[^A-Za-z]/g, '');
    return letters && letters === letters.toLowerCase() ? name.toLowerCase() : name;
}
