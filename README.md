# UMBRA 35 — An Orbital AI Data Center

**[Play UMBRA 35](https://umbra.agentsignals.ai/)** · [Astra Games entry](https://astra-games.ycombinator.com/g/umbra-35-2p4)

An original interactive 3D educational prototype by Flynn GUO. Deploy orbital computing hardware, manage sunlight and eclipse, and balance power, stored energy and heat rejection. English is the first-visit default; Chinese is available from the language control and existing language preferences are retained.

This fictional simulation is not an aerospace engineering design or an official NASA/SpaceX project. See [Earth imagery attribution](docs/EARTH.md), [model assumptions](docs/PHYSICS.md), [game mechanics](docs/GAME.md), and [concept provenance](concepts/PROMPTS.md). Third-party dependencies and imagery retain their respective terms. Public repository visibility does not grant a separate license to the author's original work.

## Run locally
Use Node.js 24 and pnpm 11.
```sh
pnpm install --frozen-lockfile --ignore-scripts
node build.mjs
node --test tests/*.test.mjs
node serve.mjs
```

Open http://127.0.0.1:4535/ in a WebGL 2-capable browser. The static site is generated in `outputs/play`; generated output is excluded from Git. A single-file offline build is also generated.

---

## 中文项目说明

Flynn GUO 的独立轨道数据中心教学游戏 · 0.1 本地原型 · 2026-12-30

[在线体验](https://umbra.agentsignals.ai/) | [查看概念图](./concepts/) | [工程假设](./docs/PHYSICS.md) | [地球影像来源](./docs/EARTH.md) | [概念图提示词](./concepts/PROMPTS.md)

## 第一圈

两片太阳翼失效了。日照期仍有 196.56 kW 发电能力，高于 120 kW 的满载功率。等地球挡住太阳，计算站靠什么继续工作？

1. 选择「接管计算站」。保留 100 kW 的 IT 功率，点击「预演风险」。用进度条经过第 55 分钟，观察太阳能输出归零、储能开始下降。
2. 到达下一次日出时，电池只剩约 45 kWh。52 kWh 是设定的保护线。风险预演允许继续计算，呈现低于保护线的预期缺口。
3. 点击「优化方案」。改变 IT 功率和有效散热板数。降低功率会减少完成的任务量，停用散热板可能让排热余量转负。要同时满足储能、排热和计算用能目标。
4. 试试 95 kW 和 8 块散热板，再切换为 10 块。两者储能都够，第二种排热才够。点击「验证一圈」，检查下一次日出时的电量。这里的“下一次日出”发生在模拟启动 90 分钟后。
5. 用「自由观察」查看全站、太阳翼、散热翼和计算舱。拖动旋转，滚轮或双指缩放，点选部件聚焦。聚焦后出现的标记仅表示电能、热流或数据的路径。右上角可打开图集、模拟说明与英文界面。

单圈在前台约 18 秒。模型用 100 kW 表示计算模块峰值用电，功率与工作量成正比是教学假设。未核算真实轨道、推力、辐射寿命、在轨检修操作及器件温度瞬态。白天和地影视觉转换带短暂渐变，物理模型在第 55 分钟切换。地球昼夜马赛克由不同日期影像合成。概念图与三维场景分开保存，均不代表真实飞行照片。

## 本地运行

- 本地开发预览为 [http://127.0.0.1:4535/](http://127.0.0.1:4535/)，仅在本机服务运行时可用。
- 便携版本为 `outputs/UMBRA-35-Flight.html`，内嵌十张概念图、三张地球底图、样式与脚本。使用支持 WebGL 2 的现代浏览器体验。缺少 WebGL 2 时会提示静态概念图模式。
- 网页构建目录为 `outputs/play`。已准备单独的本地压缩包，不包含原始仓库或凭据。仅用于本地评审。
- 环境使用 Node.js 24、pnpm 11、Three.js 0.180.0 与 esbuild 0.25.12。目录内执行以下命令可重建及启动。

```powershell
pnpm install --frozen-lockfile --ignore-scripts
node build.mjs
node --test tests/*.test.mjs
node serve.mjs
```

## 复核依据

- [NASA 低轨电池研究](https://ntrs.nasa.gov/citations/20050192330)提供约 55 分钟光照与 35 分钟地影的低轨示例。
- [NASA iROSA 太阳翼](https://www.nasa.gov/blogs/spacestation/2021/06/20/spacewalkers-successfully-deploy-solar-arrays/)用于参照翼面尺度。[NASA 热控资料](https://www.nasa.gov/smallsat-institute/sst-soa/thermal-control/)说明涂层、热辐射及泵驱动回路。
- [SpaceX Starmind 公开概念](https://www.spacex.com/spacexai/starmind)是选题灵感之一。项目独立制作，无关联、委托或背书。设计参数来自本项目设定。
- [NASA Prithvi 在轨实验](https://science.nasa.gov/science-research/ai-foundation-model-in-orbit/)可为后续“在地面站窗口关闭前交付洪水范围图”提供参考。这一关尚未实现。

## 文件与版本边界

- `src/station.js` 以几何模型、纹理和机械关节创建计算站。没有使用星际之门的资产。
- `src/earth.js` 使用 NASA Worldview / GIBS 影像，`src/scene.js` 处理视角、照明和选中组件。
- `src/physics.js` 负责轨道能量与稳态排热。计算、界面和贴图许可说明见 docs。
- `concepts/` 下十张原始概念图由内置 OpenAI ImageGen 生成。局部符号、构件数和天体位置允许艺术化处理。概念探索没有调用 Google Imagen。
