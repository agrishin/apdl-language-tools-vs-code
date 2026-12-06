// Run with: npm run test:extractor
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { formatApdl } from '../../apdlFormat';

const fmt = (text: string) => formatApdl(text.split('\n'), '  ').join('\n');

test('indents nested *DO and *IF blocks, any case', () => {
    assert.equal(fmt(
`*do,i,1,3
*IF,i,EQ,2,THEN
n,i ! a comment
*elseif,i,eq,3
n,i+10
*ELSE
*ENDIF
*enddo
fini`),
`*do,i,1,3
  *IF,i,EQ,2,THEN
    n,i ! a comment
  *elseif,i,eq,3
    n,i+10
  *ELSE
  *ENDIF
*enddo
fini`);
});

test('messy indentation is normalised; blank lines emptied', () => {
    assert.equal(fmt('      *DOWHILE,go\n k,1\n   \n          *ENDDO'), '*DOWHILE,go\n  k,1\n\n*ENDDO');
});

test('one-line *IF (jump, exit) and *DOT do not open blocks', () => {
    assert.equal(fmt('*IF,a,GT,1,:skip\n*IF,a,EQ,0,EXIT\n*DOT,v1,v2,d\nk,1'), '*IF,a,GT,1,:skip\n*IF,a,EQ,0,EXIT\n*DOT,v1,v2,d\nk,1');
});

test('*CREATE ... *END and abbreviations (*ENDD)', () => {
    assert.equal(fmt('*CREATE,mymac,mac\n*do,i,1,2\nk,i\n*endd\n*END'), '*CREATE,mymac,mac\n  *do,i,1,2\n    k,i\n  *endd\n*END');
});

test('commented-out block commands are ignored', () => {
    assert.equal(fmt('! *DO,i,1,3\nk,1'), '! *DO,i,1,3\nk,1');
});

test('*PYTHON body, format lines and labels are left exactly as they are', () => {
    assert.equal(fmt(
`*DO,i,1,2
*PYTHON
def f(x):
    return x
*ENDPY
*VWRITE,i
     (F10.3)
*MSG,INFO,i
  Value is %i &
     and more
:label
*ENDDO`),
`*DO,i,1,2
  *PYTHON
def f(x):
    return x
  *ENDPY
  *VWRITE,i
     (F10.3)
  *MSG,INFO,i
  Value is %i &
     and more
:label
*ENDDO`);
});

test('$-separated statements on one line', () => {
    assert.equal(fmt('*IF,a,EQ,1,THEN $ k,1 $ *ENDIF\nk,2'), '*IF,a,EQ,1,THEN $ k,1 $ *ENDIF\nk,2');
    assert.equal(fmt('*DO,i,1,2 $ k,i\n*ENDDO'), '*DO,i,1,2 $ k,i\n*ENDDO');
});

test('extra closers never indent below zero; strings with ! and $ are safe', () => {
    assert.equal(fmt("*ENDIF\n/TITLE,'a ! b $ *DO'\nk,1"), "*ENDIF\n/TITLE,'a ! b $ *DO'\nk,1");
});

test('data after NBLOCK, EBLOCK and CMBLOCK keeps its fixed columns', () => {
    const data = [
        'nblock,3,,2',
        '(1i9,3e20.9e3)',
        '        1     1.000000000E+00     0.000000000E+00     0.000000000E+00',
        '        2     2.000000000E+00     0.000000000E+00     0.000000000E+00',
        '-1',
        'CMBLOCK,TOP,NODE,      2',
        '(8i10)',
        '         1         2',
    ];
    assert.equal(fmt(['*IF,a,EQ,1,THEN', ...data, 'k,1', '*ENDIF'].join('\n')),
        ['*IF,a,EQ,1,THEN', '  nblock,3,,2', ...data.slice(1, 5), '  CMBLOCK,TOP,NODE,      2', ...data.slice(6), '  k,1', '*ENDIF'].join('\n'));
});
