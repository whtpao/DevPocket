# DevPocket

一个在浏览器里运行的中文开发工具箱。可以预览 Cron 触发时间、批量换算 Unix 时间戳，或在查看接口响应时保留每一位长整数。

**本地处理** · **支持离线使用** · **浅色与深色主题** · **适配手机与桌面**

![DevPocket 的 Crontab 工具，显示未来七次执行时间和各字段含义](docs/crontab.png)

## 工具

| 入口 | 功能 |
| --- | --- |
| `/crontab/` | 在 Linux、Spring 和 Quartz 之间切换，指定起点，查看中文解释和接下来的 7 次触发时间 |
| [时间戳转换](docs/timestamp.png) · `/timestamp/` | 暂停实时时钟，按秒或毫秒双向换算，批量粘贴并按原行号复制结果 |
| [JSON 工具](docs/json.png) · `/json/` | 语法高亮、错误定位、格式化、压缩、转义与反转义、树形折叠、重复键提示 |

首页直接进入 Crontab。桌面端用左侧导航切换工具，窄屏自动改用顶部导航。工具间切换会保留当前标签页的草稿，刷新后清除。输入和结果不会写入网址、浏览器持久化存储或发送给服务器。脚本、字体与图标均随应用分发，页面加载完成后可以断网切换工具。

## 本地运行

使用 Node.js 22.13+（22.x）或 24 及以上版本和 npm。

```sh
git clone https://github.com/whtpao/DevPocket.git
cd DevPocket
npm ci
npm run dev
```

按终端提示打开本地地址。默认开发地址为 [localhost:5173](http://localhost:5173/)。

## 离线版与静态部署

运行 `npm run build` 会先检查类型，再生成两份产物。

- **单文件**　直接用浏览器打开 `offline/DevPocket.html`。脚本、样式、字体和第三方许可均已内嵌。只需这一份文件时可运行 `npm run build:offline`。
- **网站**　将 `dist/` 内的文件放到静态站点根目录，使用 `index.html` 作为默认文档。每个工具都有独立目录，刷新子页面无需额外的路由重写。运行 `npm run preview` 可在本机预览。

若网站挂载在子目录，可用 `npx vite build --base=/DevPocket/` 生成对应的站点文件。发布站点时一起保留 `THIRD_PARTY_LICENSES.md` 和 `FONT_LICENSES.txt`。

## 开源许可与版权声明

点击任一工具页底部的「[开源许可与版权声明](docs/licenses.png)」，可按字体与图标、构建工具、运行时依赖查看版本和许可原文，也可以下载[完整声明](THIRD_PARTY_LICENSES.md)。网站和单文件版均已内嵌声明，打开后无需联网即可查阅。第三方许可仅适用于相应组件，不改变 DevPocket 自有代码和图形的授权范围。

- Inter 和 JetBrains Mono 由 Fontsource 提供。Lucide 图标的声明包含源自 Feather 的图标许可。
- 导航栏的仓库链接使用 [GitHub 官方品牌包](https://brand.github.com/foundations/logo)中的白色 Invertocat 图标，两种主题都使用深色导航背景，保留原始图形和留白。GitHub 和 Invertocat 标识是 GitHub, Inc. 的商标。
- 构建时，[声明生成脚本](scripts/notices.ts)会读取 Vite 收集的运行时依赖清单，另行收录字体、Tailwind CSS、Vite、Rolldown 和相关插件随包提供的许可。开发服务器使用仓库中的声明文件。升级依赖后运行 `npm run licenses` 更新该文件，再用 `npm run check` 验证网站、离线版与仓库中的声明一致。

## 使用细节

### 定时任务

输入表达式后，表单下方实时列出未来 7 次执行时间。桌面端右侧显示下一次执行时间和字段解析，[手机端](docs/crontab-mobile.png)将这些信息排在列表之后。点击「计算时间」或按回车时，页面会尽量将结果滚动到可见区域。

只填写表达式。工具只计算时间，不会执行命令或创建定时任务。结果严格晚于起始时刻，指定年份内不足 7 次时只显示剩余次数。

| 类型 | 示例 | 含义 |
| --- | --- | --- |
| Linux · 5 段 | `0 */12 * * *` | 每天 00:00 和 12:00 |
| Spring · 6 段 | `0 0 9 ? * 1` | 每周一 09:00 |
| Quartz · 6 段或 7 段 | `0 0 9 ? * 1` | 每周日 09:00 |
| Quartz · 限定年份 | `0 0 18 L * ? 2028` | 2028 年每月最后一天 18:00 |

支持列表、范围、步长、英文月份与星期缩写，Java 类型还支持常用的 `?`、`L`、`W`、`#` 规则。Quartz 年份字段支持 1970 至 2099。表达式最长 512 个字符。未覆盖特定调度器的所有扩展，夏令时跳过的时刻会略过，重复时刻按各自偏移计入。实际作业还会受到运行环境和调度器策略影响。

### 日期和时间戳

默认使用北京时间，也可选择 UTC 或浏览器本地时区。自动识别 10 位秒和 13 位毫秒，其余位数请指定单位。日期格式为 `YYYY-MM-DD HH:mm:ss`，可附加毫秒。秒结果向下取整。批量转换时无效行会显示错误，后续行保持原顺序。

### JSON

默认保留转义写法，使用 2 个空格缩进。取消「保留转义」可把 `\u4e2d\u6587` 显示成「中文」。使用「转义」后点「用作原文」，再点「反转义」即可还原一层。

解析器保留原始数字、字段顺序和重复键，不会把 `9007199254740993` 舍入为相邻整数。支持标准 JSON，嵌套上限为 256 层。点击底部错误或重复键提示可以跳回原文。

## 开发和验证

使用 Vue 3、TypeScript、Vite、Tailwind CSS、CodeMirror 6 和 Temporal。核心逻辑见 [src/lib](src/lib)，工具页面见 [src/tools](src/tools)。

```sh
npm test                     # Vitest 单元测试
npx playwright install chromium
npm run check                # 单元测试、类型检查、两种构建、浏览器验收
npm run format               # 统一源码格式
```

在 macOS 上检测到已安装的 Google Chrome 时，浏览器验收会直接使用它，也可用 `PW_CHANNEL=chromium` 指定 Playwright Chromium。测试覆盖桌面与移动视口、离线切换、超长整数、批量数据、剪贴板降级和无障碍检查。测试期间复制内容仅保留在测试页面内。
