import { CELL, type IslandBase } from '../pixel/island';

// Caminho na grade de 2 px (A*), com 'puxar a corda' para andar em linha reta quando dá.

export function findPath(b: IslandBase, from: [number, number], to: [number, number]): [number, number][] | null {
  const { gw, gh, walk } = b;
  const cell = (x: number, y: number) => [Math.max(0, Math.min(gw - 1, Math.floor(x / CELL))), Math.max(0, Math.min(gh - 1, Math.floor(y / CELL)))];
  let [sx, sy] = cell(...from);
  let [tx, ty] = cell(...to);
  const nearest = (cx: number, cy: number): [number, number] | null => {
    for (let r = 0; r < 20; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && y >= 0 && x < gw && y < gh && walk[y * gw + x]) return [x, y];
        }
    return null;
  };
  if (!walk[sy * gw + sx]) {
    const n = nearest(sx, sy);
    if (!n) return null;
    [sx, sy] = n;
  }
  if (!walk[ty * gw + tx]) {
    const n = nearest(tx, ty);
    if (!n) return null;
    [tx, ty] = n;
  }
  const N = gw * gh;
  const gs = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const heap: [number, number][] = [];
  const push = (f: number, i: number) => {
    heap.push([f, i]);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (heap[p][0] <= heap[k][0]) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = k * 2 + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  const hfn = (x: number, y: number) => {
    const dx = Math.abs(x - tx);
    const dy = Math.abs(y - ty);
    return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
  };
  const s = sy * gw + sx;
  const goal = ty * gw + tx;
  gs[s] = 0;
  push(hfn(sx, sy), s);
  while (heap.length) {
    const [, i] = pop();
    if (i === goal) break;
    if (closed[i]) continue;
    closed[i] = 1;
    const x = i % gw;
    const y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const ni = ny * gw + nx;
        if (!walk[ni] || closed[ni]) continue;
        if (dx && dy && (!walk[y * gw + nx] || !walk[ny * gw + x])) continue;
        const ng = gs[i] + (dx && dy ? 1.414 : 1);
        if (ng < gs[ni]) {
          gs[ni] = ng;
          came[ni] = i;
          push(ng + hfn(nx, ny), ni);
        }
      }
  }
  if (gs[goal] === Infinity) return null;
  const cells: [number, number][] = [];
  for (let i = goal; i !== -1; i = came[i]) cells.push([(i % gw) * CELL + 1, ((i / gw) | 0) * CELL + 1]);
  cells.reverse();
  // puxa a corda: pula pontos que dá pra ver em linha reta
  const sees = (a: [number, number], c: [number, number]) => {
    const n = Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]));
    for (let k = 0; k <= n; k++) {
      const x = a[0] + ((c[0] - a[0]) * k) / (n || 1);
      const y = a[1] + ((c[1] - a[1]) * k) / (n || 1);
      const gx = Math.floor(x / CELL);
      const gy = Math.floor(y / CELL);
      if (!walk[gy * gw + gx]) return false;
    }
    return true;
  };
  const out: [number, number][] = [];
  let cur: [number, number] = [from[0], from[1]];
  let k = 0;
  while (k < cells.length) {
    let far = k;
    for (let j = cells.length - 1; j > k; j--)
      if (sees(cur, cells[j])) {
        far = j;
        break;
      }
    cur = cells[far];
    out.push(cur);
    k = far + 1;
  }
  out[out.length - 1] = [to[0], to[1]];
  if (!walk[Math.floor(to[1] / CELL) * gw + Math.floor(to[0] / CELL)]) out[out.length - 1] = cells[cells.length - 1];
  return out;
}
