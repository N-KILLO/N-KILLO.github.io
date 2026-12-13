/* 글별 조회수: body[data-views-api]의 Worker에서 숫자를 받아 [data-views] 요소에 채운다.
   글 페이지(body[data-views-hit])에서는 조회 1회를 보내되, 같은 글은 WINDOW_HOURS 안에 다시 보내지 않는다. */
(function () {
  var WINDOW_HOURS = 8;
  var b = document.body, api = b.getAttribute("data-views-api"), fmt = b.getAttribute("data-views-fmt") || "%s";
  var els = document.querySelectorAll("[data-views]");
  if (!api || !els.length) return;
  var lang = document.documentElement.lang || "ko";
  var paths = [];
  for (var i = 0; i < els.length; i++) { var p = els[i].getAttribute("data-views"); if (paths.indexOf(p) < 0) paths.push(p); }

  function show(map) {
    for (var i = 0; i < els.length; i++) {
      var e = els[i], n = map[e.getAttribute("data-views")];
      if (n == null || Number(n) < 1) continue; // 0은 표시하지 않음
      var s; try { s = Number(n).toLocaleString(lang); } catch (_) { s = String(n); }
      e.textContent = fmt.replace("%s", s);
      e.hidden = false;
    }
  }
  // 같은 글을 WINDOW_HOURS 안에 이미 보냈으면 false. 기록은 서버가 성공 응답을 준 뒤 mark()로 남긴다.
  function gate(p) {
    try {
      var t = Number(localStorage.getItem("views:" + p)) || 0;
      if (Date.now() - t < WINDOW_HOURS * 3600000) return false;
    } catch (_) { /* 저장소 막힌 환경: 서버 쪽 중복 제외만 적용 */ }
    return true;
  }
  function mark(p) {
    var now = Date.now();
    try {
      localStorage.setItem("views:" + p, String(now));
      // 오래된 기록 정리
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var key = localStorage.key(i);
        if (key && key.indexOf("views:") === 0 && now - (Number(localStorage.getItem(key)) || 0) > 7 * 86400000) localStorage.removeItem(key);
      }
    } catch (_) {}
  }

  var hit = b.getAttribute("data-views-hit"), first;
  if (hit && gate(hit)) {
    first = fetch(api + "/hit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ p: hit }), keepalive: true })
      .then(function (r) { if (!r.ok) throw new Error("hit " + r.status); return r.json(); })
      .then(function (j) {
        var m = {};
        if (j && typeof j.count === "number") { mark(hit); m[hit] = j.count; } // 성공했을 때만 8시간 기록 (실패하면 다음 방문에 다시 시도)
        return m;
      })
      .catch(function () { return {}; });
  } else {
    first = Promise.resolve({});
  }
  first.then(function (m) {
    var rest = paths.filter(function (p) { return !(p in m); });
    if (!rest.length) return m;
    return fetch(api + "/counts?p=" + encodeURIComponent(rest.join(",")))
      .then(function (r) { return r.json(); })
      .then(function (j) { for (var k in j) m[k] = j[k]; return m; })
      .catch(function () { return m; });
  }).then(show);
})();
