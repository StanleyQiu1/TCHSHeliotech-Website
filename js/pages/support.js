(() => {
    document.querySelectorAll(".sp-tier").forEach(row => {
        const link = row.querySelector(".sp-tier-link");
        if (!link) return;
        row.addEventListener("click", event => {
            if (event.target.closest("a")) return;
            if (String(window.getSelection())) return;
            link.click();
        });
    });
})();
