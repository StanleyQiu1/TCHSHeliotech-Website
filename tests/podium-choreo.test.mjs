import { test } from "node:test";
import assert from "node:assert/strict";
import { FIGURE, LANES, REACH, SPOTS, lineups, overlapsStep, plan, restingState, retarget, sample } from "../js/src/podium-choreo.js";

const PLACES = [1, 1, 2, 2];
const LINEUPS = lineups(PLACES);
const MIN_GAP = 2 * FIGURE.radius + 0.06;
const DT = 1 / 240;

function check(current, from, to, label) {
    let closest = Infinity;
    for (let t = from; t <= to + 1e-9; t += DT) {
        const figures = sample(current, t);
        figures.forEach((figure, i) => {
            assert.ok(!overlapsStep(figure), `${label}: figure ${i} inside a step at t=${t.toFixed(3)} ${JSON.stringify(figure)}`);
            for (let j = i + 1; j < figures.length; j++) {
                const d = Math.hypot(figure.x - figures[j].x, figure.z - figures[j].z);
                closest = Math.min(closest, d);
                assert.ok(d >= MIN_GAP, `${label}: figures ${i} and ${j} are ${d.toFixed(3)} apart at t=${t.toFixed(3)}`);
            }
        });
    }
    return closest;
}

function run(sequence, label) {
    let current = plan(restingState(LINEUPS[sequence[0].index]), LINEUPS[sequence[0].index]);
    let closest = Infinity;
    for (let k = 1; k < sequence.length; k++) {
        const at = sequence[k].at ?? current.total;
        closest = Math.min(closest, check(current, 0, at, label));
        current = retarget(current, Math.min(at, current.total), LINEUPS[sequence[k].index]);
    }
    closest = Math.min(closest, check(current, 0, current.total, label));
    const final = sample(current, current.total);
    final.forEach((figure, i) => {
        const spot = SPOTS[LINEUPS[sequence.at(-1).index][i]];
        assert.ok(Math.abs(figure.x - spot.x) < 1e-6 && Math.abs(figure.z) < 1e-6 && Math.abs(figure.y - spot.h) < 1e-6, `${label}: figure ${i} did not land`);
    });
    return closest;
}

test("lineups keep our place and swap rivals when our place holds", () => {
    assert.deepEqual(LINEUPS.map(l => l[0]), [0, 0, 1, 1]);
    for (let k = 1; k < LINEUPS.length; k++) assert.notDeepEqual(LINEUPS[k], LINEUPS[k - 1]);
    for (const l of LINEUPS) assert.deepEqual([...l].sort(), [0, 1, 2]);
});

test("adjacent steps move exactly two figures", () => {
    for (let k = 1; k < LINEUPS.length; k++) {
        const movers = LINEUPS[k].filter((spot, i) => spot !== LINEUPS[k - 1][i]).length;
        assert.equal(movers, 2, `step ${k - 1} -> ${k}`);
    }
});

test("every transition between any two steps is collision free", () => {
    for (let a = 0; a < LINEUPS.length; a++) {
        for (let b = 0; b < LINEUPS.length; b++) {
            if (a === b) continue;
            const closest = run([{ index: a }, { index: b }], `${a}->${b}`);
            console.log(`  ${a}->${b} closest pair ${closest.toFixed(3)} (min ${MIN_GAP.toFixed(2)})`);
        }
    }
});

test("skips 0->3 and 3->0 are collision free", () => {
    run([{ index: 0 }, { index: 3 }], "0->3");
    run([{ index: 3 }, { index: 0 }], "3->0");
});

test("fast reversal 1->2->1 interrupted at every point of the swap", () => {
    const total = plan(restingState(LINEUPS[1]), LINEUPS[2]).total;
    for (let f = 0.02; f < 1; f += 0.02) {
        run([{ index: 1 }, { index: 2 }, { index: 1, at: total * f }], `1->2->1 @${f.toFixed(2)}`);
    }
});

test("scroll scrub through all steps with interruptions mid-swap", () => {
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        run([{ index: 0 }, { index: 1 }, { index: 2, at: total * f }, { index: 3, at: total * f }, { index: 2, at: total * f }, { index: 0, at: total * f }], `scrub @${f}`);
    }
});

test("random interruption fuzz (2000 sequences)", () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    for (let n = 0; n < 2000; n++) {
        const sequence = [{ index: Math.floor(random() * 4) }];
        const length = 2 + Math.floor(random() * 5);
        for (let k = 1; k < length; k++) {
            let index = Math.floor(random() * 4);
            if (index === sequence[k - 1].index) index = (index + 1) % 4;
            sequence.push({ index, at: random() * total * 1.1 });
        }
        run(sequence, `fuzz #${n} ${JSON.stringify(sequence)}`);
    }
});

test("lanes sit outside the step depth", () => {
    for (const lane of [...LANES.front, ...LANES.back]) assert.ok(Math.abs(lane) - FIGURE.radius > 0.7);
});

const H = 1e-4;
const velocityOf = (current, t) => {
    const a = sample(current, Math.max(0, t - H));
    const b = sample(current, Math.max(0, t - H) + H);
    return a.map((p, i) => ({ x: (b[i].x - p.x) / H, y: (b[i].y - p.y) / H, z: (b[i].z - p.z) / H }));
};
const velocityAfter = (current) => {
    const a = sample(current, 0);
    const b = sample(current, H);
    return a.map((p, i) => ({ x: (b[i].x - p.x) / H, y: (b[i].y - p.y) / H, z: (b[i].z - p.z) / H }));
};
const norm = v => Math.hypot(v.x, v.y, v.z);

function checkContinuity(sequence, label, worst) {
    let current = plan(restingState(LINEUPS[sequence[0].index]), LINEUPS[sequence[0].index]);
    for (let k = 1; k < sequence.length; k++) {
        const at = Math.min(sequence[k].at ?? current.total, current.total);
        const before = sample(current, at);
        const vBefore = velocityOf(current, at);
        current = retarget(current, at, LINEUPS[sequence[k].index]);
        const after = sample(current, 0);
        const vAfter = velocityAfter(current);
        before.forEach((p, i) => {
            const jump = Math.hypot(p.x - after[i].x, p.y - after[i].y, p.z - after[i].z);
            assert.ok(jump < 2e-4, `${label}: figure ${i} jumped ${jump.toFixed(4)} at retarget ${k}`);
            const dv = Math.hypot(vBefore[i].x - vAfter[i].x, vBefore[i].y - vAfter[i].y, vBefore[i].z - vAfter[i].z);
            const speed = norm(vBefore[i]);
            if (dv > worst.dv) Object.assign(worst, { dv, speed, after: norm(vAfter[i]), label, figure: i });
            assert.ok(dv < 0.05, `${label}: retarget ${k} changed figure ${i} speed from ${speed.toFixed(2)} to ${norm(vAfter[i]).toFixed(2)} units/s`);
            if (speed > 0.5) assert.ok(norm(vAfter[i]) > 0.5 * speed, `${label}: retarget ${k} dropped figure ${i} to rest`);
        });
    }
}

test("speed is continuous at every retarget (no drop to zero, no jump)", () => {
    const worst = { dv: 0 };
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    for (const [a, b, c] of [[1, 2, 1], [0, 1, 2], [2, 3, 2], [0, 1, 0], [0, 3, 0], [3, 0, 3], [1, 0, 2], [2, 1, 3]]) {
        for (let f = 0.01; f < 1; f += 0.01) checkContinuity([{ index: a }, { index: b }, { index: c, at: total * f }], `${a}->${b}->${c} @${f.toFixed(2)}`, worst);
    }
    let seed = 11;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 1000; n++) {
        const sequence = [{ index: Math.floor(random() * 4) }];
        const length = 2 + Math.floor(random() * 5);
        for (let k = 1; k < length; k++) {
            let index = Math.floor(random() * 4);
            if (index === sequence[k - 1].index) index = (index + 1) % 4;
            sequence.push({ index, at: random() * total * 1.1 });
        }
        checkContinuity(sequence, `fuzz #${n}`, worst);
    }
    console.log(`  worst speed change at a retarget: ${worst.dv.toFixed(4)} units/s (${worst.label}, figure ${worst.figure}, ${worst.speed?.toFixed(2)} -> ${worst.after?.toFixed(2)})`);
});

test("figures already in flight are never held back by the stagger", () => {
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    for (let f = 0.05; f < 0.95; f += 0.05) {
        const first = plan(restingState(LINEUPS[0]), LINEUPS[1]);
        const moving = velocityOf(first, total * f).map(v => norm(v) > 1e-3);
        const next = retarget(first, total * f, LINEUPS[2]);
        next.paths.forEach((path, i) => {
            if (moving[i]) assert.equal(path.delay, 0, `figure ${i} delayed ${path.delay} @${f.toFixed(2)}`);
        });
    }
});

test("velocity never jumps inside a swap, from rest or after a retarget", () => {
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    let worst = 0;
    let seed = 5;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 300; n++) {
        let current = plan(restingState(LINEUPS[0]), LINEUPS[1 + Math.floor(random() * 3)]);
        for (let k = 0; k < 3; k++) {
            const at = random() * total;
            let previous = velocityAfter(current);
            for (let t = DT; t <= at; t += DT) {
                const v = velocityOf(current, t);
                v.forEach((vi, i) => {
                    const dv = Math.hypot(vi.x - previous[i].x, vi.y - previous[i].y, vi.z - previous[i].z);
                    worst = Math.max(worst, dv);
                    assert.ok(dv < 2.5, `velocity jumped ${dv.toFixed(2)} in one 1/240 s sample (figure ${i}, t=${t.toFixed(3)})`);
                });
                previous = v;
            }
            current = retarget(current, at, LINEUPS[Math.floor(random() * 4)]);
        }
    }
    console.log(`  largest per-sample velocity change: ${worst.toFixed(3)} units/s`);
});

test("hop arc lifts figures as they step off and back on", () => {
    const current = plan(restingState(LINEUPS[0]), LINEUPS[1]);
    const mover = current.paths.findIndex(path => path.moving);
    let peakDuringOut = -Infinity;
    for (let t = 0; t < current.total; t += DT) {
        const figure = sample(current, t)[mover];
        if (Math.abs(figure.z) > 0.2 && Math.abs(figure.z) < Math.abs(current.paths[mover].lane) - 0.2) peakDuringOut = Math.max(peakDuringOut, figure.y);
    }
    assert.ok(peakDuringOut > current.paths[mover].travelY + 0.02, `no hop above the lane height ${current.paths[mover].travelY}`);
});

test("no figure ever rises above REACH (used for camera framing)", () => {
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    let seed = 3;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let highest = 0;
    for (let n = 0; n < 600; n++) {
        let current = plan(restingState(LINEUPS[Math.floor(random() * 4)]), LINEUPS[Math.floor(random() * 4)]);
        for (let k = 0; k < 4; k++) {
            const at = k === 3 ? current.total : random() * total;
            for (let t = 0; t <= at; t += DT) for (const f of sample(current, t)) highest = Math.max(highest, f.y);
            current = retarget(current, at, LINEUPS[Math.floor(random() * 4)]);
        }
    }
    console.log(`  highest foot point reached: ${highest.toFixed(3)} (REACH ${REACH})`);
    assert.ok(highest <= REACH);
});
