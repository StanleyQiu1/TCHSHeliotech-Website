export const PITCH = 0.2;
export const BASE_YAW = -0.42;
export const LAG = 0.45;
export const NOISE_RATE = 3;
export const LIFT = 0.65;
export const SCATTER = 0.42;
export const SQUEEZE = 0.35;
export const HEADROOM = 1.5;
export const LABEL_GAP = 24;
export const MAX_SCALE = 130;
export const WIDE_BIAS = 0.72;
export const CAR = { length: 5.02, height: 1.48, width: 1.7 };
export const DURATIONS = { lead: 0.25, spin: 1.6, hold: 0.8, travel: 1.2, tail: 0.25 };
export const SPIN_EDGE = 0.08;
export const LABEL_BLEND = 0.012;
export const LABEL_SHIFT = 16;
export const POSTER = { aspect: 1000 / 390, span: 5.1959, seatX: 0.4936, seatY: 0.853 };

export const LAYOUTS = {
    wide: { width: 5.8, depth: 3.2, heights: [2.1, 1.3], offset: [-5.9, 0], margin: 0.4 },
    compact: { width: 5.4, depth: 2.4, heights: [3, 1.3], offset: [0, 2.4], margin: 0.2 }
};

const COS = Math.cos(PITCH);
const SIN = Math.sin(PITCH);

export const clamp01 = value => Math.min(1, Math.max(0, value));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (from, to, x) => {
    const t = clamp01((x - from) / (to - from));
    return t * t * (3 - 2 * t);
};
export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const stepOf = place => Math.min(1, Math.max(0, (Number(place) || 1) - 1));
export const silverOf = step => (step >= 1 ? 1 : 0);
export const particleT = (w, delay, lag = LAG) => clamp01(w * (1 + lag) - delay * lag);
export const project = (y, z) => y * COS - z * SIN;

export function buildTimeline(places) {
    const steps = places.map(stepOf);
    const segments = [];
    let t = DURATIONS.lead;
    steps.forEach((step, i) => {
        const first = i === 0 || steps[i - 1] !== step;
        if (i > 0 && first) {
            segments.push({ type: "travel", from: i - 1, to: i, start: t, end: t + DURATIONS.travel });
            t += DURATIONS.travel;
        }
        const length = first ? DURATIONS.spin : DURATIONS.hold;
        segments.push({ type: "dwell", entry: i, spin: first, start: t, end: t + length });
        t += length;
    });
    const units = t + DURATIONS.tail;
    for (const segment of segments) {
        segment.start /= units;
        segment.end /= units;
    }
    return { steps, segments, units };
}

const locate = (timeline, p) => {
    const { segments } = timeline;
    const q = clamp01(p);
    if (q <= segments[0].start) return { segment: segments[0], t: 0 };
    const last = segments[segments.length - 1];
    if (q >= last.end) return { segment: last, t: 1 };
    for (const segment of segments) {
        if (q < segment.end) return { segment, t: (q - segment.start) / (segment.end - segment.start) };
    }
    return { segment: last, t: 1 };
};

export function stateAt(timeline, p) {
    const { segment, t } = locate(timeline, p);
    const { steps } = timeline;
    if (segment.type === "travel") {
        const a = steps[segment.from];
        const b = steps[segment.to];
        return { stepA: a, stepB: b, w: t, yaw: BASE_YAW, silverA: silverOf(a), silverB: silverOf(b) };
    }
    const step = steps[segment.entry];
    const turn = segment.spin ? easeInOut(clamp01((t - SPIN_EDGE) / (1 - SPIN_EDGE * 2))) : 0;
    return { stepA: step, stepB: step, w: 0, yaw: BASE_YAW + turn * Math.PI * 2, silverA: silverOf(step), silverB: silverOf(step) };
}

export function labelAt(timeline, p) {
    const { segments } = timeline;
    const q = clamp01(p);
    let at = 0;
    for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        if (segment.type === "travel") {
            const span = segment.end - segment.start;
            at += smoothstep(segment.start + span * 0.35, segment.start + span * 0.65, q);
        } else if (i > 0 && segments[i - 1].type === "dwell") {
            at += smoothstep(segment.start - LABEL_BLEND, segment.start + LABEL_BLEND, q);
        }
    }
    return at;
}

export const labelStyle = (at, index) => {
    const gap = index - at;
    return {
        on: Math.round(clamp01(1 - Math.abs(gap) * 2) * 1000) / 1000,
        dy: Math.round(Math.max(-1, Math.min(1, gap)) * LABEL_SHIFT * 10) / 10
    };
};

export function marksOf(timeline) {
    const dwells = timeline.segments.filter(s => s.type === "dwell");
    const travel = timeline.segments.find(s => s.type === "travel");
    const mid = s => (s.start + s.end) / 2;
    const spins = dwells.filter(s => s.spin);
    const holds = dwells.filter(s => !s.spin);
    return {
        firstSpin: spins[0] ? mid(spins[0]) : 0,
        firstHold: holds[0] ? mid(holds[0]) : 0,
        flight: travel ? mid(travel) : 0,
        landed: spins[1] ? spins[1].start + (spins[1].end - spins[1].start) * 0.03 : 1,
        secondSpin: spins[1] ? mid(spins[1]) : 1,
        lastHold: holds[1] ? mid(holds[1]) : 1
    };
}

export function sceneOf(name) {
    const layout = LAYOUTS[name];
    const steps = layout.heights.map((height, i) => ({
        x: i === 0 ? 0 : layout.offset[0],
        z: i === 0 ? 0 : layout.offset[1],
        width: layout.width,
        depth: layout.depth,
        height
    }));
    const seats = steps.map(step => [step.x, step.height, step.z]);
    const left = Math.min(...steps.map(s => s.x - s.width / 2)) - layout.margin;
    const right = Math.max(...steps.map(s => s.x + s.width / 2)) + layout.margin;
    const top = Math.max(...steps.map(s => project(s.height + CAR.height + HEADROOM, s.z - s.depth / 2)));
    const bottom = Math.min(...steps.map(s => project(0, s.z + s.depth / 2))) - 0.05;
    return { name, steps, seats, left, right, top, bottom };
}

export function fitScene(box, name) {
    const scene = sceneOf(name);
    const bw = Math.max(0, box.x1 - box.x0);
    const bh = Math.max(0, box.y1 - box.y0);
    const w = scene.right - scene.left;
    const h = scene.top - scene.bottom;
    const scale = Math.min(bw / w, bh / h, MAX_SCALE);
    return {
        name,
        scene,
        scale,
        ox: box.x0 + (bw - w * scale) / 2 - scene.left * scale,
        oy: box.y0 + (bh - h * scale) / 2 + scene.top * scale
    };
}

export function pickFit(box) {
    const wide = fitScene(box, "wide");
    const compact = fitScene(box, "compact");
    return wide.scale >= compact.scale * WIDE_BIAS ? wide : compact;
}

export const toScreen = (fit, x, y, z) => ({ x: fit.ox + x * fit.scale, y: fit.oy - project(y, z) * fit.scale });

export function stepRects(fit) {
    const { steps } = fit.scene;
    return steps.map((step, i) => {
        const front = step.z + step.depth / 2;
        const back = step.z - step.depth / 2;
        const x = fit.ox + (step.x - step.width / 2) * fit.scale;
        const width = step.width * fit.scale;
        const lip = fit.oy - project(step.height, front) * fit.scale;
        const foot = fit.oy - project(0, front) * fit.scale;
        const rim = fit.oy - project(step.height, back) * fit.scale;
        let band = foot - lip;
        for (let j = 0; j < steps.length; j++) {
            if (j === i) continue;
            const other = steps[j];
            const overlaps = Math.abs(other.x - step.x) < (other.width + step.width) / 2;
            if (!overlaps || other.z <= step.z) continue;
            const cover = fit.oy - project(other.height, other.z - other.depth / 2) * fit.scale;
            band = Math.min(band, Math.max(0, cover - lip));
        }
        return {
            top: { x, y: rim, width, height: lip - rim },
            face: { x, y: lip, width, height: foot - lip },
            band
        };
    });
}

export const presenceAt = state => [0, 1].map(step => (state.stepA === step ? 1 - state.w : 0) + (state.stepB === step ? state.w : 0));

export function numeralsAt(fit, presence) {
    const { steps } = fit.scene;
    return steps.map((step, i) => {
        let covered = 0;
        steps.forEach((other, j) => {
            const overlaps = Math.abs(other.x - step.x) < (other.width + step.width) / 2;
            if (j !== i && overlaps && other.z > step.z) covered += presence[j];
        });
        return Math.round(clamp01(1 - covered) * 1000) / 1000;
    });
}

export function sceneBox(fit) {
    return {
        x0: fit.ox + fit.scene.left * fit.scale,
        x1: fit.ox + fit.scene.right * fit.scale,
        y0: fit.oy - fit.scene.top * fit.scale,
        y1: fit.oy - fit.scene.bottom * fit.scale
    };
}

export function posterRect(fit, state) {
    const { seats } = fit.scene;
    const a = seats[state.stepA];
    const b = seats[state.stepB];
    const t = easeInOut(clamp01(state.w));
    const at = toScreen(fit, lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
    const width = POSTER.span * fit.scale;
    const height = width / POSTER.aspect;
    return {
        x: at.x - POSTER.seatX * width,
        y: at.y - POSTER.seatY * height,
        width,
        height,
        silver: lerp(state.silverA, state.silverB, t),
        alpha: 1 - 0.8 * Math.sin(Math.PI * clamp01(state.w))
    };
}

export const podiumBox = (stick, labelBottom, gutter, pad) => ({
    x0: gutter,
    x1: stick.width - gutter,
    y0: labelBottom + LABEL_GAP,
    y1: stick.height - pad
});

export const poolSize = (width, memory) => (width < 600 || (memory && memory <= 4) ? 25000 : 90000);
