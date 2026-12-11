# Haru-LOTF

我自己用的英雄联盟 / 云顶之弈小工具，只在 Windows、国服上用。
主要服务两件事：**海克斯大乱斗**选英雄时看强化符文排行，**云顶之弈**看阵容、记牌、算追三。

> 这是非官方工具，通过客户端本地接口（LCU）工作，不读游戏内存、不改游戏文件、不做自动操作。
> 使用任何第三方工具都有违反游戏服务条款的风险，请自行判断。

## 功能

### 云顶之弈（左侧菜单「云顶之弈」）

| 页面              | 能做什么                                                                                                                             |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 阵容排行          | 腾讯官方阵容库的推荐阵容，按 SS / S / A 评级排序，带英雄、出装、成型等级、装备思路。一键复制阵容码。页面顶部可以开关「自动接受对局」 |
| 阵容码 / 拿牌提醒 | 解析阵容码；自己点英雄生成阵容码。粘贴到游戏的「阵容规划器」并打开提醒后，商店出现这些英雄会高亮——这是游戏自带的提醒，不读屏         |
| 追三计算          | 4/5 费（也可显示 1~3 费）逐张记「我有 / 被拿」，实时算卡池剩余、能不能追到二星 / 三星、按手里的金币能追到的概率和期望金币            |
| 装备与羁绊        | 散件合成表、羁绊速查（每个羁绊有哪些英雄）                                                                                           |

刻意不做：自动买牌、挂机、读内存、自动扫描对手棋盘、云顶海克斯胜率。

### 英雄联盟

- **海克斯大乱斗强化符文排行**：选英雄时打开 OP.GG 小窗口（标题栏按钮），在大乱斗模式下会显示当前英雄的强化符文评级。数据**优先取腾讯掌盟的国服统计**（S/A/B/C 评级 + 选取率，按稀有度分页），拿不到时自动换成 OP.GG。
- 自动接受对局、自动选 / 禁英雄、大乱斗备选席秒换、自动配置符文与召唤师技能。
- 战绩查询、对局中队友 / 对手信息、玩家标记。
- 工具箱：好友、大厅（自定义房间）、领奖、战利品、客户端杂项。

## 安装与更新

1. 到本仓库的 **Releases** 下载最新的 `haru-lotf-win-x64-<版本>.7z`。
2. 解压到任意目录，**以管理员身份**运行 `Haru-LOTF.exe`。
3. 之后有新版本会自动下载，退出程序时替换。设置里可以关掉自动更新或手动检查。国内连 GitHub 慢的话，在设置里配置 HTTP 代理。

## 发布新版本（给自己看的）

代码推到 GitHub 后，打一个更大的版本标签并推送即可，GitHub Actions 会自动测试、打包、发布：

```bash
git tag v1.6.1
git push origin v1.6.1
```

- 版本号直接取标签，不用改 `package.json`。
- 在线更新会读取本仓库的最新 Release，所以**仓库要公开**，私有仓库的 Release 软件读不到。
- Actions 页面手动运行只打包、不发布，产物在该次运行的 Artifacts 里。

## 本地开发

需要 Node.js 22+。

```bash
corepack enable
yarn install
yarn dev          # 开发模式
yarn test         # 单元测试
yarn typecheck    # 类型检查
yarn build:win    # 在 Windows 上本地打包
```

代码位置：

- `src/shared/tft/`：阵容码编解码、商店概率与追三计算、腾讯云顶资料库解析
- `src/renderer/src-main-window/views/tft/`：云顶页面
- `src/shared/tencent/`、`src/main/shards/tencent-data/`：掌盟海克斯大乱斗强化符文排行
- `src/main/shards/akari-api/github-release.ts`：从 GitHub Releases 检查更新
- `.github/workflows/release.yml`：自动编译发布

## 数据来源

- 云顶阵容、英雄、羁绊、装备：腾讯英雄联盟官网云顶之弈资料库（game.gtimg.cn）
- 海克斯大乱斗强化符文排行：掌上英雄联盟（mlol.qt.qq.com），备用 OP.GG
- 阵容码里的英雄编号：本机客户端的 `tftchampions-teamplanner.json`
- 商店概率与卡池数量：Set 19 公开数据（各等级概率、每张 30/25/18/10/9）

以上接口都不是对第三方开放的正式接口，随时可能变化。

## 引用与致谢

- [LeagueAkari](https://github.com/LeagueAkari/LeagueAkari)（MIT）—— 本项目的基础，客户端连接、战绩、自动化、工具箱、OP.GG 窗口、自动更新等大部分功能都来自它。感谢 Hanxven 和所有贡献者。
- [winer](https://github.com/sunerpy/winer)（MIT）—— 掌盟海克斯大乱斗数据接口的用法参考。
- [TFT-Team-Planner-Code](https://github.com/ttkienn/TFT-Team-Planner-Code) —— 阵容码格式参考。
- [CommunityDragon](https://www.communitydragon.org/) —— 客户端数据结构参考。
- 以及 Electron、Vue、Naive UI、electron-vite 等开源项目。

## 许可

MIT，见 [LICENSE](./LICENSE)。按 MIT 要求，LICENSE 中保留了原项目的版权声明。
