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

    const form = document.querySelector("[data-ct-form]");
    if (!form) return;

    const photo = document.querySelector(".ct-photo");
    const layers = photo ? [...photo.querySelectorAll(".ct-photo-img")] : [];
    let shown = layers.find(img => img.classList.contains("is-top"));
    let busy = false;
    let queued = null;

    const sourceFor = input => {
        const name = input.dataset.photo;
        const portrait = input.hasAttribute("data-portrait");
        return {
            src: `images/gallery/800w/${name}.jpg`,
            srcset: portrait
                ? `images/gallery/800w/${name}.jpg 800w, images/gallery/${name}.jpg 904w`
                : `images/gallery/800w/${name}.jpg 800w, images/gallery/1280w/${name}.jpg 1280w, images/gallery/${name}.jpg 2022w`
        };
    };

    const finish = (next, prev) => {
        prev.classList.remove("is-top");
        next.classList.remove("is-in");
        next.classList.add("is-top");
        shown = next;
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
        next.classList.remove("is-top", "is-in");
        next.sizes = prev.sizes;
        next.srcset = source.srcset;
        next.src = source.src;
        next.dataset.topic = input.value;
        const ready = next.decode ? next.decode() : Promise.resolve();
        ready.then(() => {
            next.getBoundingClientRect();
            requestAnimationFrame(() => {
                next.classList.add("is-in");
                if (reduced) {
                    finish(next, prev);
                    return;
                }
                let settled = false;
                const settle = () => {
                    if (settled) return;
                    settled = true;
                    finish(next, prev);
                };
                next.addEventListener("transitionend", settle, { once: true });
                setTimeout(settle, 360);
            });
        }, () => {
            busy = false;
            queued = null;
        });
    };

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
        return {
            name,
            control,
            wrap: control.closest(".ct-field"),
            error: document.getElementById(`${name}-error`),
            touched: false
        };
    });

    const check = field => {
        const message = rules[field.name](field.control.value.trim());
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

    const clear = field => {
        field.touched = false;
        field.wrap.classList.remove("is-invalid");
        field.control.removeAttribute("aria-invalid");
        field.error.hidden = true;
        field.error.textContent = "";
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

    const failText = "Your message did not send. Check your connection and try again, or email ";

    const showFailure = detail => {
        status.textContent = "";
        const text = document.createTextNode(detail ? `${detail} ` : failText);
        status.appendChild(text);
        if (!detail) {
            const link = document.createElement("a");
            link.href = "mailto:tchsheliotech@tcusd.net";
            link.textContent = "tchsheliotech@tcusd.net";
            status.appendChild(link);
            status.appendChild(document.createTextNode("."));
        }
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
        const timeout = setTimeout(() => controller && controller.abort(), 15000);
        fetch(form.action, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" },
            signal: controller ? controller.signal : undefined
        }).then(response => {
            clearTimeout(timeout);
            if (response.ok) {
                setBusy(false);
                form.reset();
                fields.forEach(clear);
                const first = topics.find(input => input.checked);
                if (first) swap(first);
                form.classList.add("is-sent");
                sent.hidden = false;
                sent.focus({ preventScroll: true });
                sent.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
                return;
            }
            return response.json().catch(() => ({})).then(data => {
                setBusy(false);
                const list = data && Array.isArray(data.errors) ? data.errors.map(item => item.message).filter(Boolean) : [];
                showFailure(list.length ? `${list.join(" ")}.`.replace(/\.\.$/, ".") : "");
            });
        }).catch(() => {
            clearTimeout(timeout);
            setBusy(false);
            showFailure("");
        });
    });

    again.addEventListener("click", () => {
        sent.hidden = true;
        form.classList.remove("is-sent");
        status.textContent = "";
        fieldsBox.hidden = false;
        form.elements.name.focus();
    });
})();
