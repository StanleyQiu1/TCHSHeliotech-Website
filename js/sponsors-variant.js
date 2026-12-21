(function () {
    var v = new URLSearchParams(location.search).get("v");
    document.body.dataset.spv = /^[b-f]$/.test(v) ? v : "a";
    var em = new URLSearchParams(location.search).get("em");
    document.body.dataset.em = /^[abc]$/.test(em) ? em : "a";
})();
