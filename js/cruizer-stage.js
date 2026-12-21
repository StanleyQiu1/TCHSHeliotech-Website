import { CAR, LABEL_GAP } from "./cruizer-choreo.js?v=8";

export const FOV = 36;
export const CAP = 0.16;
export const FLIGHT_ROOM = 1.15;
export const WIDE_BIAS_3D = 0.78;
export const SEAT_REACH = 2.7;

export const STAGES = {
    wide: {
        name: "wide",
        pitch: 0.27,
        steps: [
            { x: 0, z: 0, width: 5.2, depth: 3.4, height: 4.6 },
            { x: -5.7, z: 0, width: 5.2, depth: 3.4, height: 3 },
            { x: 5.7, z: 0, width: 5.2, depth: 3.4, height: 1.7 }
        ]
    },
    compact: {
        name: "compact",
        pitch: 0.42,
        steps: [
            { x: 0, z: -1.3, width: 5.6, depth: 3, height: 7.4, mark: 0.27 },
            { x: -2.2, z: 1.9, width: 5.2, depth: 2.6, height: 2.4 },
            { x: 2, z: 1.9, width: 2.6, depth: 2.4, height: 1.4 }
        ]
    }
};

export const seatsOf = stage => stage.steps.map(step => [step.x, step.height + CAP, step.z]);

export function envelopeOf(stage) {
    const points = [];
    stage.steps.forEach((step, i) => {
        const top = step.height + CAP + (i < 2 ? CAR.height + FLIGHT_ROOM : 0);
        const reach = i < 2 ? Math.max(step.width / 2, SEAT_REACH) : step.width / 2;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, top]) {
            points.push([step.x + sx * reach, y, step.z + sz * (i < 2 ? Math.max(step.depth / 2, SEAT_REACH * 0.55) : step.depth / 2)]);
        }
    });
    return points;
}

export function projector(stage, distance, width, height) {
    const target = stage.target;
    const sin = Math.sin(stage.pitch);
    const cos = Math.cos(stage.pitch);
    const eye = [target[0], target[1] + distance * sin, target[2] + distance * cos];
    const focal = (height / 2) / Math.tan((FOV * Math.PI) / 360);
    return point => {
        const rx = point[0] - eye[0];
        const ry = point[1] - eye[1];
        const rz = point[2] - eye[2];
        const depth = -(ry * -sin + rz * -cos);
        const up = ry * cos - rz * sin;
        return { x: width / 2 + (focal * rx) / depth, y: height / 2 - (focal * up) / depth, depth };
    };
}

const targetOf = stage => {
    const points = envelopeOf(stage);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of points) for (let k = 0; k < 3; k++) {
        lo[k] = Math.min(lo[k], p[k]);
        hi[k] = Math.max(hi[k], p[k]);
    }
    return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
};

export function fitStage(box, name, size) {
    const base = STAGES[name];
    const stage = { ...base, target: targetOf(base) };
    const bw = Math.max(1, box.x1 - box.x0);
    const bh = Math.max(1, box.y1 - box.y0);
    const points = envelopeOf(stage);
    const extents = distance => {
        const at = projector(stage, distance, size.width, size.height);
        let x0 = Infinity;
        let x1 = -Infinity;
        let y0 = Infinity;
        let y1 = -Infinity;
        for (const p of points) {
            const s = at(p);
            x0 = Math.min(x0, s.x);
            x1 = Math.max(x1, s.x);
            y0 = Math.min(y0, s.y);
            y1 = Math.max(y1, s.y);
        }
        return { x0, x1, y0, y1 };
    };
    let near = 6;
    let far = 400;
    for (let i = 0; i < 40; i++) {
        const mid = (near + far) / 2;
        const e = extents(mid);
        if (e.x1 - e.x0 > bw || e.y1 - e.y0 > bh) near = mid;
        else far = mid;
    }
    const distance = far;
    const e = extents(distance);
    const slack = bh - (e.y1 - e.y0);
    const top = box.y0 + Math.max(0, slack) * 0.5;
    const shiftX = (box.x0 + box.x1) / 2 - (e.x0 + e.x1) / 2;
    const shiftY = top - e.y0;
    const unit = (size.height / 2) / Math.tan((FOV * Math.PI) / 360) / distance;
    return { name, stage, distance, shiftX, shiftY, unit, size, box };
}

export function pickStage(box, size) {
    const wide = fitStage(box, "wide", size);
    const compact = fitStage(box, "compact", size);
    return wide.unit >= compact.unit * WIDE_BIAS_3D ? wide : compact;
}

export function screenOf(fit, point) {
    const s = projector(fit.stage, fit.distance, fit.size.width, fit.size.height)(point);
    return { x: s.x + fit.shiftX, y: s.y + fit.shiftY, depth: s.depth };
}

export const clearOfLabels = (fit, labelBottom) => fit.box.y0 >= labelBottom + LABEL_GAP - 0.5;
