import test from "node:test";
import assert from "node:assert/strict";
import {
    BASE_YAW, CAR, CAR_STEPS, HEADROOM, LABEL_GAP, LAG, LIFT, MAX_SCALE, NOISE_RATE, POSTER, SCATTER,
    buildTimeline, fieldStyle, fitScene, heldOf, labelAt, labelStyle, marksOf, numeralsAt, particleT, pickFit, podiumBox,
    poolSize, posterRect, presenceAt, project, sceneBox, sceneOf, stateAt, stepRects, toScreen
} from "../../js/cruizer-choreo.js";

const PLACES = [1, 1, 2, 2];
const TL = buildTimeline(PLACES);
const MARKS = marksOf(TL);
const TURN = Math.PI * 2;
const VIEWPORTS = [
    { name: "390x844", width: 390, height: 844, label: 190, gutter: 20 },
    { name: "375x667", width: 375, height: 667, label: 186, gutter: 20 },
    { name: "768x1024", width: 768, height: 1024, label: 200, gutter: 31 },
    { name: "1440x900", width: 1440, height: 900, label: 190, gutter: 56 },
    { name: "1920x1080", width: 1920, height: 1080, label: 200, gutter: 56 },
    { name: "1280x600", width: 1280, height: 600, label: 180, gutter: 51 },
    { name: "812x375", width: 812, height: 375, label: 170, gutter: 32 }
];
const boxOf = vp => podiumBox({ width: vp.width, height: vp.height }, vp.label, vp.gutter, 20);
const sweep = (seg, n, fn) => {
    for (let i = 0; i <= n; i++) fn(seg.start + (seg.end - seg.start) * (i / n) * 0.999999, i / n);
};
const turns = TL.segments.filter(s => s.type === "turn");
const travel = TL.segments.find(s => s.type === "travel");
const holds = TL.segments.filter(s => s.type === "dwell");

test("timeline is spin, turn, hold, travel, turn, hold, turn, hold for two firsts then two seconds", () => {
    assert.deepEqual(TL.segments.map(s => s.type + (s.spin ? "*" : "")), ["dwell*", "turn", "dwell", "travel", "turn", "dwell", "turn", "dwell"]);
    assert.ok(holds.slice(1).every(s => !s.spin));
    assert.deepEqual(TL.steps, [0, 0, 1, 1]);
});

test("a step with a single result still gets its full turn", () => {
    const tl = buildTimeline([1, 2]);
    assert.deepEqual(tl.segments.map(s => s.type + (s.spin ? "*" : "")), ["dwell*", "travel", "turn", "dwell"]);
    const seg = tl.segments[0];
    assert.equal(stateAt(tl, seg.start).yaw, BASE_YAW);
    assert.ok(Math.abs(stateAt(tl, seg.end - 1e-9).yaw - BASE_YAW - TURN) < 1e-6);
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

test("the car never stands on the third step", () => {
    for (let i = 0; i <= 1000; i++) {
        const s = stateAt(TL, i / 1000);
        assert.ok(s.stepA < CAR_STEPS && s.stepB < CAR_STEPS);
    }
});

test("every result change is one full turn that only ever runs forwards", () => {
    assert.equal(turns.length, 3);
    const stepsOf = [0, 1, 1];
    turns.forEach((seg, k) => {
        assert.equal(stateAt(TL, seg.start).yaw, BASE_YAW);
        assert.ok(Math.abs(stateAt(TL, seg.end - 1e-9).yaw - BASE_YAW - TURN) < 1e-6);
        assert.ok(Math.abs(stateAt(TL, (seg.start + seg.end) / 2).yaw - BASE_YAW - Math.PI) < 1e-9);
        let prev = -Infinity;
        sweep(seg, 200, p => {
            const s = stateAt(TL, p);
            assert.ok(s.yaw >= prev - 1e-12);
            assert.deepEqual([s.stepA, s.stepB, s.w], [stepsOf[k], stepsOf[k], 0]);
            assert.equal(s.silverA, s.silverB);
            prev = s.yaw;
        });
    });
});

test("a full turn ends facing the same way, so the handoff to the next state has no jump", () => {
    const turned = BASE_YAW + TURN;
    assert.ok(Math.abs(Math.cos(turned) - Math.cos(BASE_YAW)) < 1e-12);
    assert.ok(Math.abs(Math.sin(turned) - Math.sin(BASE_YAW)) < 1e-12);
});

const swaps = TL.segments.filter(seg => seg.label);

test("the text changes exactly three times: in the first turn, in the flight to second, and in the last turn", () => {
    assert.deepEqual(swaps.map(seg => seg.type), ["turn", "travel", "turn"]);
    swaps.forEach((seg, from) => {
        assert.equal(labelAt(TL, seg.start), from);
        assert.equal(labelAt(TL, seg.end), from + 1);
        assert.ok(Math.abs(labelAt(TL, (seg.start + seg.end) / 2) - from - 0.5) < 1e-9);
        let moving = 0;
        let active = 0;
        sweep(seg, 400, p => {
            const at = labelAt(TL, p);
            const state = stateAt(TL, p);
            if (at > from + 1e-6 && at < from + 1 - 1e-6) {
                moving++;
                if (seg.type === "turn" ? state.yaw - BASE_YAW > 0.05 && state.yaw - BASE_YAW < TURN - 0.05 : state.w > 0.05 && state.w < 0.95) active++;
            }
        });
        assert.ok(moving > 150);
        assert.equal(active, moving);
    });
});

test("the first result opens with a full spin on the first step without moving the text", () => {
    const seg = holds[0];
    assert.equal(stateAt(TL, seg.start).yaw, BASE_YAW);
    assert.ok(Math.abs(stateAt(TL, seg.end - 1e-9).yaw - BASE_YAW - TURN) < 1e-6);
    sweep(seg, 100, p => {
        assert.equal(stateAt(TL, p).stepA, 0);
        assert.equal(labelAt(TL, p), 0);
    });
});

test("holds never turn and never move the text", () => {
    holds.slice(1).forEach((seg, k) => sweep(seg, 100, p => {
        const i = k + 1;
        assert.equal(stateAt(TL, p).yaw, BASE_YAW);
        assert.equal(stateAt(TL, p).w, 0);
        assert.equal(labelAt(TL, p), i);
    }));
});

test("the text, the colour and the car model all change together while the car travels to second", () => {
    const mid = stateAt(TL, MARKS.flight);
    assert.deepEqual([mid.stepA, mid.stepB, mid.silverA, mid.silverB, mid.classicA, mid.classicB], [0, 1, 0, 1, 0, 1]);
    assert.ok(Math.abs(mid.w - 0.5) < 1e-9);
    let prev = -1;
    sweep(travel, 100, p => {
        const s = stateAt(TL, p);
        assert.ok(s.w >= prev);
        assert.equal(s.yaw, BASE_YAW);
        assert.ok(labelAt(TL, p) >= 1 && labelAt(TL, p) <= 2);
        prev = s.w;
    });
    assert.equal(labelAt(TL, travel.start), 1);
    assert.equal(labelAt(TL, travel.end), 2);
});

test("after landing on the second step the car is silver and classic and spins once without changing the text", () => {
    const seg = TL.segments[TL.segments.indexOf(travel) + 1];
    assert.equal(seg.type, "turn");
    assert.equal(seg.label, false);
    const begin = stateAt(TL, seg.start);
    const end = stateAt(TL, seg.end - 1e-9);
    assert.deepEqual([begin.stepA, begin.w, begin.silverA, begin.classicA, begin.yaw], [1, 0, 1, 1, BASE_YAW]);
    assert.ok(Math.abs(end.yaw - BASE_YAW - TURN) < 1e-6);
    sweep(seg, 200, p => {
        const s = stateAt(TL, p);
        assert.equal(s.silverA, 1);
        assert.equal(s.silverB, 1);
        assert.equal(labelAt(TL, p), 2);
    });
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

test("labels follow the data order and exactly one is fully shown at each rest", () => {
    const expected = { start: 0, firstHold: 1, landed: 2, lastHold: 3 };
    for (const [mark, index] of Object.entries(expected)) {
        const at = labelAt(TL, MARKS[mark]);
        assert.equal(at, index, `${mark} shows label ${at}`);
        PLACES.forEach((_, i) => {
            const style = labelStyle(at, i);
            assert.equal(style.on, i === index ? 1 : 0);
            assert.equal(style.dy, Math.max(-100, Math.min(100, (i - index) * 100)));
        });
    }
    assert.equal(labelAt(TL, 0), 0);
    assert.equal(labelAt(TL, 1), 3);
});

test("the label swap is a continuous roll: the old line rises out as the new one rises in", () => {
    let prevAt = -1;
    let prev = null;
    for (let i = 0; i <= 4000; i++) {
        const at = labelAt(TL, i / 4000);
        assert.ok(at >= prevAt - 1e-12);
        assert.ok(at - prevAt < 0.02 || prevAt < 0, "no jump between neighbouring scroll positions");
        prevAt = at;
        const styles = PLACES.map((_, k) => labelStyle(at, k));
        const visible = styles.filter(s => s.on > 0);
        assert.ok(visible.length >= 1 && visible.length <= 2);
        const low = Math.floor(Math.min(at, PLACES.length - 1 - 1e-9));
        assert.ok(styles[low].dy <= 0 && styles[low].dy >= -100);
        if (low + 1 < PLACES.length) {
            assert.ok(styles[low + 1].dy >= 0 && styles[low + 1].dy <= 100);
            assert.ok(Math.abs(styles[low + 1].dy - styles[low].dy - 100) < 0.11, "the two lines stay one line height apart");
        }
        if (prev) styles.forEach((s, k) => assert.ok(Math.abs(s.on - prev[k].on) < 0.03 && Math.abs(s.dy - prev[k].dy) < 2));
        prev = styles;
    }
});

test("only the lines that change roll: an unchanged line holds still and swaps unseen at the midpoint", () => {
    const years = ["2026", "2025", "2025", "2024"];
    const divisions = ["Cruizer Division", "Cruizer Division", "Classic Division", "Classic Division"];
    assert.deepEqual(heldOf(years), [[false, false], [false, true], [true, false], [false, false]]);
    assert.deepEqual(heldOf(divisions), [[false, true], [true, false], [false, true], [true, false]]);
    for (const values of [years, divisions]) {
        const held = heldOf(values);
        for (let i = 0; i <= 3000; i++) {
            const at = (i / 3000) * 3;
            const styles = values.map((_, k) => fieldStyle(at, k, held[k]));
            const low = Math.min(2, Math.floor(at));
            const same = values[low] === values[low + 1];
            const lit = styles.filter(s => s.on > 0);
            if (same) {
                assert.equal(lit.length, 1);
                assert.deepEqual(lit[0], { on: 1, dy: 0 });
                assert.equal(values[styles.indexOf(lit[0])], values[low]);
            } else {
                assert.deepEqual(styles[low], labelStyle(at, low));
                assert.deepEqual(styles[low + 1], labelStyle(at, low + 1));
                assert.ok(!(styles[low].on > 0.5 && styles[low + 1].on > 0.5), "never two half-lit lines on top of each other");
                if (at - low >= 0.5) assert.equal(styles[low].on, 0);
            }
            styles.forEach((s, k) => {
                if (k !== low && k !== low + 1) assert.equal(s.on, 0);
            });
        }
    }
    for (let k = 0; k < 4; k++) assert.deepEqual(fieldStyle(k, k, heldOf(years)[k]), { on: 1, dy: 0 });
});

test("scrubbing back retraces the same states and labels in reverse order", () => {
    const down = [];
    for (let i = 0; i <= 500; i++) down.push(JSON.stringify([stateAt(TL, i / 500), labelAt(TL, i / 500)]));
    const up = [];
    for (let i = 500; i >= 0; i--) up.push(JSON.stringify([stateAt(TL, i / 500), labelAt(TL, i / 500)]));
    assert.deepEqual(up.reverse(), down);
    assert.ok(new Set(down).size > 300);
});

test("out of range progress clamps", () => {
    assert.deepEqual(stateAt(TL, -3), stateAt(TL, 0));
    assert.deepEqual(stateAt(TL, 7), stateAt(TL, 1));
});

test("three steps: first tallest, second lower, third lowest, and only two carry a car", () => {
    for (const name of ["wide", "compact"]) {
        const { steps, seats } = sceneOf(name);
        assert.equal(steps.length, 3);
        assert.ok(steps[0].height > steps[1].height && steps[1].height > steps[2].height);
        steps.forEach((step, i) => assert.equal(seats[i][1], step.height));
        assert.ok(steps[0].width >= CAR.length);
    }
    assert.equal(CAR_STEPS, 2);
});

test("side by side the second step is on the left, the third on the right, mirrored about the first", () => {
    const { steps } = sceneOf("wide");
    assert.equal(steps[0].x, 0);
    assert.ok(steps[1].x < 0 && steps[2].x > 0);
    assert.equal(steps[1].x, -steps[2].x);
    assert.ok(steps.every(s => s.z === 0 && s.width === steps[0].width));
    assert.ok(steps[1].x + steps[1].width / 2 <= steps[0].x - steps[0].width / 2);
});

test("on narrow screens the second and third steps stand in front of the first, second left and third right", () => {
    const { steps, seats } = sceneOf("compact");
    assert.equal(steps[0].x, 0);
    assert.ok(steps[1].z > steps[0].z && steps[2].z > steps[0].z);
    assert.ok(steps[1].x < steps[2].x);
    const seam = steps[2].x - steps[2].width / 2 - (steps[1].x + steps[1].width / 2);
    assert.ok(seam > 0.05 && seam < 0.2);
    assert.ok(Math.abs(steps[1].x - steps[1].width / 2 + steps[0].width / 2) < 1e-9);
    assert.ok(Math.abs(steps[2].x + steps[2].width / 2 - steps[0].width / 2) < 1e-9);
    assert.ok(seats[1][0] > steps[1].x - steps[1].width / 2 && seats[1][0] < steps[1].x + steps[1].width / 2);
});

test("the first step is exactly centred in its box and the whole scene fits at every viewport", () => {
    for (const vp of VIEWPORTS) {
        const box = boxOf(vp);
        const fit = pickFit(box);
        const sb = sceneBox(fit);
        assert.ok(fit.scale > 20 && fit.scale <= MAX_SCALE, `${vp.name} scale ${fit.scale}`);
        assert.ok(sb.x0 >= box.x0 - 1e-6 && sb.x1 <= box.x1 + 1e-6, `${vp.name} x`);
        assert.ok(sb.y0 >= box.y0 - 1e-6 && sb.y1 <= box.y1 + 1e-6, `${vp.name} y`);
        const first = stepRects(fit)[0].top;
        assert.ok(Math.abs(first.x + first.width / 2 - vp.width / 2) < 1e-6, `${vp.name} first step centre`);
        for (const rect of stepRects(fit)) {
            assert.ok(rect.top.x >= box.x0 - 1e-6 && rect.top.x + rect.top.width <= box.x1 + 1e-6, `${vp.name} step sides`);
            assert.ok(rect.face.y + rect.face.height <= box.y1 + 1e-6, `${vp.name} step foot`);
        }
    }
});

test("phones and upright tablets get the stacked podium and wide screens get side by side", () => {
    const names = Object.fromEntries(VIEWPORTS.map(vp => [vp.name, pickFit(boxOf(vp)).name]));
    assert.equal(names["390x844"], "compact");
    assert.equal(names["375x667"], "compact");
    assert.equal(names["768x1024"], "compact");
    assert.equal(names["1440x900"], "wide");
    assert.equal(names["1920x1080"], "wide");
});

test("steps and the car at rest, turning or in flight stay 24px or more below the labels and inside the sides", () => {
    const radius = Math.hypot(CAR.length, CAR.width) / 2;
    const cy = Math.cos(BASE_YAW);
    const sy = Math.sin(BASE_YAW);
    const reach = Math.abs(CAR.length / 2 * sy) + Math.abs(CAR.width / 2 * cy);
    for (const vp of VIEWPORTS) {
        const box = boxOf(vp);
        const fit = pickFit(box);
        const limit = vp.label + LABEL_GAP;
        for (const rect of stepRects(fit)) assert.ok(rect.top.y >= limit, `${vp.name} step`);
        const [a, b] = fit.scene.seats;
        for (const seat of [a, b]) {
            const top = toScreen(fit, seat[0], seat[1] + CAR.height, seat[2] - radius).y;
            assert.ok(top >= limit, `${vp.name} turning car top ${top}`);
            assert.ok(toScreen(fit, seat[0] - radius, 0, 0).x >= 0, `${vp.name} turning car left`);
            assert.ok(toScreen(fit, seat[0] + radius, 0, 0).x <= vp.width, `${vp.name} turning car right`);
        }
        for (let t = 0; t <= 1; t += 0.05) {
            const arc = Math.sin(Math.PI * t);
            const y = a[1] + (b[1] - a[1]) * t + CAR.height + arc * (LIFT * 1.4 + SCATTER);
            const z = a[2] + (b[2] - a[2]) * t - reach - arc * SCATTER;
            assert.ok(toScreen(fit, 0, y, z).y >= limit, `${vp.name} flight at ${t}`);
        }
    }
    assert.ok(HEADROOM >= LIFT * 1.4 + SCATTER);
});

test("step faces sit under their top faces, seats are on the top faces and every number has room", () => {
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

test("in the stacked podium the front steps hide the lower part of the first step face", () => {
    const fit = fitScene({ x0: 0, x1: 400, y0: 0, y1: 600 }, "compact");
    const [first, second, third] = stepRects(fit);
    assert.ok(first.band < first.face.height);
    assert.equal(second.band, second.face.height);
    assert.equal(third.band, third.face.height);
    assert.ok(Math.abs(first.face.y + first.band - second.top.y) < 1e-6);
});

test("a step number hides only while the car stands on a step in front of it", () => {
    const stack = fitScene({ x0: 0, x1: 400, y0: 0, y1: 600 }, "compact");
    const side = fitScene({ x0: 0, x1: 1300, y0: 0, y1: 600 }, "wide");
    assert.deepEqual(numeralsAt(stack, presenceAt(stateAt(TL, MARKS.firstHold))), [1, 1, 1]);
    assert.deepEqual(numeralsAt(stack, presenceAt(stateAt(TL, MARKS.flight))), [0.5, 1, 1]);
    assert.deepEqual(numeralsAt(stack, presenceAt(stateAt(TL, MARKS.lastHold))), [0, 1, 1]);
    assert.deepEqual(numeralsAt(stack, [1, 1, 0]), [0, 1, 1]);
    for (const mark of Object.values(MARKS)) assert.deepEqual(numeralsAt(side, presenceAt(stateAt(TL, mark))), [1, 1, 1]);
});

test("the poster car stands on the same seat as the particle car and hides while it changes step", () => {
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
        let prev = -1;
        sweep(travel, 50, p => {
            const rect = posterRect(fit, stateAt(TL, p));
            assert.ok(rect.silver >= prev && rect.silver <= 1);
            prev = rect.silver;
        });
        let seen = 0;
        sweep(travel, 50, p => {
            const state = stateAt(TL, p);
            const rect = posterRect(fit, state);
            const seat = fit.scene.seats[state.w < 0.5 ? state.stepA : state.stepB];
            const at = toScreen(fit, seat[0], seat[1], seat[2]);
            assert.ok(Math.abs(rect.x + POSTER.seatX * rect.width - at.x) < 1e-6, `${vp.name} poster stays on a step`);
            if (state.w > 0.2 && state.w < 0.8) assert.equal(rect.alpha, 0, `${vp.name} poster hidden in flight`);
            seen++;
        });
        assert.ok(seen > 10);
        assert.equal(posterRect(fit, stateAt(TL, MARKS.flight)).alpha, 0);
    }
});

test("projection lifts height and drops depth", () => {
    assert.ok(project(1, 0) > 0.9 && project(1, 0) < 1);
    assert.ok(project(0, 1) < 0);
});

test("pool is lighter on phones and low memory devices", () => {
    assert.equal(poolSize(1440, 8), 160000);
    assert.equal(poolSize(390, 8), 25000);
    assert.equal(poolSize(1440, 2), 25000);
});
