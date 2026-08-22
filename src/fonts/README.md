# 图标字体文件说明

| 文件 | 用途 | 是否参与构建 |
| --- | --- | --- |
| `zenicon.eot` `zenicon.svg` `zenicon.ttf` `zenicon.woff` | 图标字体本体，由构建拷贝到 `dist/fonts/` | 是（`icons.font`） |
| `icons.json` | 图标名称与编码的对应表，供文档站的图标检索使用 | 是（`icons.data`） |
| `zenicon-icomoon.json` | IcoMoon 工程文件，重新编辑图标集时导入 | 否 |
| `fontawesome-license.md` | 图标取自 FontAwesome 的部分所适用的许可 | 否 |

`zenicon-icomoon.json` 体积较大（约 3.6MB）且不参与任何构建，但它是重新生成字体文件的唯一来源，删除后将无法再增删图标，因此保留在版本库中。

## 如何修改图标集

1. 打开 [IcoMoon App](https://icomoon.io/app/)，选择 `Import Icons` 导入 `zenicon-icomoon.json`；
2. 增删或调整图标后，导出字体包；
3. 用导出的字体文件覆盖本目录下的 `zenicon.*`，并同步更新导出的工程文件 `zenicon-icomoon.json`；
4. 同步更新 `icons.json` 以及 `src/less/icons/icons.variables.less` 中的图标名称定义；
5. 运行 `npm run build` 重新生成 `dist/`。
