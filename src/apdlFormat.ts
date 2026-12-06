// Re-indents APDL control blocks. Only leading whitespace changes; the text
// of each line is kept. No VS Code dependency, so it can be unit-tested.
//
// Blocks:  *DO / *DOWHILE ... *ENDDO
//          *IF ..., THEN ... *ELSEIF ... *ELSE ... *ENDIF
//          *CREATE ... *END
// Left exactly as they are:
//   - lines between *PYTHON and *ENDPY (indentation is meaningful in Python)
//   - the format line after *VWRITE, *VREAD, *MWRITE and *MSG (and *MSG
//     continuation lines ending in &), where spaces can be significant
//   - :label lines
//   - data after NBLOCK, EBLOCK, CMBLOCK and other *BLOCK commands (fixed-format
//     columns), up to the next line that starts with a command, comment or label

const OPENS = /^\*(DO|DOWH\w*|ELSE\w*|CREA\w*)$/;   // *DO, but not *DOT
const CLOSES = /^\*(END(?!P)\w*|ELSE\w*)$/;         // *ENDDO, *ENDIF, *END; not *ENDPY
const PYTHON_START = /^\*PYTH\w*$/;
const PYTHON_END = /^\*ENDP\w*$/;
const FORMAT_LINE_FOLLOWS = /^\*(VWRI\w*|VREA\w*|MWRI\w*|MSG)$/;
const DATA_BLOCK = /^[A-Z]+BLOCK$/;                 // NBLOCK, EBLOCK, CMBLOCK, ...
/** A line that ends a data block: it starts with a command, comment or label, not with data. */
export const ENDS_DATA_BLOCK = /^\s*[A-Za-z\/*!:~]/;

/** The statements on a line (split at $ outside strings), without any trailing comment. */
function statements(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inString = false;
    for (const ch of line) {
        if (ch === "'") {
            inString = !inString;
        } else if (!inString && ch === '!') {
            break;
        } else if (!inString && ch === '$') {
            result.push(current);
            current = '';
            continue;
        }
        current += ch;
    }
    result.push(current);
    return result.map(s => s.trim()).filter(s => s.length > 0);
}

/** The command of a statement, uppercase, e.g. "*IF". */
function commandOf(statement: string): string {
    return statement.split(/[,\s]/, 1)[0].toUpperCase();
}

function opensBlock(statement: string): boolean {
    const cmd = commandOf(statement);
    return OPENS.test(cmd) || (cmd === '*IF' && /,\s*THEN\s*$/i.test(statement));
}

/** The lines re-indented with `unit` (e.g. 4 spaces or a tab) per block level. */
export function formatApdl(lines: string[], unit: string): string[] {
    const out: string[] = [];
    let level = 0;
    let inPython = false;
    let keepNext = 0; // format lines still to leave alone
    let inData = false; // inside a *BLOCK's fixed-format data

    for (const line of lines) {
        const text = line.trim();
        const stmts = statements(text);
        const first = stmts.length > 0 ? commandOf(stmts[0]) : '';

        if (inData) {
            if (!ENDS_DATA_BLOCK.test(line)) {
                out.push(line);
                continue;
            }
            inData = false;
        }
        if (inPython) {
            if (PYTHON_END.test(first)) {
                inPython = false;
                out.push(unit.repeat(level) + text);
            } else {
                out.push(line);
            }
            continue;
        }
        if (keepNext > 0) {
            out.push(line);
            keepNext--;
            if (text.endsWith('&')) {
                keepNext++;
            }
            continue;
        }
        if (text === '') {
            out.push('');
            continue;
        }
        if (text.startsWith(':')) {
            out.push(line);
            continue;
        }

        // A closing command (or *ELSE/*ELSEIF) at the start of the line
        // moves this line out one level; then each statement on the line
        // updates the level for the lines that follow.
        if (stmts.length > 0 && CLOSES.test(first)) {
            level = Math.max(0, level - 1);
        }
        out.push(unit.repeat(level) + text);
        stmts.forEach((s, i) => {
            if (i > 0 && CLOSES.test(commandOf(s))) {
                level = Math.max(0, level - 1);
            }
            if (opensBlock(s)) {
                level++;
            }
        });

        const last = stmts.length > 0 ? commandOf(stmts[stmts.length - 1]) : '';
        if (DATA_BLOCK.test(last)) {
            inData = true;
        } else if (PYTHON_START.test(last)) {
            inPython = true;
        } else if (FORMAT_LINE_FOLLOWS.test(last)) {
            keepNext = 1;
        }
    }
    return out;
}
