# League Akari 自用版（+ 云顶之弈）

基于 [LeagueAkari](https://github.com/LeagueAkari/LeagueAkari) v1.5.1（MIT 许可）修改的个人自用版本，只构建 Windows x64。
Akari 原有功能全部保留，界面和用法不变；新增「云顶之弈」页面，在线更新改为从你自己的 GitHub 仓库获取。

> 非官方工具。使用任何第三方客户端工具都有违反游戏服务条款的风险，请自行承担。

## 新增：云顶之弈（左侧菜单「云顶之弈」）

| 标签页            | 功能                                                                                                                         | 数据来源                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 阵容排行          | 腾讯官方阵容库的推荐阵容（SS/S/A 评级）、英雄与出装、成型等级与装备说明；一键复制阵容码；顶部开关「自动接受对局」            | game.gtimg.cn（lol.qq.com/tft 同源）                                           |
| 阵容码 / 拿牌提醒 | 解析阵容码；自己点选英雄生成阵容码。把阵容码粘贴进游戏的「阵容规划器」并开启提醒后，商店出现这些英雄会高亮，这是游戏自带功能 | 英雄编号读取已连接客户端的 `tftchampions-teamplanner.json`，保证和当前版本一致 |
| 追三计算          | 4/5 费（可显示 1~3 费）逐张手动记录「我有 / 被拿」，实时显示卡池剩余、能否追到二星/三星、给定金币下的成功率和期望金币        | 商店概率与卡池数量（Set 19：30/25/18/10/9）                                    |
| 装备与羁绊        | 散件合成表、羁绊速查（含每个羁绊的英雄）                                                                                     | 腾讯官方资料库                                                                 |

刻意不做：自动买牌、挂机、读游戏内存、自动扫描对手棋盘、云顶海克斯胜率（Riot 明令禁止）。
自动接受对局复用 Akari 原有功能，对云顶排位/匹配同样生效。

## 发布与在线更新（GitHub Actions 自动编译）

1. 在 GitHub 新建一个仓库（建议私有或公开均可；**在线更新需要 Releases 可以匿名访问，私有仓库请改为公开**）。
2. 把本项目推上去：
   ```bash
   git init
   git add -A
   git commit -m "init"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
3. 发布一个版本：
   ```bash
   git tag v1.6.0
   git push origin v1.6.0
   ```
   Actions 会自动完成：版本号设为标签版本 → 写入仓库名（在线更新用）→ 单元测试 → 打包 → 发布 Release，附件为 `league-akari-tft-win-x64-<版本>.7z`。
4. 下载 `.7z`，解压到任意目录，运行 `LeagueAkari.exe`（建议以管理员身份运行，和原版 Akari 一样）。
5. 以后改了代码，只要再推一个更大的版本标签（如 `v1.6.1`），已安装的软件会自动检查并下载更新，退出时替换；设置里可以关闭自动更新或手动检查。

国内访问 GitHub 慢时，可在软件设置里配置 HTTP 代理（Akari 原有设置），更新下载会走代理。

## 本地开发

需要 Node.js 22+。

```bash
corepack enable
yarn install
yarn dev          # 开发模式
yarn test         # 单元测试
yarn build:win    # 本地打包（Windows 上运行）
```

云顶相关代码：

- `src/shared/tft/`：阵容码编解码、商店概率/追三计算、腾讯资料库解析（均有单元测试）
- `src/renderer/src-main-window/views/tft/`：云顶页面
- `src/main/shards/akari-api/github-release.ts`：在线更新改为读取 GitHub Releases

原版 Akari 说明见 `README.akari-original.md`。
