# TalentDesk | MCN 达人经营驾驶舱

A local-first interactive prototype for managing creators, multi-platform accounts, content production, brand deals and operating metrics.

面向 MCN 机构的经营管理原型，把分散的内容、商务和财务数据串成业务闭环，而不是再做一个单纯的数据大屏。

**米兰怀天 · 新版经营驾驶舱** · [更新日志](CHANGELOG.md)

本机运行，达人、品牌、订单和作品均为虚构演示数据。非正式财务系统，尚未接入真实平台 API。

![经营总览](docs/screenshots/dashboard.png)

[登录页预览](docs/screenshots/login.png) · [品牌主题说明](docs/BRANDING.md)

## 已实现

| 模块 | 功能 |
| --- | --- |
| 经营总览 | 按期间查看收入、净回款、贡献利润、已确认应收、内容表现和待办 |
| 达人管理 | 一人多平台账号、档案、生命周期、合作及任务历史 |
| 内容中心 | 选题→脚本→拍摄→剪辑→审核→待发布→已发布；看板和日历 |
| 商务中心 | 线索→洽谈→签约→执行→待验收→验收；独立商单 |
| 财务中心 | 收入确认、分期回款、退款、达人分成、直接成本 |
| 数据中心 | 通用模板及[三平台原始表](docs/DATA-INTEGRATION.md)识别、预览、去重与独立归档 |
| 演示权限 | 负责人、运营专员；服务端限制无权限的财务读写 |

![内容看板](docs/screenshots/content-board.png)

## 负责人经营驾驶舱

负责人可点指标卡查看商单及流水，点击趋势中的月份调整期间。应收按当前余额和约定回款日分组，未来到期金额不代表一定到账。经营风险的停更按最后发布任务判断，缺少历史任务的账号不推测。商单系统暂未记录各阶段变更时间，因此展示当前阶段数量及报价，不推算历史转换率。

## 年度模拟版

双击 `simulate.cmd`，访问 [年度模拟版](http://127.0.0.1:18766/)。使用独立的 data/simulation.sqlite，时间基准为 2026-12-31。负责人可通过页面上的重置按钮恢复初始状态，模拟库中的手工修改、历史导入及先前审计会被清除。请勿放入真实数据。普通版和原始报表版继续使用各自数据库。

固定种子生成 30 位达人、70 个账号、每月 250 条作品、200 笔商单和 50 个品牌。前六位达人的档案备注标记测试情景。月末粉丝记录见达人详情。作品采用统一模拟指标，视频号收藏保持未知。收款到期日单列，和交付日分开。生成规则只用于测试，不能作为行业基准。参考 [Faker](https://github.com/joke2k/faker)（MIT）的固定种子思路，独立使用 Python 标准库实现。

运行 python validate_simulation.py 校验关联和隔离。设置环境变量 TALENTDESK_SIM=1 后运行 node validate_ui.cjs 可验证模拟入口。

## 快速开始

Python 3.10+（开发验证使用 3.12），无需 Node 前端构建步骤或数据库服务器。

```bash
python app.py --open
```

Windows 也可双击 start.cmd。默认地址 http://127.0.0.1:8765/ ，关闭命令窗口或 Ctrl+C 停止。首次启动生成 data/demo.sqlite，再次启动保留数据。端口冲突可用 python app.py --port 8767 --open。部分系统的 Python 命令为 python3。

| 演示角色 | 用户名 | 密码 |
| --- | --- | --- |
| 负责人 | admin | demo123 |
| 运营专员 | operator | demo456 |

**这只是公开演示账号，不是真实认证机制。不要把服务绑定至公网，也不要导入真实经营数据。** CSV 无额外依赖；XLSX 需可选 openpyxl（建议在虚拟环境安装并检查版本）。

## 推荐体验

1. 登录后查看固定初始演示期间 2026 年 12 月。
2. 点击达人，查看多个平台账号、合作和内容。
3. 负责人创建商单，推进洽谈、签约、执行；创建对应内容交付。
4. 推进内容至已发布，记录发布日期/链接（样例为 example.invalid）；所有交付已发布才能推进商单验收。
5. 验收后确认收入，登记分期回款、退款、分成、费用；看达人详情和总览变化。
6. 数据中心下载模板、预览和导入，再次导入相同文件验证去重。
7. 切换运营角色验证财务明细不可见、财务写操作被拒绝。

样例合计收入 ¥50,000、净回款 ¥38,000、分成 ¥26,000、直接成本 ¥10,000、贡献利润 ¥14,000、已确认应收 ¥12,000。贡献利润不是会计净利润。

## 目录
```text
app.py               Python 本地 HTTP API、SQLite、种子数据、业务约束
web/                 原生 HTML/CSS/JS
start.cmd            Windows 启动入口
validate_api.py      独立临时数据库端到端测试
validate_ui.cjs      独立临时数据库浏览器回归
docs/                产品设计、数据接入、路线图、参考及截图
data/                首次运行生成，已排除出 Git
```

- [产品与技术设计](docs/PRODUCT.md)
- [多平台数据接入方案](docs/DATA-INTEGRATION.md)
- [迭代路线图](docs/ROADMAP.md)
- [公开项目参考与许可边界](docs/REFERENCES.md)
- [测试与验收](docs/TESTING.md)

## 测试

```bash
python validate_api.py
```

UI 回归：Node.js 22+（已用 Node 24 验证）以及 Edge/Chromium。Windows 默认 Edge 路径，其他环境可通过 TALENTDESK_BROWSER 指定浏览器可执行文件。node validate_ui.cjs 使用本地端口 8766（TALENTDESK_QA_PORT 可修改）及独立测试库，不改 demo.sqlite。

## 限制

- Python 标准库 HTTP 服务、SQLite 单条 JSON 状态是原型方案，不是生产级关系数据模型。
- 演示会话和两个角色不具备生产级认证、细粒度权限、财务审计或并发能力。
- 未实现跨平台实时同步、任何爬虫、真实支付/结算或内容发布。
- 公开仓库不等于授予任意复用许可，正式许可证待项目维护者选定；第三方项目仅为设计参考，未复制其源代码。
