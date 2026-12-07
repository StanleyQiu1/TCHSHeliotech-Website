import { BoxGeometry, ShapePath, Vector3 } from "three";

export function roundedBox(width, height, depth, segments, radius) {
    const total = segments * 2 + 1;
    const r = Math.min(width / 2, height / 2, depth / 2, radius);
    const geometry = new BoxGeometry(1, 1, 1, total, total, total).toNonIndexed();
    geometry.deleteAttribute("uv");
    const positions = geometry.attributes.position.array;
    const normals = geometry.attributes.normal.array;
    const half = 0.5 / total;
    const box = new Vector3(width, height, depth).divideScalar(2).subScalar(r);
    const point = new Vector3();
    const normal = new Vector3();
    for (let i = 0; i < positions.length; i += 3) {
        point.fromArray(positions, i);
        normal.set(point.x - Math.sign(point.x) * half, point.y - Math.sign(point.y) * half, point.z - Math.sign(point.z) * half).normalize();
        positions[i] = box.x * Math.sign(point.x) + normal.x * r;
        positions[i + 1] = box.y * Math.sign(point.y) + normal.y * r;
        positions[i + 2] = box.z * Math.sign(point.z) + normal.z * r;
        normals[i] = normal.x;
        normals[i + 1] = normal.y;
        normals[i + 2] = normal.z;
    }
    return geometry;
}

export function glyphShapes(d) {
    const path = new ShapePath();
    const tokens = d.match(/[MLHVCZ]|-?\d*\.?\d+/g) || [];
    let command = "";
    let x = 0;
    let y = 0;
    let n = 0;
    const next = () => Number(tokens[n++]);
    while (n < tokens.length) {
        if (/[MLHVCZ]/.test(tokens[n])) command = tokens[n++];
        if (command === "M") {
            x = next();
            y = next();
            path.moveTo(x, y);
            command = "L";
        } else if (command === "L") {
            x = next();
            y = next();
            path.lineTo(x, y);
        } else if (command === "H") {
            x = next();
            path.lineTo(x, y);
        } else if (command === "V") {
            y = next();
            path.lineTo(x, y);
        } else if (command === "C") {
            const [ax, ay, bx, by] = [next(), next(), next(), next()];
            x = next();
            y = next();
            path.bezierCurveTo(ax, ay, bx, by, x, y);
        } else if (command === "Z") {
            if (path.currentPath) path.currentPath.closePath();
            command = "";
        } else {
            n++;
        }
    }
    return path.toShapes(true);
}
