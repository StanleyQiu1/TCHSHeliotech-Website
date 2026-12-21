export const rng = seed => {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const CLOSE = 2;
const ENVELOPE = Number(process.env.CRZ_ENVELOPE) || 6;
const ROUND = 3;
const SHELL = 2;
const SHARE = { frame: 0.55, skin: 0.4 };

const NEIGHBORS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

function dilate(src, dims, steps) {
    const [nx, ny, nz] = dims;
    let cur = src;
    for (let s = 0; s < steps; s++) {
        const next = new Uint8Array(cur);
        for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
            const i = x + nx * (y + ny * z);
            if (!cur[i]) continue;
            for (const [dx, dy, dz] of NEIGHBORS) {
                const X = x + dx, Y = y + dy, Z = z + dz;
                if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
                next[X + nx * (Y + ny * Z)] = 1;
            }
        }
        cur = next;
    }
    return cur;
}

function erode(src, dims, steps) {
    const inv = new Uint8Array(src.length);
    for (let i = 0; i < src.length; i++) inv[i] = src[i] ? 0 : 1;
    const grown = dilate(inv, dims, steps);
    const out = new Uint8Array(src.length);
    for (let i = 0; i < src.length; i++) out[i] = grown[i] ? 0 : 1;
    return out;
}

function fillSolid(surface, dims, close) {
    const [nx, ny, nz] = dims;
    const closed = dilate(surface, dims, close);
    const outside = new Uint8Array(nx * ny * nz);
    const stack = [0];
    outside[0] = 1;
    while (stack.length) {
        const i = stack.pop();
        const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
        for (const [dx, dy, dz] of NEIGHBORS) {
            const X = x + dx, Y = y + dy, Z = z + dz;
            if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
            const j = X + nx * (Y + ny * Z);
            if (outside[j] || closed[j]) continue;
            outside[j] = 1;
            stack.push(j);
        }
    }
    const fat = new Uint8Array(nx * ny * nz);
    for (let i = 0; i < fat.length; i++) fat[i] = outside[i] ? 0 : 1;
    return erode(fat, dims, close);
}

function fill2d(mask, w, h) {
    const outside = new Uint8Array(w * h);
    const stack = [0];
    outside[0] = 1;
    while (stack.length) {
        const i = stack.pop();
        const x = i % w, y = Math.floor(i / w);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const X = x + dx, Y = y + dy;
            if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
            const j = X + w * Y;
            if (outside[j] || mask[j]) continue;
            outside[j] = 1;
            stack.push(j);
        }
    }
    return outside.map(v => (v ? 0 : 1));
}

function hullOf(envelope, dims, round) {
    const [nx, ny, nz] = dims;
    const side = new Uint8Array(nx * ny);
    const top = new Uint8Array(nx * nz);
    const front = new Uint8Array(nz * ny);
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        if (!envelope[x + nx * (y + ny * z)]) continue;
        side[x + nx * y] = 1;
        top[x + nx * z] = 1;
        front[z + nz * y] = 1;
    }
    const s = fill2d(side, nx, ny);
    const t = fill2d(top, nx, nz);
    const f = fill2d(front, nz, ny);
    const hull = new Uint8Array(nx * ny * nz);
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        if (s[x + nx * y] && t[x + nx * z] && f[z + nz * y]) hull[x + nx * (y + ny * z)] = 1;
    }
    return round ? dilate(erode(hull, dims, round), dims, round) : hull;
}

function depthOf(solid, dims) {
    const [nx, ny, nz] = dims;
    const depth = new Uint8Array(solid.length).fill(255);
    let frontier = [];
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const i = x + nx * (y + ny * z);
        if (!solid[i]) continue;
        for (const [dx, dy, dz] of NEIGHBORS) {
            const X = x + dx, Y = y + dy, Z = z + dz;
            if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz || !solid[X + nx * (Y + ny * Z)]) {
                depth[i] = 0;
                frontier.push(i);
                break;
            }
        }
    }
    let level = 0;
    while (frontier.length) {
        level++;
        const next = [];
        for (const i of frontier) {
            const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
            for (const [dx, dy, dz] of NEIGHBORS) {
                const X = x + dx, Y = y + dy, Z = z + dz;
                if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue;
                const j = X + nx * (Y + ny * Z);
                if (!solid[j] || depth[j] !== 255) continue;
                depth[j] = Math.min(254, level);
                next.push(j);
            }
        }
        frontier = next;
    }
    return depth;
}

export function even(xyz, n, reach) {
    const total = xyz.length / 3;
    if (n >= total) return Array.from({ length: total }, (_, k) => k);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < total * 3; k++) {
        lo[k % 3] = Math.min(lo[k % 3], xyz[k]);
        hi[k % 3] = Math.max(hi[k % 3], xyz[k]);
    }
    const pass = (r, stop) => {
        const g = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / r) + 1);
        if (g[0] * g[1] * g[2] > 4e6) return Array.from({ length: Math.min(stop, total) }, (_, k) => k);
        const head = new Int32Array(g[0] * g[1] * g[2]).fill(-1);
        const next = new Int32Array(total);
        const kept = [];
        const r2 = r * r;
        for (let k = 0; k < total && kept.length < stop; k++) {
            const x = xyz[k * 3], y = xyz[k * 3 + 1], z = xyz[k * 3 + 2];
            const cx = Math.floor((x - lo[0]) / r), cy = Math.floor((y - lo[1]) / r), cz = Math.floor((z - lo[2]) / r);
            let ok = true;
            for (let dz = -1; dz <= 1 && ok; dz++) for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) {
                const X = cx + dx, Y = cy + dy, Z = cz + dz;
                if (X < 0 || Y < 0 || Z < 0 || X >= g[0] || Y >= g[1] || Z >= g[2]) continue;
                for (let m = head[X + g[0] * (Y + g[1] * Z)]; m >= 0; m = next[m]) {
                    const ex = xyz[m * 3] - x, ey = xyz[m * 3 + 1] - y, ez = xyz[m * 3 + 2] - z;
                    if (ex * ex + ey * ey + ez * ez < r2) { ok = false; break; }
                }
            }
            if (!ok) continue;
            const c = cx + g[0] * (cy + g[1] * cz);
            next[k] = head[c];
            head[c] = k;
            kept.push(k);
        }
        return kept;
    };
    let low = 0, high = reach;
    for (let it = 0; it < 16; it++) {
        const mid = (low + high) / 2;
        if (pass(mid, Infinity).length >= n) low = mid; else high = mid;
    }
    return low > 0 ? pass(low, n) : Array.from({ length: n }, (_, k) => k);
}

export function spread(list, n, dims, random) {
    const order = Uint32Array.from(list);
    for (let k = order.length - 1; k > 0; k--) {
        const j = Math.floor(random() * (k + 1));
        [order[k], order[j]] = [order[j], order[k]];
    }
    if (n >= order.length) return order;
    const [nx, ny] = dims;
    const xyz = new Float32Array(order.length * 3);
    for (let k = 0; k < order.length; k++) {
        const i = order[k];
        xyz[k * 3] = i % nx;
        xyz[k * 3 + 1] = Math.floor(i / nx) % ny;
        xyz[k * 3 + 2] = Math.floor(i / (nx * ny));
    }
    return even(xyz, n, 16).map(k => order[k]);
}

export function buildSolid(tris, longCells) {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], tris[i + k]);
        hi[k] = Math.max(hi[k], tris[i + k]);
    }
    const span = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    const pitch = span / longCells;
    const pad = ENVELOPE + 3;
    const dims = lo.map((l, k) => Math.ceil((hi[k] - l) / pitch) + pad * 2 + 1);
    const [nx, ny, nz] = dims;
    const origin = lo.map(l => l - pad * pitch);
    const surface = new Uint8Array(nx * ny * nz);
    const mark = (x, y, z) => {
        const X = Math.floor((x - origin[0]) / pitch);
        const Y = Math.floor((y - origin[1]) / pitch);
        const Z = Math.floor((z - origin[2]) / pitch);
        surface[X + nx * (Y + ny * Z)] = 1;
    };
    for (let t = 0; t < tris.length; t += 9) {
        const ax = tris[t], ay = tris[t + 1], az = tris[t + 2];
        const ux = tris[t + 3] - ax, uy = tris[t + 4] - ay, uz = tris[t + 5] - az;
        const vx = tris[t + 6] - ax, vy = tris[t + 7] - ay, vz = tris[t + 8] - az;
        const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(vx - ux, vy - uy, vz - uz));
        const steps = Math.min(64, Math.max(1, Math.ceil(longest / (pitch * 0.6))));
        for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) {
            const a = i / steps, b = j / steps;
            mark(ax + ux * a + vx * b, ay + uy * a + vy * b, az + uz * a + vz * b);
        }
    }

    const detail = fillSolid(surface, dims, CLOSE);
    const envelope = fillSolid(surface, dims, ENVELOPE);
    const hull = hullOf(envelope, dims, ROUND);
    const hullDepth = depthOf(hull, dims);

    const frame = [];
    const skin = [];
    const core = [];
    for (let i = 0; i < hull.length; i++) {
        if (detail[i]) frame.push(i);
        else if (hull[i]) (hullDepth[i] < SHELL ? skin : core).push(i);
    }
    let maxDepth = 1;
    for (let i = 0; i < hullDepth.length; i++) if (hullDepth[i] !== 255 && hullDepth[i] > maxDepth) maxDepth = hullDepth[i];

    const sample = (count, random, share = SHARE) => {
        const out = [];
        const pick = (list, n, flat) => {
            const chosen = spread(list, n, dims, random);
            for (let k = 0; k < n; k++) {
                const i = chosen[k % chosen.length];
                const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny));
                out.push({
                    at: [origin[0] + (x + random()) * pitch, origin[1] + (y + random()) * pitch, origin[2] + (z + random()) * pitch],
                    depth: flat === undefined ? Math.min(1, hullDepth[i] / Math.min(maxDepth, 14)) : flat
                });
            }
        };
        const nFrame = Math.round(count * share.frame);
        const nSkin = Math.round(count * share.skin);
        pick(frame, nFrame, 0);
        pick(skin, nSkin, 0.08);
        pick(core, count - nFrame - nSkin);
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }
        return out;
    };

    return { dims, pitch, origin, filled: frame.length + skin.length + core.length, frame: frame.length, skin: skin.length, core: core.length, sample };
}

export const HEADER = 40;

export function pack(points) {
    const count = points.length;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const { at } of points) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], at[k]);
        hi[k] = Math.max(hi[k], at[k]);
    }
    const buffer = Buffer.alloc(HEADER + count * 7);
    buffer.write("CRZ1", 0, "ascii");
    buffer.writeUInt32LE(count, 4);
    for (let k = 0; k < 3; k++) {
        buffer.writeFloatLE(lo[k], 8 + k * 4);
        buffer.writeFloatLE(hi[k], 20 + k * 4);
    }
    const pos = HEADER;
    const dep = HEADER + count * 6;
    points.forEach(({ at, depth }, i) => {
        for (let k = 0; k < 3; k++) {
            const t = (at[k] - lo[k]) / (hi[k] - lo[k] || 1);
            buffer.writeUInt16LE(Math.round(t * 65535), pos + i * 6 + k * 2);
        }
        buffer.writeUInt8(Math.round(depth * 255), dep + i);
    });
    return { buffer, lo, hi };
}
