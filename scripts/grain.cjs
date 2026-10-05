// Writes the 128×128 greyscale noise tile used as page grain: node scripts/grain.cjs src/assets/grain.png
const fs = require('fs')
const zlib = require('zlib')

const size = 128
let seed = 1337
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)

const raw = Buffer.alloc((size * 2 + 1) * size)
for (let y = 0; y < size; y++) {
  raw[y * (size * 2 + 1)] = 0 // filter: none
  for (let x = 0; x < size; x++) {
    const o = y * (size * 2 + 1) + 1 + x * 2
    const v = rand() > 0.5 ? 255 : 0
    raw[o] = v
    raw[o + 1] = Math.floor(rand() * 255)
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(size, 0)
ihdr.writeUInt32BE(size, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 4 // greyscale + alpha
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
])
fs.writeFileSync(process.argv[2], png)
console.log(`wrote ${png.length} bytes`)
