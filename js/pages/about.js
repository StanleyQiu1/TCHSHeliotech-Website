(() => {
    const panels = [...document.querySelectorAll(".ab-panel")];
    if (!panels.length) return;
    const stacked = window.matchMedia("(max-width: 760px)");
    const activate = panel => {
        if (stacked.matches) return;
        panels.forEach(item => item.classList.toggle("is-active", item === panel));
    };
    panels.forEach(panel => {
        panel.addEventListener("pointerenter", event => {
            if (event.pointerType === "mouse") activate(panel);
        });
        panel.addEventListener("focusin", () => activate(panel));
        panel.addEventListener("click", event => {
            if (stacked.matches || panel.classList.contains("is-active")) return;
            event.preventDefault();
            activate(panel);
        });
    });
})();
