// Run with: npm run test:extractor
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as path from 'path';
import { pageTitle, resolveLink, webviewHtml } from '../../helpHtml';

const root = path.resolve('/help/en-us/help');
const current = path.join(root, 'ans_cmd', 'Hlp_C_K.html');

test('resolveLink: same folder, other manual, anchors, outside, web', () => {
    assert.deepEqual(resolveLink('Hlp_C_KATT.html', current, root),
        { kind: 'page', file: path.join(root, 'ans_cmd', 'Hlp_C_KATT.html'), anchor: undefined });
    assert.deepEqual(resolveLink('../ans_elem/Hlp_E_SOLID185.html#x1', current, root),
        { kind: 'page', file: path.join(root, 'ans_elem', 'Hlp_E_SOLID185.html'), anchor: 'x1' });
    assert.deepEqual(resolveLink('../../../secret.html', current, root), { kind: 'none' });
    assert.deepEqual(resolveLink('../css/ansys_doc.css', current, root), { kind: 'none' });
    assert.deepEqual(resolveLink('javascript:void(0)', current, root), { kind: 'none' });
    assert.deepEqual(resolveLink('https://www.ansys.com', current, root), { kind: 'external', url: 'https://www.ansys.com' });
});

test('webviewHtml: strips page scripts, adds base, CSP and our nonce script', () => {
    const page = '<html><head><title>K</title><script>alert(1)</script></head><body><a href="#n">x</a></body></html>';
    const out = webviewHtml(page, { baseHref: 'https://res/ans_cmd/', cspSource: 'https://res', nonce: 'abc', anchor: 'K.notes' });
    assert.ok(!out.includes('alert(1)'));
    assert.ok(out.includes('<base href="https://res/ans_cmd/">'));
    assert.ok(out.includes("script-src 'nonce-abc'"));
    assert.ok(out.includes('<script nonce="abc">'));
    assert.ok(out.includes('"K.notes"'));
    assert.equal(pageTitle(page), 'K');
});
