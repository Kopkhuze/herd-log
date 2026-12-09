// Makes the placeholder app icons: a white "HL" on the app's green
// (#3d6b35), as app/icons/icon-192.png and app/icons/icon-512.png.
//
// Usage (from the project folder):
//   node scripts/make-icons.js
//
// It only uses what comes with Node: "zlib" packs the pixels and works out
// the check numbers (crc32) that a PNG file needs. No library is needed.
//
// A PNG file is: a fixed 8-byte signature, then "chunks". Each chunk is
// its length, a 4-letter type, its data and a check number. We write three:
//   IHDR - the size and kind of picture (8-bit red/green/blue)
//   IDAT - the pixels, packed with zlib
//   IEND - the end of the file

import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const OUTPUT_FOLDER = path.resolve(import.meta.dirname, '..', 'app', 'icons');
const SIZES = [192, 512];

// Colours as [red, green, blue], 0-255.
const GREEN = [0x3d, 0x6b, 0x35];
const WHITE = [0xff, 0xff, 0xff];

// The letters are drawn as white rectangles. All measurements are
// fractions of the icon's width, so both sizes look the same.
const LETTER_HEIGHT = 0.40;
const STROKE = 0.08;     // thickness of each line of a letter
const H_WIDTH = 0.26;
const L_WIDTH = 0.20;
const GAP = 0.07;        // space between the H and the L

// Each rectangle is [left, top, width, height].
function letterRectangles() {
  const left = (1 - (H_WIDTH + GAP + L_WIDTH)) / 2;  // centres the letters
  const top = (1 - LETTER_HEIGHT) / 2;
  const lLeft = left + H_WIDTH + GAP;
  return [
    [left, top, STROKE, LETTER_HEIGHT],                                  // H left bar
    [left + H_WIDTH - STROKE, top, STROKE, LETTER_HEIGHT],               // H right bar
    [left, top + (LETTER_HEIGHT - STROKE) / 2, H_WIDTH, STROKE],         // H cross bar
    [lLeft, top, STROKE, LETTER_HEIGHT],                                 // L upright
    [lLeft, top + LETTER_HEIGHT - STROKE, L_WIDTH, STROKE],              // L foot
  ];
}

// Makes one square PNG icon, size x size pixels, and returns its bytes.
function makeIcon(size) {
  const rectangles = letterRectangles();

  // Is the point (x, y), in pixels, inside one of the letters?
  function inLetter(x, y) {
    return rectangles.some(([left, top, width, height]) =>
      x >= left * size && x < (left + width) * size &&
      y >= top * size && y < (top + height) * size);
  }

  // The pixels, row by row. PNG wants one extra byte at the start of each
  // row (0 = "no filter"), then 3 bytes (red, green, blue) per pixel.
  const rowLength = 1 + size * 3;
  const pixels = Buffer.alloc(size * rowLength);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Test the middle of the pixel (+ 0.5).
      const colour = inLetter(x + 0.5, y + 0.5) ? WHITE : GREEN;
      pixels.set(colour, y * rowLength + 1 + x * 3);
    }
  }

  // The picture's size and kind: width, height, 8 bits per colour,
  // colour type 2 (red/green/blue), then three settings left at 0.
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 2;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),  // PNG signature
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(pixels, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// One PNG chunk: length, type, data, then a check number (crc32) of the
// type and data together.
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(zlib.crc32(typeAndData));
  return Buffer.concat([length, typeAndData, check]);
}

for (const size of SIZES) {
  const file = path.join(OUTPUT_FOLDER, `icon-${size}.png`);
  fs.writeFileSync(file, makeIcon(size));
  console.log('wrote ' + file);
}
