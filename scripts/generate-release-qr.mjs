import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { deflateSync } from "node:zlib";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const url = process.argv[2] || "https://pinkmodai.github.io/qianmi-2027-lucky-draw/";
const output = process.argv[3]
  ? resolve(process.argv[3])
  : resolve(root, "发布物", "2027羊年上上签二维码.png");
const qrcodeSource = readFileSync(resolve(root, "assets/vendor/qrcode.js"), "utf8");
const qrcodeContext = { exports: {}, module: { exports: {} } };
vm.runInNewContext(qrcodeSource, qrcodeContext, { filename: "qrcode.js" });
const qrcode = qrcodeContext.module.exports;

const qr = qrcode(0, "M");
qr.addData(url);
qr.make();

const modules = qr.getModuleCount();
const quietZone = 6;
const scale = 20;
const width = (modules + quietZone * 2) * scale;
const height = width;
const background = [255, 248, 232, 255];
const foreground = [71, 4, 10, 255];
const pixels = Buffer.alloc(width * height * 4);

for (let offset = 0; offset < pixels.length; offset += 4) {
  pixels[offset] = background[0];
  pixels[offset + 1] = background[1];
  pixels[offset + 2] = background[2];
  pixels[offset + 3] = background[3];
}

for (let row = 0; row < modules; row += 1) {
  for (let col = 0; col < modules; col += 1) {
    if (!qr.isDark(row, col)) continue;
    const startX = (col + quietZone) * scale;
    const startY = (row + quietZone) * scale;
    for (let y = 0; y < scale; y += 1) {
      let offset = ((startY + y) * width + startX) * 4;
      for (let x = 0; x < scale; x += 1) {
        pixels[offset] = foreground[0];
        pixels[offset + 1] = foreground[1];
        pixels[offset + 2] = foreground[2];
        pixels[offset + 3] = foreground[3];
        offset += 4;
      }
    }
  }
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let value = n;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  crcTable[n] = value >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, checksum]);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0);
header.writeUInt32BE(height, 4);
header[8] = 8;
header[9] = 6;

const scanlines = Buffer.alloc((width * 4 + 1) * height);
for (let row = 0; row < height; row += 1) {
  const target = row * (width * 4 + 1);
  scanlines[target] = 0;
  pixels.copy(scanlines, target + 1, row * width * 4, (row + 1) * width * 4);
}

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(scanlines, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, png);
console.log(
  JSON.stringify(
    {
      url,
      output,
      width,
      height,
      bytes: png.length,
    },
    null,
    2,
  ),
);
