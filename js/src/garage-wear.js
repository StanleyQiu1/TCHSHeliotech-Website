import {
    BoxGeometry,
    CanvasTexture,
    Color,
    DoubleSide,
    Group,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
    PointLight,
    SRGBColorSpace
} from "three";

const BAY_X = 2.7;
const SHUTTER_Z = -3.84;
const DOOR_TOP = 3.4;
const DOOR_HALF = 1.97;
const RAISED_AT = 1.62;
const FLOOR_BOX = { x0: -9, x1: 9, z0: -3.8, z1: 8.0 };

function seeded(seed) {
    let state = seed;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function paint(width, height, draw) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext("2d"), width, height);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

function floorWearTexture() {
    const span = { x: FLOOR_BOX.x1 - FLOOR_BOX.x0, z: FLOOR_BOX.z1 - FLOOR_BOX.z0 };
    return paint(2048, Math.round(2048 * span.z / span.x), (context, width, height) => {
        const random = seeded(7);
        const at = (x, z) => [(x - FLOOR_BOX.x0) / span.x * width, (z - FLOOR_BOX.z0) / span.z * height];
        const metre = width / span.x;
        context.lineCap = "round";
        context.lineJoin = "round";

        const patch = at(-0.9, 2.6);
        context.fillStyle = "rgba(0, 0, 0, 0.16)";
        context.fillRect(patch[0], patch[1], 2.2 * metre, 1.4 * metre);
        context.strokeStyle = "rgba(0, 0, 0, 0.35)";
        context.lineWidth = 3;
        context.strokeRect(patch[0], patch[1], 2.2 * metre, 1.4 * metre);

        [[-1, 0.2], [1, -0.15]].forEach(([side, drift]) => {
            for (let lane = 0; lane < 2; lane += 1) {
                const x0 = side * BAY_X + (lane ? 0.62 : -0.62);
                context.beginPath();
                const first = at(x0, -1.2);
                context.moveTo(first[0], first[1]);
                for (let step = 1; step <= 14; step += 1) {
                    const z = -1.2 + step * 0.55;
                    const x = x0 + drift * (step / 14) * (step / 14) * 1.8 + Math.sin(step * 0.9 + lane) * 0.03;
                    const point = at(x, z);
                    context.lineTo(point[0], point[1]);
                }
                context.strokeStyle = "rgba(2, 4, 12, 0.22)";
                context.lineWidth = 0.17 * metre;
                context.stroke();
                context.strokeStyle = "rgba(2, 4, 12, 0.22)";
                context.lineWidth = 0.1 * metre;
                context.stroke();
            }
        });

        [[-BAY_X - 0.35, -0.5, 0.9], [BAY_X + 0.5, -0.7, 0.7], [-BAY_X + 1.2, 0.6, 0.35]].forEach(([x, z, size]) => {
            const [cx, cy] = at(x, z);
            const radius = size * metre;
            const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, radius);
            gradient.addColorStop(0, "rgba(0, 0, 0, 0.7)");
            gradient.addColorStop(0.55, "rgba(2, 4, 14, 0.42)");
            gradient.addColorStop(1, "rgba(2, 4, 14, 0)");
            context.save();
            context.translate(cx, cy);
            context.scale(1, 0.62);
            context.translate(-cx, -cy);
            context.fillStyle = gradient;
            context.beginPath();
            context.arc(cx, cy, radius, 0, Math.PI * 2);
            context.fill();
            context.restore();
            context.strokeStyle = "rgba(150, 170, 230, 0.1)";
            context.lineWidth = 2;
            context.beginPath();
            context.ellipse(cx, cy, radius * 0.55, radius * 0.34, 0, 0, Math.PI * 2);
            context.stroke();
        });

        context.strokeStyle = "rgba(0, 0, 0, 0.5)";
        context.lineWidth = 2;
        context.beginPath();
        let [px, py] = at(-5.8, 5.5);
        context.moveTo(px, py);
        for (let step = 0; step < 40; step += 1) {
            px += (random() - 0.35) * 0.32 * metre;
            py += (random() - 0.5) * 0.28 * metre;
            context.lineTo(px, py);
        }
        context.stroke();

        for (let index = 0; index < 140; index += 1) {
            const x = FLOOR_BOX.x0 + random() * span.x;
            const z = FLOOR_BOX.z0 + random() * span.z;
            const [sx, sy] = at(x, z);
            const angle = (random() - 0.5) * 1.1;
            const length = (0.12 + random() * 0.5) * metre;
            const light = random() > 0.45;
            context.strokeStyle = light ? `rgba(190, 205, 240, ${0.05 + random() * 0.07})` : `rgba(0, 0, 0, ${0.12 + random() * 0.16})`;
            context.lineWidth = 1 + random() * 3;
            context.beginPath();
            context.moveTo(sx, sy);
            context.lineTo(sx + Math.cos(angle) * length, sy + Math.sin(angle) * length * 0.4);
            context.stroke();
        }
    });
}

function shutterWearTexture() {
    return paint(2048, 512, (context, width, height) => {
        const random = seeded(23);
        const grime = context.createLinearGradient(0, 0, 0, height);
        grime.addColorStop(0, "rgba(0, 0, 0, 0)");
        grime.addColorStop(0.5, "rgba(2, 5, 16, 0.12)");
        grime.addColorStop(1, "rgba(2, 5, 16, 0.62)");
        context.fillStyle = grime;
        context.fillRect(0, 0, width, height);

        for (let index = 0; index < 70; index += 1) {
            const x = random() * width;
            const top = random() * height * 0.35;
            const length = height * (0.25 + random() * 0.55);
            const streak = context.createLinearGradient(0, top, 0, top + length);
            const rust = random() > 0.6;
            const tone = rust ? "120, 70, 36" : "2, 5, 16";
            streak.addColorStop(0, `rgba(${tone}, 0)`);
            streak.addColorStop(0.3, `rgba(${tone}, ${rust ? 0.2 : 0.3})`);
            streak.addColorStop(1, `rgba(${tone}, 0)`);
            context.fillStyle = streak;
            context.fillRect(x, top, 2 + random() * 6, length);
        }

        [[0.17, 0.52], [0.31, 0.7], [0.74, 0.46], [0.88, 0.76]].forEach(([fx, fy]) => {
            const x = fx * width;
            const y = fy * height;
            const dent = context.createRadialGradient(x - 8, y - 8, 2, x, y, 46);
            dent.addColorStop(0, "rgba(255, 255, 255, 0.08)");
            dent.addColorStop(0.5, "rgba(0, 0, 0, 0)");
            dent.addColorStop(1, "rgba(0, 0, 0, 0.18)");
            context.fillStyle = dent;
            context.beginPath();
            context.ellipse(x, y, 52, 34, -0.3, 0, Math.PI * 2);
            context.fill();
        });

        const band = height * 0.05;
        [[0.04, 0.46], [0.54, 0.96]].forEach(([from, to]) => {
            const x0 = from * width;
            const x1 = to * width;
            context.save();
            context.beginPath();
            context.rect(x0, height - band, x1 - x0, band);
            context.clip();
            context.fillStyle = "rgba(4, 8, 22, 0.78)";
            context.fillRect(x0, height - band, x1 - x0, band);
            context.fillStyle = "rgba(255, 159, 28, 0.55)";
            for (let x = x0 - band; x < x1 + band; x += band * 1.6) {
                context.beginPath();
                context.moveTo(x, height);
                context.lineTo(x + band * 0.8, height);
                context.lineTo(x + band * 1.8, height - band);
                context.lineTo(x + band, height - band);
                context.closePath();
                context.fill();
            }
            context.restore();
        });
    });
}

function interiorTexture() {
    return paint(512, 256, (context, width, height) => {
        context.fillStyle = "#050818";
        context.fillRect(0, 0, width, height);
        const glow = context.createRadialGradient(width * 0.5, height * 0.62, 6, width * 0.5, height * 0.62, width * 0.6);
        glow.addColorStop(0, "rgba(255, 190, 110, 0.92)");
        glow.addColorStop(0.35, "rgba(214, 120, 52, 0.5)");
        glow.addColorStop(1, "rgba(30, 20, 40, 0)");
        context.fillStyle = glow;
        context.fillRect(0, 0, width, height);
        context.fillStyle = "rgba(4, 6, 18, 0.9)";
        context.fillRect(40, height * 0.5, 110, height * 0.5);
        context.fillRect(width - 150, height * 0.38, 120, height * 0.62);
        context.fillRect(width * 0.42, height * 0.7, 54, height * 0.3);
        context.fillStyle = "rgba(255, 236, 200, 0.95)";
        context.fillRect(width * 0.3, 14, 150, 4);
        const floor = context.createLinearGradient(0, height * 0.82, 0, height);
        floor.addColorStop(0, "rgba(255, 170, 90, 0.22)");
        floor.addColorStop(1, "rgba(0, 0, 0, 0.5)");
        context.fillStyle = floor;
        context.fillRect(0, height * 0.82, width, height * 0.18);
    });
}

export function addWear(scene, environment) {
    const group = new Group();

    const floorSpan = { x: FLOOR_BOX.x1 - FLOOR_BOX.x0, z: FLOOR_BOX.z1 - FLOOR_BOX.z0 };
    const floorDecal = new Mesh(
        new PlaneGeometry(floorSpan.x, floorSpan.z),
        new MeshBasicMaterial({ map: floorWearTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    );
    floorDecal.rotation.x = -Math.PI / 2;
    floorDecal.position.set((FLOOR_BOX.x0 + FLOOR_BOX.x1) / 2, 0.004, (FLOOR_BOX.z0 + FLOOR_BOX.z1) / 2);
    floorDecal.renderOrder = 2;
    group.add(floorDecal);

    const wearWidth = 2 * 4.85;
    const grime = new Mesh(
        new PlaneGeometry(wearWidth, DOOR_TOP),
        new MeshBasicMaterial({ map: shutterWearTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    );
    grime.position.set(0, DOOR_TOP / 2, SHUTTER_Z + 0.012);
    grime.renderOrder = 3;
    group.add(grime);

    const opening = new Mesh(
        new PlaneGeometry(DOOR_HALF * 2, RAISED_AT),
        new MeshBasicMaterial({ map: interiorTexture(), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
    );
    opening.position.set(-BAY_X, RAISED_AT / 2, SHUTTER_Z + 0.02);
    opening.renderOrder = 4;
    group.add(opening);

    const rail = new Mesh(
        new BoxGeometry(DOOR_HALF * 2, 0.13, 0.14),
        new MeshStandardMaterial({ color: new Color("#4b5877"), roughness: 0.34, metalness: 0.85, envMap: environment, envMapIntensity: 0.5 })
    );
    rail.position.set(-BAY_X, RAISED_AT + 0.02, SHUTTER_Z + 0.07);
    group.add(rail);

    const rimWarm = new PointLight("#ffb066", 7, 9, 2);
    rimWarm.position.set(-BAY_X, 1.3, SHUTTER_Z + 0.9);
    const rimCool = new PointLight("#7da0ff", 2.2, 7, 2);
    rimCool.position.set(BAY_X, 1.6, SHUTTER_Z + 0.9);
    group.add(rimWarm, rimCool);

    scene.add(group);
    return group;
}
