# FF-Uniform-Studio (v0.3)

开源、零依赖、跨平台（手机平板浏览器 + PC + Node.js CLI）的 **Firefight（交战）通用步兵贴图工坊、侧视装配器与 Mod 体检工具**。

Open-source, zero-dependency, dual-mode (Browser + Node CLI) universal infantry sprite studio, 16-slot profile packer, and sprite auditor for **Firefight** mods.

> 🌐 **在线免安装直接使用 / Live Web App (GitHub Pages)**：  
> **https://xuc49.github.io/ff-uniform-studio/**（纯前端离线运行，图片全部在本地浏览器处理，不上传服务器）

---

## 核心特性 / Features

- **BYO-Template 架构**：仓库仅包含纯代码与 CC0 合成演示底模。
- **原生双渲染管线 + 上下装分色 + 帽饰叠加**：
  - **模式 A（传统扁平底模 `flat`）**：导入任意标准 `384×320` 扁平步兵表与可选 `1024×110` 侧视图，内置**底模自适应明度归一化（防深色二战底模改浅色迷彩出黑斑）**、仰卧帧肤色保护、全 5 行自适应头盔识别、武器像素差分换装。
  - **模式 B（Blender 无损直通 `masked`）**：直接读取 `base_gray.png` + `mask_id.png` + 独立帽饰层 + 独立武器层 + 同源 `profile_gray.png` / `profile_mask.png`，支持**上衣/裤子分色（`#0080FF`）**，原生支持 `1× / 2× / 4×` 任意分辨率。详见 [docs/BLENDER_SPEC.md](./docs/BLENDER_SPEC.md)。
- **3 模式通用迷彩引擎 + 按武器独立配色**：
  1. 9 种预设 + 5 色自由调色板（斑点 / 数码 / 条纹 / 纯色）；
  2. 直接上传任意**无缝迷彩 PNG 纹理**按士兵质心锚定铺设（动画不飘移）；
  3. 上传侧视立绘**自动提取迷彩与肤色色板**；
  4. 支持自定义任意武器名（如 `RIFLE_CUSTOM`、`RPG_AT4`），**每把武器独立记忆配色**（例如同时导出橄榄绿护木 + 哑光黑枪身 + 红木托 + 军绿发射筒），一键打包 ZIP。
- **武器差分提取器**：任意 `WEAPON_X.png` 与 `WEAPON_NONE.png` 一键差分抠出便携武器层，并支持**一键送入俯视图工坊实时调色预览**。
- **俯视 + 侧视 16 格双联动换装 & 装配器**：
  - **侧视同步换装引擎**：同一套迷彩、上下装分色、头盔色、装具色与肤色**实时同步生成俯视 30 帧表与侧视 16 格 `uniform_profile.png`**（兼容模式 A 扁平侧视图与模式 B 无损侧视灰模）；
  - 精确对齐 Firefight 引擎 16 格槽位（`Col 4 = 自动/突击步枪`、`Col 6 = 卡宾枪`、`Col 7 = 霰弹枪`、`Col 9 = 冲锋枪 SMG`），内置**跪姿（Col 12）/ 坐姿（Col 15）自适应身高比例**与**单格 `64×110` 武器覆盖图一键导出**；
  - 支持直接上传带纯色底的 AI 生图/截图单帧（**边缘泛洪魔棒一键抠底** + 白边清理 + 锁死脚底基线 `Y=107`），支持 `1× / 2× / 4×` 输出与旧图 16 格拆解重绘。
- **一键导出可运行实战兵种包 & 阵营批量队列**：
  - 导出 ZIP 时可选自动生成符合原版引擎规范的 `Data/Infantry/<代号>-Infantry Section.txt` 步兵编制 XML；
  - 网页端内置**阵营批量队列**，手机/平板免命令行即可一次连续配齐步兵/伞兵/冬装/乘员多套制服并合并导出单个 Mod ZIP。
- **Mod 贴图 + TXT 跨引用一键体检器**：
  - 支持整目录一键体检，自动扫描非标尺寸、背景未抠净、白边杂点、帧越界裁切、缺帧、文件名拼写错误、重复文件；
  - 同时导入 `Data/*.txt` 时，自动联动检查**缺失制服目录、漏写 `.png` 后缀、未引用死目录/死图**。

---

## 快速开始 / Quick Start

### 1. 网页可视化工坊（推荐：手机平板 / PC 通用）
- **在线免安装**：直接打开 **https://xuc49.github.io/ff-uniform-studio/**
- **本地离线打开**：
```bash
python3 -m http.server 8080
# 浏览器打开 http://127.0.0.1:8080
```
进入后点击 **「加载 CC0 演示底模 (1× / 2×)」** 即可立刻体验模式 A / 模式 B、帽饰切换、上下装分色与实时战场动画预览。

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

# 体检任意 Uniforms 目录（可选 --data 联动检查 TXT 引用完整性）
node cli/audit.js ./dist
node cli/audit.js /path/to/Mod/Images/Uniforms --data /path/to/Mod/Data
```

---

## 开源协议 / License
[MIT License](./LICENSE) — 欢迎整个社区一起使用、贡献原创 CC0 底模、帽饰与武器库！
