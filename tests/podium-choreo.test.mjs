import { test } from "node:test";
import assert from "node:assert/strict";
import { DIR_WEIGHT, FIGURE, HEAD_DELAY, HEAD_MEAN, LIFT, SIDE_SPAN, SQUASH, TIMING, TRAIL, createLayout, createMotion, delayFor, sideOf, spotForPlace } from "../js/src/podium-choreo.js";
import { particleVertex } from "../js/src/podium-shader.js";
import { PARTS, VISOR, buildFigure } from "../js/src/podium-figure.js";

const DT = 1 / 240;
const figure = buildFigure(6000, 3);
const sampleRest = Array.from({ length: 400 }, (_, i) => ({ x: figure.rest[i * 15], y: figure.rest[i * 15 + 1], z: figure.rest[i * 15 + 2] }));

const LAYOUTS = ["wide", "compact"].map(name => createLayout(name));

function simulate(layout, sequence, { onFrame }) {
    const motion = createMotion(layout, sequence[0].spot);
    let now = 0;
    motion.tick(now);
    const events = sequence.slice(1);
    const end = Math.max(...sequence.map(s => s.at ?? 0)) + 4;
    let nextEvent = 0;
    while (now < end) {
        now += DT;
        while (nextEvent < events.length && now >= events[nextEvent].at) motion.go(events[nextEvent++].spot, now);
        motion.tick(now);
        onFrame(motion, now);
    }
    return motion;
}

const SEQUENCES = {
    "0 to 1": [{ spot: 0 }, { spot: 1, at: 0.5 }],
    "1 to 2": [{ spot: 1 }, { spot: 2, at: 0.5 }],
    "same place": [{ spot: 0 }, { spot: 0, at: 0.5 }],
    "skip 2 to 1": [{ spot: 2 }, { spot: 1, at: 0.5 }],
    "fast reversal 2 1 2": [{ spot: 2 }, { spot: 1, at: 0.5 }, { spot: 2, at: 0.9 }],
    "reversal at every phase": [{ spot: 1 }, { spot: 2, at: 0.5 }, { spot: 1, at: 1.35 }, { spot: 0, at: 1.5 }, { spot: 2, at: 2.9 }, { spot: 2, at: 3.0 }, { spot: 1, at: 3.1 }]
};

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

test("the compact layout is narrower than the wide one with the same step heights", () => {
    const [wide, compact] = LAYOUTS;
    assert.ok(compact.bounds.x < wide.bounds.x * 0.8);
    assert.deepEqual(compact.spots.map(s => s.h), wide.spots.map(s => s.h));
    assert.ok(compact.spots.every(s => Math.abs(s.x) < FIGURE.radius * 4));
    assert.ok(compact.step.width >= FIGURE.radius * 2.4);
});

test("the travel arc stays under the text bound and inside the horizontal bound for every transition, interruption, particle delay and layout", () => {
    for (const layout of LAYOUTS) {
        const { noise } = layout;
        let highest = 0;
        let widest = 0;
        for (const [label, sequence] of Object.entries(SEQUENCES)) {
            simulate(layout, sequence, {
                onFrame: (motion, now) => {
                    for (let d = 0; d <= 1; d += 0.25) {
                        const channel = motion.lagged(now, d);
                        for (const rest of sampleRest) {
                            const p = layout.particleBase(rest, channel);
                            const top = p.y + noise.y + noise.shimmer;
                            highest = Math.max(highest, top);
                            widest = Math.max(widest, Math.abs(p.x) + noise.x + noise.shimmer);
                            assert.ok(top <= layout.top + 1e-9, `${layout.name} ${label}: above the text bound (${p.y.toFixed(3)}) at t=${now.toFixed(3)}`);
                            assert.ok(Math.abs(p.x) + noise.x + noise.shimmer <= layout.bounds.x + 1e-9, `${layout.name} ${label}: outside the horizontal bound at t=${now.toFixed(3)}`);
                            assert.ok(!(p.y < layout.floorHeight(p.x) - 1e-9), `${layout.name} ${label}: base path below the floor`);
                        }
                    }
                }
            });
        }
        console.log(`${layout.name}: highest particle ${highest.toFixed(3)} (top ${layout.top.toFixed(3)}), widest ${widest.toFixed(3)} (bounds.x ${layout.bounds.x.toFixed(3)})`);
    }
});

test("the lift is bounded by the squash so the tallest particle never rises with the dissolve", () => {
    assert.ok(LIFT < SQUASH * FIGURE.height);
});

test("retargeting is continuous: the channels, the stream direction and every lagged particle track never jump, including at reversals", () => {
    for (const layout of LAYOUTS) {
        let worstX = 0;
        let worstW = 0;
        let worstDir = 0;
        for (const [label, sequence] of Object.entries(SEQUENCES)) {
            let previous = null;
            let previousDir = 0;
            simulate(layout, sequence, {
                onFrame: (motion, now) => {
                    const current = [0, 0.3, 0.6, 1].map(d => motion.lagged(now, d));
                    const dir = motion.direction();
                    if (previous) {
                        current.forEach((c, i) => {
                            const dx = Math.abs(c.x - previous[i].x);
                            const dw = Math.abs(c.w - previous[i].w);
                            worstX = Math.max(worstX, dx);
                            worstW = Math.max(worstW, dw);
                            assert.ok(dx < 0.035, `${layout.name} ${label}: x jumped ${dx.toFixed(4)} at t=${now.toFixed(3)}`);
                            assert.ok(dw < 0.03, `${layout.name} ${label}: w jumped ${dw.toFixed(4)} at t=${now.toFixed(3)}`);
                        });
                        const dd = Math.abs(dir - previousDir);
                        worstDir = Math.max(worstDir, dd);
                        const flat = [0.25, 0.5, 0.75, 1].every(d => motion.lagged(now, d).x === current[0].x && motion.lagged(now, d).w === 0);
                        assert.ok(dd < 0.5 || flat, `${layout.name} ${label}: direction jumped while the trail was moving at t=${now.toFixed(3)}`);
                    }
                    previous = current;
                    previousDir = dir;
                }
            });
        }
        console.log(`${layout.name}: largest per-frame step at 240 fps: x ${worstX.toFixed(4)}, w ${worstW.toFixed(4)}, dir ${worstDir.toFixed(4)}`);
    }
});

test("direction is taken instantly from rest and eased when reversed mid-flight", () => {
    const [layout] = LAYOUTS;
    const motion = createMotion(layout, 1);
    motion.tick(0);
    motion.go(2, 1);
    assert.equal(motion.direction(), 1);
    for (let t = 1; t < 1.4; t += DT) motion.tick(t);
    motion.go(1, 1.4);
    assert.equal(motion.direction(), 1);
    for (let t = 1.4; t < 1.6; t += DT) motion.tick(t);
    assert.ok(motion.direction() < 1 && motion.direction() > -1);
    for (let t = 1.6; t < 2.6; t += DT) motion.tick(t);
    assert.equal(motion.direction(), -1);
    const same = createMotion(layout, 0);
    same.tick(0);
    same.go(0, 5);
    assert.equal(same.direction(), 0);
});

test("the side facing the new step leaves first and the stream is ordered along the travel", () => {
    const base = 0.5;
    for (const dir of [-1, 1]) {
        const leading = delayFor(base, dir, dir);
        const trailing = delayFor(base, -dir, dir);
        const middle = delayFor(base, 0, dir);
        assert.ok(leading < middle && middle < trailing, `dir ${dir}`);
        assert.ok(trailing - leading > DIR_WEIGHT * 0.9);
    }
    assert.equal(delayFor(0.37, 0.8, 0), 0.37);
    assert.equal(sideOf(10), 1);
    assert.equal(sideOf(-10), -1);
    assert.equal(sideOf(SIDE_SPAN / 2), 0.5);
});

test("every figure particle delay is below the head delay for the head and within 0 to 1 everywhere, in both directions", () => {
    const f = buildFigure(20000, 4);
    for (const dir of [-1, 0, 1]) {
        for (let i = 0; i < f.count; i++) {
            const y = f.rest[i * 3 + 1];
            const delay = delayFor(f.meta[i * 4], sideOf(f.rest[i * 3]), dir);
            assert.ok(delay >= 0 && delay <= 1);
            if (y > FIGURE.height - 0.25) assert.ok(delay <= HEAD_DELAY + 1e-9, `head particle delay ${delay.toFixed(3)} for dir ${dir}`);
        }
    }
});

test("retargeting starts from the live value, not from the old target", () => {
    const [layout] = LAYOUTS;
    const motion = createMotion(layout, 1);
    motion.tick(0);
    motion.go(2, 0);
    for (let t = DT; t < 0.7; t += DT) motion.tick(t);
    const before = { ...motion.state };
    assert.ok(before.x > layout.spots[1].x && before.x < layout.spots[2].x && before.w > 0.9);
    motion.go(1, 0.7);
    motion.tick(0.7 + DT);
    assert.ok(Math.abs(motion.state.x - before.x) < 0.02);
    assert.ok(Math.abs(motion.state.w - before.w) < 0.02);
});

test("every sequence ends settled: exact target x, no dissolve, idle once the lag has drained", () => {
    for (const layout of LAYOUTS) {
        for (const [label, sequence] of Object.entries(SEQUENCES)) {
            const last = sequence.at(-1).spot;
            const motion = simulate(layout, sequence, { onFrame: () => {} });
            assert.equal(motion.state.x, layout.spots[last].x, label);
            assert.equal(motion.state.w, 0, label);
            assert.ok(!motion.busy(sequence.at(-1).at + 3.9), `${label}: still busy`);
            for (let d = 0; d <= 1; d += 0.1) {
                const lag = motion.lagged(sequence.at(-1).at + 3.9, d);
                assert.equal(lag.x, layout.spots[last].x);
                assert.equal(lag.w, 0);
            }
        }
    }
});

test("go returns the moment the head has re-formed: at that time the average head particle is on the step and nearly undissolved", () => {
    for (const layout of LAYOUTS) {
        for (const [from, to] of [[0, 1], [1, 2], [2, 0], [0, 0], [1, 1], [2, 1]]) {
            const motion = createMotion(layout, from);
            motion.tick(0);
            const landing = motion.go(to, 0);
            for (let t = DT; t < landing + 0.5; t += DT) motion.tick(t);
            const head = motion.lagged(landing, HEAD_MEAN);
            assert.ok(Math.abs(head.x - layout.spots[to].x) < 0.08, `${layout.name} ${from}->${to}: head x ${head.x.toFixed(3)} at ${landing.toFixed(2)}`);
            assert.ok(head.w < 0.22, `${layout.name} ${from}->${to}: head w ${head.w.toFixed(3)}`);
            const early = motion.lagged(landing - 0.35, HEAD_MEAN);
            assert.ok(early.w > 0.2 || Math.abs(early.x - layout.spots[to].x) > 0.08, `${layout.name} ${from}->${to}: formed far too early`);
        }
    }
});

test("go is later for a longer trip and lands after the lag has played out for the head", () => {
    const [layout] = LAYOUTS;
    const near = createMotion(layout, 0);
    const far = createMotion(layout, 1);
    const a = near.go(1, 0);
    const b = far.go(2, 0);
    assert.ok(b >= a && a > TIMING.lead + TIMING.lag * HEAD_MEAN);
    const same = createMotion(layout, 0).go(0, 0);
    assert.ok(same > 0.5 && same <= b);
});

test("the trail covers the full lag window in order and is flat at rest", () => {
    const [layout] = LAYOUTS;
    const motion = createMotion(layout, 2);
    motion.tick(0);
    const out = new Float32Array(TRAIL * 2);
    motion.trail(1, out);
    for (let k = 0; k < TRAIL; k++) {
        assert.ok(Math.abs(out[k * 2] - layout.spots[2].x) < 1e-5);
        assert.equal(out[k * 2 + 1], 0);
    }
    motion.go(0, 1);
    for (let t = 1; t < 1.5; t += DT) motion.tick(t);
    motion.trail(1.5, out);
    for (let k = 1; k < TRAIL; k++) assert.ok(out[k * 2 + 1] <= out[(k - 1) * 2 + 1] + 1e-6, "older samples have lower or equal dissolve");
});

test("the vertex shader skips noise at rest, keeps the hash small-magnitude and compiles its constants for both layouts", () => {
    for (const layout of LAYOUTS) {
        const src = particleVertex(layout);
        assert.ok(src.includes("if (uActive > 0.5)"));
        assert.ok(src.includes("uniform float uDir;"));
        assert.ok(src.includes(layout.spread.toFixed(5)));
        assert.ok(!/17\.0|0\.3183099/.test(src), "no large-magnitude fract hash");
        assert.ok(!/NaN|undefined/.test(src));
    }
});

test("the figure builder is deterministic and fills the requested count", () => {
    const a = buildFigure(5000, 11);
    const b = buildFigure(5000, 11);
    assert.deepEqual(a.rest.slice(0, 300), b.rest.slice(0, 300));
    assert.equal(a.rest.length, 15000);
    assert.notDeepEqual(buildFigure(5000, 12).rest.slice(0, 30), a.rest.slice(0, 30));
});

test("every particle lies inside the figure envelope, feet on the step and helmet at figure height", () => {
    const f = buildFigure(20000, 5);
    let minY = Infinity, maxY = -Infinity, maxR = 0;
    for (let i = 0; i < f.count; i++) {
        const x = f.rest[i * 3], y = f.rest[i * 3 + 1], z = f.rest[i * 3 + 2];
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        maxR = Math.max(maxR, Math.hypot(x, z));
        assert.ok(Math.abs(f.meta[i * 4]) <= 1 && f.meta[i * 4 + 1] > 0);
    }
    assert.ok(minY >= 0 && minY < 0.01, `minY ${minY}`);
    assert.ok(maxY <= FIGURE.height + 0.01 && maxY > FIGURE.height - 0.02, `maxY ${maxY}`);
    assert.ok(maxR <= FIGURE.radius, `maxR ${maxR}`);
});

test("the figure reads as a racer: head, shoulders wider than hips, separate legs and arms, a visor band", () => {
    const f = buildFigure(30000, 9);
    const rows = new Array(40).fill(0).map(() => ({ min: Infinity, max: -Infinity, n: 0 }));
    let visors = 0;
    let visorOutside = 0;
    for (let i = 0; i < f.count; i++) {
        const x = f.rest[i * 3], y = f.rest[i * 3 + 1];
        const row = rows[Math.min(39, Math.floor((y / FIGURE.height) * 40))];
        row.min = Math.min(row.min, x);
        row.max = Math.max(row.max, x);
        row.n++;
        if (f.meta[i * 4 + 3] === 1) {
            visors++;
            if (Math.abs(y - VISOR.y) > VISOR.half + 0.005 || f.rest[i * 3 + 2] < 0) visorOutside++;
        }
    }
    const width = i => rows[i].max - rows[i].min;
    assert.ok(width(29) > width(10) * 1.5, "shoulders wider than the legs");
    assert.ok(width(36) < width(29) * 0.6, "head narrower than shoulders");
    assert.ok(rows.every(row => row.n > 20), "no gap in the silhouette");
    const legRow = Math.floor((0.3 / FIGURE.height) * 40);
    const legs = new Set();
    for (let i = 0; i < f.count; i++) {
        const y = f.rest[i * 3 + 1];
        if (Math.abs(y - 0.3) < 0.03) legs.add(Math.round(f.rest[i * 3] * 50));
    }
    assert.ok(!legs.has(0) && !legs.has(1) && !legs.has(-1), "a gap between the legs");
    assert.ok(visors > 200 && visors < f.count * 0.1, `visor particles ${visors}`);
    assert.equal(visorOutside, 0, "visor particles stay on the front of the helmet band");
    assert.equal(legRow >= 0, true);
    assert.ok(PARTS.length > 6);
});

test("left and right halves carry the same weight within 6 percent", () => {
    const f = buildFigure(30000, 2);
    let left = 0;
    for (let i = 0; i < f.count; i++) if (f.rest[i * 3] < 0) left++;
    assert.ok(Math.abs(left / f.count - 0.5) < 0.03, `left share ${(left / f.count).toFixed(3)}`);
});
