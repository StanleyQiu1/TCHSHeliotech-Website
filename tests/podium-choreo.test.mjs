import { test } from "node:test";
import assert from "node:assert/strict";
import { BOUNDS, FIGURE, HOP, LANES, RAMP, REACH, SPOTS, STEP, groundAt, landsAt, lineups, overlapsStep, plan, restingState, retarget, sample } from "../js/src/podium-choreo.js";

const PLACES = [1, 1, 2, 2];
const LINEUPS = lineups(PLACES);
const MIN_GAP = 2 * FIGURE.radius + 0.06;
const DT = 1 / 240;

const OURS = 0;
const ourLane = { lowest: Infinity, checked: 0 };

function check(current, from, to, label) {
    let closest = Infinity;
    for (let t = from; t <= to + 1e-9; t += DT) {
        const figures = sample(current, t);
        ourLane.lowest = Math.min(ourLane.lowest, figures[OURS].z);
        ourLane.checked += 1;
        assert.ok(figures[OURS].z >= -1e-9, `${label}: our figure went behind the steps (z=${figures[OURS].z.toFixed(3)}) at t=${t.toFixed(3)}`);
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

test("our figure always takes the front lane and rivals go behind", () => {
    for (let a = 0; a < LINEUPS.length; a++) {
        for (let b = 0; b < LINEUPS.length; b++) {
            if (a === b) continue;
            const current = plan(restingState(LINEUPS[a]), LINEUPS[b]);
            current.paths.forEach((path, i) => {
                if (!path.moving || path.home) return;
                if (i === OURS) assert.ok(path.lane > 0, `${a}->${b}: our figure got lane ${path.lane}`);
                else assert.ok(path.lane < 0, `${a}->${b}: rival ${i} got lane ${path.lane}`);
            });
        }
    }
    console.log(`  our lowest z over ${ourLane.checked} samples of every transition, skip, reversal, scrub and fuzz case: ${ourLane.lowest.toFixed(4)}`);
    assert.ok(ourLane.checked > 100000 && ourLane.lowest >= -1e-9);
});


const H = 1e-6;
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

test("figures step down to the floor, walk the lane on the floor and hop back up", () => {
    for (let a = 0; a < LINEUPS.length; a++) {
        for (let b = 0; b < LINEUPS.length; b++) {
            if (a === b) continue;
            const current = plan(restingState(LINEUPS[a]), LINEUPS[b]);
            current.paths.forEach((path, i) => {
                if (!path.moving) return;
                const target = SPOTS[path.spot];
                let floorTime = 0;
                let climbPeak = 0;
                let airborne = 0;
                for (let t = 0; t <= current.total; t += DT) {
                    const figure = sample(current, t)[i];
                    const off = Math.abs(figure.z) > STEP.depth / 2 + FIGURE.radius;
                    if (Math.abs(figure.z) >= STEP.depth / 2 + FIGURE.radius + RAMP) {
                        assert.ok(figure.y < 1e-9, `${a}->${b} figure ${i} is ${figure.y.toFixed(3)} above the floor in its lane`);
                        floorTime += DT;
                    }
                    if (off && figure.y > 1e-6) airborne += DT;
                    if (t > path.delay + path.duration / 2 && Math.abs(figure.x - target.x) < 0.05) climbPeak = Math.max(climbPeak, figure.y);
                }
                assert.ok(floorTime > 0.3, `${a}->${b} figure ${i} spent only ${floorTime.toFixed(2)} s on the floor`);
                assert.ok(airborne < 0.5, `${a}->${b} figure ${i} spent ${airborne.toFixed(2)} s off its step above the floor`);
                assert.ok(climbPeak > target.h + 0.02, `${a}->${b} figure ${i} climbed onto ${target.h} without a hop (peak ${climbPeak.toFixed(3)})`);
            });
        }
    }
});

test("feet always stand on the ground: steps, ledge or floor", () => {
    let seed = 13;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    for (let n = 0; n < 300; n++) {
        let current = plan(restingState(LINEUPS[Math.floor(random() * 4)]), LINEUPS[Math.floor(random() * 4)]);
        for (let k = 0; k < 3; k++) {
            const at = random() * total;
            for (let t = 0; t <= at; t += DT) {
                for (const figure of sample(current, t)) assert.ok(Math.abs(figure.y - groundAt(figure.x, figure.z)) < 1e-9, `figure hangs at ${JSON.stringify(figure)}`);
            }
            current = retarget(current, at, LINEUPS[Math.floor(random() * 4)]);
        }
    }
});

test("lanes sit beyond the ledge so lane walkers are on the floor", () => {
    for (const lane of [...LANES.front, ...LANES.back]) assert.ok(Math.abs(lane) > STEP.depth / 2 + FIGURE.radius + RAMP);
    assert.ok(LANES.front[0] - LANES.back[0] >= 3, "front and back lanes are far enough apart to read as depth");
});

test("turns after an interruption are no sharper than 1.3x a normal swap", () => {
    const dt = 1 / 60;
    const vel = (c, t) => { const a = sample(c, t), b = sample(c, t + dt); return a.map((p, i) => ({ x: (b[i].x - p.x) / dt, y: (b[i].y - p.y) / dt, z: (b[i].z - p.z) / dt })); };
    const change = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    let normal = 0;
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 3], [3, 0]]) {
        const c = plan(restingState(LINEUPS[a]), LINEUPS[b]);
        let prev = vel(c, 0);
        for (let t = dt; t < c.total; t += dt) { const v = vel(c, t); v.forEach((vi, i) => { normal = Math.max(normal, change(vi, prev[i])); }); prev = v; }
    }
    let worst = 0;
    for (const [a, b, c] of [[1, 2, 1], [0, 1, 2], [2, 3, 2], [0, 1, 0], [1, 2, 3], [3, 2, 3]]) {
        for (let f = 0.05; f < 0.96; f += 0.05) {
            const first = plan(restingState(LINEUPS[a]), LINEUPS[b]);
            const t = first.total * f;
            const next = retarget(first, t, LINEUPS[c]);
            let prev = vel(first, t - dt);
            for (let u = 0; u < 0.6; u += dt) { const v = vel(next, u); v.forEach((vi, i) => { worst = Math.max(worst, change(vi, prev[i])); }); prev = v; }
        }
    }
    console.log(`  sharpest 1/60 s velocity change: normal swap ${normal.toFixed(2)}, after an interruption ${worst.toFixed(2)}`);
    assert.ok(worst <= normal * 1.3, `interrupted turn ${worst.toFixed(2)} vs normal ${normal.toFixed(2)}`);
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
    assert.ok(REACH <= Math.max(...SPOTS.map(spot => spot.h)) + HOP, `REACH ${REACH} is above the tallest step plus a hop`);
});

test("interrupted figures stay inside the framed envelope (x and front lane)", () => {
    let seed = 17;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    let widest = 0;
    let frontmost = 0;
    for (let n = 0; n < 1500; n++) {
        let current = plan(restingState(LINEUPS[Math.floor(random() * 4)]), LINEUPS[Math.floor(random() * 4)]);
        for (let k = 0; k < 4; k++) {
            const at = k === 3 ? current.total : random() * total;
            for (let t = 0; t <= at; t += DT) {
                for (const f of sample(current, t)) {
                    widest = Math.max(widest, Math.abs(f.x));
                    frontmost = Math.max(frontmost, f.z);
                }
            }
            current = retarget(current, at, LINEUPS[Math.floor(random() * 4)]);
        }
    }
    console.log(`  widest x ${widest.toFixed(3)} (bound ${BOUNDS.x.toFixed(2)}), frontmost z ${frontmost.toFixed(3)} (bound ${BOUNDS.front.toFixed(2)})`);
    assert.ok(widest <= BOUNDS.x && frontmost <= BOUNDS.front);
});

test("our medal lands only once our figure stands over its new step", () => {
    const check = (current, label) => {
        const at = landsAt(current);
        if (!current.paths[OURS].moving) return assert.equal(at, 0, label);
        const target = SPOTS[current.paths[OURS].spot];
        const figure = sample(current, at)[OURS];
        assert.ok(Math.abs(figure.x - target.x) < 0.05, `${label}: medal lands at x=${figure.x.toFixed(3)}, target ${target.x}`);
        assert.ok(figure.z < STEP.depth / 2 + FIGURE.radius + RAMP, `${label}: medal lands while our figure is still in its lane (z=${figure.z.toFixed(3)})`);
        assert.ok(at > 0.5 * (current.paths[OURS].delay + current.paths[OURS].duration), `${label}: medal lands at ${at.toFixed(2)} s, too early`);
        return at;
    };
    const times = [];
    for (let a = 0; a < LINEUPS.length; a++) {
        for (let b = 0; b < LINEUPS.length; b++) {
            if (a === b) continue;
            const at = check(plan(restingState(LINEUPS[a]), LINEUPS[b]), `${a}->${b}`);
            if (at) times.push(`${a}->${b} ${at.toFixed(2)}s`);
        }
    }
    let seed = 19;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const total = plan(restingState(LINEUPS[0]), LINEUPS[1]).total;
    for (let n = 0; n < 500; n++) {
        let current = plan(restingState(LINEUPS[Math.floor(random() * 4)]), LINEUPS[Math.floor(random() * 4)]);
        for (let k = 0; k < 3; k++) current = retarget(current, random() * total, LINEUPS[Math.floor(random() * 4)]);
        check(current, `fuzz #${n}`);
    }
    console.log(`  our medal lands at: ${times.join(", ")}`);
});
