# UI 素材与动效资源调研

调研目标不是“找很多素材堆上去”，而是为一套当代东方、国潮、适合微信传播的新年祝福体验建立可靠的字体、图标、动效和素材来源。所有进入项目的资源都优先选择授权明确、可本地托管、不依赖运行时外链的方案。

## 已采用

| 资源 | 来源与授权 | 当前用途 |
| --- | --- | --- |
| Ma Shan Zheng | [Google Fonts](https://github.com/google/fonts/tree/main/ofl/mashanzheng)，OFL-1.1 | 情绪化主标题、签文大字、祝福卡标题 |
| 得意黑 Smiley Sans | [atelier-anchor/smiley-sans](https://github.com/atelier-anchor/smiley-sans)，OFL-1.1；通过 `@fontsource/smiley-sans` 6.0.0 本地打包 | 现代标签、功能说明、状态信息、英文舞台字样 |
| Lucide Icons | [lucide-icons/lucide](https://github.com/lucide-icons/lucide)，ISC | 声音、好运收藏、抽签、保存、复制、重抽等统一线性图标 |
| canvas-confetti | [catdad/canvas-confetti](https://github.com/catdad/canvas-confetti) 1.9.4，ISC | 落签时的金红纸屑与“福”字粒子 |
| qrcode-generator | [kazuhikoarase/qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4，MIT | 浏览器本地生成传播二维码，不把链接交给第三方服务 |

## 已调研但未直接打包

| 资源 | 判断 |
| --- | --- |
| [unDraw](https://undraw.co/license) | 官方许可允许个人和商业项目使用且无需署名，但图形语言偏西方扁平插画，与本项目已有的国潮毛毡、水彩、非遗材质不统一，因此没有混用。 |
| [Atropos](https://github.com/nolimits4web/atropos) | MIT 许可，适合分层 3D 视差与倾斜。本项目已有轻量 Pointer 视差，先用更小的自有实现；若未来增加可触摸的多层签文卡，可再引入。 |
| [Hover.css](https://github.com/IanLunn/Hover) | 商业项目需要购买商业许可，不适合未经确认直接打包。按钮反馈采用项目内实现。 |
| [Animate.css](https://github.com/animate-css/animate.css) | 当前仓库使用 Hippocratic License 2.1，而不是早期常见的简单 MIT 表述。为避免许可证理解成本，没有引入整套 CSS。 |
| [LottieFiles](https://lottiefiles.com/) | 动画数量丰富，但每个动画可能对应不同作者和授权，免费动画也不等于统一可商用；本项目目前没有采用来源不明确的 Lottie 文件。 |
| Freepik / Storyset | 免费素材通常伴随署名、来源或会员等级限制，且需要逐项核对；当前主视觉已经有完整风格，不需要用风险素材凑数。 |

## 动效设计参考结论

- 首发动效采用“分批出现”，而不是给整页套一个通用淡入类。
- 主按钮使用磁吸位移、立体按压和光带扫过，反馈明确但不改变点击目标。
- 签筒使用自身悬浮、抖动、光域和签图多层视差，强调“器物的重量”。
- 结果页采用签轴展开、卡片倾斜和文字分层进入，保证先看祝福，再看分享。
- 粒子交给经过长期维护的 canvas-confetti；布局和文案动效保持项目自己的编排。
- 所有动态效果同时尊重 `prefers-reduced-motion`，不会依赖动画才能完成抽签。

## 素材采用原则

1. 能商用、授权可查、最好可本地托管。
2. 不为了“素材感”破坏已经统一的国潮插画体系。
3. 不用强制分享、抽奖概率、库存稀缺等视觉操纵。
4. 图标、字体和粒子应服务信息层级，不抢占签文本身。
5. 第三方资源均登记在 `THIRD_PARTY_NOTICES.md`。
