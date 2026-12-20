(function () {
    var v = new URLSearchParams(location.search).get("v");
    document.body.dataset.spv = v === "b" || v === "c" ? v : "a";
})();
