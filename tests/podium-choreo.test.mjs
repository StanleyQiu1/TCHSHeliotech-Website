import { test } from "node:test";
import assert from "node:assert/strict";
import { FIGURE, LANES, SPOTS, lineups, overlapsStep, plan, restingState, retarget, sample } from "../js/src/podium-choreo.js";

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
