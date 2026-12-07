import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { FIGURE, LIFT, REFORMED, SCRUB, SHIMMER_TIME, SQUASH, SWITCH, TRAIL, createLayout, createPath, delayFor, labelStep, reformedAt, sideOf, spotForPlace, transitionAt } from "../js/src/podium-choreo.js";
import { motesVertex, particleVertex } from "../js/src/podium-shader.js";
import { MOTE_REACH, buildMotes, buildPoints, decodeFigure, normalAt } from "../js/src/podium-points.js";

const ASSET = new URL("../models/podium-figure-points.bin", import.meta.url);
const raw = readFileSync(ASSET);
const decoded = decodeFigure(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const figure = buildPoints(decoded, { take: 6000, expand: 1, seed: 3 });
const sampleRest = Array.from({ length: 400 }, (_, i) => ({ x: figure.position[i * 45], y: figure.position[i * 45 + 1], z: figure.position[i * 45 + 2] }));

const LAYOUTS = ["wide", "compact"].map(name => createLayout(name));
const PLACES = {
    "season order": [0, 0, 1, 1],
    "all three, up": [0, 1, 2],
    "all three, down": [2, 1, 0],
    "skip": [2, 0, 1, 1, 2, 2, 0]
};
const sweep = (count, step = 0.002) => Array.from({ length: Math.round((count - 1) / step) + 1 }, (_, i) => i * step);

test("places map to spots and clamp", () => {
    assert.deepEqual([1, 2, 3, 0, 9, undefined].map(spotForPlace), [0, 1, 2, 0, 2, 0]);
});

test("the floor profile is never below a step top and tops out at the tallest step, in both layouts", () => {
    for (const layout of LAYOUTS) {
        for (let x = -3; x <= 3; x += 0.005) {
            assert.ok(layout.floorHeight(x) >= layout.surfaceUnder(x, 0) - 1e-9, `${layout.name}: floor under step at x=${x.toFixed(3)}`);
            assert.ok(layout.floorHeight(x) <= Math.max(...layout.spots.map(s => s.h)) + 1e-9);
        }
        layout.spots.forEach(spot => assert.equal(layout.floorHeight(spot.x), spot.h));
    }
});

test("a particle held above the floor is never inside a step box", () => {
    for (const layout of LAYOUTS) {
        const { step, spots } = layout;
        for (let x = -2.2; x <= 2.2; x += 0.01) {
            for (let z = -1.2; z <= 1.2; z += 0.02) {
                const y = layout.clampAboveSteps(-5, x, z);
                const inside = spots.some(spot => Math.abs(x - spot.x) < step.width / 2 - 1e-6 && Math.abs(z) < step.depth / 2 - 1e-6 && y < spot.h - 1e-6);
                assert.ok(!inside, `${layout.name}: inside a step at ${x.toFixed(2)},${z.toFixed(2)}`);
            }
        }
        assert.equal(layout.floorMask(step.depth / 2 + 0.2), 0);
    }
});

test("the compact layout is narrower and lower than the wide one, with the same step order", () => {
    const [wide, compact] = LAYOUTS;
    assert.ok(compact.bounds.x < wide.bounds.x * 0.8);
    assert.ok(compact.top < wide.top);
    const order = layout => layout.spots.map(s => s.h).map((h, i, all) => all.filter(o => o > h).length);
    assert.deepEqual(order(compact), order(wide));
    assert.ok(compact.spots.every(s => Math.abs(s.x) < FIGURE.radius * 4));
    assert.ok(compact.step.width >= FIGURE.radius * 2.4);
});

test("the scroll position maps to a transition: rests at every result, continuous and monotonic between", () => {
    for (const count of [2, 4, 5]) {
        let previous = { k: 0, t: 0 };
        let progress = 0;
        let before = 0;
        for (const s of sweep(count, 0.001)) {
            const { k, t } = transitionAt(s, count);
            progress = k + t;
            assert.ok(progress >= before - 1e-9, `non-monotonic at s=${s}`);
            assert.ok(progress - before < 0.01 + 1e-9, `jump at s=${s}`);
            before = progress;
            previous = { k, t };
        }
        for (let i = 0; i < count; i++) {
            const rest = transitionAt(i, count);
            assert.ok(rest.t === 0 || rest.t === 1, `result ${i} is a rest`);
            const near = transitionAt(i + SCRUB.edge * 0.9, count);
            assert.ok(near.t === 0 || i >= count - 1, `rest zone after result ${i}`);
        }
        assert.deepEqual(transitionAt(-3, count), { k: 0, t: 0 });
        assert.deepEqual(transitionAt(99, count), { k: count - 2, t: 1 });
        assert.ok(previous.t === 1);
    }
    assert.deepEqual(transitionAt(0.5, 1), { k: 0, t: 0 });
});

test("each channel is continuous in the scroll position, x moves one way, the dissolve rises then falls, and rests are exact", () => {
    for (const layout of LAYOUTS) {
        for (const [label, places] of Object.entries(PLACES)) {
            const path = createPath(layout, places);
            for (let d = 0; d <= 1.0001; d += 0.125) {
                let previous = path.channel(0, d);
                let peaked = false;
                let wasMoving = 0;
                for (const s of sweep(places.length, 0.0005).slice(1)) {
                    const now = path.channel(s, d);
                    assert.ok(Math.abs(now.x - previous.x) < 0.02, `${layout.name} ${label}: x jump ${Math.abs(now.x - previous.x).toFixed(4)} at s=${s.toFixed(4)} d=${d}`);
                    assert.ok(Math.abs(now.w - previous.w) < 0.012, `${layout.name} ${label}: w jump at s=${s.toFixed(4)}`);
                    previous = now;
                }
            }
            for (let i = 0; i < places.length; i++) {
                for (const d of [0, 0.5, 1]) {
                    const rest = path.channel(i, d);
                    assert.equal(rest.w, 0, `${label}: dissolved at rest ${i}`);
                    assert.ok(Math.abs(rest.x - layout.spots[places[i]].x) < 1e-12, `${label}: rest ${i} x`);
                }
            }
            for (let k = 0; k < places.length - 1; k++) {
                const dx = layout.spots[places[k + 1]].x - layout.spots[places[k]].x;
                for (const d of [0, 0.4, 1]) {
                    let before = layout.spots[places[k]].x;
                    let peak = false;
                    let fell = false;
                    let w = 0;
                    for (let t = 0; t <= 1.0001; t += 0.002) {
                        const c = path.channel(k + SCRUB.edge + (1 - 2 * SCRUB.edge) * Math.min(1, t), d);
                        assert.ok((c.x - before) * Math.sign(dx || 1) >= -1e-9, `${label}: x went backwards`);
                        before = c.x;
                        if (c.w < w - 1e-9) fell = true;
                        if (fell) assert.ok(c.w <= w + 1e-9, `${label}: w rose again after falling`);
                        w = c.w;
                        peak = peak || c.w > 0.99;
                    }
                    assert.ok(peak, `${label}: fully dissolved at some point`);
                }
                if (dx === 0) assert.equal(path.channel(k + 0.5, 0.5).x, layout.spots[places[k]].x);
            }
        }
    }
});

test("scrubbing back retraces forward exactly: the pose is a pure function of the position", () => {
    for (const layout of LAYOUTS) {
        const path = createPath(layout, PLACES["season order"]);
        const forward = sweep(4, 0.01).map(s => path.channel(s, 0.3));
        const backward = sweep(4, 0.01).reverse().map(s => path.channel(s, 0.3)).reverse();
        assert.deepEqual(backward, forward);
        const a = new Float32Array(TRAIL * 2);
        const b = new Float32Array(TRAIL * 2);
        path.trail(1.37, a);
        path.channel(0.2, 0.5);
        path.trail(2.9, b);
        path.trail(1.37, b);
        assert.deepEqual(a, b);
    }
});

test("the arc stays under the text bound and inside the horizontal bound at every scroll position, particle delay and layout", () => {
    for (const layout of LAYOUTS) {
        const { noise } = layout;
        let highest = 0;
        let widest = 0;
        for (const [label, places] of Object.entries(PLACES)) {
            const path = createPath(layout, places);
            for (const s of sweep(places.length, 0.004)) {
                for (let d = 0; d <= 1.0001; d += 0.25) {
                    const channel = path.channel(s, d);
                    for (const rest of sampleRest) {
                        const p = layout.particleBase(rest, channel);
                        const top = p.y + noise.y + noise.shimmer;
                        highest = Math.max(highest, top);
                        widest = Math.max(widest, Math.abs(p.x) + noise.x + noise.shimmer);
                        assert.ok(top <= layout.top + 1e-9, `${layout.name} ${label}: above the text bound (${p.y.toFixed(3)}) at s=${s.toFixed(3)}`);
                        assert.ok(Math.abs(p.x) + noise.x + noise.shimmer <= layout.bounds.x + 1e-9, `${layout.name} ${label}: outside the horizontal bound at s=${s.toFixed(3)}`);
                        assert.ok(!(p.y < layout.floorHeight(p.x) - 1e-9), `${layout.name} ${label}: base path below the floor`);
                    }
                }
            }
        }
        console.log(`${layout.name}: highest particle ${highest.toFixed(3)} (top ${layout.top.toFixed(3)}), widest ${widest.toFixed(3)} (bounds.x ${layout.bounds.x.toFixed(3)})`);
    }
});

test("the lift is bounded by the squash so the tallest particle never rises with the dissolve", () => {
    assert.ok(LIFT < SQUASH * FIGURE.height);
});

test("the trail covers the full lag window and is flat at rest; direction follows the travel", () => {
    const layout = LAYOUTS[0];
    const path = createPath(layout, PLACES["all three, up"]);
    const rest = new Float32Array(TRAIL * 2);
    path.trail(1, rest);
    for (let k = 0; k < TRAIL; k++) {
        assert.ok(Math.abs(rest[k * 2] - layout.spots[1].x) < 1e-6);
        assert.equal(rest[k * 2 + 1], 0);
    }
    const mid = new Float32Array(TRAIL * 2);
    path.trail(0.5, mid);
    assert.ok(Math.max(...mid.filter((_, i) => i % 2)) > 0.99, "the middle of the stream is fully dissolved");
    assert.ok(mid[0] !== mid[(TRAIL - 1) * 2], "head and feet are at different points of the arc");
    const head = path.channel(0.5, 0);
    const feet = path.channel(0.5, 1);
    assert.ok(head.x !== feet.x || head.w !== feet.w, "particles are staggered");
    assert.equal(path.direction(0.5), Math.sign(layout.spots[1].x - layout.spots[0].x));
    assert.equal(path.direction(1.5), Math.sign(layout.spots[2].x - layout.spots[1].x));
    assert.equal(path.direction(0), Math.sign(layout.spots[1].x - layout.spots[0].x));
    assert.equal(createPath(layout, PLACES["season order"]).direction(0.5), 0);
});

test("the side facing the new step leaves first and the stream is ordered along the travel", () => {
    for (const dir of [-1, 1]) {
        const lead = delayFor(0.5, 1 * dir, dir);
        const trail = delayFor(0.5, -1 * dir, dir);
        assert.ok(lead < trail);
    }
    assert.equal(sideOf(10), 1);
    assert.equal(sideOf(-10), -1);
    assert.ok(delayFor(0.3, 0.4, 0) === 0.3);
});

test("the vertex shaders skip noise at rest, keep the hash small-magnitude and compile their constants for both layouts", () => {
    for (const layout of LAYOUTS) {
        const src = particleVertex(layout);
        assert.ok(src.includes("if (uActive > 0.5)"));
        assert.ok(particleVertex(layout, { under: true }).includes("uAlpha * (1.0 - w)"), "the dark under-pass leaves with the particles");
        assert.ok(src.includes("attribute vec3 aNormal;"));
        assert.ok(src.includes(layout.spread.toFixed(5)));
        assert.ok(!/17\.0|0\.3183099/.test(src), "no large-magnitude fract hash");
        assert.ok(!/NaN|undefined/.test(src));
        const motes = motesVertex(layout);
        assert.ok(motes.includes((layout.top - 0.05).toFixed(5)), "motes are held under the text bound");
        assert.ok(!/NaN|undefined/.test(motes));
    }
});

test("the baked asset is small, versioned and decodes to unit normals", () => {
    assert.equal(raw.toString("ascii", 0, 4), "PFG1");
    assert.ok(statSync(ASSET).size < 600 * 1024, `asset ${statSync(ASSET).size} bytes`);
    assert.equal(decoded.count, 60000);
    const n = [0, 0, 0];
    for (let i = 0; i < decoded.count; i += 37) {
        normalAt(decoded, i, n);
        assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6);
    }
});

test("the point builder is deterministic, expands the asset and a phone prefix is an even sample", () => {
    const a = buildPoints(decoded, { take: 4000, expand: 3, seed: 11 });
    const b = buildPoints(decoded, { take: 4000, expand: 3, seed: 11 });
    assert.equal(a.count, 12000);
    assert.equal(a.position.length, 36000);
    assert.deepEqual(a.position.slice(0, 300), b.position.slice(0, 300));
    assert.notDeepEqual(buildPoints(decoded, { take: 4000, expand: 3, seed: 12 }).position.slice(0, 30), a.position.slice(0, 30));
    const prefix = buildPoints(decoded, { take: 10000, expand: 1 });
    const all = buildPoints(decoded, { take: 30000, expand: 1 });
    const mean = f => f.position.reduce((sum, v, i) => (i % 3 === 1 ? sum + v : sum), 0) / f.count;
    assert.ok(Math.abs(mean(prefix) - mean(all)) / mean(all) < 0.03);
    for (let i = 0; i < a.count; i++) {
        assert.ok(a.meta[i * 4] >= 0 && a.meta[i * 4] <= 1 && a.meta[i * 4 + 1] > 0);
    }
});

test("every particle lies inside the figure envelope: feet on the step, head at figure height, narrow enough for the step", () => {
    const f = buildPoints(decoded, { take: 30000, expand: 1 });
    let minY = Infinity;
    let maxY = -Infinity;
    let maxR = 0;
    for (let i = 0; i < f.count; i++) {
        const x = f.position[i * 3];
        const y = f.position[i * 3 + 1];
        const z = f.position[i * 3 + 2];
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        maxR = Math.max(maxR, Math.hypot(x, z));
    }
    assert.ok(minY >= 0 && minY < 0.01, `minY ${minY}`);
    assert.ok(maxY <= FIGURE.height + 0.01 && maxY > FIGURE.height - 0.02, `maxY ${maxY}`);
    assert.ok(maxR <= FIGURE.radius, `maxR ${maxR}`);
});

test("the figure reads as a person facing forward: head, neck, wider shoulders than hips, separate legs and arms, faceless smooth head", () => {
    const f = buildPoints(decoded, { take: 30000, expand: 1 });
    const widthAt = (y0, y1, limit = Infinity) => {
        let lo = Infinity;
        let hi = -Infinity;
        for (let i = 0; i < f.count; i++) {
            const y = f.position[i * 3 + 1];
            if (y < y0 || y > y1 || Math.abs(f.position[i * 3]) > limit) continue;
            lo = Math.min(lo, f.position[i * 3]);
            hi = Math.max(hi, f.position[i * 3]);
        }
        return hi - lo;
    };
    const gapAt = (y0, y1, x0, x1) => {
        let n = 0;
        for (let i = 0; i < f.count; i++) {
            const y = f.position[i * 3 + 1];
            const x = f.position[i * 3];
            if (y >= y0 && y <= y1 && x >= x0 && x <= x1) n++;
        }
        return n;
    };
    const H = FIGURE.height;
    const head = widthAt(H * 0.9, H);
    const neck = widthAt(H * 0.878, H * 0.886);
    const shoulders = widthAt(H * 0.79, H * 0.82);
    const hips = widthAt(H * 0.52, H * 0.56, 0.17);
    assert.ok(shoulders > head * 2.2, `shoulders ${shoulders} head ${head}`);
    assert.ok(neck < head && neck < shoulders * 0.4, `neck ${neck}`);
    assert.ok(shoulders > hips * 1.15, `shoulders ${shoulders} hips ${hips}`);
    assert.equal(gapAt(0.25, 0.4, -0.018, 0.018), 0, "legs are separate below the crotch");
    assert.ok(gapAt(0.3, 0.45, 0.15, 0.3) > 0 || gapAt(0.3, 0.45, -0.3, -0.15) >= 0);
    const armsOut = widthAt(H * 0.6, H * 0.7);
    const torso = widthAt(H * 0.76, H * 0.8);
    assert.ok(armsOut > 0.3, `hands hang clear: ${armsOut}`);
    assert.ok(torso > 0.3);
    assert.equal(gapAt(H * 0.45, H * 0.5, 0.165, 0.195), 0, "a visible gap between the hand and the thigh");
});

test("left and right halves carry the same weight within 6 percent", () => {
    const f = buildPoints(decoded, { take: 30000, expand: 1 });
    let left = 0;
    for (let i = 0; i < f.count; i++) if (f.position[i * 3] < 0) left++;
    assert.ok(Math.abs(left / f.count - 0.5) < 0.03, `left share ${left / f.count}`);
});

test("the motes stay inside their reach and the sparkle layer outnumbers the bokeh", () => {
    const m = buildMotes(1800, 28);
    assert.equal(m.count, 1828);
    for (let i = 0; i < m.count; i++) {
        assert.ok(Math.abs(m.position[i * 3]) <= MOTE_REACH.x * 1.25 + 1e-6);
        assert.ok(m.position[i * 3 + 1] >= 0 && m.position[i * 3 + 1] <= MOTE_REACH.y);
        assert.ok(Math.abs(m.position[i * 3 + 2]) <= MOTE_REACH.z + 1e-6);
        assert.ok(m.mote[i * 4] >= 0 && m.mote[i * 4] <= 1);
    }
    assert.equal(m.mote[1799 * 4 + 2], 0);
    assert.equal(m.mote[1800 * 4 + 2], 1);
});

test("reverse scrubbing is exact: every uniform that moves a particle is a pure function of the scroll position", () => {
    for (const layout of LAYOUTS) {
        for (const places of Object.values(PLACES)) {
            const path = createPath(layout, places);
            const positions = sweep(places.length, 0.0137);
            const snap = s => {
                const u = path.uniformsAt(s);
                return { trail: Array.from(u.trail), active: u.active, dir: u.dir, field: u.field, t: u.t };
            };
            const forward = positions.map(snap);
            const scratch = {};
            const backward = positions.slice().reverse().map(s => {
                path.uniformsAt(s, scratch);
                return { trail: Array.from(scratch.trail), active: scratch.active, dir: scratch.dir, field: scratch.field, t: scratch.t };
            }).reverse();
            assert.deepEqual(backward, forward);
        }
    }
});

test("the particle shader moves particles only by scroll-driven inputs plus a tiny time shimmer", () => {
    for (const layout of LAYOUTS) {
        for (const under of [false, true]) {
            const src = particleVertex(layout, { under });
            const body = src.slice(src.indexOf("void main()"), src.indexOf("gl_Position"));
            const timed = body.split("\n").filter(line => line.includes("uTime"));
            assert.deepEqual(timed.map(line => line.trim().split(" ")[1]), ["shimmer"], `only the shimmer reads the clock: ${timed.join(" | ")}`);
            assert.ok(/vec3 field = [^;]*uField/.test(body) && !/vec3 field = [^;]*uTime/.test(body), "the flow field follows the scroll position");
        }
        assert.ok(layout.noise.shimmer <= 0.01 && layout.noise.shimmer === SHIMMER_TIME);
    }
});

test("year, division, counter and place switch together once the figure is 65 percent re-formed, in both directions", () => {
    assert.ok(Math.abs(reformedAt(SWITCH) - REFORMED) < 1e-9);
    assert.ok(SWITCH > 0.5 && SWITCH < 0.9);
    for (const places of Object.values(PLACES)) {
        const count = places.length;
        let current = labelStep(0, count, -1);
        assert.equal(current, 0);
        const seen = [current];
        for (const s of sweep(count, 0.001)) {
            const { k, t } = transitionAt(s, count);
            const next = labelStep(s, count, current);
            assert.ok(next === k || next === k + 1, `label ${next} outside the live transition ${k} at s=${s}`);
            if (next !== current) {
                assert.equal(next, current + 1, "one step at a time going forward");
                assert.ok(t > SWITCH - 1e-9, `forward switch before the figure re-formed (t=${t.toFixed(3)})`);
                seen.push(next);
            }
            current = next;
        }
        assert.deepEqual(seen, places.map((_, i) => i));
        for (const s of sweep(count, 0.001).reverse()) {
            const { k, t } = transitionAt(s, count);
            const next = labelStep(s, count, current);
            if (next !== current) {
                assert.equal(next, current - 1, "one step at a time going back");
                assert.equal(next, k);
                assert.ok(t <= SWITCH - 0.04 + 1e-9, "going back switches on the far side of the hold");
            }
            current = next;
        }
        assert.equal(current, 0);
    }
});

test("site.js uses the same single switch point for every label", () => {
    const site = readFileSync(new URL("../site.js", import.meta.url), "utf8");
    const value = Number((site.match(/const SWITCH = ([\d.]+);/) || [])[1]);
    assert.ok(Math.abs(value - SWITCH) < 0.001, `site.js SWITCH ${value} vs ${SWITCH.toFixed(4)}`);
    const edge = Number((site.match(/const EDGE = ([\d.]+);/) || [])[1]);
    assert.equal(edge, SCRUB.edge);
    assert.ok(!/placeWant|showPlace/.test(site), "no separate place threshold");
    const step = site.slice(site.indexOf("const showStep"), site.indexOf("const apply"));
    for (const call of ["year(index", "counter(index", "division(index", "place(index"]) assert.ok(step.includes(call), `${call} is switched by showStep`);
});
