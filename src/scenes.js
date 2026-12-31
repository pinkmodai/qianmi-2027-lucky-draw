// 场景（签类）定义与映射：根据签文分类推导所属场景及展示名、等级配色、同场景签名。
// 纯数据 + 纯函数，不触碰 DOM。

export const SCENES = {
  学业: { name: "登科金签", className: "grade-gold", names: ["步步高升", "金榜题名", "学有所成", "才思泉涌", "逢考必过"] },
  健康: { name: "安康福签", className: "grade-blessing", names: ["平安喜乐", "元气满满", "身轻体健", "平安康健", "四季安康", "吃好睡好"] },
  财运: { name: "典藏金签", className: "grade-gold", names: ["金玉满堂", "财运亨通", "招财进宝", "财源广进", "招财纳福", "日进斗金", "正财稳进"] },
  事业: { name: "高升金签", className: "grade-gold", names: ["升职加薪", "前程似锦", "乘风破浪", "青云直上", "贵人相助"] },
  家庭: { name: "纳福吉签", className: "grade-blessing", names: ["阖家幸福", "岁岁团圆", "灯火可亲", "家人常伴"] },
  人缘: { name: "善缘吉签", className: "grade-blessing", names: ["桃花朵朵", "人见人爱", "贵人相助", "朋友常在"] },
  好运: { name: "鸿运金签", className: "grade-gold", names: ["好运连连", "好运爆棚", "时来运转", "好运常来", "喜事将近", "惊喜常在"] },
  出行: { name: "畅行吉签", className: "grade-blessing", names: ["畅游天下", "一路顺风", "平安往返", "旅途有喜"] },
  开心: { name: "喜乐福签", className: "grade-blessing", names: ["开心万岁", "笑口常开", "快乐常在"] },
  创意: { name: "妙笔金签", className: "grade-gold", names: ["妙笔生花", "灵感常新", "好点子不断"] },
  甜蜜: { name: "甜蜜喜签", className: "grade-blessing", names: ["甜甜蜜蜜", "日子有糖", "心意相通"] },
  生活: { name: "如意吉签", className: "grade-blessing", names: ["万事顺意", "日子顺当", "所求有应"] },
};

export function getFortuneScene(fortune) {
  if (fortune.category === "学业成长") return "学业";
  if (fortune.category === "平安") return "健康";
  return fortune.category;
}

export function getSceneInfo(fortune) {
  const scene = getFortuneScene(fortune);
  return {
    scene,
    ...(SCENES[scene] || { name: "如意吉签", className: "grade-blessing", names: [fortune.name] }),
  };
}
