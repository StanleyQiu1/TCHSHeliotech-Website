import test from "node:test";
import assert from "node:assert/strict";
import {
    BASE_YAW, CAR, HEADROOM, LABEL_GAP, LAG, LIFT, MAX_SCALE, NOISE_RATE, SCATTER,
    POSTER, buildTimeline, fitScene, labelAt, labelStyle, marksOf, numeralsAt, particleT, pickFit, podiumBox,
    poolSize, posterRect, presenceAt, project, sceneBox, sceneOf, stateAt, stepRects, toScreen
} from "../js/cruizer-choreo.js";

const PLACES = [1, 1, 2, 2];
const TL = buildTimeline(PLACES);
const MARKS = marksOf(TL);
const TURN = Math.PI * 2;
const VIEWPORTS = [
    { name: "390x844", width: 390, height: 844, label: 190, gutter: 20 },
    { name: "375x667", width: 375, height: 667, label: 186, gutter: 20 },
    { name: "768x1024", width: 768, height: 1024, label: 200, gutter: 31 },
    { name: "1440x900", width: 1440, height: 900, label: 190, gutter: 56 },
    { name: "1920x1080", width: 1920, height: 1080, label: 200, gutter: 56 }
];
const boxOf = vp => podiumBox({ width: vp.width, height: vp.height }, vp.label, vp.gutter, 20);

test("timeline is dwell, dwell, travel, dwell, dwell for two firsts then two seconds", () => {
    assert.deepEqual(TL.segments.map(s => s.type), ["dwell", "dwell", "travel", "dwell", "dwell"]);
    assert.deepEqual(TL.segments.filter(s => s.type === "dwell").map(s => s.spin), [true, false, true, false]);
    assert.deepEqual(TL.steps, [0, 0, 1, 1]);
});

test("segments are ordered, touch each other and stay inside 0..1", () => {
    let prev = TL.segments[0].start;
    assert.ok(prev > 0);
    for (const s of TL.segments) {
        assert.ok(Math.abs(s.start - prev) < 1e-12);
        assert.ok(s.end > s.start);
        prev = s.end;
    }
    assert.ok(prev < 1);
});

test("the car starts gold on the first step and ends silver on the second", () => {
    const first = stateAt(TL, 0);
    assert.deepEqual([first.stepA, first.stepB, first.w, first.silverA], [0, 0, 0, 0]);
    assert.equal(first.yaw, BASE_YAW);
    const last = stateAt(TL, 1);
    assert.deepEqual([last.stepA, last.stepB, last.w, last.silverA, last.silverB], [1, 1, 0, 1, 1]);
});

test("the first entry on a step makes exactly one full turn", () => {
    for (const mark of [MARKS.firstSpin, MARKS.secondSpin]) {
        const seg = TL.segments.find(s => s.type === "dwell" && s.start < mark && s.end > mark);
        assert.equal(stateAt(TL, seg.start).yaw, BASE_YAW);
        assert.ok(Math.abs(stateAt(TL, seg.end - 1e-9).yaw - BASE_YAW - TURN) < 1e-6);
        assert.ok(Math.abs(stateAt(TL, mark).yaw - BASE_YAW - Math.PI) < 1e-9);
        let prev = -Infinity;
        for (let i = 0; i <= 200; i++) {
            const yaw = stateAt(TL, seg.start + (seg.end - seg.start) * (i / 200) * 0.999999).yaw;
            assert.ok(yaw >= prev - 1e-12);
            prev = yaw;
        }
    }
});

test("a full turn ends facing the same way, so the handoff to the next state has no jump", () => {
    const turned = BASE_YAW + TURN;
    assert.ok(Math.abs(Math.cos(turned) - Math.cos(BASE_YAW)) < 1e-12);
    assert.ok(Math.abs(Math.sin(turned) - Math.sin(BASE_YAW)) < 1e-12);
});

test("a hold never turns anywhere along its length and the colour blend stays between gold and silver", () => {
    for (const seg of TL.segments.filter(x => x.type === "dwell" && !x.spin)) {
        for (let i = 0; i <= 100; i++) assert.equal(stateAt(TL, seg.start + (seg.end - seg.start) * (i / 100) * 0.999999).yaw, BASE_YAW);
    }
    const travel = TL.segments.find(x => x.type === "travel");
    for (let i = 0; i <= 50; i++) {
        const s = stateAt(TL, travel.start + (travel.end - travel.start) * (i / 50) * 0.999999);
        assert.ok(s.silverA === 0 && s.silverB === 1);
        const p = posterRect(pickFit(boxOf(VIEWPORTS[3])), s);
        assert.ok(p.silver >= 0 && p.silver <= 1);
    }
});

test("later entries on the same step do not turn", () => {
    for (const mark of [MARKS.firstHold, MARKS.lastHold]) {
        const s = stateAt(TL, mark);
        assert.equal(s.yaw, BASE_YAW);
        assert.equal(s.w, 0);
    }
    assert.equal(stateAt(TL, MARKS.firstHold).silverA, 0);
    assert.equal(stateAt(TL, MARKS.lastHold).silverA, 1);
});

test("the travel runs from the first step to the second, gold to silver", () => {
    const mid = stateAt(TL, MARKS.flight);
    assert.deepEqual([mid.stepA, mid.stepB, mid.silverA, mid.silverB], [0, 1, 0, 1]);
    assert.ok(Math.abs(mid.w - 0.5) < 1e-9);
    assert.equal(mid.yaw, BASE_YAW);
    const travel = TL.segments.find(s => s.type === "travel");
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
        const w = stateAt(TL, travel.start + (travel.end - travel.start) * (i / 100) * 0.999999).w;
        assert.ok(w >= prev);
        prev = w;
    }
});

test("every particle leaves at w 0 and lands at w 1, front of the car first", () => {
    for (let delay = 0; delay <= 1; delay += 0.1) {
        assert.equal(particleT(0, delay), 0);
        assert.equal(particleT(1, delay), 1);
    }
    assert.ok(particleT(0.5, 0) > particleT(0.5, 1));
    assert.ok(LAG > 0 && LAG <= 0.45);
    assert.ok(NOISE_RATE >= 3);
});

test("labels follow the data order and exactly one is fully shown at each mark", () => {
    const expected = { firstSpin: 0, firstHold: 1, landed: 2, secondSpin: 2, lastHold: 3 };
    for (const [mark, index] of Object.entries(expected)) {
        const at = labelAt(TL, MARKS[mark]);
        assert.ok(Math.abs(at - index) < 1e-6, `${mark} shows label ${at}`);
        PLACES.forEach((_, i) => assert.equal(labelStyle(at, i).on, i === index ? 1 : 0));
    }
    assert.equal(labelAt(TL, 0), 0);
    assert.equal(labelAt(TL, 1), 3);
});

test("label position never goes backwards and two labels are never readable at once", () => {
    let prev = -1;
    for (let i = 0; i <= 2000; i++) {
        const at = labelAt(TL, i / 2000);
        assert.ok(at >= prev - 1e-12);
        prev = at;
        const shown = PLACES.map((_, k) => labelStyle(at, k).on).filter(on => on > 0);
        assert.ok(shown.length <= 1);
    }
});

test("the label changes in the middle of the flight, not before the car leaves", () => {
    const travel = TL.segments.find(s => s.type === "travel");
    assert.equal(labelAt(TL, travel.start + (travel.end - travel.start) * 0.3), 1);
    assert.equal(labelAt(TL, travel.start + (travel.end - travel.start) * 0.7), 2);
});

test("scrubbing back reproduces the exact same state and labels", () => {
    const forward = [];
    for (let p = 0; p <= 1; p += 0.013) forward.push([p, JSON.stringify(stateAt(TL, p)), labelAt(TL, p)]);
    for (const [p, snap, label] of forward.reverse()) {
        assert.equal(JSON.stringify(stateAt(TL, p)), snap);
        assert.equal(labelAt(TL, p), label);
    }
});

test("out of range progress clamps", () => {
    assert.deepEqual(stateAt(TL, -3), stateAt(TL, 0));
    assert.deepEqual(stateAt(TL, 7), stateAt(TL, 1));
});

test("first place stands taller than second in both layouts", () => {
    for (const name of ["wide", "compact"]) {
        const { steps, seats } = sceneOf(name);
        assert.ok(steps[0].height > steps[1].height);
        assert.equal(seats[0][1], steps[0].height);
        assert.equal(seats[1][1], steps[1].height);
        assert.ok(steps[0].width >= CAR.length);
    }
});

test("the whole scene fits its box at every viewport", () => {
    for (const vp of VIEWPORTS) {
        const box = boxOf(vp);
        const fit = pickFit(box);
        const sb = sceneBox(fit);
        assert.ok(fit.scale > 20 && fit.scale <= MAX_SCALE, `${vp.name} scale ${fit.scale}`);
        assert.ok(sb.x0 >= box.x0 - 1e-6 && sb.x1 <= box.x1 + 1e-6, `${vp.name} x`);
        assert.ok(sb.y0 >= box.y0 - 1e-6 && sb.y1 <= box.y1 + 1e-6, `${vp.name} y`);
    }
});

test("phones get the stair layout and wide screens get side by side", () => {
    const names = Object.fromEntries(VIEWPORTS.map(vp => [vp.name, pickFit(boxOf(vp)).name]));
    assert.equal(names["390x844"], "compact");
    assert.equal(names["375x667"], "compact");
    assert.equal(names["1440x900"], "wide");
    assert.equal(names["1920x1080"], "wide");
});

test("steps and the car at rest, turning or in flight stay 24px or more below the labels", () => {
    const radius = Math.hypot(CAR.length, CAR.width) / 2;
    for (const vp of VIEWPORTS) {
        const box = boxOf(vp);
        const fit = pickFit(box);
        const limit = vp.label + LABEL_GAP;
        for (const rect of stepRects(fit)) assert.ok(rect.top.y >= limit, `${vp.name} step`);
        const [a, b] = fit.scene.seats;
        for (const seat of [a, b]) {
            const top = toScreen(fit, seat[0], seat[1] + CAR.height, seat[2] - radius).y;
            assert.ok(top >= limit, `${vp.name} turning car top ${top}`);
        }
        for (let t = 0; t <= 1; t += 0.05) {
            const arc = Math.sin(Math.PI * t);
            const y = a[1] + (b[1] - a[1]) * t + CAR.height + arc * (LIFT * 1.4 + SCATTER);
            const z = a[2] + (b[2] - a[2]) * t - CAR.width / 2 - arc * SCATTER;
            assert.ok(toScreen(fit, 0, y, z).y >= limit, `${vp.name} flight at ${t}`);
        }
    }
    assert.ok(HEADROOM >= LIFT * 1.4 + SCATTER);
});

test("step faces sit under their top faces and the car seat is on the top face", () => {
    for (const vp of VIEWPORTS) {
        const fit = pickFit(boxOf(vp));
        stepRects(fit).forEach((rect, i) => {
            assert.ok(Math.abs(rect.top.y + rect.top.height - rect.face.y) < 1e-6);
            assert.ok(rect.top.height > 0 && rect.face.height > 0);
            const seat = fit.scene.seats[i];
            const at = toScreen(fit, seat[0], seat[1], seat[2]);
            assert.ok(at.y > rect.top.y && at.y < rect.face.y);
            assert.ok(at.x > rect.top.x && at.x < rect.top.x + rect.top.width);
            assert.ok(rect.band > 12, `${vp.name} step ${i} number band ${rect.band}`);
        });
    }
});

test("in the stair layout the second step hides part of the first step face", () => {
    const fit = fitScene({ x0: 0, x1: 400, y0: 0, y1: 600 }, "compact");
    const [first, second] = stepRects(fit);
    assert.ok(first.band < first.face.height);
    assert.equal(second.band, second.face.height);
    assert.ok(Math.abs(first.face.y + first.band - second.top.y) < 1e-6);
});

test("a step number hides only while the car stands on a step in front of it", () => {
    const stair = fitScene({ x0: 0, x1: 400, y0: 0, y1: 600 }, "compact");
    const side = fitScene({ x0: 0, x1: 1300, y0: 0, y1: 600 }, "wide");
    assert.deepEqual(numeralsAt(stair, presenceAt(stateAt(TL, MARKS.firstHold))), [1, 1]);
    assert.deepEqual(numeralsAt(stair, presenceAt(stateAt(TL, MARKS.flight))), [0.5, 1]);
    assert.deepEqual(numeralsAt(stair, presenceAt(stateAt(TL, MARKS.lastHold))), [0, 1]);
    assert.deepEqual(numeralsAt(stair, [1, 1]), [0, 1]);
    for (const mark of Object.values(MARKS)) assert.deepEqual(numeralsAt(side, presenceAt(stateAt(TL, mark))), [1, 1]);
});

test("the poster car stands on the same seat as the particle car", () => {
    for (const vp of VIEWPORTS) {
        const fit = pickFit(boxOf(vp));
        for (const [mark, step, silver] of [[MARKS.firstHold, 0, 0], [MARKS.lastHold, 1, 1]]) {
            const rect = posterRect(fit, stateAt(TL, mark));
            const seat = fit.scene.seats[step];
            const at = toScreen(fit, seat[0], seat[1], seat[2]);
            assert.ok(Math.abs(rect.x + POSTER.seatX * rect.width - at.x) < 1e-6);
            assert.ok(Math.abs(rect.y + POSTER.seatY * rect.height - at.y) < 1e-6);
            assert.equal(rect.silver, silver);
            assert.equal(rect.alpha, 1);
            assert.ok(rect.y >= vp.label + LABEL_GAP, `${vp.name} poster top`);
            assert.ok(rect.x >= 0 && rect.x + rect.width <= vp.width, `${vp.name} poster sides`);
        }
        assert.ok(posterRect(fit, stateAt(TL, MARKS.flight)).alpha < 0.3);
    }
});

test("projection lifts height and drops depth", () => {
    assert.ok(project(1, 0) > 0.9 && project(1, 0) < 1);
    assert.ok(project(0, 1) < 0);
});

test("pool is lighter on phones and low memory devices", () => {
    assert.equal(poolSize(1440, 8), 90000);
    assert.equal(poolSize(390, 8), 25000);
    assert.equal(poolSize(1440, 2), 25000);
});
