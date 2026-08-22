// The Less sources date from 2016 and follow their own formatting conventions,
// so only correctness rules are enabled. Cosmetic rules would rewrite every
// file and bury real changes.
module.exports = {
    extends: 'stylelint-config-standard-less',
    ignoreFiles: [
        'dist/**',
        'doc/css/**',
        'node_modules/**',
        'build/**',
        // Redefines @color repeatedly on purpose to emit the colour test swatches.
        'src/less/colorset.test.less'
    ],
    rules: {
        // Less variable declarations parse as unknown at-rules.
        'at-rule-no-unknown': null,
        'at-rule-descriptor-value-no-unknown': null,
        // Single-colon pseudo-elements work in every supported browser, and
        // rewriting all 435 of them would bury real changes.
        'selector-pseudo-element-colon-notation': null,
        'color-function-alias-notation': null,
        // normalize.less is vendored third-party code that carries its own
        // prefixes on purpose.
        'property-no-vendor-prefix': null,
        'selector-no-vendor-prefix': null,
        'alpha-value-notation': null,
        'color-function-notation': null,
        'color-hex-length': null,
        'declaration-block-no-redundant-longhand-properties': null,
        'declaration-empty-line-before': null,
        'comment-empty-line-before': null,
        'custom-property-empty-line-before': null,
        'rule-empty-line-before': null,
        'at-rule-empty-line-before': null,
        'length-zero-no-unit': null,
        'number-max-precision': null,
        'selector-class-pattern': null,
        'selector-id-pattern': null,
        // The sheets group rules by concern ("Base style", "Gutter options"),
        // so the same selector legitimately appears in several sections.
        'no-duplicate-selectors': null,
        // Range syntax is newer than the browsers this framework targets.
        'media-feature-range-notation': null,
        // Less escaping (~"...") trips the font-family rules.
        'font-family-name-quotes': null,
        'font-family-no-missing-generic-family-keyword': null,
        'function-url-quotes': null,
        'keyframes-name-pattern': null,
        'value-keyword-case': null,
        'shorthand-property-no-redundant-values': null,
        'declaration-block-single-line-max-declarations': null,
        'no-descending-specificity': null,
        'less/color-no-invalid-hex': true,
        'block-no-empty': true,
        'no-invalid-double-slash-comments': true,
        'property-no-unknown': [true, {checkPrefixed: false}],
        'unit-no-unknown': true,
        'font-family-no-duplicate-names': true,
        'declaration-block-no-duplicate-properties': [true, {
            ignore: ['consecutive-duplicates-with-different-values']
        }]
    }
};
