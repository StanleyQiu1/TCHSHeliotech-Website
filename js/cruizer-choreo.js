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
export const DURATIONS = { lead: 0.25, hold: 0.5, turn: 1.6, travel: 1.2, tail: 0.25 };
export const SPIN_EDGE = 0.08;
export const LABEL_WINDOW = { turn: [0.2, 0.8] };
export const LABEL_FADE = { out: 2, in: 0.8 };
export const TOP_GAP = 16;
export const CAR_STEPS = 2;
export const POSTER = { aspect: 1000 / 390, span: 5.1959, seatX: 0.4936, seatY: 0.853 };

export const LAYOUTS = {
    wide: {
        margin: 0.2,
        steps: [
            { x: 0, z: 0, width: 5.4, depth: 3.2, height: 3 },
            { x: -5.5, z: 0, width: 5.4, depth: 3.2, height: 2 },
            { x: 5.5, z: 0, width: 5.4, depth: 3.2, height: 1.3 }
        ]
    },
    compact: {
        margin: 0.2,
        steps: [
            { x: 0, z: 0, width: 5.4, depth: 2.4, height: 3.6 },
            { x: -1, z: 2.4, width: 3.4, depth: 2.4, height: 1.7, seat: -0.4 },
            { x: 1.75, z: 2.4, width: 1.9, depth: 2.4, height: 1 }
        ]
    }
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

export const stepOf = place => Math.min(2, Math.max(0, (Number(place) || 1) - 1));
export const silverOf = step => (step >= 1 ? 1 : 0);
export const classicOf = step => (step >= 1 ? 1 : 0);
export const ease = t => t * t * (3 - 2 * t);
export const particleT = (w, delay, lag = LAG) => clamp01(w * (1 + lag) - delay * lag);
export const project = (y, z) => y * COS - z * SIN;

export function buildTimeline(places) {
    const steps = places.map(stepOf);
    const segments = [];
    let t = DURATIONS.lead;
    const push = (segment, length) => {
        segments.push({ ...segment, start: t, end: t + length });
        t += length;
    };
    steps.forEach((step, i) => {
        if (i > 0 && steps[i - 1] !== step) push({ type: "travel", from: i - 1, to: i }, DURATIONS.travel);
        if (i > 0) push({ type: "turn", from: i - 1, to: i }, DURATIONS.turn);
        const alone = i === 0;
        push({ type: "dwell", entry: i, spin: alone }, alone ? DURATIONS.turn : DURATIONS.hold);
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

const resting = (step, turn, silver = silverOf(step)) => ({ stepA: step, stepB: step, w: 0, yaw: BASE_YAW + turn * Math.PI * 2, silverA: silver, silverB: silver, classicA: classicOf(step), classicB: classicOf(step) });

export function stateAt(timeline, p) {
    const { segment, t } = locate(timeline, p);
    const { steps } = timeline;
    if (segment.type === "travel") {
        const a = steps[segment.from];
        const b = steps[segment.to];
        return { stepA: a, stepB: b, w: t, yaw: BASE_YAW, silverA: silverOf(a), silverB: silverOf(a), classicA: classicOf(a), classicB: classicOf(b) };
    }
    if (segment.type === "turn") {
        const swap = smoothstep(LABEL_WINDOW.turn[0], LABEL_WINDOW.turn[1], t);
        return resting(steps[segment.to], ease(t), lerp(silverOf(steps[segment.from]), silverOf(steps[segment.to]), swap));
    }
    return resting(steps[segment.entry], segment.spin ? ease(clamp01((t - SPIN_EDGE) / (1 - SPIN_EDGE * 2))) : 0);
}

export function labelAt(timeline, p) {
    const q = clamp01(p);
    let at = 0;
    for (const segment of timeline.segments) {
        const window = LABEL_WINDOW[segment.type];
        if (!window) continue;
        const span = segment.end - segment.start;
        at += smoothstep(segment.start + span * window[0], segment.start + span * window[1], q);
    }
    return at;
}

export const labelStyle = (at, index) => {
    const gap = Math.max(-1, Math.min(1, index - at));
    return {
        on: Math.round(clamp01(gap <= 0 ? 1 + gap * LABEL_FADE.out : (1 - gap) / LABEL_FADE.in) * 1000) / 1000,
        dy: Math.round(gap * 1000) / 10
    };
};

export const heldOf = values => values.map((value, i) => [i > 0 && values[i - 1] === value, i < values.length - 1 && values[i + 1] === value]);

export const fieldStyle = (at, index, held) => {
    const gap = Math.max(-1, Math.min(1, index - at));
    if (gap > 0 ? held[0] : held[1]) return { on: gap > -0.5 && gap <= 0.5 ? 1 : 0, dy: 0 };
    return labelStyle(at, index);
};

export function marksOf(timeline) {
    const { segments } = timeline;
    const mid = s => (s ? (s.start + s.end) / 2 : 0);
    const dwells = segments.filter(s => s.type === "dwell");
    const turns = segments.filter(s => s.type === "turn");
    const travel = segments.findIndex(s => s.type === "travel");
    return {
        start: mid(dwells[0]),
        firstSpin: mid(turns[0]),
        firstHold: mid(dwells[1]),
        flight: mid(segments[travel]),
        arrival: mid(segments[travel + 1]),
        landed: mid(dwells[2]),
        secondSpin: mid(turns[turns.length - 1]),
        lastHold: mid(dwells[3])
    };
}

export function sceneOf(name) {
    const layout = LAYOUTS[name];
    const steps = layout.steps;
    const seats = steps.map(step => [step.seat === undefined ? step.x : step.seat, step.height, step.z]);
    const half = Math.max(...steps.map(s => Math.abs(s.x) + s.width / 2)) + layout.margin;
    const top = Math.max(...steps.map((s, i) => project(s.height + (i < CAR_STEPS ? CAR.height + HEADROOM : 0), s.z - s.depth / 2)));
    const bottom = Math.min(...steps.map(s => project(0, s.z + s.depth / 2))) - 0.05;
    return { name, steps, seats, left: -half, right: half, top, bottom };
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
        oy: box.y0 + Math.min((bh - h * scale) / 2, TOP_GAP) + scene.top * scale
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

export const presenceAt = state => [0, 1, 2].map(step => (state.stepA === step ? 1 - state.w : 0) + (state.stepB === step ? state.w : 0));

export function numeralsAt(fit, presence) {
    const { steps } = fit.scene;
    return steps.map((step, i) => {
        let covered = 0;
        steps.forEach((other, j) => {
            const overlaps = Math.abs(other.x - step.x) < (other.width + step.width) / 2;
            if (j !== i && overlaps && other.z > step.z) covered += presence[j] || 0;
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
    const w = clamp01(state.w);
    const landed = w >= 0.5;
    const seat = seats[landed ? state.stepB : state.stepA];
    const at = toScreen(fit, seat[0], seat[1], seat[2]);
    const width = POSTER.span * fit.scale;
    const height = width / POSTER.aspect;
    return {
        x: at.x - POSTER.seatX * width,
        y: at.y - POSTER.seatY * height,
        width,
        height,
        silver: landed ? state.silverB : state.silverA,
        alpha: clamp01(landed ? (w - 0.8) / 0.2 : 1 - w / 0.2)
    };
}

export const podiumBox = (stick, labelBottom, gutter, pad) => ({
    x0: gutter,
    x1: stick.width - gutter,
    y0: labelBottom + LABEL_GAP,
    y1: stick.height - pad
});

export const poolSize = (width, memory) => (width < 600 || (memory && memory <= 4) ? 25000 : 90000);
