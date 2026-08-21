const fs = require('fs');
const path = require('path');
const {JSDOM} = require('jsdom');

const ROOT = path.join(__dirname, '..', '..');

const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

// Each call gets its own window because several components keep module level
// state, most visibly the messager singleton in display.plugs.js.
function createPage(bodyHtml) {
    const dom = new JSDOM(
        '<!doctype html><html><body>' + (bodyHtml || '<div id="app"></div>') + '</body></html>',
        {url: 'https://example.com/', runScripts: 'outside-only', pretendToBeVisual: true}
    );
    dom.window.eval(read('dist/lib/jquery/jquery.js'));
    dom.window.eval(read('dist/js/mzui.js'));
    return dom.window;
}

module.exports = {createPage, read, ROOT};
