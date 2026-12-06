// Run with: npm run test:extractor
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { findVariables } from '../../apdlVariables';

/** Each token as "line:text" (with * for a declaration), for readable assertions. */
function found(text: string): string[] {
    const lines = text.split('\n');
    return findVariables(lines).map(t =>
        `${t.line}:${lines[t.line].slice(t.start, t.start + t.length)}${t.declaration ? '*' : ''}`);
}

test('assignments and their uses, case-insensitive', () => {
    assert.deepEqual(found('width = 10\nk,1,WIDTH,0\nk,2,width*2,0'), ['0:width*', '1:WIDTH', '2:width']);
});

test('parameters created by commands: *DO, *GET, *DIM, *SET (and abbreviations)', () => {
    assert.deepEqual(
        found('*DO,i,1,3\nn,i\n*ENDDO\n*GET,nmax,NODE,0,NUM,MAX\n*dim,arr,array,nmax\n*SET,s,5\narr(i) = s'),
        ['0:i*', '1:i', '3:nmax*', '4:arr*', '4:nmax', '5:s*', '6:arr*', '6:i', '6:s']);
});

test('names that are never defined are not variables; commands are not', () => {
    assert.deepEqual(found('k,1,x,0\nnsel,s,loc,x'), []);
    assert.deepEqual(found('n = 5\nn,1\nn,n'), ['0:n*', '2:n']); // the command N is not the variable n
});

test('comments, strings, labels and exponents are skipped; %subst% in strings is found', () => {
    assert.deepEqual(
        found("e = 2\nk,1 ! e is here\n/TITLE,'e = %e%'\n*GO,:e\nx = 1e3"),
        ['0:e*', '2:e', '4:x*']);
});

test('/COM lines, *PYTHON blocks and format lines are skipped', () => {
    assert.deepEqual(
        found('v = 1\n/COM, v is a comment\n*PYTHON\nv = 2\n*ENDPY\n*VWRITE,v\n(v)\nk,1,v'),
        ['0:v*', '5:v', '7:v']);
});

test('$-separated statements', () => {
    assert.deepEqual(found('a = 1 $ b = a $ k,1,b'), ['0:a*', '0:b*', '0:a', '0:b']);
});

test('variables after / and * operators; / and * commands are not variables', () => {
    assert.deepEqual(found('dof = 6\n*dim,phix,,rows/dof\nphix(1) = (2-1)*dof+1\n/prep7'),
        ['0:dof*', '1:phix*', '1:dof', '2:phix*', '2:dof']);
});

test('APDL Math commands create variables at their result argument', () => {
    assert.deepEqual(
        found('*DMAT,phi,d,import,mode,f.mode\n*VEC,vs,d,import,apdl,snums\n*MULT,phi,T,vs,,vmap\n*NRM,vmap,NRM2,nrm\n*EXPORT,vmap,apdl,x'),
        ['0:phi*', '1:vs*', '2:phi', '2:vs', '2:vmap*', '3:vmap', '3:nrm*', '4:vmap']);
});

test('element type names are found in arguments, any case', () => {
    const lines = ['et,1,shell181', 'et,2,MASS21 ! MASS21 in a comment', "/TITLE,'shell181'"];
    const tokens = findVariables(lines, new Set(['SHELL181', 'MASS21']));
    assert.deepEqual(tokens.map(t => `${t.line}:${t.kind}:${lines[t.line].substr(t.start, t.length)}`),
        ['0:element:shell181', '1:element:MASS21']);
});

test('*BLOCK data is not searched for variables', () => {
    assert.deepEqual(found('e = 1\nnblock,3,,1\n(1i9,3e20.9e3)\n        1     1.0E+00 e\nk,1,e'), ['0:e*', '4:e']);
});
