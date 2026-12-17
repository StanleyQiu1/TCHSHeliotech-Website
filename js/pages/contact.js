(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const copyStatus = document.getElementById("ct-copy-status");
    document.querySelectorAll(".ct-copy").forEach(button => {
        const label = button.querySelector(".ct-copy-label");
        let timer = 0;
        const fallbackCopy = text => {
            const area = document.createElement("textarea");
            area.value = text;
            area.setAttribute("readonly", "");
            area.style.position = "fixed";
            area.style.opacity = "0";
            document.body.appendChild(area);
            area.select();
            let ok = false;
            try {
                ok = document.execCommand("copy");
            } catch (error) {
                ok = false;
            }
            area.remove();
            return ok;
        };
        const done = ok => {
            clearTimeout(timer);
            button.classList.toggle("is-done", ok);
            label.textContent = ok ? "Copied" : "Copy";
            if (copyStatus) {
                copyStatus.textContent = ok ? "Email address copied." : "Copy is blocked in this browser. The address is selected so you can copy it.";
            }
            if (!ok) {
                const value = button.parentElement.querySelector(".ct-hl");
                if (value) {
                    const range = document.createRange();
                    range.selectNodeContents(value);
                    const selection = window.getSelection();
                    selection.removeAllRanges();
                    selection.addRange(range);
                }
                return;
            }
            timer = setTimeout(() => {
                button.classList.remove("is-done");
                label.textContent = "Copy";
                if (copyStatus) copyStatus.textContent = "";
            }, 1800);
        };
        button.addEventListener("click", () => {
            const text = button.dataset.copy;
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(text).then(() => done(true), () => done(fallbackCopy(text)));
            } else {
                done(fallbackCopy(text));
            }
        });
    });

    const list = document.querySelector("[data-ct-list]");
    const later = list && !reduced && "IntersectionObserver" in window
        ? [...list.children].filter(row => row.getBoundingClientRect().top > window.innerHeight)
        : [];
    if (later.length) {
        later.forEach(row => row.classList.add("is-armed"));
        let pending = later.slice();
        const reveal = () => {
            const edge = window.innerHeight;
            const entering = pending.filter(row => {
                const box = row.getBoundingClientRect();
                return box.top < edge - box.height * .35;
            });
            if (!entering.length) return;
            pending = pending.filter(row => !entering.includes(row));
            if (!pending.length) listObserver.disconnect();
            entering.forEach((row, index) => {
                row.style.setProperty("--ct-i", index);
                requestAnimationFrame(() => row.classList.add("is-in"));
                setTimeout(() => {
                    row.classList.remove("is-armed", "is-in");
                    row.style.removeProperty("--ct-i");
                }, 240 + index * 40 + 160);
            });
        };
        const listObserver = new IntersectionObserver(reveal, { threshold: Array.from({ length: 21 }, (_, step) => step / 20) });
        listObserver.observe(list);
    }

    const form = document.querySelector("[data-ct-form]");
    if (!form) return;

    const write = form.closest(".ct-write");
    const photo = document.querySelector(".ct-photo");
    const layers = photo ? [...photo.querySelectorAll(".ct-photo-img")] : [];
    const bands = photo ? [...photo.querySelectorAll(".ct-bands i")] : [];
    let shown = layers.find(img => img.classList.contains("is-top"));
    let busy = false;
    let queued = null;

    const sourceFor = input => {
        const name = input.dataset.photo;
        const width = input.dataset.w;
        const portrait = "portrait" in input.dataset;
        return {
            src: `images/gallery/800w/${name}.webp`,
            srcset: portrait
                ? `images/gallery/800w/${name}.webp 800w, images/gallery/${name}.webp ${width}w`
                : `images/gallery/800w/${name}.webp 800w, images/gallery/1280w/${name}.webp 1280w, images/gallery/${name}.webp ${width}w`
        };
    };

    const wipe = atCover => {
        if (reduced || !bands.length || typeof bands[0].animate !== "function") {
            atCover();
            return Promise.resolve();
        }
        const count = bands.length;
        const leg = 48;
        const inStep = 24;
        const outStep = 12;
        const cover = (count - 1) * inStep + leg;
        const hold = 16;
        const total = cover + hold + (count - 1) * outStep + leg;
        const runs = bands.map((band, index) => {
            const order = count - 1 - index;
            const inAt = order * inStep;
            const outAt = cover + hold + order * outStep;
            return band.animate([
                { offset: 0, transform: "scaleY(0)", transformOrigin: "50% 100%" },
                { offset: inAt / total, transform: "scaleY(0)", transformOrigin: "50% 100%", easing: "steps(3, jump-end)" },
                { offset: (inAt + leg) / total, transform: "scaleY(1)", transformOrigin: "50% 100%" },
                { offset: outAt / total, transform: "scaleY(1)", transformOrigin: "50% 0%", easing: "steps(3, jump-end)" },
                { offset: (outAt + leg) / total, transform: "scaleY(0)", transformOrigin: "50% 0%" },
                { offset: 1, transform: "scaleY(0)", transformOrigin: "50% 0%" }
            ], { duration: total, fill: "none" });
        });
        const clock = runs[0];
        let covered = false;
        const watch = () => {
            if (covered) return;
            if ((clock.currentTime || 0) >= cover || clock.playState === "finished") {
                covered = true;
                atCover();
                return;
            }
            requestAnimationFrame(watch);
        };
        requestAnimationFrame(watch);
        return Promise.all(runs.map(run => run.finished)).then(() => {
            if (!covered) {
                covered = true;
                atCover();
            }
        });
    };

    const settle = () => {
        busy = false;
        if (queued) {
            const input = queued;
            queued = null;
            swap(input);
        }
    };

    const swap = input => {
        if (!shown || !input || !input.dataset.photo) return;
        if (busy) {
            queued = input;
            return;
        }
        if (shown.dataset.topic === input.value) return;
        const next = layers.find(img => img !== shown);
        const prev = shown;
        const source = sourceFor(input);
        busy = true;
        next.classList.remove("is-top");
        next.sizes = prev.sizes;
        next.srcset = source.srcset;
        next.src = source.src;
        next.dataset.topic = input.value;
        const ready = next.decode ? next.decode() : Promise.resolve();
        ready.then(() => wipe(() => {
            next.classList.add("is-top");
            prev.classList.remove("is-top");
            shown = next;
        })).then(settle, () => {
            busy = false;
            queued = null;
        });
    };

    const thanks = { value: "sent", dataset: { photo: "team-around-cruiser", w: "2022" } };

    const topics = [...form.querySelectorAll('input[name="topic"]')];
    topics.forEach(input => input.addEventListener("change", () => {
        if (input.checked) swap(input);
    }));

    const warm = () => {
        topics.slice(1).forEach(input => {
            const source = sourceFor(input);
            const img = new Image();
            img.sizes = shown ? shown.sizes : "100vw";
            img.srcset = source.srcset;
            img.src = source.src;
        });
    };
    if (document.readyState === "complete") {
        setTimeout(warm, 600);
    } else {
        window.addEventListener("load", () => setTimeout(warm, 600), { once: true });
    }

    form.setAttribute("novalidate", "");

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const rules = {
        name: value => value ? "" : "Enter your name.",
        email: value => {
            if (!value) return "Enter your email address so we can reply.";
            return emailPattern.test(value) ? "" : "Enter a full email address, like name@example.com.";
        },
        message: value => value ? "" : "Write a message so we know how to help."
    };

    const fields = Object.keys(rules).map(name => {
        const control = form.elements[name];
        const wrap = control.closest(".ct-field");
        return {
            name,
            control,
            wrap,
            label: wrap.querySelector(".ct-label").textContent.trim().toLowerCase(),
            error: document.getElementById(`${name}-error`),
            touched: false
        };
    });

    const setError = (field, message) => {
        const invalid = Boolean(message);
        field.wrap.classList.toggle("is-invalid", invalid);
        if (invalid) {
            field.control.setAttribute("aria-invalid", "true");
            if (field.error.textContent !== message || field.error.hidden) {
                field.error.hidden = true;
                field.error.textContent = message;
                field.error.hidden = false;
            }
        } else {
            field.control.removeAttribute("aria-invalid");
            field.error.hidden = true;
            field.error.textContent = "";
        }
        return !invalid;
    };

    const check = field => setError(field, rules[field.name](field.control.value.trim()));

    const clear = field => {
        field.touched = false;
        setError(field, "");
    };

    fields.forEach(field => {
        field.control.addEventListener("input", () => {
            field.touched = true;
            if (field.wrap.classList.contains("is-invalid")) check(field);
        });
        field.control.addEventListener("blur", () => {
            if (field.touched || field.control.value.trim()) check(field);
        });
    });

    const status = form.querySelector(".ct-status");
    const submit = form.querySelector(".ct-submit");
    const submitLabel = submit.querySelector(".ct-submit-label");
    const fieldsBox = form.querySelector(".ct-fields");
    const sent = form.querySelector(".ct-sent");
    const again = form.querySelector(".ct-again");
    let sending = false;

    const setBusy = on => {
        sending = on;
        if (on) {
            submit.setAttribute("aria-disabled", "true");
            submitLabel.textContent = "Sending";
        } else {
            submit.removeAttribute("aria-disabled");
            submitLabel.textContent = "Send message";
        }
    };

    const address = "tchsheliotech@tcusd.net";

    const say = (lead, tail) => {
        status.textContent = "";
        status.appendChild(document.createTextNode(`${lead} ${tail} `));
        const link = document.createElement("a");
        link.href = `mailto:${address}`;
        link.textContent = address;
        status.appendChild(link);
        status.appendChild(document.createTextNode("."));
    };

    const showFailure = () => say("Your message did not send.", "Check your connection and try again, or email");

    const sentence = text => {
        const trimmed = String(text).trim().replace(/[.\s]+$/, "");
        return trimmed ? `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}.` : "";
    };

    const showRejected = errors => {
        const others = [];
        const flagged = [];
        errors.forEach(item => {
            const detail = item && item.message ? String(item.message).trim().replace(/[.\s]+$/, "") : "";
            const field = item && fields.find(entry => entry.name === item.field);
            if (field) {
                field.touched = true;
                setError(field, `Check your ${field.label}: ${detail || "this was not accepted"}.`);
                if (!flagged.includes(field)) flagged.push(field);
            } else if (detail) {
                others.push(sentence(detail));
            }
        });
        const parts = [];
        if (flagged.length) parts.push(flagged.length === 1 ? "One field needs attention." : `${flagged.length} fields need attention.`);
        parts.push(...others);
        say(parts.join(" "), "If it still will not send, email");
        const first = fields.find(field => flagged.includes(field));
        if (first) first.control.focus();
    };

    const nativePost = () => {
        form.removeAttribute("novalidate");
        HTMLFormElement.prototype.submit.call(form);
    };

    window.addEventListener("pageshow", event => {
        if (!event.persisted) return;
        form.setAttribute("novalidate", "");
        setBusy(false);
    });

    const showSent = () => {
        form.reset();
        fields.forEach(clear);
        form.classList.add("is-sent");
        if (write) write.classList.add("is-sent");
        sent.hidden = false;
        swap(thanks);
        sent.focus({ preventScroll: true });
        const wide = write && window.matchMedia("(min-width: 960px)").matches;
        const target = wide ? write : sent;
        if (window.HX && window.HX.lenis) window.HX.lenis.scrollTo(target, { offset: -80 });
        else target.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
    };

    form.addEventListener("submit", event => {
        event.preventDefault();
        if (sending) return;
        status.textContent = "";
        const results = fields.map(field => {
            field.touched = true;
            return check(field);
        });
        const firstBad = fields[results.indexOf(false)];
        if (firstBad) {
            const count = results.filter(ok => !ok).length;
            status.textContent = count === 1 ? "One field needs attention." : `${count} fields need attention.`;
            firstBad.control.focus();
            return;
        }

        setBusy(true);
        const controller = "AbortController" in window ? new AbortController() : null;
        let timedOut = false;
        const timeout = setTimeout(() => {
            timedOut = true;
            if (controller) controller.abort();
        }, 15000);
        fetch(form.action, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" },
            signal: controller ? controller.signal : undefined
        }).then(response => {
            clearTimeout(timeout);
            if (response.ok) {
                setBusy(false);
                showSent();
                return;
            }
            return response.json().catch(() => null).then(data => {
                const errors = data && Array.isArray(data.errors) ? data.errors : [];
                if (!errors.some(item => item && item.field)) {
                    nativePost();
                    return;
                }
                setBusy(false);
                showRejected(errors);
            });
        }, () => {
            clearTimeout(timeout);
            if (timedOut || navigator.onLine === false) {
                setBusy(false);
                showFailure();
                return;
            }
            nativePost();
        });
    });

    again.addEventListener("click", () => {
        sent.hidden = true;
        form.classList.remove("is-sent");
        if (write) write.classList.remove("is-sent");
        status.textContent = "";
        fieldsBox.hidden = false;
        swap(topics.find(input => input.checked));
        form.elements.name.focus();
    });
})();
