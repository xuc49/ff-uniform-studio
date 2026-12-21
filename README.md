# FF-Uniform-Studio (v0.2)

开源、零依赖、跨平台（手机平板浏览器 + PC + Node.js CLI）的 **Firefight（交战）通用步兵贴图工坊、侧视装配器与 Mod 体检工具**。

Open-source, zero-dependency, dual-mode (Browser + Node CLI) universal infantry sprite studio, 16-slot profile packer, and sprite auditor for **Firefight** mods.

> 🌐 **在线免安装直接使用 / Live Web App (GitHub Pages)**：  
> **https://xuc49.github.io/ff-uniform-studio/**（纯前端离线运行，图片全部在本地浏览器处理，不上传服务器）

---

## 核心特性 / Features

- **BYO-Template 架构**：仓库仅包含纯代码与 CC0 合成演示底模。
- **原生双渲染管线 + 上下装分色 + 帽饰叠加**：
  - **模式 A（传统扁平底模 `flat`）**：导入任意标准 `384×320`（或高清倍率）扁平步兵表，支持**全 5 行（含倒地/匍匐/起身/站姿）自适应头盔识别**、可选 `helmet_mask.png`、武器像素差分换装。
  - **模式 B（Blender 无损直通 `masked`）**：直接读取 `base_gray.png` + `mask_id.png` + 独立帽饰层（奔尼帽/贝雷帽/斗笠等）+ 独立武器层，支持**上衣/裤子分色（`#0080FF`）**，原生支持 `1× / 2× / 4×` 任意分辨率。详见 [docs/BLENDER_SPEC.md](./docs/BLENDER_SPEC.md)。
- **3 模式通用迷彩引擎 + 按武器独立配色**：
  1. 9 种预设 + 5 色自由调色板（斑点 / 数码 / 条纹 / 纯色）；
  2. 直接上传任意**无缝迷彩 PNG 纹理**按士兵质心锚定铺设（动画不飘移）；
  3. 上传侧视立绘**自动提取迷彩与肤色色板**；
  4. 支持自定义任意武器名（如 `RIFLE_TYPE_95`、`RPG_AT4`），**每把武器独立记忆配色**（例如同时导出橄榄绿 G3 + 纯黑 MG3 + 红木 AK + 军绿 RPG），一键打包 ZIP。
- **武器差分提取器**：任意 `WEAPON_X.png` 与 `WEAPON_NONE.png` 一键差分抠出便携武器层，并支持**一键送入俯视图工坊实时调色预览**。
- **侧视图 16 格自动装配器（含 AI 抠底 + 旧图拆解）**：
  - 支持直接上传带纯色底的 AI 生图/截图单帧（**内置边缘泛洪魔棒一键抠底** + 白边清理 + 统一身高 + 锁死脚底基线 `Y=107`）；
  - 支持**导入已有 `uniform_profile.png` 自动拆解成 16 格**，逐格替换穿帮的二战原版底图槽位后再导出。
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
