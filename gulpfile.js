var fs           = require('fs'),
    zlib         = require('zlib'),
    extend       = require('extend'),
    less         = require('gulp-less'),
    postcss      = require('gulp-postcss'),
    autoprefixer = require('autoprefixer'),
    cssnano      = require('cssnano'),
    concat       = require('gulp-concat'),
    header       = require('gulp-header'),
    terser       = require('gulp-terser'),
    rename       = require('gulp-rename'),
    pc           = require('picocolors'),
    gulp         = require('gulp'),
    mzui         = require('./mzui.json'),
    pkg          = require('./package.json');

var showFileDetail = true;

// Try load mzui.custom.json and merge into mzui.
try {
    var mzuicustom = require('./mzui.custom.json');
    if (mzuicustom) extend(true, mzui, mzuicustom);
} catch (eIgnore) {}

var typeSet = ['less', 'js', 'resource'],
    lib     = mzui.lib,
    builds  = mzui.builds,
    // No build date or current year here: the banner has to stay stable so the
    // same sources always produce byte-identical output, which is what lets CI
    // check that dist/ matches src/.
    BANNER  = '/*!\n' +
        ' * {title} - v{version}\n' +
        ' * {repo}\n' +
        ' * Copyright (c) {copyright}; Licensed {license}\n' +
        ' */\n\n';

var now = new Date();

var BANNER_OPTONS = {
    title: pkg.title || pkg.name,
    version: pkg.version,
    homepage: pkg.homepage,
    repo: pkg.repository.url,
    author: pkg.author,
    // Kept in sync with LICENSE, which is the authoritative notice.
    copyright: pkg.copyright || pkg.author,
    license: pkg.license
};

function formatTemplate(template, options) {
    return template.replace(/\{(\w+)\}/g, function(match, key) {
        return options[key] !== undefined ? options[key] : match;
    });
}

function formatBanner(options) {
    if (options && options.title) {
        options.title = BANNER_OPTONS.title + ': ' + options.title;
    }
    return formatTemplate(BANNER, Object.assign({}, BANNER_OPTONS, options));
}

function formatBytes(size) {
    return size >= 1024 ? ((size / 1024).toFixed(2) + 'KB') : (size + 'B');
}

// Gulp 4+ removed the callback style task registration used before, so every
// build step resolves through a promise instead of registering a task at runtime.
function streamToPromise(stream) {
    return new Promise(function(resolve, reject) {
        stream.on('error', reject);
        stream.on('finish', resolve);
        stream.on('end', resolve);
    });
}

function tryStatSync(target) {
    try {
        return fs.statSync(target);
    } catch (e) {
        return false;
    }
}

function isFileExist(target) {
    var stats = tryStatSync(target);
    return stats && stats.isFile();
}

function cleanDirectories(dirs) {
    dirs.forEach(function(dir) {
        fs.rmSync(dir, {recursive: true, force: true});
    });
}

function getItemList(list, items, ignoreDpds, ignoreBasic, noZeptoJS) {
    items = items || [];

    if (Array.isArray(list)) {
        list.forEach(function(name) {
            if (name === 'basic' && ignoreBasic) return;
            getItemList(name, items, ignoreDpds, ignoreBasic, noZeptoJS);
        });
    } else if (!(list === 'basic' && ignoreBasic)) {
        if (noZeptoJS && list && list.indexOf('zepto') === 0) return;
        var item = lib[list];
        if (item && items.indexOf(list) < 0) {
            if (!ignoreDpds && item.dpds) {
                getItemList(Array.isArray(item.dpds) ? item.dpds : [item.dpds], items, ignoreDpds, ignoreBasic, noZeptoJS);
            }
            if (item.src) items.push(list);
        }
    }

    return items;
}

// Normalizes the many `src` shorthands used in mzui.json into {less, js, resource}
// without mutating the shared lib definition.
function normalizeItemSource(name, rawSrc) {
    var src = rawSrc;
    if (typeof src === 'string') src = [src];

    if (Array.isArray(src)) {
        var grouped = {};
        src.forEach(function(file) {
            var type = 'source';
            if (!file.startsWith('source:')) {
                if (file.startsWith('js:')) type = 'js';
                else if (file.startsWith('less:') || file.endsWith('.less') || file.endsWith('.css')) type = 'less';
                else if (file.endsWith('.js')) type = 'js';
            }
            if (!grouped[type]) grouped[type] = [];
            if (file.startsWith(type + ':')) file = file.substr(type.length + 1);
            if (file === '~.' + type) file = '~';
            grouped[type].push(file);
        });
        src = grouped;
    }

    var result = {};
    typeSet.forEach(function(type) {
        if (!src[type]) return;
        var files = Array.isArray(src[type]) ? src[type] : [src[type]];
        result[type] = files.map(function(file) {
            return file === '~' ? (name + '.' + type) : file;
        });
    });
    return result;
}

function getBuildSource(build, noZeptoJS) {
    var sources = {
        less: [],
        js: [],
        resource: [],
        // Files contributed by lib entries flagged `optional`, which the user is
        // expected to supply (see the *custom.* rules in .gitignore).
        optional: {less: [], js: [], resource: []}
    };

    var list = [];
    if (build.settingDpds) list = getItemList(build.settingDpds, list, false, false, noZeptoJS);
    list = getItemList(build.includes, list, build.ignoreDpds, build.ignoreBasic, noZeptoJS);

    list.forEach(function(item) {
        var libItem = lib[item];
        if (!libItem || !libItem.src) return;
        var itemSource = normalizeItemSource(item, libItem.src);
        typeSet.forEach(function(type) {
            if (!itemSource[type]) return;
            itemSource[type].forEach(function(file) {
                if (sources[type].indexOf(file) < 0) sources[type].push(file);
                if (libItem.optional && sources.optional[type].indexOf(file) < 0) {
                    sources.optional[type].push(file);
                }
            });
        });
    });

    return sources;
}

function getSourceConfig(src) {
    var idx = src.lastIndexOf('//');
    if (idx > 0) {
        return {
            base: src.substr(0, idx + 1),
            src: src.replace(/\/\//g, '/'),
            file: src.substr(idx + 2)
        };
    }
    idx = src.lastIndexOf('/');
    return {
        base: src.substr(0, idx + 1),
        src: src,
        file: src.substr(idx + 1)
    };
}

function getBuildPath(build, type) {
    var buildPath = build.dest;
    if (build.subdirectories) {
        buildPath += '/' + type + '/';
    }
    if (buildPath.indexOf('.') !== 0) {
        buildPath = './' + buildPath;
    }
    return buildPath.replace(/\/\//g, '/').replace(/\/\//g, '/');
}

function resolveSourcePath(file, type) {
    var dir = type === 'js' ? 'src/js/' : 'src/less/';
    if (file.indexOf('~/') === 0) {
        file = dir + file.substr(2);
    } else if (file.indexOf('/') < 0) {
        file = dir + file;
    }
    var ext = '.' + type;
    if (type === 'less' && file.endsWith('.css')) return file;
    if (!file.endsWith(ext)) file += ext;
    return file;
}

function resolveResourcePath(file) {
    if (file.indexOf('~/') === 0) return 'src//' + file.substr(2);
    if (file.indexOf('/') < 0) return 'src//' + file;
    return file;
}

function buildJS(name, build, source, bannerContent) {
    var files = [],
        missing = [];

    source.js.forEach(function(file) {
        var resolved = resolveSourcePath(file, 'js');
        // The js branch used to skip the existence check, so a stale entry in
        // mzui.json silently dropped a whole module from the bundle.
        if (isFileExist(resolved)) {
            files.push(resolved);
            if (showFileDetail) console.log(pc.italic('         | ' + resolved));
        } else if (source.optional.js.indexOf(file) > -1) {
            console.log(pc.gray(pc.italic('         ~ ' + resolved + ' [OPTIONAL, SKIPPED]')));
        } else {
            missing.push(resolved);
            console.log(pc.red(pc.italic('         - ' + resolved + ' [NOT FOUND]')));
        }
    });

    if (missing.length) {
        throw new Error('Build "' + name + '" references ' + missing.length +
            ' missing javascript file(s): ' + missing.join(', '));
    }

    if (!files.length) return Promise.resolve();

    var destPath = getBuildPath(build, 'js');
    return streamToPromise(gulp.src(files)
        .pipe(concat(build.filename + '.js'))
        .pipe(header(bannerContent))
        .pipe(gulp.dest(destPath))
        .on('end', function() {
            console.log(pc.bold(pc.yellow('      js > ')) + pc.italic(pc.underline(destPath + build.filename + '.js')));
        })
        .pipe(terser({output: {comments: /^!/}}))
        .pipe(rename({suffix: '.min'}))
        .pipe(gulp.dest(destPath))
        .on('end', function() {
            console.log(pc.bold(pc.yellow('      js > ')) + pc.italic(pc.underline(destPath + build.filename + '.min.js')));
        }));
}

function buildLess(name, build, source, bannerContent) {
    var lessFileContent = '// \n// ' + (build.title || name) + '\n// Build config: ' + name +
        '\n//\n// This file generated by MZUI builder automatically at ' + now.toString() + '.\n//\n\n';
    var missing = [];

    source.less.forEach(function(file) {
        var resolved = resolveSourcePath(file, 'less');
        if (isFileExist(resolved)) {
            lessFileContent += '@import "../../' + resolved + '";\n';
            if (showFileDetail) console.log(pc.italic('         | ' + resolved));
        } else if (source.optional.less.indexOf(file) > -1) {
            lessFileContent += '// @import "../../' + resolved + '" // OPTIONAL, NOT PROVIDED;\n';
            console.log(pc.gray(pc.italic('         ~ ' + resolved + ' [OPTIONAL, SKIPPED]')));
        } else {
            missing.push(resolved);
            console.log(pc.red(pc.italic('         - ' + resolved + ' [NOT FOUND]')));
        }
    });

    if (missing.length) {
        throw new Error('Build "' + name + '" references ' + missing.length +
            ' missing less file(s): ' + missing.join(', '));
    }

    var buildSourceFilePath = './build/less/' + build.filename + '.less';
    var destPath = getBuildPath(build, 'css');

    fs.mkdirSync('./build/less/', {recursive: true});
    fs.writeFileSync(buildSourceFilePath, lessFileContent);

    return streamToPromise(gulp.src(buildSourceFilePath)
        .pipe(less())
        .pipe(postcss([autoprefixer()]))
        .pipe(header(bannerContent))
        .pipe(gulp.dest(destPath))
        .on('end', function() {
            console.log(pc.bold(pc.yellow('     css > ')) + pc.italic(pc.underline(destPath + build.filename + '.css')));
        })
        .pipe(postcss([cssnano({preset: ['default', {discardComments: {removeAll: false}}]})]))
        .pipe(rename({suffix: '.min'}))
        .pipe(gulp.dest(destPath))
        .on('end', function() {
            console.log(pc.bold(pc.yellow('     css > ')) + pc.italic(pc.underline(destPath + build.filename + '.min.css')));
        }));
}

function buildResource(name, build, source) {
    var destPath = getBuildPath(build, '');
    var missing = [];

    var tasks = source.resource.map(function(file, idx) {
        var resolved = resolveResourcePath(file);
        var sourceConfig = getSourceConfig(resolved);
        if (!isFileExist(sourceConfig.src)) {
            if (source.optional.resource.indexOf(file) > -1) {
                console.log(pc.gray(pc.italic('         ~ ' + sourceConfig.src + ' [OPTIONAL, SKIPPED]')));
            } else {
                missing.push(sourceConfig.src);
                console.log(pc.red(pc.italic('         - ' + sourceConfig.src + ' [NOT FOUND]')));
            }
            return null;
        }
        if (showFileDetail) console.log(pc.italic('         | [' + idx + '] ' + resolved));
        return function() {
            return streamToPromise(gulp.src(sourceConfig.src, {base: sourceConfig.base, encoding: false})
                .pipe(gulp.dest(destPath))
                .on('end', function() {
                    console.log(pc.bold(pc.yellow('resource > ')) + pc.italic(pc.underline(destPath + sourceConfig.file)));
                }));
        };
    }).filter(Boolean);

    if (missing.length) {
        throw new Error('Build "' + name + '" references ' + missing.length +
            ' missing resource file(s): ' + missing.join(', '));
    }

    return tasks.reduce(function(promise, task) {
        return promise.then(task);
    }, Promise.resolve());
}

function resolveBuildConfig(name) {
    var build = builds[name];
    if (build) return build;

    var buildLib = lib[name];
    if (!buildLib) return null;

    var libSource = normalizeItemSource(name, buildLib.src || {});
    return {
        title: buildLib.name,
        dest: 'dist/lib/' + name + '/',
        filename: name,
        includes: [name],
        thirdpart: buildLib.thirdpart,
        settingDpds: (libSource.less && libSource.less.length) ? ['setting'] : null,
        ignoreBasic: true,
        ignoreDpds: true
    };
}

function buildBundle(name, type, noZeptoJS) {
    name = name || 'all';

    if (!type) {
        if (name === 'dist') {
            cleanDirectories(['./dist']);
        } else if (name === 'doc') {
            cleanDirectories(['./doc/js', './doc/css', './doc/fonts']);
        }
    }

    if (name === 'all') {
        console.log(pc.bold(pc.blue('           ========== BUILD ALL ==========')));
        var buildList = Object.keys(builds).filter(function(nm) {
            return builds[nm] && !builds[nm].bundles;
        });
        return buildList.reduce(function(promise, nm) {
            return promise.then(function() {
                return buildBundle(nm, type, noZeptoJS);
            });
        }, Promise.resolve()).then(function() {
            console.log(pc.green('        √  Build ' + pc.bold('ALL') + ' success! '));
        });
    }

    var build = resolveBuildConfig(name);
    if (!build) {
        return Promise.reject(new Error('Cannot find the build config: ' + name));
    }

    var pending = Promise.resolve();

    if (build.bundles) {
        console.log(pc.bold(pc.blue('           === BUILD BUNDLES ' + name.toUpperCase() + ' [' + build.bundles.join(', ') + '] ===')));
        pending = build.bundles.reduce(function(promise, bundleName) {
            return promise.then(function() {
                return buildBundle(bundleName, type, noZeptoJS);
            });
        }, pending).then(function() {
            console.log(pc.green('         √ Build BUNDLES ' + name.toUpperCase() + ' [' + build.bundles.join(', ') + '] success! '));
        });
    }

    return pending.then(function() {
        console.log(pc.bold(pc.cyan('           --- build ' + name + ' ---')));

        var source = getBuildSource(build, noZeptoJS),
            bannerContent = build.thirdpart ? '' : formatBanner({title: name});
        var steps = Promise.resolve(),
            hasWork = false;

        if (source.js.length && (!type || type === 'js')) {
            hasWork = true;
            console.log(pc.bold('         + Ready to process ' + source.js.length + ' javascript files.'));
            steps = steps.then(function() {
                return buildJS(name, build, source, bannerContent);
            });
        }

        if (source.less.length && (!type || type === 'less')) {
            hasWork = true;
            console.log(pc.bold('         + Ready to process ' + source.less.length + ' less files.'));
            steps = steps.then(function() {
                return buildLess(name, build, source, bannerContent);
            });
        }

        if (source.resource.length && (!type || type === 'resource')) {
            hasWork = true;
            console.log(pc.bold('         + Ready to process ' + source.resource.length + ' resource files.'));
            steps = steps.then(function() {
                return buildResource(name, build, source);
            });
        }

        if (!hasWork && !build.bundles) {
            console.log(pc.red('           No source files for build: ' + name));
            return;
        }

        return steps.then(function() {
            console.log(pc.green('         √ Build ' + pc.bold(name) + ' success! '));
        });
    });
}

// Supports both `gulp build --config dist --type js` and the legacy
// `gulp build -dist -js` positional form.
function parseBuildArgs() {
    var argv = process.argv.slice(3),
        options = {config: null, type: null, noZeptoJS: false},
        positional = [];

    for (var i = 0; i < argv.length; i++) {
        var arg = argv[i];
        if (arg === '--config' || arg === '--type') {
            options[arg === '--config' ? 'config' : 'type'] = argv[++i];
        } else if (arg === '-nozepto' || arg === '--nozepto') {
            options.noZeptoJS = true;
        } else if (arg.indexOf('--') === 0) {
            continue;
        } else {
            positional.push(arg.replace(/^-/, ''));
        }
    }

    options.config = options.config || positional[0] || 'dist';
    options.type = options.type || positional[1] || false;
    return options;
}

function runBuild(name, type, noZeptoJS) {
    console.log('  BEGIN >> ' + pc.inverse(' Build ' + pc.bold(name) + ' '));
    return buildBundle(name, type, noZeptoJS).then(function() {
        console.log('    END >> ' + pc.inverse(pc.green(' Build ' + pc.bold(name) + ' completed. ')));
    });
}

gulp.task('build', function() {
    var options = parseBuildArgs();
    return runBuild(options.config, options.type, options.noZeptoJS);
});

['dist', 'doc', 'theme', 'custom'].forEach(function(name) {
    gulp.task(name, function() {
        var options = parseBuildArgs();
        return runBuild(name, null, options.noZeptoJS);
    });

    gulp.task('watch:' + name, function() {
        var rebuild = function(type) {
            return function() {
                return buildBundle(name, type).then(function() {
                    console.log(pc.green('         √ ') + pc.inverse(pc.yellow(' WATCH ' + pc.bold(name) + ' COMPLETED. ')));
                });
            };
        };

        gulp.watch(['./src/less/**/*'], rebuild('less'));
        gulp.watch(['./src/js/**/*'], rebuild('js'));
        gulp.watch(['./src/fonts/**/*'], rebuild('resource'));
    });
});

gulp.task('gzipSize:dist', function(done) {
    [
        {label: 'mzui.min.css', file: 'dist/css/mzui.min.css'},
        {label: 'mzui.min.js', file: 'dist/js/mzui.min.js'}
    ].forEach(function(item) {
        var content = fs.readFileSync(item.file);
        var gzipped = zlib.gzipSync(content).length;
        console.log(pc.italic('           ' + item.label) + ' ' +
            pc.red(formatBytes(content.length)) + pc.gray('(' + content.length + ')') + ' -> ' +
            pc.green(formatBytes(gzipped)) + pc.gray('(' + gzipped + ')'));
    });
    done();
});

gulp.task('default', function() {
    return runBuild('all');
});

// Init custom gulp tasks
if (isFileExist('gulpfile.custom.js')) {
    require('./gulpfile.custom.js')(gulp, {
        less: less,
        postcss: postcss,
        autoprefixer: autoprefixer,
        cssnano: cssnano,
        concat: concat,
        header: header,
        terser: terser,
        rename: rename,
        buildBundle: buildBundle,
        mzui: mzui,
        pkg: pkg
    });
}
