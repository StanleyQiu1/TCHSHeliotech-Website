(function () {
    var MAPS = {
        about: [['.ab-lead', 'rise'], ['.ab-team', 'pop', 70], ['.ab-roster-row', 'left', 70]]
    };
    var cls = (document.body.className.match(/page-([a-z]+)/) || [])[1];
    var map = MAPS[cls] || [];
    if (!map.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var els = [];
    map.forEach(function (m) {
        document.querySelectorAll(m[0]).forEach(function (el, i) {
            el.setAttribute('data-bd', m[1]);
            el.style.setProperty('--bd-d', (m[2] ? i * m[2] : 0) + 'ms');
            els.push(el);
        });
    });
    var io = new IntersectionObserver(function (list) {
        list.forEach(function (e) {
            if (e.isIntersecting || e.boundingClientRect.top < 0) {
                e.target.classList.add('is-bd');
                io.unobserve(e.target);
            }
        });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    document.documentElement.classList.add('bd-arm');
    els.forEach(function (el) { io.observe(el); });
})();
