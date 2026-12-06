// Run with: npm run test:extractor
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { argumentPosition, commandPrefix, expandAbbreviation, matchCase } from '../../apdlLine';

test('commandPrefix: at the start of a statement', () => {
    assert.deepEqual(commandPrefix(''), { start: 0, prefix: '' });
    assert.deepEqual(commandPrefix('  ke'), { start: 2, prefix: 'ke' });
    assert.deepEqual(commandPrefix('/PRE'), { start: 0, prefix: '/PRE' });
    assert.deepEqual(commandPrefix('*'), { start: 0, prefix: '*' });
    assert.deepEqual(commandPrefix('n,1 $ e'), { start: 6, prefix: 'e' });
});

test('commandPrefix: not in arguments, comments or assignments', () => {
    assert.equal(commandPrefix('k,1,'), undefined);
    assert.equal(commandPrefix('! comment ke'), undefined);
    assert.equal(commandPrefix('k,1 ! note $ e'), undefined);
    assert.equal(commandPrefix('x = 1'), undefined);
});

test('argumentPosition: index of the argument being typed', () => {
    assert.deepEqual(argumentPosition('K,'), { command: 'K', index: 0 });
    assert.deepEqual(argumentPosition('k,1,2.5,'), { command: 'k', index: 2 });
    assert.deepEqual(argumentPosition('  *GET,nmax,NODE'), { command: '*GET', index: 1 });
    assert.deepEqual(argumentPosition('n,1 $ e,1,'), { command: 'e', index: 1 });
});

test('argumentPosition: commas in strings and parentheses do not count', () => {
    assert.deepEqual(argumentPosition("*SET,a(1,2),"), { command: '*SET', index: 1 });
    assert.deepEqual(argumentPosition("/TITLE,'a, b, c'"), { command: '/TITLE', index: 0 });
    assert.deepEqual(argumentPosition("*MSG,INFO,'it''s, ok',"), { command: '*MSG', index: 2 });
});

test('argumentPosition: nothing when not in arguments', () => {
    assert.equal(argumentPosition('FINISH'), undefined);
    assert.equal(argumentPosition('k,1 ! x,y,'), undefined);
    assert.equal(argumentPosition('x = a(1,2)'), undefined);
});

test('matchCase', () => {
    assert.equal(matchCase('KSEL', 'ks'), 'ksel');
    assert.equal(matchCase('/PREP7', '/pr'), '/prep7');
    assert.equal(matchCase('KSEL', 'Ks'), 'KSEL');
    assert.equal(matchCase('*GET', '*'), '*GET');
});

test('expandAbbreviation: first four characters, unique matches only', () => {
    const names = ['FINISH', 'FILE', 'FILEAUX2', '/POST1', '/POST26', '*VWRITE', 'NSUBST', 'NSEL'];
    assert.equal(expandAbbreviation('fini', names), 'FINISH');
    assert.equal(expandAbbreviation('*vwri', names), '*VWRITE');
    assert.equal(expandAbbreviation('NSUBS', names), 'NSUBST');
    assert.equal(expandAbbreviation('/POST', names), undefined); // ambiguous
    assert.equal(expandAbbreviation('FIN', names), undefined);   // shorter than four
    assert.equal(expandAbbreviation('XYZW', names), undefined);
});
