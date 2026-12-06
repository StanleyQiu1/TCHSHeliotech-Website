import {
    ACESFilmicToneMapping,
    Color,
    DirectionalLight,
    Group,
    HemisphereLight,
    Mesh,
    MeshStandardMaterial,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    ShadowMaterial,
    SRGBColorSpace,
    WebGLRenderer
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const SPOTS = [
    { x: 0, y: 1.0 },
    { x: -1.7, y: .66 },
    { x: 1.7, y: .4 }
];

const TROPHY = [new Color("#ffb21f"), new Color("#c9cfdb"), new Color("#c07a45")];

const lineup = (step, place) => {
    const ours = place - 1;
    const others = [0, 1, 2].filter(spot => spot !== ours);
    const swap = step % 2 === 1;
    return [ours, swap ? others[1] : others[0], swap ? others[0] : others[1]];
};

const ease = t => t * t * (3 - 2 * t);

export async function mountPodium(section) {
    const stage = section.querySelector(".hx-podium-stage");
    const items = [...section.querySelectorAll(".hx-podium-data li")];
    const places = items.map(item => Number(item.dataset.place) || 1);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer;
    try {
        renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch (error) {
        section.classList.add("no-webgl");
        return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    stage.append(renderer.domElement);

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    scene.environmentIntensity = .55;
    const camera = new PerspectiveCamera(32, 1, .1, 60);
    scene.add(new HemisphereLight(0xeaf0fc, 0x020817, 1.4));
    const key = new DirectionalLight(0xffffff, 2.6);
    key.position.set(3.5, 7, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -5;
    key.shadow.camera.right = 5;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -2;
    key.shadow.radius = 6;
    scene.add(key);
    const rim = new DirectionalLight(0x3d6ae0, 2.2);
    rim.position.set(-5, 4, -4);
    scene.add(rim);
    const glow = new DirectionalLight(0xff9f1c, .9);
    glow.position.set(0, 1, 6);
    scene.add(glow);

    const floor = new Mesh(new PlaneGeometry(30, 30), new ShadowMaterial({ opacity: .35 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const loader = new GLTFLoader();
    const base = section.dataset.models || "models/";
    const [steps, figure] = await Promise.all([
        loader.loadAsync(`${base}podium-steps.glb`),
        loader.loadAsync(`${base}podium-figure.glb`)
    ]);

    steps.scene.traverse(node => {
        if (!node.isMesh) return;
        node.castShadow = true;
        node.receiveShadow = true;
        const isNumber = node.material.name === "Numeral";
        node.material = new MeshStandardMaterial({
            color: isNumber ? 0xff9f1c : 0x0e2462,
            roughness: isNumber ? .4 : .55,
            metalness: isNumber ? .2 : .05,
            emissive: isNumber ? 0x3a2000 : 0x000000
        });
    });
    scene.add(steps.scene);

    const looks = [
        { Suit: [0x0f3fb5, .42, .1], Helmet: [0x0a2472, .25, .2], Visor: [0xff9f1c, .18, 1] },
        { Suit: [0x7d879c, .7, 0], Helmet: [0x9aa3b8, .35, .1], Visor: [0x0b0f1a, .1, .6] },
        { Suit: [0x5d6680, .7, 0], Helmet: [0x7d879c, .35, .1], Visor: [0x0b0f1a, .1, .6] }
    ];

    const people = looks.map(look => {
        const holder = new Group();
        const body = figure.scene.clone(true);
        let trophy = null;
        body.traverse(node => {
            if (!node.isMesh) return;
            node.castShadow = true;
            const name = node.material.name;
            if (name === "Trophy") {
                node.material = new MeshStandardMaterial({ color: TROPHY[0].clone(), roughness: .22, metalness: 1 });
                trophy = node.material;
                return;
            }
            const [color, roughness, metalness] = look[name] || [0x888888, .6, 0];
            node.material = new MeshStandardMaterial({ color, roughness, metalness });
        });
        holder.add(body);
        scene.add(holder);
        return { holder, body, trophy };
    });

    const fit = () => {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        const span = 6.6;
        const vertical = 2 * Math.tan((camera.fov * Math.PI) / 360);
        const distance = Math.max(span / (vertical * camera.aspect), 4.4 / vertical);
        camera.position.set(0, 2.2 + distance * .1, distance);
        camera.lookAt(0, 1.55, 0);
        camera.updateProjectionMatrix();
    };

    const place = (person, from, to, t, delay) => {
        const local = reduced ? (t > .5 ? 1 : 0) : ease(Math.min(1, Math.max(0, (t - delay) / (1 - delay))));
        const a = SPOTS[from];
        const b = SPOTS[to];
        const moving = from !== to;
        const hop = moving && !reduced ? Math.sin(local * Math.PI) * 1.1 : 0;
        person.holder.position.set(a.x + (b.x - a.x) * local, a.y + (b.y - a.y) * local + hop, moving ? Math.sin(local * Math.PI) * .6 : 0);
        person.body.rotation.y = moving && !reduced ? Math.sin(local * Math.PI) * (b.x > a.x ? -.9 : .9) : 0;
        person.trophy.color.copy(TROPHY[from]).lerp(TROPHY[to], local);
    };

    let visible = false;
    let frame = 0;
    const draw = time => {
        frame = 0;
        const progress = Number(section.dataset.pp || 0);
        const count = places.length;
        const position = Math.min(count - 1, Math.max(0, progress * (count - 1)));
        const index = Math.min(count - 2, Math.floor(position));
        const fraction = count > 1 ? position - index : 0;
        const t = Math.min(1, Math.max(0, (fraction - .3) / .4));
        const from = lineup(index, places[index]);
        const to = lineup(Math.min(count - 1, index + 1), places[Math.min(count - 1, index + 1)]);
        people.forEach((person, i) => {
            place(person, from[i], to[i], t, i * .12);
            if (!reduced) person.body.position.y = Math.sin(time / 600 + i * 1.7) * .02;
        });
        renderer.render(scene, camera);
        if (visible && !reduced) frame = requestAnimationFrame(draw);
    };
    const request = () => {
        if (!frame) frame = requestAnimationFrame(draw);
    };

    fit();
    new ResizeObserver(() => {
        fit();
        request();
    }).observe(stage);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) request();
    }).observe(section);
    window.addEventListener("scroll", request, { passive: true });
    section.classList.add("is-ready");
    request();
}
