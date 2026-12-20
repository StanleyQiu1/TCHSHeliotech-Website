import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STAGES, CAP, envelopeOf, fitStage, pickStage, screenOf, seatsOf } from "../../js/cruizer-stage.js";
import { buildTimeline, stateAt, classicOf } from "../../js/cruizer-choreo.js";
import { decode } from "../../js/cruizer-points.js";
import { buildClassic } from "../../tools/classic-particles/model.mjs";
import { pack } from "../../tools/cruizer-particles/solid.mjs";

const VIEWPORTS = [
    { name: "phone", width: 390, height: 844 },
    { name: "small phone", width: 375, height: 667 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "laptop", width: 1440, height: 900 },
    { name: "desktop", width: 1920, height: 1080 }
];

const boxOf = vp => ({ x0: 20, x1: vp.width - 20, y0: vp.height * 0.3, y1: vp.height - 60 });
const model = name => readFileSync(fileURLToPath(new URL(`../../models/${name}`, import.meta.url)));
const toBuffer = file => file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);

test("every step is a real box: first tallest, second lower, third lowest, in both layouts", () => {
    for (const stage of Object.values(STAGES)) {
        const [a, b, c] = stage.steps;
        assert.ok(a.height > b.height + 0.8 && b.height > c.height + 0.8);
        assert.ok(a.depth > 1 && a.width > 1);
    }
});

test("wide layout puts the second step left and the third right of the first, without overlap", () => {
    const [a, b, c] = STAGES.wide.steps;
    assert.ok(b.x < a.x && c.x > a.x);
    assert.ok(a.x - a.width / 2 >= b.x + b.width / 2);
    assert.ok(c.x - c.width / 2 >= a.x + a.width / 2);
});

test("seats stand on the cap of each step", () => {
    for (const stage of Object.values(STAGES)) {
        seatsOf(stage).forEach((seat, i) => {
            assert.equal(seat[1], stage.steps[i].height + CAP);
            assert.equal(seat[0], stage.steps[i].x);
            assert.equal(seat[2], stage.steps[i].z);
        });
    }
});

test("the whole podium and the car's reach fit the box at every viewport and sit below the labels", () => {
    for (const vp of VIEWPORTS) {
        const box = boxOf(vp);
        const fit = pickStage(box, vp);
        for (const point of envelopeOf(fit.stage)) {
            const s = screenOf(fit, point);
            assert.ok(s.x >= box.x0 - 1 && s.x <= box.x1 + 1, `${vp.name} x ${s.x}`);
            assert.ok(s.y >= box.y0 - 1 && s.y <= box.y1 + 1, `${vp.name} y ${s.y}`);
        }
    }
});

test("phones get the compact layout and wide screens get the side by side podium", () => {
    const names = Object.fromEntries(VIEWPORTS.map(vp => [vp.name, pickStage(boxOf(vp), vp).name]));
    assert.equal(names.phone, "compact");
    assert.equal(names["small phone"], "compact");
    assert.equal(names.laptop, "wide");
    assert.equal(names.desktop, "wide");
});

test("the fit fills the width it has: there is no unused side margin beyond the gutter", () => {
    for (const vp of VIEWPORTS) {
        const box = boxOf(vp);
        const fit = fitStage(box, pickStage(box, vp).name, vp);
        const xs = envelopeOf(fit.stage).map(p => screenOf(fit, p).x);
        const used = Math.max(...xs) - Math.min(...xs);
        const heights = envelopeOf(fit.stage).map(p => screenOf(fit, p).y);
        const tall = Math.max(...heights) - Math.min(...heights);
        assert.ok(used >= (box.x1 - box.x0) * 0.97 || tall >= (box.y1 - box.y0) * 0.97, vp.name);
    }
});

test("the car becomes the Classic shape on the way to the second step and stays that shape", () => {
    const timeline = buildTimeline([1, 1, 2, 2]);
    const states = Array.from({ length: 201 }, (_, i) => stateAt(timeline, i / 200));
    for (const state of states) {
        assert.ok(state.classicA === 0 || state.classicA === 1);
        assert.ok(state.classicB === 0 || state.classicB === 1);
    }
    const travel = states.filter(s => s.stepA !== s.stepB);
    assert.ok(travel.length > 10);
    for (const state of travel) {
        assert.equal(state.classicA, classicOf(state.stepA));
        assert.equal(state.classicB, classicOf(state.stepB));
        assert.equal(state.classicA, 0);
        assert.equal(state.classicB, 1);
    }
    const first = states.filter(s => s.stepA === 0 && s.stepB === 0);
    assert.ok(first.every(s => s.classicA === 0 && s.classicB === 0));
    const second = states.filter(s => s.stepA === 1 && s.stepB === 1);
    assert.ok(second.every(s => s.classicA === 1 && s.classicB === 1));
});

test("the Classic points are reproducible and fill the same format as the Cruizer", () => {
    const a = buildClassic(3000);
    const b = buildClassic(3000);
    assert.deepEqual(a, b);
    const packed = pack(a).buffer;
    assert.equal(packed.subarray(0, 4).toString("ascii"), "CRZ1");
    assert.equal(packed.readUInt32LE(4), 3000);
    assert.equal(packed.length, 40 + 3000 * 7);
});

test("the shipped Classic file matches the Cruizer file point for point in count and size", () => {
    const cruizer = model("cruizer-points.bin");
    const classic = model("classic-points.bin");
    assert.equal(classic.readUInt32LE(4), cruizer.readUInt32LE(4));
    assert.equal(classic.length, cruizer.length);
    const size = k => classic.readFloatLE(20 + k * 4) - classic.readFloatLE(8 + k * 4);
    assert.ok(size(0) > 4.6 && size(0) < 5.5, "length " + size(0));
    assert.ok(size(1) > 1.5 && size(1) < 2, "height " + size(1));
    assert.ok(size(2) > 1.8 && size(2) < 2.4, "width " + size(2));
});

test("paired points are neighbours along the car, so the morph is a short slide and not a scramble", () => {
    const cloud = decode(toBuffer(model("cruizer-points.bin")), 30000, toBuffer(model("classic-points.bin")));
    assert.equal(cloud.count, 30000);
    assert.equal(cloud.position.length, 30000 * 3);
    assert.equal(cloud.target.length, 30000 * 4);
    const range = (array, stride) => {
        let lo = Infinity;
        let hi = -Infinity;
        for (let i = 0; i < array.length; i += stride) {
            lo = Math.min(lo, array[i]);
            hi = Math.max(hi, array[i]);
        }
        return [lo, hi];
    };
    const [a0, a1] = range(cloud.position.filter((_, i) => i % 3 === 0), 1);
    const classicX = cloud.target.filter((_, i) => i % 4 === 0);
    const [b0, b1] = range(classicX, 1);
    let drift = 0;
    for (let i = 0; i < cloud.count; i++) {
        const u = (cloud.position[i * 3] - a0) / (a1 - a0);
        const v = (cloud.target[i * 4] - b0) / (b1 - b0);
        drift += Math.abs(u - v);
    }
    assert.ok(drift / cloud.count < 0.08, "mean drift " + drift / cloud.count);
});

test("decoding twice gives identical clouds", () => {
    const one = decode(toBuffer(model("cruizer-points.bin")), 5000, toBuffer(model("classic-points.bin")));
    const two = decode(toBuffer(model("cruizer-points.bin")), 5000, toBuffer(model("classic-points.bin")));
    assert.deepEqual(one.position, two.position);
    assert.deepEqual(one.target, two.target);
    assert.deepEqual(one.seed, two.seed);
});
