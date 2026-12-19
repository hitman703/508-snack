(function () {
  var DATA = window.__PRODUCTS__ || [];
  var $ = function (s) { return document.querySelector(s); };
  var state = { q: "", cat: "全部", tier: "全部", sort: "推荐", limit: 24 };

  var CATS = (function () {
    var m = {};
    DATA.forEach(function (p) { m[p.cat] = (m[p.cat] || 0) + 1; });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).map(function (c) { return { name: c, count: m[c] }; });
  })();
  var TIERS = ["优选", "标准", "特价", "清仓"];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) { return "$" + (Math.round(n * 100) / 100); }
  function qtyFmt(n) {
    n = Number(n) || 0;
    return (Math.abs(n - Math.round(n)) < 0.05 ? Math.round(n) : n.toFixed(1)).toLocaleString("en-US");
  }

  function renderCatChips() {
    var box = $("#cat-chips");
    var html = "";
    html += '<button type="button" class="chip' + (state.cat === "全部" ? " on" : "") + '" data-cat="全部">全部 <span class="cnt">' + DATA.length + "</span></button>";
    html += '<button type="button" class="chip' + (state.cat === "精选" ? " on" : "") + '" data-cat="精选">精选推荐</button>';
    CATS.forEach(function (c) {
      html += '<button type="button" class="chip' + (state.cat === c.name ? " on" : "") + '" data-cat="' + esc(c.name) + '">' + esc(c.name) + ' <span class="cnt">' + c.count + "</span></button>";
    });
    box.innerHTML = html;
    box.querySelectorAll(".chip").forEach(function (b) {
      b.addEventListener("click", function () { state.cat = b.getAttribute("data-cat"); state.limit = 24; renderCatChips(); render(); });
    });
  }

  function renderTierChips() {
    var box = $("#tier-chips");
    var counts = { "全部": DATA.length };
    TIERS.forEach(function (t) { counts[t] = DATA.filter(function (p) { return p.tier === t; }).length; });
    var html = "";
    ["全部"].concat(TIERS).forEach(function (t) {
      html += '<button type="button" class="chip' + (state.tier === t ? " on" : "") + '" data-tier="' + t + '">' + t + ' <span class="cnt">' + (counts[t] || 0) + "</span></button>";
    });
    box.innerHTML = html;
    box.querySelectorAll(".chip").forEach(function (b) {
      b.addEventListener("click", function () { state.tier = b.getAttribute("data-tier"); state.limit = 24; renderTierChips(); render(); });
    });
  }

  function getList() {
    var q = state.q.toLowerCase();
    var list = DATA.filter(function (p) {
      if (state.cat === "精选" && !p.featured) return false;
      if (state.cat !== "全部" && state.cat !== "精选" && p.cat !== state.cat) return false;
      if (state.tier !== "全部" && p.tier !== state.tier) return false;
      if (q) {
        var hay = (p.name + " " + p.name_en + " " + p.code + " " + p.brand + " " + p.spec + " " + p.cat).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    var s = state.sort;
    if (s === "效期最近") list.sort(function (a, b) { return a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : b.qty - a.qty; });
    else if (s === "效期最晚") list.sort(function (a, b) { return a.exp > b.exp ? -1 : a.exp < b.exp ? 1 : b.qty - a.qty; });
    else if (s === "单件最低") list.sort(function (a, b) { return (a.unit_price || 99) - (b.unit_price || 99) || b.qty - a.qty; });
    else if (s === "库存最多") list.sort(function (a, b) { return b.qty - a.qty; });
    return list;
  }

  function cardHTML(p) {
    var img = p.image
      ? '<img loading="lazy" src="img/' + esc(p.image) + '" alt="' + esc(p.name) + '">'
      : '<span>暂无图片</span>';
    return (
      '<article class="card" data-code="' + esc(p.code) + '">' +
        '<div class="card-img' + (p.image ? "" : " noimg") + '">' + img +
          '<span class="badge t-' + esc(p.tier) + '">' + esc(p.tier) + "</span></div>" +
        '<div class="card-body">' +
          '<p class="card-brand">' + esc(p.brand) + " · " + esc(p.cat) + "</p>" +
          '<h3 class="card-title">' + esc(p.name) + "</h3>" +
          '<p class="card-spec">' + esc(p.spec || "") + " · " + qtyFmt(p.units) + " " + esc(p.unit_label || "件") + "/箱</p>" +
          '<div class="card-foot">' +
            '<div class="price"><span class="cur">$</span><span class="num">' + p.price + '</span><span class="per">/箱</span>' +
              '<span class="unitp">每' + esc(p.unit_label || "件") + ' ' + (p.unit_price != null ? money(p.unit_price) : "—") + ' · 每磅 ' + (p.per_lb != null ? money(p.per_lb) : "—") + "</span></div>" +
            '<button type="button" class="ask" data-ask>询价</button>' +
          "</div>" +
          '<p class="card-meta"><span>效期 <b>' + esc(p.exp) + '</b></span><span>库存 <b>' + qtyFmt(p.qty) + " 箱</b></span></p>" +
        "</div>" +
      "</article>"
    );
  }

  function render() {
    var list = getList();
    var grid = $("#grid");
    if (!list.length) {
      grid.innerHTML = '<p class="empty">没找到符合条件的商品，换个关键词或筛选条件试试。</p>';
    } else {
      grid.innerHTML = list.slice(0, state.limit).map(cardHTML).join("");
    }
    $("#result-count").textContent = "共 " + list.length + " 款 · 整箱批发 · 更新 2026-12-18 · 价格/库存以客服确认为准";
    var more = $("#more");
    more.parentNode.classList.toggle("hide", list.length <= state.limit);
    grid.querySelectorAll(".card").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        var code = el.getAttribute("data-code");
        var p = DATA.filter(function (x) { return x.code === code; })[0];
        if (!p) return;
        if (ev.target.closest(".ask")) { ev.stopPropagation(); openModal(p); return; }
        openModal(p);
      });
    });
  }

  var current = null;
  function openModal(p) {
    current = p;
    var img = $("#m-img");
    if (p.image) { img.src = "img/" + p.image; img.alt = p.name; img.style.display = "block"; $("#m-noimg").style.display = "none"; }
    else { img.removeAttribute("src"); img.style.display = "none"; $("#m-noimg").style.display = "block"; }
    $("#m-brand").textContent = p.brand + " · " + p.cat + " · 第 " + p.rank + " 位";
    $("#m-title").textContent = p.name;
    $("#m-sub").textContent = (p.name_en && p.name_en !== p.name ? p.name_en + " · " : "") + (p.spec || "");
    $("#m-price").textContent = "$" + p.price + " / 箱";
    $("#m-units").textContent = qtyFmt(p.units) + " " + (p.unit_label || "件");
    var ul = document.getElementById("m-unit-label"); if (ul) ul.textContent = "折合每" + (p.unit_label || "件");
    $("#m-unit").textContent = p.unit_price != null ? "约 " + money(p.unit_price) + " / " + (p.unit_label || "件") : "—";
    var pl = document.getElementById("m-perlb"); if (pl) pl.textContent = p.per_lb != null ? money(p.per_lb) + " / 磅" : "—";
    var wl = document.getElementById("m-weight"); if (wl) wl.textContent = p.net_lb != null ? qtyFmt(p.net_lb) + " 磅 (" + qtyFmt(p.net_kg) + " kg)" : "—";
    $("#m-exp").textContent = p.exp;
    $("#m-qty").textContent = qtyFmt(p.qty) + " 箱";
    $("#m-code").textContent = p.code;
    $("#m-hint").textContent = "";
    var modal = $("#modal");
    modal.hidden = false;
    document.body.classList.add("lock");
  }
  function closeModal() { $("#modal").hidden = true; document.body.classList.remove("lock"); }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }

  $("#m-copy").addEventListener("click", function () {
    if (!current) return;
    var text = "【询价】" + current.name + "（" + current.code + "）\n规格：" + (current.spec || "") + "（" + qtyFmt(current.units) + "件/箱）\n整箱价：$" + current.price + "/箱\n效期至：" + current.exp + "\n想了解库存和取货方式，谢谢";
    copyText(text).then(function () { $("#m-hint").textContent = "已复制，发给客服微信即可"; });
  });
  $("#modal").addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeModal(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

  $("#search").addEventListener("input", function (e) { state.q = e.target.value.trim(); state.limit = 24; render(); });
  $("#sort").addEventListener("change", function (e) { state.sort = e.target.value; state.limit = 24; render(); });
  $("#more").addEventListener("click", function () { state.limit += 24; render(); });

  var heroCount = document.querySelector('.t4 .t-k');
  if (heroCount) heroCount.textContent = DATA.length;
  renderCatChips();
  renderTierChips();
  render();
})();

