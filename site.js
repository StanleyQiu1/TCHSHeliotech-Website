(() => {
    "use strict";

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));
    const HX = window.HX || null;
    const onScroll = fn => {
        if (HX) return HX.onScroll(fn);
        let queued = 0;
        window.addEventListener("scroll", () => {
            if (queued) return;
            queued = requestAnimationFrame(() => {
                queued = 0;
                fn(window.scrollY);
            });
        }, { passive: true });
        return () => {};
    };
    const measurers = [];
    const onMeasure = fn => {
        measurers.push(fn);
        fn();
    };
    const remeasure = () => {
        measurers.forEach(fn => fn());
    };
    const docTop = el => el.getBoundingClientRect().top + window.scrollY;
    const RETRY_WAITS = [1000, 3000, 8000];
    const STALL_WAIT = 10000;
    const rescues = new Map();
    const seen = new Map();
    const hasPreview = img => Boolean(img.style.getPropertyValue("--lq"));
    const placeOver = (img, layer) => {
        Object.assign(layer.style, { left: `${img.offsetLeft}px`, top: `${img.offsetTop}px`, width: `${img.offsetWidth}px`, height: `${img.offsetHeight}px` });
    };
    const dropPreview = img => {
        img.classList.remove("is-waiting");
        img.style.removeProperty("--lq");
        img.style.removeProperty("--lq-at");
    };
    const revealPhoto = img => {
        const waited = img.classList.contains("is-waiting") && seen.has(img) && performance.now() - seen.get(img) > 100;
        if (reducedMotion || !waited || !img.animate) return dropPreview(img);
        const veil = new Image();
        veil.className = img.className;
        veil.style.cssText = img.style.cssText;
        veil.classList.remove("is-waiting");
        veil.setAttribute("aria-hidden", "true");
        veil.src = /url\(["']?([^"')]+)/.exec(img.style.getPropertyValue("--lq"))[1];
        Object.assign(veil.style, { position: "absolute", inset: "auto", margin: "0", transition: "none", pointerEvents: "none" });
        Promise.all([veil.decode(), img.decode()]).then(() => {
            const from = getComputedStyle(img).opacity;
            placeOver(img, veil);
            img.after(veil);
            dropPreview(img);
            const fade = veil.animate({ opacity: [from, 0] }, { duration: 250, easing: "ease-out", fill: "forwards" });
            fade.onfinish = () => veil.remove();
        }).catch(() => dropPreview(img));
    };
    const sourceOf = img => {
        const frame = img.parentElement;
        const sources = frame && frame.tagName === "PICTURE" ? [...frame.querySelectorAll("source")] : [];
        return sources.find(source => !source.media || window.matchMedia(source.media).matches) || img;
    };
    const heldBy = node => node.getAttribute("srcset") || node.getAttribute("src") || "";
    const isBlank = img => img.currentSrc.startsWith("data:image/svg+xml");
    const isBroken = img => img.complete && !img.naturalWidth && Boolean(img.currentSrc);
    const closeRescue = (img, rescue) => {
        clearTimeout(rescue.timer);
        rescues.delete(img);
        if (rescue.watch) rescue.watch.disconnect();
        if (rescue.label) rescue.label.remove();
    };
    const openRescue = img => {
        const node = sourceOf(img);
        const known = rescues.get(img);
        if (known && known.held === heldBy(node)) return known;
        if (known) closeRescue(img, known);
        const files = heldBy(node).split(",").map(part => part.trim().split(/\s+/)).map(([url, size = ""]) => ({ url: new URL(url, document.baseURI), size }));
        const small = files.reduce((a, b) => (parseInt(b.size, 10) < parseInt(a.size, 10) ? b : a));
        const rescue = { node, held: heldBy(node), full: files.find(file => file.url.href === img.currentSrc) || small, small, tries: 0, timer: 0 };
        rescues.set(img, rescue);
        return rescue;
    };
    const holdSource = (rescue, value) => {
        rescue.held = value;
        rescue.node.setAttribute("srcset", value);
    };
    const showAlt = (img, rescue) => {
        if (rescue.label || !img.alt || (img.naturalWidth && !isBlank(img))) return;
        const label = document.createElement("span");
        label.className = "img-alt";
        label.setAttribute("aria-hidden", "true");
        label.textContent = img.alt;
        img.after(label);
        rescue.label = label;
        rescue.watch = new ResizeObserver(() => placeOver(img, label));
        rescue.watch.observe(img);
    };
    const tryAgain = img => {
        const rescue = rescues.get(img);
        if (!rescue) return;
        clearTimeout(rescue.timer);
        const current = () => rescues.get(img) === rescue && rescue.held === heldBy(rescue.node);
        if (!current()) return closeRescue(img, rescue);
        if (!navigator.onLine || rescue.tries >= RETRY_WAITS.length) return showAlt(img, rescue);
        const file = rescue.tries++ ? rescue.small : rescue.full;
        const url = new URL(file.url);
        url.searchParams.set("try", Date.now().toString(36));
        const copy = new Image();
        rescue.copy = copy;
        copy.onload = () => {
            if (current()) holdSource(rescue, `${url.href} ${file.size}`.trim());
        };
        copy.onerror = () => {
            if (rescue.copy === copy) waitToTry(img, rescue);
        };
        copy.src = url.href;
        rescue.timer = setTimeout(tryAgain, stallWait(), img);
    };
    const waitToTry = (img, rescue) => {
        clearTimeout(rescue.timer);
        rescue.timer = setTimeout(tryAgain, navigator.onLine ? RETRY_WAITS[rescue.tries] || 0 : 0, img);
    };
    const stallWait = () => (window.HXNet && window.HXNet.budget ? window.HXNet.budget(300000, STALL_WAIT) : STALL_WAIT);
    const imageFailed = img => {
        const rescue = openRescue(img);
        const shape = `width="${img.getAttribute("width") || 3}" height="${img.getAttribute("height") || 2}"`;
        holdSource(rescue, `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${shape}/>`)}`);
        waitToTry(img, rescue);
    };
    const tryAll = () => {
        [...rescues].forEach(([img, rescue]) => {
            rescue.tries = 0;
            tryAgain(img);
        });
    };
    document.addEventListener("error", event => {
        if (event.target instanceof HTMLImageElement) imageFailed(event.target);
    }, true);
    document.addEventListener("load", event => {
        const img = event.target;
        if (!(img instanceof HTMLImageElement)) return;
        const rescue = rescues.get(img);
        if (rescue && isBlank(img)) return event.stopImmediatePropagation();
        if (rescue) closeRescue(img, rescue);
        if (hasPreview(img)) revealPhoto(img);
    }, true);
    if ("IntersectionObserver" in window) {
        const nearby = new IntersectionObserver(entries => entries.filter(entry => entry.isIntersecting).forEach(({ target }) => {
            nearby.unobserve(target);
            if (target.complete && target.naturalWidth && !isBlank(target)) return dropPreview(target);
            target.style.setProperty("--lq-at", getComputedStyle(target).objectPosition);
            target.classList.add("is-waiting");
        }), { rootMargin: "100%" });
        [...document.images].filter(hasPreview).forEach(img => nearby.observe(img));
    }
    window.addEventListener("online", tryAll);
    const link = navigator.connection;
    if (link && link.type) {
        let type = link.type;
        link.addEventListener("change", () => {
            if (link.type === type) return;
            type = link.type;
            tryAll();
        });
    }
    [...document.images].filter(isBroken).forEach(imageFailed);
    if ("IntersectionObserver" in window) {
        const stalls = new Map();
        const inView = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
            clearTimeout(stalls.get(target));
            if (target.complete || !isIntersecting) return;
            if (!seen.has(target)) seen.set(target, performance.now());
            stalls.set(target, setTimeout(() => {
                if (target.complete || rescues.has(target)) return;
                openRescue(target).tries = 1;
                tryAgain(target);
            }, stallWait()));
        }));
        [...document.images].forEach(img => inView.observe(img));
    }
    const typeProbe = document.querySelector(".et");
    const typeUrl = typeProbe && /url\(["']?([^"')]+)/.exec(getComputedStyle(typeProbe).getPropertyValue("--et"));
    if (typeUrl) {
        const probe = new Image();
        probe.onerror = () => document.documentElement.classList.add("no-img");
        probe.src = typeUrl[1];
    }
    if (HX && HX.ScrollTrigger) {
        HX.ScrollTrigger.addEventListener("refresh", remeasure);
        if (!HX.lenis && document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    } else {
        let resizeFrame = 0;
        let lastWidth = window.innerWidth;
        let lastHeight = window.innerHeight;
        window.addEventListener("resize", () => {
            const width = window.innerWidth;
            const height = window.innerHeight;
            const toolbarOnly = width === lastWidth && Math.abs(height - lastHeight) < 160 && window.matchMedia("(pointer: coarse)").matches;
            if (toolbarOnly || resizeFrame) return;
            lastWidth = width;
            lastHeight = height;
            resizeFrame = requestAnimationFrame(() => {
                resizeFrame = 0;
                remeasure();
            });
        });
        window.addEventListener("load", remeasure, { once: true });
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(remeasure);
    }

    const header = document.querySelector(".site-header");
    const feature = document.querySelector(".hx-feature");

    const pageName = path => decodeURIComponent(path).split("#")[0].split("/").pop().replace(/\.html$/, "").replace(/^index$/, "").toLowerCase();
    const currentPage = pageName(location.pathname);
    document.querySelectorAll("#navigation a, .navbar-links a, .nav-btn").forEach(link => {
        const href = link.getAttribute("href") || "";
        if (href && !href.startsWith("#") && link.origin === location.origin && pageName(href) === currentPage) link.setAttribute("aria-current", "page");
    });

    if (header) {
        const sentinel = document.createElement("div");
        sentinel.setAttribute("aria-hidden", "true");
        sentinel.style.cssText = "position:absolute;top:0;left:0;width:1px;height:24px;pointer-events:none";
        document.body.prepend(sentinel);
        new IntersectionObserver(([entry]) => {
            header.classList.toggle("is-scrolled", !entry.isIntersecting);
        }).observe(sentinel);
    }

    const nav = document.querySelector("#navigation");
    const toggle = document.querySelector(".nav-toggle");
    const scrim = document.querySelector(".nav-scrim");
    const main = document.querySelector("main");

    if (header && nav && toggle) {
        const isOpen = () => header.classList.contains("menu-open");
        const setOpen = (open, returnFocus, viaKeyboard) => {
            header.classList.toggle("menu-open", open);
            document.body.classList.toggle("nav-open", open);
            toggle.setAttribute("aria-expanded", String(open));
            toggle.querySelectorAll(".roll > span").forEach(span => {
                span.textContent = open ? "Close" : "Menu";
            });
            [...document.body.children].forEach(node => {
                if (node === header || node.id === "page-transition" || node.tagName === "SCRIPT") return;
                node.inert = open;
            });
            if (HX) {
                if (open) HX.stop();
                else HX.start();
            }
            if (open && viaKeyboard) nav.querySelector("a").focus({ preventScroll: true });
            else if (returnFocus) toggle.focus();
        };

        toggle.addEventListener("click", event => setOpen(!isOpen(), false, event.detail === 0));
        if (scrim) scrim.addEventListener("click", () => setOpen(false, false));
        nav.addEventListener("click", event => {
            if (event.target.closest("a")) setOpen(false, false);
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && isOpen()) setOpen(false, true);
        });
        window.matchMedia("(min-width: 1000px)").addEventListener("change", event => {
            if (!event.matches || !isOpen()) return;
            setOpen(false, false);
            const first = document.querySelector(".navbar-links a");
            if (first) first.focus({ preventScroll: true });
        });
    }

    document.addEventListener("click", event => {
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target.closest && event.target.closest("a[href*='#']");
        if (!link || link.target === "_blank") return;
        let url;
        try {
            url = new URL(link.href, location.href);
        } catch (error) {
            return;
        }
        if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
        const id = decodeURIComponent(url.hash.slice(1));
        const top = id === "main" || id === "top";
        const target = top ? document.body : document.getElementById(id);
        if (!target) return;
        event.preventDefault();
        event.stopPropagation();
        if (HX) HX.start();
        const focus = () => {
            const node = top ? document.getElementById("main") || target : target;
            if (!node.hasAttribute("tabindex") && !node.matches("a, button, input, select, textarea")) node.setAttribute("tabindex", "-1");
            node.focus({ preventScroll: true });
        };
        const leap = HX && HX.lenis && Math.abs((top ? -window.scrollY : target.getBoundingClientRect().top)) > window.innerHeight * 3;
        if (leap && document.querySelector("[data-veil]")) return;
        if (leap) {
            const land = () => HX.lenis.scrollTo(top ? 0 : target, { immediate: true, force: true });
            if (!document.body.animate) {
                land();
                focus();
            } else {
                const veil = document.createElement("div");
                veil.setAttribute("aria-hidden", "true");
                veil.dataset.veil = "";
                veil.style.cssText = "position:fixed;inset:0;z-index:150;pointer-events:none;background:var(--ink);opacity:0";
                document.body.append(veil);
                const ease = "cubic-bezier(.23, 1, .32, 1)";
                veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: ease, fill: "forwards" }).finished.then(() => {
                    land();
                    requestAnimationFrame(() => requestAnimationFrame(() => {
                        veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: ease, fill: "forwards" }).finished.then(() => veil.remove());
                        focus();
                    }));
                });
            }
        } else if (HX && HX.lenis) {
            HX.scrollTo(top ? 0 : target, {
                offset: 0,
                duration: .8,
                easing: t => 1 - Math.pow(1 - t, 4),
                onComplete: focus
            });
        } else {
            if (top) window.scrollTo(0, 0);
            else target.scrollIntoView();
            focus();
        }
        if (history.replaceState) history.replaceState(null, "", url.hash);
    });

    const hero = document.querySelector(".hx-hero");
    if (hero && !reducedMotion) {
        const media = hero.querySelector(".hx-hero-media");
        const inner = hero.querySelector(".hx-hero-inner");
        const shade = hero.querySelector(".hx-hero-shade");
        const title = hero.querySelector(".hx-hero-title");
        const stick = hero.querySelector(".hx-hero-stick");
        const glyphs = [...hero.querySelectorAll(".hx-hero-type path")];
        const order = glyphs.map((glyph, i) => ({ glyph, key: Math.sin(i * 12.9898) * 43758.5453 % 1, shown: -1 }))
            .sort((a, b) => Math.abs(a.key) - Math.abs(b.key));
        order.forEach((item, i) => {
            item.start = .06 + (i / Math.max(1, order.length - 1)) * .4;
        });
        let top = 0;
        let travel = 1;
        let height = 1;
        let last = -1;
        let live = false;
        const fixed = n => n.toFixed(4);
        const render = y => {
            const x = clamp((y - top) / travel);
            const inView = y < top + travel + height;
            if (inView !== live) {
                live = inView;
                hero.classList.toggle("is-live", live);
            }
            if (x === last) return;
            last = x;
            const sv = x * (2 - x);
            const sx = 1 - .25 * sv;
            const sy = 1 - .23 * sv;
            const tx = -.5 * sv;
            const ty = -6.5 * sv;
            media.style.transform = `rotate(${fixed(-1.6 * sv)}deg) scale(${fixed(1 - .05 * sv)}) translate(${fixed(tx)}%, ${fixed(ty)}%) scale(${fixed(sx)}, ${fixed(sy)})`;
            inner.style.transform = `scale(${fixed(1 / sx)}, ${fixed(1 / sy)}) translate(${fixed(-tx)}%, ${fixed(-ty)}%) scale(${fixed(1.12 - .1 * sv)})`;
            shade.style.opacity = fixed(1 - .5 * sv);
            title.style.transform = `translate3d(0, ${(-.04 * sv * height).toFixed(2)}px, 0) rotate(${fixed(-1.6 * sv)}deg) scale(${fixed(1 - .1 * sv)})`;
            order.forEach(item => {
                const o = Math.round(clamp(1 - (x - item.start) / .05) * 1000) / 1000;
                if (o === item.shown) return;
                item.shown = o;
                item.glyph.style.opacity = String(o);
            });
        };
        onMeasure(() => {
            height = stick.offsetHeight || window.innerHeight;
            top = docTop(hero);
            travel = Math.max(1, hero.offsetHeight - height);
            last = -1;
            render(window.scrollY);
        });
        onScroll(render);
    }

    const blinkTargets = reducedMotion ? [] : [...document.querySelectorAll("[data-blink]")];
    blinkTargets.forEach(el => {
        const words = el.textContent.trim().split(/\s+/);
        el.innerHTML = words.map((word, index) => `<span class="gw" style="--gd:${Math.min(index * 18, 520)}ms">${word}</span>`).join(" ");
        el.classList.add("is-split");
    });

    const freeBlinks = blinkTargets.filter(el => !el.closest(".hx-feature"));
    if (freeBlinks.length && "IntersectionObserver" in window) {
        const blinkObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add("is-in");
                blinkObserver.unobserve(entry.target);
            });
        }, { threshold: .2, rootMargin: "0px 0px -10% 0px" });
        freeBlinks.forEach(el => blinkObserver.observe(el));
    } else {
        freeBlinks.forEach(el => el.classList.add("is-in"));
    }

    if (feature) {
        const slides = [...feature.querySelectorAll(".hx-slide")];
        const shots = [...feature.querySelectorAll(".hx-feature-shot")];
        const media = feature.querySelector(".hx-feature-media");
        const inner = feature.querySelector(".hx-feature-inner");
        const shade = feature.querySelector(".hx-feature-shade");
        const stick = feature.querySelector(".hx-feature-stick");
        let active = -1;
        let grown = false;
        let top = 0;
        let lead = 1;
        let travel = 1;
        let height = 1;
        let lastG = -1;
        let live = false;
        const show = () => {
            slides.forEach((slide, i) => {
                const on = i === active;
                slide.classList.toggle("is-active", on);
                slide.querySelectorAll("[data-blink]").forEach(el => el.classList.toggle("is-in", on && grown));
            });
            shots.forEach((shot, i) => shot.classList.toggle("is-active", i <= active));
        };
        const render = y => {
            const inView = y > top - lead - height && y < top + travel + height;
            if (inView !== live) {
                live = inView;
                feature.classList.toggle("is-live", live);
            }
            const x = reducedMotion ? 1 : clamp((y - top + lead) / lead);
            const g = Math.round(x * x * (3 - 2 * x) * 10000) / 10000;
            if (g !== lastG) {
                lastG = g;
                const gv = 1 - g;
                const s = .9 + .1 * g;
                const cx = 1 - .2 * gv;
                const cy = 1 - .3 * gv;
                media.style.transform = `scale(${(s * cx).toFixed(4)}, ${(s * cy).toFixed(4)})`;
                inner.style.transform = `scale(${(1 / cx).toFixed(4)}, ${(1 / cy).toFixed(4)})`;
                shade.style.opacity = g.toFixed(4);
            }
            const progress = Math.round(clamp((y - top) / travel) * 10000) / 10000;
            const index = Math.min(slides.length - 1, Math.floor((progress + .05) * slides.length));
            const isGrown = grown ? g > .6 : g > .9;
            if (index === active && isGrown === grown) return;
            active = index;
            grown = isGrown;
            feature.classList.toggle("is-grown", grown);
            show();
        };
        onMeasure(() => {
            height = stick.offsetHeight || window.innerHeight;
            top = docTop(feature);
            lead = height * .75;
            travel = Math.max(1, feature.offsetHeight - height);
            lastG = -1;
            render(window.scrollY);
        });
        onScroll(render);
    }

    const footer = document.querySelector(".site-footer");
    if (footer) {
        const root = document.documentElement;
        const fitFooter = () => {
            const height = footer.offsetHeight;
            root.style.setProperty("--footer-h", `${height}px`);
            root.classList.toggle("has-footer-reveal", height <= window.innerHeight * .92);
        };
        fitFooter();
        window.addEventListener("resize", fitFooter);
        if ("ResizeObserver" in window) new ResizeObserver(fitFooter).observe(footer);
        footer.addEventListener("focusin", event => {
            if (!root.classList.contains("has-footer-reveal") || !event.target.matches(":focus-visible")) return;
            requestAnimationFrame(() => {
                const end = root.scrollHeight;
                if (window.HX && window.HX.lenis) window.HX.lenis.scrollTo(end, { immediate: true, force: true });
                else window.scrollTo(0, end);
            });
        });
    }

    const revealPick = [
        "main h2.et.is-sized",
        ".pg-head-foot > *",
        ".pg-cover-text",
        ".ab-wipe-frame",
        ".cars-car-media",
        ".ct-row",
        ".sp-lead-media",
        ".sp-go-frame",
        ".sp-kind-media",
        ".sp-cta",
        ".sp-tier",
        ".sp-perk",
        ".sp-more-panel",
        ".sp-cta-media"
    ].join(",");
    const revealSkip = "[data-hp-reveal], .hp-subs-head, .hx-feature, .hx-reel";
    const cover = document.querySelector(".page-transition");
    const whenShown = fn => {
        if (!cover || reducedMotion || !/is-(entering|arriving)/.test(cover.className)) return fn();
        const watch = new MutationObserver(() => {
            if (!cover.classList.contains("is-revealed")) return;
            watch.disconnect();
            fn();
        });
        watch.observe(cover, { attributes: true, attributeFilter: ["class"] });
    };
    if (!reducedMotion && "IntersectionObserver" in window) {
        const settle = el => {
            el.classList.remove("rv", "rv-in");
            el.style.removeProperty("--rv-i");
        };
        const revealer = new IntersectionObserver(entries => {
            let order = 0;
            entries.forEach(entry => {
                const el = entry.target;
                if (entry.isIntersecting) {
                    el.style.setProperty("--rv-i", Math.min(order++, 6));
                    el.classList.add("rv-in");
                    el.addEventListener("transitionend", function done(event) {
                        if (event.target !== el || event.propertyName !== "opacity") return;
                        el.removeEventListener("transitionend", done);
                        settle(el);
                    });
                } else if (entry.boundingClientRect.bottom < 0) {
                    settle(el);
                } else {
                    return;
                }
                revealer.unobserve(el);
            });
        }, { threshold: .15, rootMargin: "0px 0px -5% 0px" });
        const revealItems = [...document.querySelectorAll(revealPick)].filter(el => !el.closest(revealSkip) && !(el.parentElement && el.parentElement.closest(revealPick)));
        revealItems.forEach(el => el.classList.add("rv"));
        whenShown(() => revealItems.forEach(el => revealer.observe(el)));
    }

    const pageTitles = reducedMotion ? [] : [...document.querySelectorAll(".pg-title")];
    pageTitles.forEach(title => {
        const glyphs = [...title.querySelectorAll(".pg-type path")];
        glyphs.forEach((glyph, i) => {
            glyph.style.setProperty("--gd", `${Math.round(i / Math.max(1, glyphs.length - 1) * 240)}ms`);
        });
        title.classList.add("is-armed");
        whenShown(() => requestAnimationFrame(() => requestAnimationFrame(() => title.classList.add("is-in"))));
    });

    const covers = reducedMotion ? [] : [...document.querySelectorAll(".pg-cover")];
    if (covers.length) {
        const growCovers = () => {
            const vh = window.innerHeight;
            covers.forEach(cover => {
                const top = cover.getBoundingClientRect().top;
                const g = clamp((vh - top) / (vh * .75));
                cover.style.setProperty("--g", (g * g * (3 - 2 * g)).toFixed(4));
            });
        };
        onScroll(growCovers);
        window.addEventListener("resize", growCovers);
        growCovers();
    }

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    document.querySelectorAll(".pg-index").forEach(list => {
        if (!finePointer || reducedMotion) return;
        const float = document.createElement("div");
        float.className = "pg-index-float";
        float.setAttribute("aria-hidden", "true");
        list.append(float);
        const rows = [...list.querySelectorAll(".pg-index-row")];
        let x = 0;
        let y = 0;
        let fx = 0;
        let fy = 0;
        let raf = 0;
        let active = null;
        const follow = () => {
            fx += (x - fx) * .18;
            fy += (y - fy) * .18;
            float.style.transform = `translate3d(${fx.toFixed(1)}px, ${fy.toFixed(1)}px, 0)`;
            raf = Math.abs(x - fx) + Math.abs(y - fy) > .5 ? requestAnimationFrame(follow) : 0;
        };
        const move = event => {
            const rect = list.getBoundingClientRect();
            x = event.clientX - rect.left;
            y = event.clientY - rect.top;
            if (!raf) raf = requestAnimationFrame(follow);
        };
        rows.forEach(row => {
            const image = row.querySelector(".pg-index-img");
            if (!image) return;
            row.addEventListener("pointerenter", event => {
                const rect = list.getBoundingClientRect();
                if (!active) {
                    fx = x = event.clientX - rect.left;
                    fy = y = event.clientY - rect.top;
                    float.style.transform = `translate3d(${fx}px, ${fy}px, 0)`;
                }
                active = row;
                float.style.setProperty("--img", `url("${image.currentSrc || image.src}")`);
                float.classList.remove("is-swap");
                void float.offsetWidth;
                float.classList.add("is-on", "is-swap");
            });
        });
        list.addEventListener("pointermove", move);
        list.addEventListener("pointerleave", () => {
            active = null;
            float.classList.remove("is-on");
        });
    });

    document.querySelectorAll(".pg-stack").forEach(stack => {
        if (reducedMotion) return;
        const stick = stack.querySelector(".pg-stack-stick");
        const track = stack.querySelector(".pg-stack-track");
        const cards = [...stack.querySelectorAll(".pg-stack-card")];
        if (!stick || !track || !cards.length) return;
        stack.classList.add("is-ready");
        let slots = [];
        let center = { x: 0, y: 0 };
        const tilt = cards.map((card, i) => (i % 2 ? 1 : -1) * (3 + (i * 7 % 5)));
        const measure = () => {
            stack.classList.remove("is-live");
            track.style.height = "";
            cards.forEach(card => {
                ["transform", "width", "height", "z-index", "--cap-h"].forEach(prop => card.style.removeProperty(prop));
            });
            const edge = stick.getBoundingClientRect();
            const base = { left: edge.left + stick.clientLeft, top: edge.top + stick.clientTop };
            slots = cards.map(card => {
                const r = card.getBoundingClientRect();
                const cap = card.querySelector(".pg-stack-cap");
                return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, cap: cap ? cap.getBoundingClientRect().height : 0 };
            });
            const box = track.getBoundingClientRect();
            center = { x: box.left - base.left + box.width / 2, y: box.top - base.top + box.height / 2 };
            track.style.height = `${box.height}px`;
            stack.classList.add("is-live");
            cards.forEach((card, i) => {
                card.style.width = `${slots[i].w}px`;
                card.style.height = `${slots[i].h}px`;
                card.style.setProperty("--cap-h", `${slots[i].cap}px`);
            });
            render();
        };
        const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const liftMax = parseFloat(getComputedStyle(stack).getPropertyValue("--lift-max")) || 2.2;
        const render = () => {
            const rect = stack.getBoundingClientRect();
            const travel = rect.height - window.innerHeight;
            const p = travel > 0 ? clamp(-rect.top / travel) : 1;
            const n = cards.length;
            const stagger = Math.min(.025, .1 / Math.max(1, n - 1));
            const lift = Math.min(liftMax, Math.max(1, (stick.clientHeight * .5) / (slots[0] ? slots[0].h : 1)));
            cards.forEach((card, i) => {
                const s = slots[i];
                const drop = i === 0 ? 1 : clamp((p - (i - 1) * (.5 / n)) / (.5 / n + .08));
                const spread = ease(clamp((p - .55 - i * stagger) / .35));
                const sx = center.x - s.w / 2;
                const sy = center.y - s.h / 2;
                const x = sx + (s.x - sx) * spread;
                const y = sy + (s.y - sy) * spread + (1 - ease(drop)) * window.innerHeight * .9;
                const r = tilt[i] * (1 - spread);
                const grow = 1 + (lift - 1) * (1 - spread);
                card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${grow.toFixed(3)})`;
                card.style.zIndex = String(i + 1);
                card.classList.toggle("is-dealt", spread > .98);
            });
        };
        onScroll(render);
        window.addEventListener("resize", measure);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
        window.addEventListener("load", measure);
        measure();
    });

    const slowLink = () => {
        const link = navigator.connection;
        let asked = "";
        try {
            asked = sessionStorage.getItem("hx-net") || "";
        } catch {}
        return asked === "lite" || (window.HXNet && window.HXNet.lite) || (link && (link.saveData || /2g/.test(link.effectiveType || "")));
    };
    const warm = () => {
        if (slowLink()) return;
        let waiting = [...document.querySelectorAll("img[loading='lazy']")];
        let due = 0;
        const check = () => {
            due = 0;
            const reach = window.innerHeight * 2;
            waiting = waiting.filter(image => {
                const box = image.getBoundingClientRect();
                if (box.top > reach || box.bottom < -window.innerHeight) return true;
                image.loading = "eager";
                if (image.decode) image.decode().catch(() => {});
                return false;
            });
            if (!waiting.length) window.removeEventListener("scroll", queue);
        };
        const queue = () => {
            if (!due) due = requestAnimationFrame(check);
        };
        window.addEventListener("scroll", queue, { passive: true });
        check();
    };
    const goodLink = () => {
        if (slowLink()) return false;
        if (window.HXNet) return window.HXNet.probe.done;
        try {
            const kept = JSON.parse(sessionStorage.getItem("hx-probe") || "null");
            if (kept) return kept.down >= 1.5 && kept.rtt <= 450;
        } catch {}
        const link = navigator.connection;
        return Boolean(link && link.effectiveType === "4g" && link.downlink >= 1.5);
    };
    const fetchAhead = () => {
        if (!goodLink()) return;
        const distance = image => {
            const box = image.getBoundingClientRect();
            return Math.max(box.top - window.innerHeight, -box.bottom, 0);
        };
        const [next] = [...document.querySelectorAll("img[loading='lazy']")].filter(image => !image.complete && image.getClientRects().length).map(image => [distance(image), image]).sort((a, b) => a[0] - b[0]);
        if (!next) return;
        const image = next[1];
        const moveOn = () => {
            clearTimeout(limit);
            idle(fetchAhead);
        };
        const limit = setTimeout(() => image.removeEventListener("load", moveOn), STALL_WAIT);
        image.addEventListener("load", moveOn, { once: true });
        image.loading = "eager";
    };
    const idle = fn => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 600));
    const pages = new Map();
    const plain = path => path.replace(/index\.html$/, "").replace(/\.html$/, "");
    const pageOf = link => {
        try {
            const url = new URL(link.getAttribute("href"), location.href);
            if (url.origin !== location.origin || plain(url.pathname) === plain(location.pathname) || !/(\.html|\/[^/.]*)$/.test(url.pathname)) return null;
            return url.pathname;
        } catch {
            return null;
        }
    };
    const readPage = path => {
        if (!pages.has(path)) pages.set(path, fetch(path, { priority: "low" }).then(response => (response.ok ? response.text() : "")).then(text => (text ? new DOMParser().parseFromString(text, "text/html") : null)).catch(() => null));
        return pages.get(path);
    };
    const absolute = (path, value) => new URL(value, new URL(path, location.href)).href;
    const take = urls => urls.reduce((chain, url) => chain.then(() => fetch(url, { priority: "low" }).then(response => response.arrayBuffer()).catch(() => {})), Promise.resolve());
    const prepPages = () => {
        if (slowLink() || !window.fetch || !window.DOMParser) return;
        const paths = [...new Set([...document.querySelectorAll("a[href]")].map(pageOf).filter(Boolean))];
        if ((location.protocol === "https:" || navigator.userAgentData) && window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("speculationrules")) {
            const rules = document.createElement("script");
            rules.type = "speculationrules";
            rules.textContent = JSON.stringify({ prefetch: [{ source: "list", urls: paths }] });
            document.head.append(rules);
        }
        const files = "link[rel='stylesheet'][href], script[src]";
        const have = new Set([...document.querySelectorAll(files)].map(node => node.href || node.src));
        const fresh = url => !have.has(url) && have.add(url);
        paths.reduce((chain, path) => chain.then(() => readPage(path)).then(doc => doc && take([...doc.querySelectorAll(files)].map(node => absolute(path, node.getAttribute("href") || node.getAttribute("src"))).filter(fresh))), Promise.resolve());
    };
    const warmed = new Set();
    const prepImages = event => {
        const link = event.target.closest && event.target.closest("a[href]");
        const path = link && pageOf(link);
        if (!path || warmed.has(path) || slowLink() || !window.fetch || !window.DOMParser) return;
        warmed.add(path);
        readPage(path).then(doc => {
            if (!doc) return;
            [...doc.querySelectorAll("img:not([loading='lazy'])")].forEach(node => {
                const image = new Image();
                if (node.getAttribute("sizes")) image.sizes = node.getAttribute("sizes");
                if (node.getAttribute("srcset")) image.srcset = node.getAttribute("srcset").split(",").map(part => part.trim().replace(/^\S+/, url => absolute(path, url))).join(", ");
                if (node.getAttribute("src")) image.src = absolute(path, node.getAttribute("src"));
            });
        });
    };
    ["pointerover", "focusin", "touchstart"].forEach(type => document.addEventListener(type, prepImages, { passive: true }));
    const settled = () => (window.HXNet && window.HXNet.probeReady ? window.HXNet.probeReady : Promise.resolve()).then(() => idle(() => {
        warm();
        fetchAhead();
        fetchAhead();
        idle(prepPages);
    }));
    if (document.readyState === "complete") settled();
    else window.addEventListener("load", settled, { once: true });
})();
