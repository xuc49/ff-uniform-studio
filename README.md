# FF-Uniform-Studio (v0.3.1)

开源、零依赖、跨平台（手机平板浏览器 + PC + Node.js CLI）的 **Firefight（交战）通用步兵贴图工坊、侧视装配器与 Mod 体检工具**。

Open-source, zero-dependency, dual-mode (Browser + Node CLI) universal infantry sprite studio, 16-slot profile packer, and sprite auditor for **Firefight** mods.

> 🌐 **在线免安装直接使用 / Live Web App (GitHub Pages)**：  
> **https://xuc49.github.io/ff-uniform-studio/**（前端本地处理，图片全部在本地浏览器处理，不上传服务器）

---

## v0.3.1 使用指南

**Import one uniform at a time.** The default ZIP is an overlay for an existing `Mod/` folder. Optional squad TXT files are drafts. Check equipment registration and weapon IDs in your target game.

1. 用内置 CC0 示例试色，或批量选择**一个兵种**的一组贴图。智能导入按文件名识别 `WEAPON_NONE.png`、`uniform_game_<代号>_WEAPON_*.png`、`uniform_profile_<代号>.png` 或灰模套件。其他名称可在高级选项中手动指定。单格武器覆盖图和车内条不会替换整条侧视。
2. 批量导入成功会替换当前底模、侧视槽位和自定义纹理，保留已暂存的多兵种队列。高级选项可逐层补充。换兵种前请导出或加入队列，再点「新建空白项目」。相同代号会更新队列中已有条目。
3. 默认 ZIP 解压到**已有 Mod 根目录**，贴图进入 `Images/Uniforms/uniform_<代号>/`。仅需旧式目录时，选择「仅素材目录」并解压到 `Images/Uniforms/`。合并前请备份同名文件。
4. 新增编制可在「打包选项」勾选 TXT 草稿。工坊不生成或改写 `mod.txt`、装备表和武器定义。请按[官方 MOD 说明](https://www.windowsgames.co.uk/firefight_mods.html)核对阵营、年份、武器和装备登记，在目标版本验证选兵及进场。
5. 体检大型 MOD 时可先选择基础游戏的 `Images/Uniforms`，再选择 `Mod`。基础目录只核对路径。未提供基础目录时，可能由游戏提供的缺图会提示待核对。未匹配的图片请勿据此删除。

384×768 旧俯视表可体检，换装仅接受标准 6×5 表及其整数倍。1024×220 双行侧视无法直接拆成单行。60×110 单格会提示核对。高清素材在游戏中的兼容性需另行验证。

## 核心特性 / Features

- **BYO-Template 架构**：仓库仅包含纯代码与 CC0 合成演示底模。
- **原生双渲染管线 + 上下装分色 + 帽饰叠加**：
  - **模式 A（传统扁平底模 `flat`）**：导入任意标准 `384×320` 扁平步兵表与可选 `1024×110` 侧视图，内置**底模自适应明度归一化（防深色二战底模改浅色迷彩出黑斑）**、仰卧帧肤色保护、全 5 行自适应头盔识别、武器像素差分换装。
  - **模式 B（Blender 无损直通 `masked`）**：直接读取 `base_gray.png` + `mask_id.png` + 独立帽饰层 + 独立武器层 + 同源 `profile_gray.png` / `profile_mask.png`，支持**上衣/裤子分色（`#0080FF`）**，支持制作 `1× / 2× / 4×` 素材。详见 [docs/BLENDER_SPEC.md](./docs/BLENDER_SPEC.md)。
- **3 模式通用迷彩引擎 + 按武器独立配色**：
  1. 9 种预设 + 5 色自由调色板（斑点 / 数码 / 条纹 / 纯色）；
  2. 直接上传任意**无缝迷彩 PNG 纹理**按士兵质心锚定铺设；
  3. 上传侧视立绘**自动提取迷彩与肤色色板**；
  4. 支持自定义任意武器名（如 `RIFLE_CUSTOM`、`RPG_AT4`），**每把武器独立记忆配色**（例如同时导出橄榄绿护木 + 哑光黑枪身 + 红木托 + 军绿发射筒），一键打包 ZIP。
- **武器差分提取器**：任意 `WEAPON_X.png` 与 `WEAPON_NONE.png` 一键差分抠出便携武器层，并支持**一键送入俯视图工坊实时调色预览**。
- **俯视 + 侧视 16 格双联动换装 & 装配器**：
  - **侧视同步换装引擎**：同一套迷彩、上下装分色、头盔色、装具色与肤色**实时同步生成俯视 30 帧表与侧视 16 格 `uniform_profile.png`**（兼容模式 A 扁平侧视图与模式 B 无损侧视灰模）；
  - 使用工坊的 16 格槽位映射（`Col 4 = 自动/突击步枪`、`Col 6 = 卡宾枪`、`Col 7 = 霰弹枪`、`Col 9 = 冲锋枪 SMG`），内置**跪姿（Col 12）/ 坐姿（Col 15）自适应身高比例**与**单格 `64×110` 武器覆盖图一键导出**；
  - 支持直接上传带纯色底的 AI 生图/截图单帧（**边缘泛洪魔棒一键抠底** + 白边清理 + 锁死脚底基线 `Y=107`），支持 `1× / 2× / 4×` 输出与单行 16 格拆解重绘。
- **导出已有 MOD 的合并包 & 阵营批量队列**：
  - 可选生成 `Data/Infantry/<代号>-Infantry Section.txt` 编制草稿，需自行核对目标 MOD；
  - 网页端内置**阵营批量队列**，手机/平板免命令行即可一次连续配齐步兵/伞兵/冬装/乘员多套制服并合并导出单个 Mod ZIP。
- **Mod 贴图 + TXT 跨引用一键体检器**：
  - 支持整目录一键体检，自动扫描非标尺寸、背景未抠净、白边杂点、帧越界裁切、缺帧、文件名拼写错误、重复文件；
  - 同时导入 `Data/*.txt` 时，自动联动检查**缺失制服目录、漏写 `.png` 后缀、本次扫描未匹配的目录和散图**。

---

## 快速开始 / Quick Start

### 1. 网页可视化工坊（推荐：手机平板 / PC 通用）
- **在线免安装**：直接打开 **https://xuc49.github.io/ff-uniform-studio/**
- **本地离线打开**：
```bash
python3 -m http.server 8080
# 浏览器打开 http://127.0.0.1:8080
```
页面自动加载 CC0 演示底模，可在高级选项切换 2× 示例，即可体验模式 A / 模式 B、帽饰切换、上下装分色与实时战场动画预览。

### 2. Node.js 命令行批处理（零 npm 依赖，Node 18+）
```bash
# 运行自动化全链路自检
node cli/test.js

# 生成一套本地 CC0 演示底模（1x 原版 或 2x 高清）
node cli/gen-demo.js 1 local_templates/demo_cc0

# 示例清单开启编制草稿。清单顶层设置 "layout": "assets" 可仅输出素材目录
node cli/build.js examples/units.example.json ./dist

# 从任意 WEAPON_X 与 WEAPON_NONE 提取可复用武器差分层
node cli/extract-weapon.js <weapon.png> <none.png> ./local_templates/weapons/WEAPON_CUSTOM

# 体检任意 Uniforms 目录（可选 --data 联动检查 TXT 引用完整性）
node cli/audit.js ./dist
node cli/audit.js /path/to/Mod/Images/Uniforms --data /path/to/Mod/Data --base /path/to/base/Images/Uniforms
```

---

命令行逐张检查 8 位非交错 PNG。输入为空、解码失败或出现严重错误时，检查命令返回非零退出码。测试只使用程序生成的示例，无需游戏资源。

## 开源协议 / License
独立社区项目。代码采用 [MIT License](./LICENSE)，原创示例美术与投稿说明见[素材授权](./ASSETS.md)。
