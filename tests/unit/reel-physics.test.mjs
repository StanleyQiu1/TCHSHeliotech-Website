import test from "node:test";
import assert from "node:assert/strict";

await import("../../js/reel.js");
const { band, unband, chase, axisOf } = globalThis.HXReel;

test("band leaves values inside the range untouched", () => {
    assert.equal(band(0, 0, 7), 0);
    assert.equal(band(3.4, 0, 7), 3.4);
    assert.equal(band(7, 0, 7), 7);
});

test("band resists past the ends, stays continuous and never passes the limit", () => {
    const a = band(-.001, 0, 7);
    assert.ok(a < 0 && a > -.001);
    let last = band(7, 0, 7);
    for (let over = .05; over < 20; over += .05) {
        const v = band(7 + over, 0, 7);
        assert.ok(v > last, "monotonic");
        assert.ok(v - 7 < .5, "bounded");
        assert.ok(v - 7 < over, "resists");
        last = v;
    }
});

test("chase moves toward the goal without overshoot at any frame rate", () => {
    for (const dt of [1 / 240, 1 / 120, 1 / 60, 1 / 30, .05]) {
        let p = 0;
        let prev = 0;
        for (let t = 0; t < 1; t += dt) {
            p = chase(p, 1, dt);
            assert.ok(p >= prev && p <= 1);
            prev = p;
        }
        assert.ok(p > .999);
    }
});

test("chase settles about the same after 0.25 s at 60 and 120 fps", () => {
    const run = (dt) => { let p = 0; for (let i = 0; i < Math.round(.25 / dt); i += 1) p = chase(p, 1, dt); return p; };
    assert.ok(Math.abs(run(1 / 60) - run(1 / 120)) < 1e-6);
    assert.ok(run(1 / 60) > .85 && run(1 / 60) < .95);
});

test("axis locks to the dominant direction and holds through small wobble", () => {
    let axis = axisOf(30, 4, "");
    assert.equal(axis, "x");
    axis = axisOf(30, 20, axis);
    assert.equal(axis, "x");
    assert.equal(axisOf(4, 30, ""), "y");
});

test("unband undoes band so grabbing a stretched reel does not jump", () => {
    for (const v of [-.26, -.01, 0, 3.3, 7, 7.02, 7.26]) {
        assert.ok(Math.abs(band(unband(v, 0, 7), 0, 7) - v) < 1e-9);
    }
});
