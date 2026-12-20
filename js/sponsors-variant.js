(function () {
    var v = new URLSearchParams(location.search).get("v");
    document.body.dataset.spv = /^[b-f]$/.test(v) ? v : "a";
})();
