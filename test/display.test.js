const test = require('node:test');
const assert = require('node:assert');
const {createPage} = require('./helpers/page');

test('dismissing a display leaves window.name alone', () => {
    // The dismiss handler used to assign to an undeclared `name`, which lands
    // on window.name.
    const window = createPage(
        '<div class="display" data-display-name="probe"><a data-dismiss="display">close</a></div>'
    );
    const $ = window.jQuery;
    window.name = 'original-window-name';

    $('body').find('[data-dismiss="display"]').trigger($.TapName);

    assert.strictEqual(window.name, 'original-window-name');
});

test('messager escapes its content by default', () => {
    const window = createPage();
    const $ = window.jQuery;

    $.messager.warning('<b>bold</b>');
    const $title = $('body').find('.messager .title').last();

    assert.strictEqual($title.text(), '<b>bold</b>');
    assert.strictEqual($title.find('b').length, 0);
});

test('messager renders markup when the caller opts in', () => {
    const window = createPage();
    const $ = window.jQuery;

    $.messager.warning('<b>bold</b>', {html: true});

    assert.strictEqual($('body').find('.messager .title').last().find('b').length, 1);
});

test('messager builds the icon from a class rather than from markup', () => {
    const window = createPage();
    const $ = window.jQuery;

    $.messager.success('done');

    assert.strictEqual($('body').find('.messager .avatar i').hasClass('icon-ok-sign'), true);
});

test('a display shows and hides its target', () => {
    const window = createPage(
        '<a id="trigger" data-display="collapse" data-target="#panel">toggle</a>' +
        '<div id="panel">content</div>'
    );
    const $ = window.jQuery;

    $('#trigger').display();
    $('#trigger').trigger($.TapName);
    assert.ok($('#panel').hasClass('in'));

    $('#trigger').trigger($.TapName);
    assert.ok(!$('#panel').hasClass('in'));
});

test('text content type does not create elements', () => {
    const window = createPage('<div id="host"></div>');
    const $ = window.jQuery;

    $('#host').display({
        target: '#host',
        trigger: false,
        contentType: 'text',
        content: '<b>bold</b>',
        displayAuto: true,
        animate: false
    });

    assert.strictEqual($('#host').find('b').length, 0);
});
