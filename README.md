# FF-Uniform-Studio

开源、零依赖、跨平台（手机平板浏览器 + PC + Node.js CLI）的 **Firefight（交战）通用步兵贴图工坊、侧视装配器与 Mod 体检工具**。

Open-source, zero-dependency, dual-mode (Browser + Node CLI) universal infantry sprite studio, 16-slot profile packer, and sprite auditor for **Firefight** mods.

---

## 核心特性 / Features

- **版权干净（BYO-Template 架构）**：仓库仅包含纯代码与 100% 原创 CC0 合成演示底模，**不内置任何游戏原版或其他 Mod 的版权贴图**。
- **原生双渲染管线**：
  - **模式 A（传统扁平底模 `flat`）**：导入任意标准 `384×320`（或高清倍率）扁平步兵表，自动语义分区 + 光影迁移 + 武器像素差分换装。
  - **模式 B（Blender 无损直通 `masked`）**：直接读取 `base_gray.png` + `mask_id.png` + 独立武器层，零误判像素级精准换装，原生支持 `1× / 2× / 4×` 任意分辨率。详见 [docs/BLENDER_SPEC.md](./docs/BLENDER_SPEC.md)。
- **3 模式通用迷彩引擎**：
  1. 9 种冷战/现代预设 + 5 色自由调色板（斑点 / 数码 / 条纹 / 纯色）；
  2. 直接上传任意**无缝迷彩 PNG 纹理**按士兵质心锚定铺设（动画不飘移）；
  3. 上传侧视立绘**自动提取迷彩与肤色色板**。
- **武器差分提取器**：任意 `WEAPON_X.png` 与 `WEAPON_NONE.png` 一键差分抠出便携武器层，并支持自由切换枪械金属/护木配色（纯黑、G3 橄榄绿、AK 红木、沙色、RPG 军绿等）。
- **侧视图 16 格自动装配器**：拖入高清单帧自动裁切、去白边、统一身高、锁死脚底基线（`Y=107`）、自动补齐手枪/卡宾/乘员槽位，**彻底消灭二战原版底图残留**。
- **Mod 贴图一键体检器**：自动扫描非标尺寸、背景未抠净、白边杂点、帧越界裁切、缺帧、常见文件名拼写错误与重复文件。
- **零安装离线网页 + 批量 CLI**：网页版支持实时动画循环播放（草地/荒漠/雪地/城市/透明背景）与一键导出 ZIP；CLI 支持整国/整 Mod 批量生产。

---

## 快速开始 / Quick Start

### 1. 网页可视化工坊（推荐：手机平板 / PC 通用）
直接用本地静态服务器打开项目根目录的 `index.html`（或部署到 GitHub Pages）：
```bash
python3 -m http.server 8080
# 浏览器打开 http://127.0.0.1:8080
```
进入后点击 **「加载内置 CC0 演示底模」** 即可立刻体验模式 A 与模式 B 的全部功能。

### 2. Node.js 命令行批处理（零 npm 依赖，Node 18+）
```bash
# 运行自动化全链路自检
node cli/test.js

# 生成一套本地 CC0 演示底模（1x 原版 或 2x 高清）
node cli/gen-demo.js 1 local_templates/demo_cc0

# 按配方清单批量生成 uniform_*/ 文件夹
node cli/build.js examples/units.example.json ./dist

# 从任意 WEAPON_X 与 WEAPON_NONE 提取可复用武器差分层
node cli/extract-weapon.js <weapon.png> <none.png> ./local_templates/weapons/WEAPON_CUSTOM

# 体检任意 Uniforms 目录
node cli/audit.js ./dist
```

---

## 开源协议 / License
[MIT License](./LICENSE) — 欢迎整个社区一起使用、贡献原创 CC0 底模与武器库！
