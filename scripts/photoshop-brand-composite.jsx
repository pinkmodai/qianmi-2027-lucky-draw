#target photoshop

(function () {
  var ROOT = "E:/新年上上签";
  var PROJECT = ROOT + "/上上签盲盒";
  var OUTPUT = PROJECT + "/assets/fortune-final";
  var WHITE_LOGO = PROJECT + "/assets/brand/qianmi-horizontal.png";

  var items = [
    { id: "01", name: "登科金签", luminance: 91 },
    { id: "02", name: "安康福签", luminance: 92 },
    { id: "03", name: "如意吉签", luminance: 139 },
    { id: "04", name: "鸿运金签", luminance: 93 },
    { id: "05", name: "登科金签", luminance: 107 },
    { id: "06", name: "善缘吉签", luminance: 185 },
    { id: "07", name: "典藏金签", luminance: 73 },
    { id: "08", name: "高升金签", luminance: 68 },
    { id: "09", name: "纳福吉签", luminance: 78 },
    { id: "10", name: "喜乐福签", luminance: 83 },
    { id: "11", name: "妙笔金签", luminance: 65 },
    { id: "12", name: "登科金签", luminance: 155 },
    { id: "13", name: "典藏金签", luminance: 160 },
    { id: "14", name: "畅行吉签", luminance: 73 },
    { id: "15", name: "鸿运金签", luminance: 67 },
    { id: "16", name: "纳福吉签", luminance: 56 },
    { id: "17", name: "典藏金签", luminance: 126 },
    { id: "18", name: "鸿运金签", luminance: 61 },
    { id: "19", name: "安康福签", luminance: 83 },
    { id: "20", name: "高升金签", luminance: 88 },
    { id: "21", name: "登科金签", luminance: 105 },
    { id: "22", name: "善缘吉签", luminance: 172 },
    { id: "23", name: "纳福吉签", luminance: 135 },
    { id: "24", name: "喜乐福签", luminance: 70 },
    { id: "25", name: "畅行吉签", luminance: 165 },
    { id: "26", name: "安康福签", luminance: 49 },
    { id: "27", name: "典藏金签", luminance: 150 },
    { id: "28", name: "典藏金签", luminance: 106 },
    { id: "29", name: "典藏金签", luminance: 105 },
    { id: "30", name: "鸿运金签", luminance: 125 },
    { id: "31", name: "鸿运金签", luminance: 173 },
    { id: "32", name: "高升金签", luminance: 73 },
    { id: "33", name: "高升金签", luminance: 103 },
    { id: "34", name: "安康福签", luminance: 233 },
    { id: "35", name: "安康福签", luminance: 165 },
    { id: "36", name: "甜蜜喜签", luminance: 154 }
  ];

  var start = Number($.global.BRAND_START || 0);
  var end = Number($.global.BRAND_END || items.length);
  var onlyIds = $.global.BRAND_IDS ? String($.global.BRAND_IDS).split(",") : null;
  var previousDialogs = app.displayDialogs;
  app.displayDialogs = DialogModes.NO;

  function rgb(hex) {
    var color = new SolidColor();
    color.rgb.hexValue = hex;
    return color;
  }

  function findSource(id) {
    var files = Folder(ROOT).getFiles("*.png");
    for (var i = 0; i < files.length; i++) {
      if (files[i].name.indexOf(id + "_") === 0) return files[i];
    }
    throw new Error("Source not found for " + id);
  }

  var whiteLogoDoc = null;
  var completed = [];

  try {
    Folder(OUTPUT).create();
    for (var index = start; index < end; index++) {
      var item = items[index];
      if (onlyIds && onlyIds.join(",").indexOf(item.id) === -1) continue;
      var doc = app.open(findSource(item.id));
      doc.resizeImage(UnitValue(864, "px"), undefined, undefined, ResampleMethod.BICUBIC);

      if (!whiteLogoDoc) {
        whiteLogoDoc = app.open(File(WHITE_LOGO));
        whiteLogoDoc.resizeImage(UnitValue(250, "px"), undefined, undefined, ResampleMethod.BICUBIC);
      }
      var logoDoc = whiteLogoDoc;

      app.activeDocument = logoDoc;
      logoDoc.selection.selectAll();
      logoDoc.selection.copy();
      app.activeDocument = doc;
      doc.paste();
      var logoLayer = doc.activeLayer;
      logoLayer.name = "Qianmi logo";
      var logoBounds = logoLayer.bounds;
      logoLayer.translate(
        UnitValue(26 - logoBounds[0].as("px"), "px"),
        UnitValue(18 - logoBounds[1].as("px"), "px")
      );

      var jpg = new JPEGSaveOptions();
      jpg.quality = 11;
      jpg.embedColorProfile = true;
      jpg.formatOptions = FormatOptions.STANDARDBASELINE;
      doc.saveAs(File(OUTPUT + "/" + item.id + ".jpg"), jpg, true, Extension.LOWERCASE);
      completed.push(item.id + ":" + item.name + ":white-logo");
      doc.close(SaveOptions.DONOTSAVECHANGES);
    }
  } finally {
    if (whiteLogoDoc) whiteLogoDoc.close(SaveOptions.DONOTSAVECHANGES);
    app.displayDialogs = previousDialogs;
  }

  return completed.join("\n");
})();
