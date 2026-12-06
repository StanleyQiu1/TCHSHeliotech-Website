(() => {
    const table = document.querySelector(".sp-matrix");
    if (!table || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let current = "";
    table.addEventListener("pointerover", event => {
        const cell = event.target.closest("td, thead th");
        const index = cell ? cell.cellIndex : 0;
        const next = index > 0 ? String(index) : "";
        if (next === current) return;
        current = next;
        if (next) table.dataset.col = next;
        else delete table.dataset.col;
    });
    table.addEventListener("pointerleave", () => {
        current = "";
        delete table.dataset.col;
    });
})();
