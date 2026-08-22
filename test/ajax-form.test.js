const test = require('node:test');
const assert = require('node:assert');
const {createPage, read} = require('./helpers/page');

const FORM_HTML = '<div id="app"><form class="ajaxform" action="/submit" method="post">' +
    '<div class="control"><input name="title"></div>' +
    '<div class="form-message"></div>' +
    '<button type="submit">go</button></form></div>';

function submitWith(response, formOptions) {
    const window = createPage(FORM_HTML);
    const $ = window.jQuery;
    const $form = $('#app').find('form');
    $form.ajaxform(formOptions);

    const calls = [];
    $.ajax = function(settings) {
        calls.push(settings);
        settings.success(response, 'success');
        settings.complete({}, 'success');
        return {abort() {}};
    };
    $form.trigger('submit');

    return {window, $, $form, settings: calls[0]};
}

const XSS = '<img src=x onerror=alert(1)>';

test('validation messages are escaped by default', () => {
    const {$form} = submitWith({result: 'fail', message: {title: XSS}});
    const $help = $form.find('.help-text');

    assert.strictEqual($help.text(), XSS);
    assert.strictEqual($help.find('img').length, 0);
    assert.ok($form.find('.control').hasClass('has-error'));
});

test('validation messages render as markup only when htmlMessage is set', () => {
    const {$form} = submitWith({result: 'fail', message: {title: '<b>bold</b>'}},
        {htmlMessage: true});

    assert.strictEqual($form.find('.help-text').find('b').length, 1);
});

test('a message for an unknown field falls back to the form message area', () => {
    const {$form} = submitWith({result: 'fail', message: {missingField: XSS}});
    const $message = $form.find('.form-message');

    assert.strictEqual($message.text(), XSS);
    assert.strictEqual($message.find('img').length, 0);
});

test('multiple messages for one field become an escaped list', () => {
    const {$form} = submitWith({result: 'fail', message: {title: ['too short', XSS]}});
    const $help = $form.find('.help-text');

    assert.strictEqual($help.find('li').length, 2);
    assert.strictEqual($help.find('img').length, 0);
    assert.strictEqual($help.find('li').last().text(), XSS);
});

test('a field id supplied by the server is not interpolated into a selector', () => {
    // A selector built from this string would throw a syntax error.
    const {$form} = submitWith({result: 'fail', message: {'a"],[name="b': 'boom'}});

    assert.strictEqual($form.find('.form-message').text(), 'boom');
});

test('the request is asynchronous', () => {
    const {settings} = submitWith({result: 'success'});

    assert.notStrictEqual(settings.async, false);
    assert.ok(!/async\s*:\s*false/.test(read('src/js/ajax.form.js')));
});

test('location.reload is never detached from its location object', () => {
    // Calling a detached location.reload throws "Illegal invocation", so the
    // redirect after a successful submit never ran.
    assert.ok(!/locateHandler\s*=\s*window(\[locate\])?\.location\.reload\s*;/
        .test(read('src/js/ajax.form.js')));
});

test('a detached location.reload really does throw', () => {
    // jsdom refuses it for the same reason browsers do, which is what made the
    // reload and redirect path fail before.
    const {window} = submitWith({result: 'success'});
    const detached = window.location.reload;

    // Browsers phrase this as "Illegal invocation", jsdom as "not a valid
    // instance of Location"; both reject the unbound call.
    assert.throws(() => detached(), /Illegal invocation|not a valid instance of Location/);
});

test('a successful submit with a locate option runs without throwing', () => {
    assert.doesNotThrow(() => submitWith({result: 'success', locate: 'reload'}));
    assert.doesNotThrow(() => submitWith({result: 'success', locate: 'https://example.com/done'}));
});
