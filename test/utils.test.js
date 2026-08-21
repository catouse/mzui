const test = require('node:test');
const assert = require('node:assert');
const {createPage, read} = require('./helpers/page');

test('$.escapeHtml neutralises every html-significant character', () => {
    const $ = createPage().jQuery;

    assert.strictEqual($.escapeHtml('<img src=x onerror=alert(1)>'),
        '&lt;img src=x onerror=alert(1)&gt;');
    assert.strictEqual($.escapeHtml('a & b'), 'a &amp; b');
    assert.strictEqual($.escapeHtml('say "hi"'), 'say &quot;hi&quot;');
    assert.strictEqual($.escapeHtml("it's"), 'it&#39;s');
    assert.strictEqual($.escapeHtml(null), '');
    assert.strictEqual($.escapeHtml(undefined), '');
    assert.strictEqual($.escapeHtml(42), '42');
});

test('$.format substitutes both named and positional placeholders', () => {
    const $ = createPage().jQuery;

    assert.strictEqual($.format('hello {name}', {name: 'world'}), 'hello world');
    assert.strictEqual($.format('{0} and {1}', 'a', 'b'), 'a and b');
    assert.strictEqual($.format('untouched'), 'untouched');
});

test('$.formatDate renders the documented patterns', () => {
    const $ = createPage().jQuery;
    const date = new Date(2021, 3, 27, 15, 3, 56);

    assert.strictEqual($.formatDate(date, 'yyyy-MM-dd'), '2021-04-27');
    assert.strictEqual($.formatDate(date, 'yyyy-MM-dd hh:mm:ss'), '2021-04-27 15:03:56');
});

test('utils fails loudly when neither jQuery nor Zepto is loaded', () => {
    const {JSDOM} = require('jsdom');
    const bare = new JSDOM('<!doctype html><html><body></body></html>', {runScripts: 'outside-only'});

    assert.throws(
        () => bare.window.eval(read('src/js/utils.js')),
        /MZUI requires jQuery/
    );
});

test('no jQuery API removed in jQuery 4 is left in the sources', () => {
    const sources = ['utils.js', 'display.js', 'display.plugs.js', 'scroll-listener.js',
        'color.js', 'skin.js', 'ajax.form.js', 'doc.js']
        .map((file) => read('src/js/' + file)).join('\n');

    for (const api of ['isArray', 'isFunction', 'parseJSON', 'trim']) {
        assert.ok(!new RegExp('\\$\\.' + api + '\\b').test(sources),
            '$.' + api + ' is removed in jQuery 4 and must not be used');
    }
});
