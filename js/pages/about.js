(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wipes = [...document.querySelectorAll(".ab-wipe")];
    if (reduced || !wipes.length || !("IntersectionObserver" in window)) return;
    const seed = n => Math.abs(Math.sin(n * 91.345) * 43758.5453) % 1;
    const fill = blocks => {
        const narrow = window.innerWidth < 760;
        const cols = narrow ? 6 : 10;
        const rows = narrow ? 4 : 5;
        if (blocks.childElementCount === cols * rows) return;
        blocks.style.setProperty("--bx", cols);
        blocks.style.setProperty("--by", rows);
        const cells = [];
        for (let i = 0; i < cols * rows; i++) {
            const cell = document.createElement("i");
            const sweep = (i % cols) / (cols - 1);
            cell.style.setProperty("--bd", `${Math.round((sweep * .7 + seed(i + 1) * .3) * 720)}ms`);
            cells.push(cell);
        }
        blocks.replaceChildren(...cells);
    };
    wipes.forEach(wipe => {
        const frame = wipe.querySelector(".ab-wipe-frame");
        const blocks = document.createElement("div");
        blocks.className = "ab-wipe-blocks";
        blocks.setAttribute("aria-hidden", "true");
        fill(blocks);
        frame.append(blocks);
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            fill(blocks);
            void blocks.offsetWidth;
            wipe.classList.add("is-in");
        }, { threshold: .35 });
        observer.observe(wipe);
    });
})();
