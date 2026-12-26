const glyphs: Record<string, string[]> = {
  '0':['111','101','101','101','111'], '1':['010','110','010','010','111'],
  '2':['111','001','111','100','111'], '3':['111','001','111','001','111'],
  '4':['101','101','111','001','001'], '5':['111','100','111','001','111'],
  '6':['111','100','111','101','111'], '7':['111','001','010','010','010'],
  '8':['111','101','111','101','111'], '9':['111','101','111','001','111'],
  '$':['01110','10100','01110','00101','01110'], ',':['000','000','000','010','100'],
  '.':['000','000','000','000','010'], '-':['000','000','111','000','000'],
  A:['010','101','111','101','101'], B:['110','101','110','101','110'],
  C:['111','100','100','100','111'], D:['110','101','101','101','110'],
  E:['111','100','110','100','111'], G:['111','100','101','101','111'],
  I:['111','010','010','010','111'], L:['100','100','100','100','111'],
  M:['10001','11011','10101','10001','10001'], N:['1001','1101','1011','1001','1001'],
  O:['111','101','101','101','111'], P:['110','101','110','100','100'],
  R:['110','101','110','101','101'], S:['111','100','111','001','111'],
  T:['111','010','010','010','010'], U:['101','101','101','101','111'],
  V:['101','101','101','101','010'], Y:['101','101','010','010','010'],
};

const encoder = new TextEncoder();

function chunk(name: string, data: Uint8Array) {
  const result = new Uint8Array(12 + data.length);
  const view = new DataView(result.buffer);
  view.setUint32(0, data.length);
  result.set(encoder.encode(name), 4);
  result.set(data, 8);
  let crc = -1;
  for (const byte of result.subarray(4, 8 + data.length)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  view.setUint32(8 + data.length, ~crc);
  return result;
}

export async function reportCard(amount: number) {
  const width = 1200;
  const height = 630;
  const stride = width + 1;
  const pixels = new Uint8Array(stride * height);
  const rect = (x: number, y: number, w: number, h: number, color: number) => {
    for (let row = y; row < y + h; row++) pixels.fill(color, row * stride + x + 1, row * stride + x + 1 + w);
  };
  const label = (value: string, x: number, y: number, size: number, color: number) => {
    for (const letter of value) {
      const glyph = glyphs[letter] ?? ['00','00','00','00','00'];
      glyph.forEach((row, dy) => [...row].forEach((bit, dx) => {
        if (bit === '1') rect(x + dx * size, y + dy * size, size, size, color);
      }));
      x += (glyph[0].length + 1) * size;
    }
  };
  rect(32, 32, 1136, 566, 1);
  for (let i = 0; i < 13; i++) {
    const h = 26 + ((i * 71) % 115);
    rect(704 + i * 30, 540 - h, 12, h, 4);
  }
  rect(80, 82, 12, 35, 2);
  rect(99, 69, 12, 48, 2);
  label('METERLINE AUDIT', 139, 72, 7, 2);
  const figure = (amount < 0 ? '-' : '') + '$' + Math.round(Math.abs(amount)).toLocaleString('en-US');
  label(figure, 80, 204, Math.min(30, Math.floor(1030 / (figure.length * 5))), 3);
  label(amount < 0 ? 'ESTIMATED ANNUAL COST INCREASE' : 'ESTIMATED ANNUAL SAVINGS', 80, 414, 6, 2);
  label('LLM COST REPORT', 80, 511, 5, 4);

  const header = new Uint8Array(13);
  const dims = new DataView(header.buffer);
  dims.setUint32(0, width);
  dims.setUint32(4, height);
  header[8] = 8;
  header[9] = 3;
  const stream = new Blob([pixels]).stream().pipeThrough(new CompressionStream('deflate'));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  return new Blob([
    new Uint8Array([137,80,78,71,13,10,26,10]),
    chunk('IHDR', header),
    chunk('PLTE', new Uint8Array([18,23,22, 26,36,29, 187,249,133, 246,250,240, 105,140,96])),
    chunk('IDAT', compressed),
    chunk('IEND', new Uint8Array()),
  ]);
}
