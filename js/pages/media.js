(() => {
    "use strict";

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clamp = value => Math.min(1, Math.max(0, value));
    const pad = n => String(n).padStart(2, "0");

    const stair = (q, cols, rows, fromRight) => {
        const depth = cols + rows - 2;
        const points = [];
        const x = v => (fromRight ? 100 - v : v).toFixed(3) + "%";
        points.push(`${x(0)} 0%`);
        for (let c = 0; c < cols; c++) {
            const h = Math.max(0, Math.min(rows, Math.floor(q * (depth + 1) - c + 1e-6)));
            const y = (h / rows * 100).toFixed(3) + "%";
            points.push(`${x(c / cols * 100)} ${y}`, `${x((c + 1) / cols * 100)} ${y}`);
        }
        points.push(`${x(100)} 0%`);
        return `polygon(${points.join(", ")})`;
    };

    const wipe = (el, inner, opts) => {
        const { dir = 1, duration = 480, steps = 8, done } = opts;
        const narrow = window.innerWidth < 760;
        const cols = opts.cols || (narrow ? 4 : 8);
        const rows = opts.rows || (narrow ? 6 : 5);
        const fromRight = dir > 0;
        let raf = 0;
        let last = -1;
        let ended = false;
        const start = performance.now();
        const finish = () => {
            if (ended) return;
            ended = true;
            cancelAnimationFrame(raf);
            el.style.clipPath = "";
            el.style.webkitClipPath = "";
            if (inner) inner.style.transform = "";
            if (done) done();
        };
        const draw = s => {
            const q = s / steps;
            const shape = stair(q, cols, rows, fromRight);
            el.style.clipPath = shape;
            el.style.webkitClipPath = shape;
            if (inner) inner.style.transform = `scale(${(1.06 - .06 * q).toFixed(4)})`;
        };
        const tick = now => {
            const s = Math.min(steps, Math.floor((now - start) / (duration / steps)) + 1);
            if (s !== last) {
                last = s;
                if (s >= steps) {
                    finish();
                    return;
                }
                draw(s);
            }
            raf = requestAnimationFrame(tick);
        };
        draw(0);
        raf = requestAnimationFrame(tick);
        return { finish };
    };

    const cards = [...document.querySelectorAll(".md-card")];
    const photos = cards.map(card => {
        const img = card.querySelector("img");
        const spans = card.querySelectorAll("figcaption span");
        return {
            card,
            button: card.querySelector(".md-card-btn"),
            src: img.getAttribute("src"),
            srcset: img.getAttribute("srcset"),
            alt: img.getAttribute("alt"),
            caption: spans[0] ? spans[0].textContent : "",
            tag: spans[1] ? spans[1].textContent : ""
        };
    });

    const viewer = document.querySelector(".md-viewer");
    let openViewer = () => {};

    if (viewer && photos.length && typeof viewer.showModal === "function") {
        const stageEl = viewer.querySelector(".md-viewer-stage");
        const imgs = [...viewer.querySelectorAll(".md-viewer-img")];
        const now = viewer.querySelector(".md-viewer-now");
        const total = viewer.querySelector(".md-viewer-total");
        const text = viewer.querySelector(".md-viewer-text");
        const tag = viewer.querySelector(".md-viewer-tag");
        const posText = viewer.querySelector(".md-viewer-pos");
        const closeBtn = viewer.querySelector(".md-viewer-close");
        const prevBtn = viewer.querySelector(".md-viewer-prev");
        const nextBtn = viewer.querySelector(".md-viewer-next");
        let list = [];
        let pos = 0;
        let current = imgs[0];
        let trigger = null;
        let running = null;
        let token = 0;
        let closing = false;

        const load = (img, p) => {
            img.sizes = "100vw";
            img.srcset = p.srcset;
            img.src = p.src;
        };
        const label = () => {
            const p = photos[list[pos]];
            now.textContent = pad(pos + 1);
            total.textContent = pad(list.length);
            text.textContent = p.caption;
            tag.textContent = p.tag;
            posText.textContent = `, photo ${pos + 1} of ${list.length}`;
        };
        const setCurrent = (img, p) => {
            imgs.forEach(other => {
                other.classList.remove("is-current", "is-incoming");
                other.alt = "";
                other.setAttribute("aria-hidden", "true");
                other.style.transform = "";
                other.style.transition = "";
            });
            img.classList.add("is-current");
            img.alt = p.alt;
            img.removeAttribute("aria-hidden");
            current = img;
        };
        const go = delta => {
            if (!list.length || closing || !delta) return;
            if (running) running.finish();
            pos = (pos + delta + list.length) % list.length;
            const p = photos[list[pos]];
            const incoming = imgs.find(img => img !== current);
            const outgoing = current;
            load(incoming, p);
            label();
            if (reduced) {
                setCurrent(incoming, p);
                return;
            }
            const mine = ++token;
            incoming.style.clipPath = "polygon(0 0, 0 0, 0 0)";
            incoming.style.webkitClipPath = "polygon(0 0, 0 0, 0 0)";
            incoming.classList.add("is-incoming");
            const ready = incoming.decode ? incoming.decode().catch(() => {}) : Promise.resolve();
            const timeout = new Promise(resolve => setTimeout(resolve, 220));
            const pending = { finish: () => { token++; setCurrent(incoming, p); incoming.style.clipPath = ""; incoming.style.webkitClipPath = ""; running = null; } };
            running = pending;
            Promise.race([ready, timeout]).then(() => {
                if (mine !== token) return;
                running = wipe(incoming, null, {
                    dir: delta,
                    duration: 240,
                    steps: 6,
                    done: () => {
                        if (outgoing) outgoing.style.transform = "";
                        setCurrent(incoming, p);
                        running = null;
                    }
                });
            });
        };

        const rectInset = el => {
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const w = window.innerWidth;
            const h = window.innerHeight;
            if (r.bottom < 0 || r.top > h || r.width === 0) return null;
            return `inset(${Math.max(0, r.top)}px ${Math.max(0, w - r.right)}px ${Math.max(0, h - r.bottom)}px ${Math.max(0, r.left)}px)`;
        };

        openViewer = (index, from, scope) => {
            list = scope && scope.includes(index) ? scope : photos.map((_, i) => i);
            pos = Math.max(0, list.indexOf(index));
            trigger = from || null;
            closing = false;
            const p = photos[list[pos]];
            load(imgs[0], p);
            setCurrent(imgs[0], p);
            label();
            document.documentElement.style.overflow = "hidden";
            if (window.HX) window.HX.stop();
            viewer.showModal();
            closeBtn.focus({ preventScroll: true });
            const start = rectInset(trigger);
            if (!reduced && start && viewer.animate) {
                viewer.animate([{ clipPath: start }, { clipPath: "inset(0px 0px 0px 0px)" }], { duration: 280, easing: "steps(5, end)" });
            }
        };

        const finishClose = () => {
            viewer.close();
            document.documentElement.style.overflow = "";
            if (window.HX) window.HX.start();
            closing = false;
            const back = trigger && document.contains(trigger) && trigger.matches("button, a") ? trigger : document.querySelector(".md-stage-open");
            if (back) back.focus({ preventScroll: true });
        };
        const closeViewer = () => {
            if (closing || !viewer.open) return;
            closing = true;
            if (running) running.finish();
            const end = rectInset(trigger);
            if (!reduced && end && viewer.animate) {
                const anim = viewer.animate([{ clipPath: "inset(0px 0px 0px 0px)" }, { clipPath: end }], { duration: 200, easing: "steps(4, end)", fill: "forwards" });
                anim.onfinish = () => {
                    finishClose();
                    anim.cancel();
                };
            } else {
                finishClose();
            }
        };

        closeBtn.addEventListener("click", closeViewer);
        prevBtn.addEventListener("click", () => go(-1));
        nextBtn.addEventListener("click", () => go(1));
        viewer.addEventListener("cancel", event => {
            event.preventDefault();
            closeViewer();
        });
        viewer.addEventListener("close", () => {
            document.documentElement.style.overflow = "";
            if (window.HX) window.HX.start();
        });
        viewer.addEventListener("keydown", event => {
            if (event.key === "ArrowRight") {
                event.preventDefault();
                go(1);
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                go(-1);
            } else if (event.key === "Home") {
                event.preventDefault();
                go(-pos);
            } else if (event.key === "End") {
                event.preventDefault();
                go(list.length - 1 - pos);
            } else if (event.key === "Escape") {
                event.preventDefault();
                closeViewer();
            } else if (event.key === "Tab") {
                const focusables = [closeBtn, prevBtn, nextBtn];
                const i = focusables.indexOf(document.activeElement);
                event.preventDefault();
                const next = i === -1 ? 0 : (i + (event.shiftKey ? -1 : 1) + focusables.length) % focusables.length;
                focusables[next].focus();
            }
        });

        let drag = null;
        stageEl.addEventListener("pointerdown", event => {
            if (drag || (event.pointerType === "mouse" && event.button !== 0)) return;
            drag = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, live: false, history: [{ x: event.clientX, t: event.timeStamp }] };
        });
        stageEl.addEventListener("pointermove", event => {
            if (!drag || event.pointerId !== drag.id) return;
            const dx = event.clientX - drag.x;
            const dy = event.clientY - drag.y;
            if (!drag.live) {
                if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
                drag.live = true;
                if (running) running.finish();
                try {
                    stageEl.setPointerCapture(drag.id);
                } catch (error) {
                    drag.uncaptured = true;
                }
                current.style.transition = "none";
            }
            drag.dx = dx;
            drag.history.push({ x: event.clientX, t: event.timeStamp });
            if (drag.history.length > 6) drag.history.shift();
            if (!reduced) current.style.transform = `translate3d(${dx.toFixed(1)}px, 0, 0)`;
        });
        const release = event => {
            if (!drag || event.pointerId !== drag.id) return;
            const d = drag;
            drag = null;
            if (!d.live) return;
            const first = d.history[0];
            const lastPoint = d.history[d.history.length - 1];
            const dt = Math.max(1, lastPoint.t - first.t);
            const v = (lastPoint.x - first.x) / dt;
            const commit = event.type !== "pointercancel" && (Math.abs(d.dx) > 60 || Math.abs(v) > .4);
            if (commit) {
                go(d.dx < 0 || (Math.abs(d.dx) <= 60 && v < 0) ? 1 : -1);
            } else {
                current.style.transition = "transform 200ms cubic-bezier(.23, 1, .32, 1)";
                current.style.transform = "";
            }
        };
        stageEl.addEventListener("pointerup", release);
        stageEl.addEventListener("pointercancel", release);

        const visibleScope = () => photos.map((p, i) => (p.card.hidden ? -1 : i)).filter(i => i >= 0);
        photos.forEach((p, i) => {
            p.button.addEventListener("click", () => openViewer(i, p.button, visibleScope()));
        });
    }

    const stage = document.querySelector(".md-stage");
    if (stage) {
        const slides = [...stage.querySelectorAll(".md-slide")];
        const frame = stage.querySelector(".md-stage-frame");
        const nowEl = stage.querySelector(".md-stage-now");
        const openBtn = stage.querySelector(".md-stage-open");
        const prev = stage.querySelector(".md-stage-prev");
        const next = stage.querySelector(".md-stage-next");
        const live = !reduced;
        stage.classList.add(live ? "is-live" : "is-manual");
        if (!live) frame.setAttribute("aria-live", "polite");
        let active = 0;
        let running = null;
        const warm = () => slides.forEach(slide => {
            const img = slide.querySelector("img");
            if (img.loading === "lazy") img.loading = "eager";
        });
        if ("IntersectionObserver" in window) {
            const warmer = new IntersectionObserver(entries => {
                if (!entries.some(entry => entry.isIntersecting)) return;
                warmer.disconnect();
                warm();
            }, { rootMargin: "100% 0px" });
            warmer.observe(stage);
        } else {
            warm();
        }

        const show = (index, dir) => {
            if (index === active) return;
            if (running) running.finish();
            const from = slides[active];
            const to = slides[index];
            slides.forEach(slide => slide.classList.remove("is-prev"));
            from.classList.remove("is-active");
            to.classList.add("is-active");
            active = index;
            if (!live) {
                nowEl.textContent = pad(index + 1);
                return;
            }
            from.classList.add("is-prev");
            running = wipe(to, to.querySelector("img"), {
                dir,
                duration: 480,
                steps: 8,
                done: () => {
                    nowEl.textContent = pad(index + 1);
                    from.classList.remove("is-prev");
                    running = null;
                }
            });
        };

        let frameReq = 0;
        const travel = () => stage.offsetHeight - window.innerHeight;
        const update = () => {
            frameReq = 0;
            const rect = stage.getBoundingClientRect();
            const t = travel();
            const p = t > 0 ? clamp(-rect.top / t) : 0;
            const index = Math.min(slides.length - 1, Math.floor(p * slides.length));
            if (index !== active) show(index, index > active ? 1 : -1);
        };
        if (live) {
            if (window.HX) window.HX.onScroll(update);
            else window.addEventListener("scroll", () => {
                if (!frameReq) frameReq = requestAnimationFrame(update);
            }, { passive: true });
            window.addEventListener("resize", update);
            update();
        }

        const step = delta => {
            const index = (active + delta + slides.length) % slides.length;
            if (!live) {
                show(index, delta);
                return;
            }
            const top = stage.getBoundingClientRect().top + window.scrollY;
            const y = Math.round(top + travel() * (index + .5) / slides.length);
            if (window.HX && window.HX.lenis) window.HX.lenis.scrollTo(y, { duration: .9 });
            else window.scrollTo({ top: y, behavior: "smooth" });
        };
        prev.addEventListener("click", () => step(-1));
        next.addEventListener("click", () => step(1));

        const openActive = from => openViewer(Number(slides[active].dataset.photo), from);
        openBtn.addEventListener("click", () => openActive(openBtn));
        frame.addEventListener("click", () => openActive(frame));
    }

    const grid = document.querySelector(".md-grid");
    const filter = document.querySelector(".md-filter");
    const status = document.querySelector(".md-filter-status");
    if (grid && cards.length) {
        const tilt = cards.map((_, i) => ((i * 37) % 11 - 5) * 1.4);
        let dealt = reduced;
        let timers = [];
        const clearTimers = () => {
            timers.forEach(clearTimeout);
            timers = [];
        };
        const shown = () => cards.filter(card => !card.hidden);
        const pileTo = (list, point, animate) => {
            list.forEach((card, i) => {
                const cx = card.offsetLeft + card.offsetWidth / 2;
                const cy = card.offsetTop + card.offsetHeight / 2;
                card.style.transition = animate ? "transform 240ms cubic-bezier(.77, 0, .175, 1)" : "none";
                card.style.zIndex = String(i + 1);
                card.style.transform = `translate3d(${(point.x - cx).toFixed(1)}px, ${(point.y - cy).toFixed(1)}px, 0) rotate(${tilt[cards.indexOf(card)].toFixed(2)}deg)`;
            });
        };
        const deal = (list, after) => {
            void grid.offsetWidth;
            grid.classList.remove("is-piled");
            grid.classList.add("is-moving");
            list.forEach((card, i) => {
                card.style.transition = `transform 300ms cubic-bezier(.23, 1, .32, 1) ${i * 28}ms`;
                card.style.transform = "";
            });
            timers.push(setTimeout(() => {
                grid.classList.remove("is-moving");
                cards.forEach(card => {
                    card.style.transition = "";
                    card.style.zIndex = "";
                });
                if (after) after();
            }, 300 + list.length * 28 + 40));
        };
        const below = () => grid.getBoundingClientRect().top > window.innerHeight * .5;
        const place = () => {
            grid.classList.remove("is-piled");
            cards.forEach(card => {
                card.style.transition = "none";
                card.style.transform = "";
                card.style.zIndex = "";
            });
            void grid.offsetWidth;
            cards.forEach(card => {
                card.style.transition = "";
            });
        };
        const firstPile = () => {
            const y = Math.min(grid.offsetHeight / 2, window.innerHeight * .24);
            pileTo(shown(), { x: grid.offsetWidth / 2, y }, false);
            grid.classList.add("is-piled");
        };

        if (!dealt && "IntersectionObserver" in window && below()) {
            firstPile();
            const go = instant => {
                if (dealt) return;
                dealt = true;
                observer.disconnect();
                if (instant) place();
                else deal(shown());
            };
            const observer = new IntersectionObserver(entries => {
                const hit = entries.find(entry => entry.isIntersecting);
                if (hit) go(hit.boundingClientRect.top < 0);
            }, { rootMargin: "100000px 0px -50% 0px" });
            observer.observe(grid);
            grid.addEventListener("focusin", () => go(false));
            window.addEventListener("resize", () => {
                if (dealt) return;
                if (below()) firstPile();
                else go(true);
            });
        } else {
            dealt = true;
        }

        if (filter) {
            const buttons = [...filter.querySelectorAll("button")];
            let currentFilter = "all";
            const apply = f => cards.forEach(card => {
                card.hidden = !(f === "all" || card.dataset.cat === f);
            });
            const announce = (f, button) => {
                const n = shown().length;
                const name = button.querySelector("span").textContent;
                status.textContent = f === "all" ? `Showing all ${n} photos` : `Showing ${n} photos: ${name}`;
            };
            buttons.forEach(button => {
                button.addEventListener("click", () => {
                    const f = button.dataset.filter;
                    if (f === currentFilter) return;
                    currentFilter = f;
                    buttons.forEach(b => b.setAttribute("aria-pressed", String(b === button)));
                    clearTimers();
                    if (reduced || !dealt) {
                        apply(f);
                        if (!dealt) firstPile();
                        announce(f, button);
                        return;
                    }
                    const rect = grid.getBoundingClientRect();
                    const before = shown();
                    const point = {
                        x: grid.offsetWidth / 2,
                        y: Math.max(120, Math.min(rect.height - 120, window.innerHeight * .5 - rect.top))
                    };
                    const order = before.slice().sort((a, b) => {
                        const ma = f === "all" || a.dataset.cat === f ? 1 : 0;
                        const mb = f === "all" || b.dataset.cat === f ? 1 : 0;
                        return ma - mb;
                    });
                    grid.style.minHeight = `${grid.offsetHeight}px`;
                    grid.classList.add("is-moving");
                    pileTo(order, point, true);
                    timers.push(setTimeout(() => {
                        cards.forEach(card => {
                            if (card.hidden) card.style.transform = "";
                        });
                        apply(f);
                        const after = shown();
                        const rank = card => order.indexOf(card);
                        pileTo(after.slice().sort((a, b) => rank(a) - rank(b)), point, false);
                        announce(f, button);
                        deal(after, () => {
                            grid.style.minHeight = "";
                        });
                    }, 250));
                });
            });
        }
    }
})();
