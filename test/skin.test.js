const test = require('node:test');
const assert = require('node:assert');
const {createPage} = require('./helpers/page');

function paint(skinValue) {
    const $ = createPage().jQuery;
    const instance = Object.create($.Skin.prototype);
    instance.$ = $('<div/>');
    instance.options = $.extend({}, $.Skin.DEFAULT, {skin: skinValue});
    instance.paint();
    return instance.color.toCssStr();
}

test('a numeric skin resolves to a real colour', () => {
    const css = paint('brand:7');

    assert.ok(!/NaN/.test(css), 'expected a valid colour, got ' + css);
});

test('an unparseable skin name does not become a NaN colour', () => {
    // parseInt returns NaN here, and the old `skinNum !== NaN` guard was always
    // true, so NaN was used as the hue.
    const css = paint('brand:notanumber');

    assert.ok(!/NaN/.test(css), 'expected a valid colour, got ' + css);
});

test('a name that is not a colour still paints instead of throwing', () => {
    // Reaching $.Color with a non-hex string used to throw and abort the whole
    // [data-skin] pass, leaving every later element unpainted.
    assert.doesNotThrow(() => paint('teamAlpha'));
});

test('the same name always yields the same colour', () => {
    assert.strictEqual(paint('teamAlpha'), paint('teamAlpha'));
    assert.notStrictEqual(paint('teamAlpha'), paint('teamBravo'));
});

test('an explicit hex value is used as-is', () => {
    assert.strictEqual(paint('brand:#ea644a').toLowerCase(), '#ea644a');
});

test('one bad value does not stop later elements from being painted', () => {
    const window = createPage(
        '<div data-skin="notacolour" id="first"></div><div data-skin="#38b03f" id="second"></div>'
    );
    const $ = window.jQuery;

    $('[data-skin]').skin();

    assert.notStrictEqual($('#second').css('background-color'), '');
});
