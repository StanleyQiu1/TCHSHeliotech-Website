import { DIGITS } from "./podium-glyphs.js";

const UNIT = 0.001;
const PLACE_WORDS = ["First place", "Second place", "Third place"];

export function glyphSvg(char) {
    const glyph = DIGITS[char];
    return `<svg class="hx-glyph" viewBox="0 -700 ${glyph.w} 720" style="width:${(glyph.w * UNIT).toFixed(3)}em" aria-hidden="true" focusable="false"><path transform="scale(1,-1)" d="${glyph.d}"/></svg>`;
}

export function odometerMarkup(text) {
    return [...text].map(char => `<span class="hx-odo" style="width:${(DIGITS[char].w * UNIT).toFixed(3)}em"><span class="hx-odo-in">${glyphSvg(char)}</span></span>`).join("");
}

export const placeWord = place => PLACE_WORDS[place - 1] || "";

function charsMarkup(text) {
    return text.split(" ").map(word => `<span class="hx-word">${[...word].map(char => `<span class="hx-char">${char}</span>`).join("")}</span>`).join(" ");
}

function makeOdometer(el, gsap, reduced) {
    let value = "";
    const render = text => {
        el.innerHTML = odometerMarkup(text);
        value = text;
    };
    const set = (text, direction) => {
        if (text === value) return;
        if (!gsap || el.children.length !== text.length || value.length !== text.length) return render(text);
        const slots = [...el.children];
        let order = 0;
        [...text].forEach((char, i) => {
            if (char === value[i]) return;
            const slot = slots[i];
            const delay = order++ * 0.06;
            const incoming = document.createElement("span");
            incoming.className = "hx-odo-in";
            incoming.innerHTML = glyphSvg(char);
            const leaving = [...slot.children].filter(child => !child.classList.contains("is-leaving"));
            slot.append(incoming);
            const width = `${(DIGITS[char].w * UNIT).toFixed(3)}em`;
            if (reduced) {
                leaving.forEach(child => child.remove());
                gsap.set(slot, { width });
                gsap.fromTo(incoming, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out" });
                return;
            }
            leaving.forEach(child => {
                child.classList.add("is-leaving");
                gsap.to(child, { yPercent: -104 * direction, duration: 0.5, delay, ease: "power3.inOut", overwrite: true, onComplete: () => child.remove() });
            });
            gsap.to(slot, { width, duration: 0.5, delay, ease: "power3.inOut", overwrite: true });
            gsap.fromTo(incoming, { yPercent: 104 * direction }, { yPercent: 0, duration: 0.5, delay, ease: "power3.inOut" });
        });
        value = text;
    };
    render(el.dataset.value || el.textContent.trim().replace(/\D/g, ""));
    return { set };
}

function makeLine(el, gsap, reduced) {
    let value = el.textContent.trim();
    let leave = null;
    let enter = null;
    el.innerHTML = charsMarkup(value);
    const chars = () => el.querySelectorAll(".hx-char");
    const set = (text, direction, delay) => {
        if (text === value) return;
        value = text;
        if (leave) leave.kill();
        if (enter) enter.kill();
        if (!gsap) {
            el.innerHTML = charsMarkup(text);
            return;
        }
        if (reduced) {
            el.innerHTML = charsMarkup(text);
            enter = gsap.fromTo(chars(), { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "power1.out" });
            return;
        }
        const from = direction > 0 ? "start" : "end";
        leave = gsap.to(chars(), {
            yPercent: -110 * direction,
            duration: 0.3,
            delay,
            ease: "power2.in",
            stagger: { each: 0.01, from },
            onComplete: () => {
                el.innerHTML = charsMarkup(text);
                enter = gsap.fromTo(chars(), { yPercent: 110 * direction }, { yPercent: 0, duration: 0.64, ease: "power3.out", stagger: { each: 0.018, from } });
            }
        });
    };
    return { set };
}

export function createType(section, gsap, reduced) {
    const items = [...section.querySelectorAll(".hx-podium-data li")].map(li => ({
        year: li.dataset.year,
        division: li.dataset.division,
        place: Number(li.dataset.place) || 1
    }));
    const year = makeOdometer(section.querySelector(".hx-podium-year"), gsap, reduced);
    const counter = makeOdometer(section.querySelector(".hx-podium-now"), gsap, reduced);
    const division = makeLine(section.querySelector(".hx-podium-div"), gsap, reduced);
    const place = makeLine(section.querySelector(".hx-podium-place"), gsap, reduced);
    let shown = 0;
    const show = index => {
        const item = items[index];
        if (!item) return;
        const direction = index >= shown ? 1 : -1;
        shown = index;
        year.set(item.year, direction);
        counter.set(String(index + 1).padStart(2, "0"), direction);
        division.set(item.division, direction, 0);
        place.set(placeWord(item.place), direction, 0.06);
        section.dataset.step = String(index);
    };
    return { items, show };
}
