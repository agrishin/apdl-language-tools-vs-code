// Turns an Ansys help page into HTML for a VS Code webview, and resolves
// links clicked in it. No VS Code dependency, so it can be unit-tested.

import * as path from 'path';

/**
 * The page with its own scripts removed (a webview would block them anyway),
 * a <base> so its relative styles and images load from the help folder, a
 * content security policy, and our script that reports link clicks.
 */
export function webviewHtml(pageHtml: string, opts: {
    baseHref: string;       // webview URI of the page's folder, ending in "/"
    cspSource: string;      // webview.cspSource
    nonce: string;
    anchor?: string;        // element to scroll to after loading
}): string {
    const body = pageHtml.replace(/<script\b[\s\S]*?<\/script>/gi, '');
    const csp = [
        `default-src 'none'`,
        `style-src ${opts.cspSource} 'unsafe-inline'`,
        `img-src ${opts.cspSource} data:`,
        `font-src ${opts.cspSource}`,
        `script-src 'nonce-${opts.nonce}'`,
    ].join('; ');
    const head = `<base href="${opts.baseHref}">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<script nonce="${opts.nonce}">
(function () {
    const vscode = acquireVsCodeApi();
    function scrollToId(id) {
        const el = document.getElementById(id) || document.getElementsByName(id)[0];
        if (el) { el.scrollIntoView(); }
    }
    document.addEventListener('click', function (e) {
        const a = e.target.closest && e.target.closest('a[href]');
        if (!a) { return; }
        const href = a.getAttribute('href');
        e.preventDefault();
        if (href.startsWith('#')) { scrollToId(decodeURIComponent(href.slice(1))); }
        else { vscode.postMessage({ type: 'open', href: href }); }
    });
    const anchor = ${JSON.stringify(opts.anchor ?? '')};
    if (anchor) { window.addEventListener('load', function () { scrollToId(anchor); }); }
})();
</script>`;
    return /<head[^>]*>/i.test(body)
        ? body.replace(/<head[^>]*>/i, m => m + '\n' + head)
        : head + body;
}

/** The page's <title>, or "" if it has none. */
export function pageTitle(pageHtml: string): string {
    const m = /<title>([^<]*)<\/title>/i.exec(pageHtml);
    return m ? m[1].trim() : '';
}

export type LinkTarget =
    | { kind: 'external'; url: string }
    | { kind: 'page'; file: string; anchor?: string }
    | { kind: 'none' };

/**
 * Where a clicked link goes. Relative links resolve against the current
 * page and must stay inside the help folder; web links open externally.
 */
export function resolveLink(href: string, currentFile: string, helpRoot: string): LinkTarget {
    if (/^(https?|mailto):/i.test(href)) {
        return { kind: 'external', url: href };
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(href)) {
        return { kind: 'none' }; // javascript:, file:, etc.
    }
    const [rel, anchor] = href.split('#', 2);
    if (!rel) {
        return { kind: 'none' };
    }
    const file = path.resolve(path.dirname(currentFile), decodeURIComponent(rel));
    const inside = path.relative(helpRoot, file);
    if (inside.startsWith('..') || path.isAbsolute(inside) || !/\.html?$/i.test(file)) {
        return { kind: 'none' };
    }
    return { kind: 'page', file, anchor: anchor ? decodeURIComponent(anchor) : undefined };
}
