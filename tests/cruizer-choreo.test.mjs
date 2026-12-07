import test from "node:test";
import assert from "node:assert/strict";
import {
    LAG, NOISE_RATE, POSES, WINDOW, WORST, bandOf, blendBoxes, fitBox, focusFromE, particleT, poolSize,
    segmentAt, silverAmount, stateAt, windowed
} from "../js/cruizer-choreo.js";

const PLACES = [1, 1, 2, 2];
const rowE = (focus, i) => Math.min(1, Math.max(0, 1.3 - Math.abs(focus - i) * 2.2));
const esAt = focus => PLACES.map((_, i) => rowE(focus, i));

test("focus recovered from row openness matches the row index at rest", () => {
    for (let i = 0; i < 4; i++) assert.equal(focusFromE(esAt(i)), i);
});

test("focus is monotonic as the scroll moves down", () => {
    let prev = -1;
    for (let f = 0; f <= 3; f += 0.01) {
        const next = focusFromE(esAt(f));
        assert.ok(next >= prev - 1e-9, `focus dropped at ${f}`);
        prev = next;
    }
});

test("segment covers every row and clamps outside the range", () => {
    assert.deepEqual(segmentAt(0, 4), { a: 0, b: 1, t: 0 });
    assert.deepEqual(segmentAt(3, 4), { a: 2, b: 3, t: 1 });
    assert.deepEqual(segmentAt(-5, 4), { a: 0, b: 1, t: 0 });
    assert.deepEqual(segmentAt(9, 4), { a: 2, b: 3, t: 1 });
    assert.deepEqual(segmentAt(1.25, 4), { a: 1, b: 2, t: 0.25 });
    assert.deepEqual(segmentAt(0, 1), { a: 0, b: 0, t: 0 });
});

test("the morph only runs inside the middle window of a segment", () => {
    assert.equal(windowed(0), 0);
    assert.equal(windowed(0.5 - WINDOW / 2), 0);
    assert.equal(windowed(0.5 + WINDOW / 2), 1);
    assert.equal(windowed(1), 1);
    assert.ok(windowed(0.5) > 0.49 && windowed(0.5) < 0.51);
});

test("the stream is tighter than the old full-gap stream", () => {
    assert.ok(WINDOW < 1 && WINDOW >= 0.5);
    assert.ok(NOISE_RATE >= 3);
});

test("per-particle progress stays in 0..1 and every particle lands", () => {
    for (let delay = 0; delay <= 1; delay += 0.1) {
        assert.equal(particleT(0, delay), 0);
        assert.equal(particleT(1, delay), 1);
        for (let w = 0; w <= 1; w += 0.05) {
            const p = particleT(w, delay);
            assert.ok(p >= 0 && p <= 1);
        }
    }
    assert.ok(particleT(0.5, 0) > particleT(0.5, 1));
    assert.ok(LAG > 0);
});

test("first rows are gold, second place rows are silver at rest", () => {
    assert.equal(silverAmount(stateAt(0, PLACES), 0.5), 0);
    assert.equal(silverAmount(stateAt(1, PLACES), 0.5), 0);
    assert.equal(silverAmount(stateAt(2, PLACES), 0.5), 1);
    assert.equal(silverAmount(stateAt(3, PLACES), 0.5), 1);
});

test("gold to silver streams across the car, front particles first", () => {
    const state = stateAt(1.5, PLACES);
    const early = silverAmount(state, 0);
    const late = silverAmount(state, 1);
    assert.ok(early > late);
    assert.ok(early > 0 && late < 1);
});

test("same place rows keep their colour through the morph", () => {
    for (let f = 0; f <= 1; f += 0.05) {
        for (const d of [0, 0.5, 1]) assert.equal(silverAmount(stateAt(f, PLACES), d), 0);
    }
});

test("scrubbing back reproduces the exact same state", () => {
    const forward = [];
    for (let f = 0; f <= 3; f += 0.07) forward.push([f, JSON.stringify(stateAt(f, PLACES))]);
    for (const [f, snap] of forward.reverse()) assert.equal(JSON.stringify(stateAt(f, PLACES)), snap);
});

test("each row has its own pose and the pose lands at rest", () => {
    assert.equal(new Set(POSES.map(p => p.yaw)).size, POSES.length);
    for (let i = 0; i < 4; i++) {
        const s = stateAt(i, PLACES);
        const yaw = i === 3 ? s.yawB : s.yawA;
        assert.equal(yaw, POSES[i].yaw);
    }
});

test("fitBox keeps the car inside its box for any aspect", () => {
    for (const box of [
        { x0: 20, x1: 900, y0: 100, y1: 260 },
        { x0: 20, x1: 300, y0: 100, y1: 330 },
        { x0: 0, x1: 1000, y0: 0, y1: 40 }
    ]) {
        for (const align of [0, 0.5, 1]) {
            const { scale, cx, cy } = fitBox(box, align);
            const w = WORST.w * scale;
            const h = WORST.h * scale;
            assert.ok(cx - w / 2 >= box.x0 - 1e-6 && cx + w / 2 <= box.x1 + 1e-6);
            assert.ok(cy - h / 2 >= box.y0 - 1e-6 && cy + h / 2 <= box.y1 + 1e-6);
        }
    }
});

test("band is the larger free strip beside the text and clear of the tile", () => {
    const row = { left: 0, top: 100, bottom: 540 };
    const text = { top: 290, bottom: 350 };
    const band = bandOf(row, text, 1200);
    assert.ok(band.x1 <= 1200);
    assert.ok(band.y1 <= text.top || band.y0 >= text.bottom);
    const low = bandOf(row, { top: 150, bottom: 210 }, 1200);
    assert.ok(low.y0 >= 210);
});

test("blended boxes weight by openness and ignore closed rows", () => {
    const a = { x0: 0, x1: 100, y0: 0, y1: 10 };
    const b = { x0: 0, x1: 200, y0: 100, y1: 110 };
    assert.deepEqual(blendBoxes([a, b], [1, 0]), a);
    assert.equal(blendBoxes([a, b], [0, 0]), null);
    assert.deepEqual(blendBoxes([a, b], [1, 1]), { x0: 0, x1: 150, y0: 50, y1: 60 });
});

test("pool is lighter on phones and low memory devices", () => {
    assert.equal(poolSize(1440, 8), 90000);
    assert.equal(poolSize(390, 8), 25000);
    assert.equal(poolSize(1440, 2), 25000);
});

test("band stays above the text when the two strips are nearly equal", () => {
    const row = { left: 0, top: 100, bottom: 540 };
    for (const shift of [-12, 0, 12, 30]) {
        const text = { top: 290 + shift, bottom: 350 + shift };
        const band = bandOf(row, text, 1200);
        assert.ok(band.y1 <= text.top);
    }
});
