/**
 * A piece of fabric: points joined by threads, moved by the wind, held by a few pins.
 * Units: 1 is the height of the figure that wears it; x to the right, y down, z towards the reader.
 */
export type Pin = { i: number; x: number; y: number; z: number };
export type Wind = (x: number, y: number, t: number) => [number, number, number];
export class Cloth {
  readonly nx: number;
  readonly ny: number;
  readonly p: Float32Array;
  readonly n: Float32Array;
  private q: Float32Array;
  private free: Float32Array;
  private link: Uint16Array;
  private len: Float32Array;
  private hard: Float32Array;
  private pins: Pin[];
  private wind: Wind;
  private weight: number;
  private left = 0;
  t = 0;
  constructor(
    nx: number,
    ny: number,
    w: number,
    h: number,
    start: (u: number, v: number) => [number, number, number],
    pins: Pin[],
    wind: Wind,
    weight = 1.1,
  ) {
    this.pins = pins;
    this.wind = wind;
    this.weight = weight;
    this.nx = nx;
    this.ny = ny;
    const count = nx * ny;
    this.p = new Float32Array(count * 3);
    this.n = new Float32Array(count * 3);
    this.free = new Float32Array(count).fill(1);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) this.p.set(start(i / (nx - 1), j / (ny - 1)), (j * nx + i) * 3);
    for (const k of pins) {
      this.free[k.i] = 0;
      this.p.set([k.x, k.y, k.z], k.i * 3);
    }
    this.q = this.p.slice();
    const a: number[] = [],
      d: number[] = [],
      s: number[] = [],
      dx = w / (nx - 1),
      dy = h / (ny - 1),
      join = (i: number, j: number, k: number, l: number, stiff: number) => {
        if (k < 0 || k >= nx || l >= ny) return;
        a.push(j * nx + i, l * nx + k);
        d.push(Math.hypot((k - i) * dx, (l - j) * dy));
        s.push(stiff);
      };
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        join(i, j, i + 1, j, 1);
        join(i, j, i, j + 1, 1);
        join(i, j, i + 1, j + 1, 0.55);
        join(i, j, i - 1, j + 1, 0.55);
        join(i, j, i + 2, j, 0.16);
        join(i, j, i, j + 2, 0.16);
      }
    this.link = Uint16Array.from(a);
    this.len = Float32Array.from(d);
    this.hard = Float32Array.from(s);
    this.normals();
  }
  /** Moves the fabric by the time gone by, in equal steps: the same whatever the speed of the screen. */
  run(dt: number) {
    this.left = Math.min(this.left + dt, 0.05);
    let moved = false;
    for (; this.left >= 1 / 60; this.left -= 1 / 60) {
      this.step(1 / 60);
      moved = true;
    }
    if (moved) this.normals();
  }
  step(dt: number) {
    const { p, q, n, free, link, len, hard } = this,
      count = this.nx * this.ny,
      d2 = dt * dt;
    this.t += dt;
    for (let i = 0; i < count; i++) {
      if (!free[i]) continue;
      const k = i * 3,
        [wx, wy, wz] = this.wind(p[k], p[k + 1], this.t),
        // The wind only pushes on what faces it.
        vx = (p[k] - q[k]) / dt,
        vy = (p[k + 1] - q[k + 1]) / dt,
        vz = (p[k + 2] - q[k + 2]) / dt,
        rx = wx - vx,
        ry = wy - vy,
        rz = wz - vz,
        f = (n[k] * rx + n[k + 1] * ry + n[k + 2] * rz) * 5.2,
        ax = n[k] * f + rx * 0.55,
        ay = n[k + 1] * f + ry * 0.55 + this.weight,
        az = n[k + 2] * f + rz * 0.55;
      for (let c = 0; c < 3; c++) {
        const now = p[k + c];
        p[k + c] = now + (now - q[k + c]) * 0.992 + (c === 0 ? ax : c === 1 ? ay : az) * d2;
        q[k + c] = now;
      }
    }
    for (const k of this.pins) p.set([k.x, k.y, k.z], k.i * 3);
    for (let turn = 0; turn < 7; turn++)
      for (let e = 0; e < len.length; e++) {
        const a = link[e * 2],
          b = link[e * 2 + 1],
          sum = free[a] + free[b];
        if (!sum) continue;
        const i = a * 3,
          j = b * 3,
          x = p[j] - p[i],
          y = p[j + 1] - p[i + 1],
          z = p[j + 2] - p[i + 2],
          l = Math.sqrt(x * x + y * y + z * z) || 1e-6,
          g = (((l - len[e]) / l) * hard[e]) / sum,
          ga = g * free[a],
          gb = g * free[b];
        p[i] += x * ga;
        p[i + 1] += y * ga;
        p[i + 2] += z * ga;
        p[j] -= x * gb;
        p[j + 1] -= y * gb;
        p[j + 2] -= z * gb;
      }
  }
  normals() {
    const { nx, ny, p, n } = this;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const l = (j * nx + Math.max(0, i - 1)) * 3,
          r = (j * nx + Math.min(nx - 1, i + 1)) * 3,
          u = (Math.max(0, j - 1) * nx + i) * 3,
          d = (Math.min(ny - 1, j + 1) * nx + i) * 3,
          ax = p[r] - p[l],
          ay = p[r + 1] - p[l + 1],
          az = p[r + 2] - p[l + 2],
          bx = p[d] - p[u],
          by = p[d + 1] - p[u + 1],
          bz = p[d + 2] - p[u + 2],
          x = ay * bz - az * by,
          y = az * bx - ax * bz,
          z = ax * by - ay * bx,
          m = Math.sqrt(x * x + y * y + z * z) || 1,
          k = (j * nx + i) * 3;
        n[k] = x / m;
        n[k + 1] = y / m;
        n[k + 2] = z / m;
      }
  }
}
/** Triangles of a grid of points. */
export function weave(nx: number, ny: number) {
  const out = new Uint16Array((nx - 1) * (ny - 1) * 6);
  let k = 0;
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      out.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k);
      k += 6;
    }
  return out;
}
