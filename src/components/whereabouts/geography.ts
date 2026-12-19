// Natural Earth 1:10m polygons from scripts/generate-journey-map.py.
export type Chunk = [string, number, number, number, number, string];

export function decodeRings(chunk: Chunk): number[][][] {
  if (!Array.isArray(chunk) || chunk.length !== 6)
    throw new Error('Missing polygon');
  const [name, w, s, e, n, encoded] = chunk;
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    ![w, s, e, n].every(Number.isFinite) ||
    w < -180 ||
    s < -90 ||
    e > 180 ||
    n > 90 ||
    w >= e ||
    s >= n ||
    typeof encoded !== 'string' ||
    !encoded.trim()
  )
    throw new Error('Invalid polygon');
  const bytes = atob(encoded);
  let offset = 0;
  function byte() {
    if (offset >= bytes.length) throw new Error('Truncated polygon');
    return bytes.charCodeAt(offset++);
  }
  function word() {
    return byte() | (byte() << 8);
  }
  function signed(value: number, bits: number) {
    return (value << (32 - bits)) >> (32 - bits);
  }
  function start() {
    return signed(word(), 16) * 65536 + word();
  }
  function delta() {
    const step = byte();
    return step === 128 ? signed(word(), 16) : signed(step, 8);
  }
  const rings: number[][][] = [];
  while (offset < bytes.length) {
    const count = word();
    if (count < 4) throw new Error('Short ring');
    let x = start(),
      y = start();
    const ring: number[][] = [];
    let area = 0;
    for (let i = 0; i < count; i++) {
      if (i) {
        const dx = delta(),
          dy = delta();
        area += x * dy - y * dx;
        x += dx;
        y += dy;
      }
      const lon = x / 1000,
        lat = y / 1000;
      if (lon < w || lon > e || lat < s || lat > n)
        throw new Error('Point outside polygon bounds');
      ring.push([lon, lat]);
    }
    if (!area || ring[0][0] !== x / 1000 || ring[0][1] !== y / 1000)
      throw new Error('Empty or open ring');
    rings.push(ring);
  }
  return rings;
}
