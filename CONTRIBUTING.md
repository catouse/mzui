# 参与贡献

## 开发环境

需要 Node.js 20.19 或更高版本，这是 ESLint 与 Stylelint 的最低要求。构建本身在更低版本上也能工作，但 `npm run lint` 不行。

使用 MZUI 的页面不受此限制，产物是纯粹的 CSS 与 JS 文件。

```bash
npm install
```

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run build` | 构建标准版到 `dist/` |
| `npm run build:doc` | 构建文档站资源到 `doc/` |
| `npm run build:all` | 构建 `mzui.json` 中定义的全部配置 |
| `npm run watch` | 监听 `src/` 变化并增量重建 |
| `npm run lint` | 检查 JavaScript 与 Less |
| `npm test` | 构建后运行测试 |
| `npm run size` | 查看产物的 GZip 体积 |

也可以只构建某一部分：

```bash
npx gulp build --config standard --type less
```

## 目录结构

- `src/js`、`src/less`：组件源码，构建的输入
- `src/fonts`：图标字体，说明见 [src/fonts/README.md](src/fonts/README.md)
- `mzui.json`：模块清单与构建配置，决定每个版本包含哪些模块
- `dist/`：构建产物，随源码一起提交
- `doc/`：文档站，`doc/part/` 下是各章节片段

## 修改源码后请提交 dist

`dist/` 的产物随源码一起提交，CI 会在每个 Pull Request 上重新构建并比对，产物与源码不一致时会失败。修改 `src/` 后请运行：

```bash
npm run build
```

构建输出不含时间戳，同样的源码总是产生完全相同的文件，因此这个比对是可靠的。

## 新增一个模块

1. 在 `src/js` 或 `src/less` 下添加文件；
2. 在 `mzui.json` 的 `lib` 中登记，`src` 写 `~.js` 或 `~.less` 表示与模块同名的文件，`dpds` 声明依赖；
3. 把模块名加入 `builds` 中相应配置的 `includes`；
4. 运行 `npm run build`。构建会在引用的文件不存在时直接报错，不会静默跳过。

## 代码风格

ESLint 与 Stylelint 只检查正确性问题，不做格式化。缩进等排版约定见 `.editorconfig`：JavaScript 用 4 空格，Less 与 HTML 用 2 空格。

组件源码是会被拼接在一起的 ES5 浏览器脚本，请勿使用 `let`、箭头函数等 ES6 语法，也不要依赖模块作用域。

## 提交信息

说明改动解决了什么问题，而不只是改了什么。如果修复的是缺陷，请写明原先的错误行为。
