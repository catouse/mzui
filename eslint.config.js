const globals = require('globals');

// The component sources are ES5 browser scripts concatenated by the build, so
// they are linted for real defects only. Formatting is left to .editorconfig
// rather than a formatter, to keep diffs readable against the 2016 code base.
module.exports = [
    {
        ignores: [
            'dist/**',
            'doc/js/**',
            'doc/css/**',
            'assets/**',
            'build/**',
            'node_modules/**'
        ]
    },
    {
        files: ['src/js/**/*.js'],
        languageOptions: {
            ecmaVersion: 5,
            sourceType: 'script',
            globals: {
                ...globals.browser,
                CoreLib: 'writable'
            }
        },
        rules: {
            'no-undef': 'error',
            'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none'}],
            'no-implicit-globals': 'error',
            'no-redeclare': 'error',
            'no-shadow-restricted-names': 'error',
            'no-dupe-keys': 'error',
            'no-dupe-args': 'error',
            'no-duplicate-case': 'error',
            'no-fallthrough': 'error',
            'no-self-compare': 'error',
            'no-unreachable': 'error',
            'no-sparse-arrays': 'error',
            'use-isnan': 'error',
            'valid-typeof': 'error',
            'no-cond-assign': 'error',
            'no-constant-condition': 'error',
            'no-empty': ['error', {allowEmptyCatch: true}],
            'no-func-assign': 'error',
            'no-irregular-whitespace': 'error',
            eqeqeq: ['warn', 'smart'],
            semi: ['error', 'always']
        }
    },
    {
        // doc.js drives the documentation site and runs after jQuery and the
        // analytics snippet are already on the page.
        files: ['src/js/doc.js'],
        languageOptions: {
            globals: {
                $: 'readonly',
                ga: 'readonly'
            }
        }
    },
    {
        files: ['gulpfile.js', 'eslint.config.js', '.stylelintrc.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'commonjs',
            globals: globals.node
        },
        rules: {
            'no-undef': 'error',
            'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none'}],
            semi: ['error', 'always']
        }
    },
    {
        files: ['test/**/*.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'commonjs',
            globals: globals.node
        },
        rules: {
            'no-undef': 'error',
            'no-unused-vars': ['error', {args: 'none', caughtErrors: 'none'}],
            semi: ['error', 'always']
        }
    }
];
