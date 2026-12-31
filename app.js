(function () {
  var DATA = (window.__PRODUCTS__ || []).filter(function (p) { return !p.delisted; });
  var $ = function (s) { return document.querySelector(s); };
  var state = { q: "", cat: "全部", tier: "全部", sort: "效期最近", limit: 9999, stockOnly: false };

  var _d = new Date();
  var TODAY = _d.getFullYear() + "-" + ("0" + (_d.getMonth() + 1)).slice(-2) + "-" + ("0" + _d.getDate()).slice(-2);
  DATA = DATA.filter(function (p) { return !p.exp || p.exp >= TODAY; });

  function byCode(code) {
    for (var i = 0; i < DATA.length; i++) if (DATA[i].code === code) return DATA[i];
    return null;
  }
  function isExpired(p) { return !!p.exp && p.exp < TODAY; }
  function daysLeft(p) {
    var e = new Date(p.exp + "T00:00:00"), t = new Date(TODAY + "T00:00:00");
    return Math.round((e - t) / 86400000);
  }
  function quoteOnly(p) { return p.exp ? daysLeft(p) > 60 : false; }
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

  var CATS = (function () {
    var m = {};
    DATA.forEach(function (p) { m[p.cat] = (m[p.cat] || 0) + 1; });
    return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).map(function (c) { return { name: c, count: m[c] }; });
  })();
  var TIERS = ["优选", "标准", "特价", "清仓"];

  // ------------------ pricing helpers ------------------
  function unitLabel(p) { return p.retail_unit || p.unit_label || "件"; }
  function perBoxCount(p) { return p.retail_count || p.units || 1; }
  function maxUnits(p) { return Math.round((p.stock || 0) * perBoxCount(p)); }
  function lineTotal(p, n) {
    if (!p.retail || !p.retail_count) return p.price * n;
    var per = p.retail_count, boxes = Math.floor(n / per), rem = n % per;
    return Math.round((boxes * p.price + rem * p.retail) * 100) / 100;
  }

  // ------------------ cart ------------------
  var CART_KEY = "snack508_cart_v2";
  var cart = {};
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || "{}") || {}; } catch (e) { cart = {}; }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
    updateCartBadge();
    if (!$("#cart-drawer").hidden) renderCart();
  }
  function cartCount() { var n = 0; Object.keys(cart).forEach(function (k) { n += cart[k]; }); return n; }
  function cartTotal() { var t = 0; Object.keys(cart).forEach(function (k) { var p = byCode(k); if (!p) return; t += lineTotal(p, cart[k]); }); return t; }
  function addToCart(code, n) {
    var p = byCode(code);
    if (!p || isExpired(p)) return false;
    if (!p.instock && p.nostock) return false;
    n = n || 1;
    var cur = cart[code] || 0;
    if (p.instock) { if (cur + n > maxUnits(p)) return false; }
    else if (cur + n > 99) return false;
    cart[code] = cur + n;
    saveCart();
    return true;
  }
  function addBox(code) {
    var p = byCode(code);
    if (!p) return false;
    return addToCart(code, perBoxCount(p));
  }
  function updateCartBadge() {
    var el = $("#cart-count");
    if (el) el.textContent = cartCount();
    var fab = $("#cart-fab");
    if (fab) fab.classList.toggle("has", cartCount() > 0);
  }
  function cartText() {
    var lines = ["508零食仓 订单"];
    Object.keys(cart).forEach(function (code) {
      var p = byCode(code); if (!p) return;
      var n = cart[code], per = perBoxCount(p);
      var boxes = (p.retail && p.retail_count) ? Math.floor(n / per) : 0;
      var rem = (p.retail && p.retail_count) ? n % per : 0;
      var desc;
      if (p.retail && p.retail_count) {
        desc = (boxes ? "箱×" + boxes : "") + (rem ? (boxes ? " + " : "") + unitLabel(p) + "×" + rem : "");
      } else desc = unitLabel(p) + "×" + n;
      lines.push((p.instock ? "" : "【预定】") + p.name + " " + desc + " = " + money(lineTotal(p, n)));
    });
    lines.push("共 " + cartCount() + " 件，合计 " + money(cartTotal()));
    return lines.join("\n");
  }
  function renderCart() {
    var box = $("#cart-items");
    if (!box) return;
    var keys = Object.keys(cart).filter(function (c) { return byCode(c); });
    if (!keys.length) {
      box.innerHTML = '<p class="cart-empty">购物车还是空的，去挑几样吧～</p>';
    } else {
      box.innerHTML = keys.map(function (code) {
        var p = byCode(code);
        if (!p.instock && !(p.retail && p.retail_count)) {
          return '<div class="cart-row" data-code="' + esc(code) + '">' +
            '<div class="cart-row-info"><p class="cart-row-name">' + esc(p.name) + '</p>' +
              '<p class="cart-row-meta">预定 · ' + money(p.price) + '/箱 · 可订购（到货后通知）</p>' +
              '<p class="cart-row-meta cart-row-brk">箱 ×' + cart[code] + '（预定）</p></div>' +
            '<div class="cart-qty"><button type="button" data-dec aria-label="减少">−</button>' +
              '<span>' + cart[code] + '</span>' +
              '<button type="button" data-inc aria-label="增加">+</button></div>' +
            '<div class="cart-row-sum">' + money(p.price * cart[code]) + '</div>' +
            '</div>';
        }
        var n = cart[code], per = perBoxCount(p);
        var atBox = p.retail_count && n >= p.retail_count && n % p.retail_count === 0;
        var brk, boxesN = 0, remN = 0;
        if (p.retail && p.retail_count) {
          boxesN = Math.floor(n / per); remN = n % per;
          brk = (boxesN ? '箱 ×' + boxesN : '') + (remN ? (boxesN ? ' + ' : '') + unitLabel(p) + ' ×' + remN : '');
        } else brk = unitLabel(p) + ' ×' + n;
        var hasDeal = p.retail_box && p.retail_box > p.price;
        var saveTxt = (hasDeal && boxesN) ? ' · 整箱省 ' + money((p.retail_box - p.price) * boxesN) : '';
        return '<div class="cart-row" data-code="' + esc(code) + '">' +
          '<div class="cart-row-info"><p class="cart-row-name">' + esc(p.name) + '</p>' +
            '<p class="cart-row-meta">' + (p.instock ? '' : '预定 · ') + '零售 ' + money(p.retail) + '/' + esc(unitLabel(p)) +
              (p.retail_count ? ' · 整箱 ' + money(p.price) + '/箱（' + p.retail_count + esc(unitLabel(p)) + '）' : '') + saveTxt + '</p>' +
            '<p class="cart-row-meta cart-row-brk">' + brk + (boxesN ? '（按整箱价）' : '（按零售价）') + '</p></div>' +
          '<div class="cart-qty"><button type="button" data-dec aria-label="减少">−</button>' +
            '<span>' + n + '</span>' +
            '<button type="button" data-inc aria-label="增加">+</button></div>' +
          '<div class="cart-row-sum">' + money(lineTotal(p, n)) + '</div>' +
          '</div>';
      }).join("");
    }
    $("#cart-num").textContent = cartCount();
    $("#cart-total").textContent = money(cartTotal());
    $("#cart-hint").textContent = "";
  }
  function openCart() { $("#cart-drawer").hidden = false; renderCart(); }
  function closeCart() { $("#cart-drawer").hidden = true; }

  // ------------------ list ------------------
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
      b.addEventListener("click", function () { state.cat = b.getAttribute("data-cat"); state.limit = 9999; renderCatChips(); render(); });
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
      b.addEventListener("click", function () { state.tier = b.getAttribute("data-tier"); state.limit = 9999; renderTierChips(); render(); });
    });
  }

  function getList() {
    var q = state.q.toLowerCase();
    var list = DATA.filter(function (p) {
      if (p.hidden) return false;
      if (state.stockOnly && (!p.instock || isExpired(p))) return false;
      if (state.cat === "精选" && !p.featured) return false;
      if (state.cat !== "全部" && state.cat !== "精选" && p.cat !== state.cat) return false;
      if (state.tier !== "全部" && p.tier !== state.tier) return false;
      if (q) {
        var hay = (p.name + " " + p.name_en + " " + p.brand + " " + p.spec + " " + (p.retail_spec || "") + " " + p.cat).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    var s = state.sort;
    list.sort(function (a, b) {
      var rankOf = function (q) { if (isExpired(q)) return 3; if (q.instock) return 0; if (q.nostock) return 2; return 1; };
      var ra = rankOf(a), rb = rankOf(b);
      if (ra !== rb) return ra - rb;
      if (s === "效期最近") return a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : b.qty - a.qty;
      if (s === "效期最晚") return a.exp > b.exp ? -1 : a.exp < b.exp ? 1 : b.qty - a.qty;
      if (s === "单件最低") return (a.unit_price || 99) - (b.unit_price || 99) || b.qty - a.qty;
      if (s === "库存最多") return b.qty - a.qty;
      return 0;
    });
    return list;
  }

  function cardHTML(p) {
    var exp = isExpired(p);
    var img = p.image
      ? '<img loading="lazy" src="img/' + esc(p.image) + '" alt="' + esc(p.name) + '">'
      : '<span>暂无图片</span>';
    var stockBadge = exp
      ? '<span class="stock-badge exp">已过期</span>'
      : (p.instock ? '<span class="stock-badge in">有货</span>'
        : (p.nostock ? '<span class="stock-badge out">无货</span>' : '<span class="stock-badge ord">可订购</span>'));
    var action = exp
      ? '<span class="gone">已过期</span>'
      : (p.instock ? '<span class="add-wrap">' +
            '<button type="button" class="add" data-add>+1 ' + esc(unitLabel(p)) + '</button>' +
            ((p.retail && p.retail_count) ? '<button type="button" class="add add-box" data-addbox>+1 箱</button>' : '') +
            '</span>'
                   : ((p.nostock || quoteOnly(p)) ? '<button type="button" class="ask" data-ask>询价</button>'
                                : '<span class="add-wrap">' +
                                     '<button type="button" class="add add-pre" data-add>预定 1 ' + esc(unitLabel(p)) + '</button>' +
                                     ((p.retail && p.retail_count) ? '<button type="button" class="add add-box" data-addbox>预定 1 箱</button>' : '') +
                                   '</span>'));
    var priceHTML;
    var specHTML;
    var boxSpecHTML;
    if (p.retail && p.retail_count) {
      var hasDeal = p.retail_box && p.retail_box > p.price;
      priceHTML = '<div class="price">' +
        '<div class="retail"><span class="rlab">零售价</span><span class="cur">$</span><span class="num">' + p.retail + '</span><span class="per">/' + esc(unitLabel(p)) + '</span></div>' +
        '<div class="boxp">' + (hasDeal ? '整箱优惠' : '整箱价') + ' <b>$' + p.price + '</b>/箱' + (hasDeal ? ' <s>$' + p.retail_box + '</s>' : '') + '</div>' +
        '<span class="unitp">' + esc(p.spec || "") + ' · ' + qtyFmt(p.units) + ' ' + esc(p.unit_label || "件") + '/箱</span>' +
        '</div>';
      specHTML = '<p class="card-spec">' + esc(p.retail_spec || p.spec || "") + ' <span class="rspec">· 零售/' + esc(unitLabel(p)) + '</span></p>';
    } else {
      priceHTML = '<div class="price"><span class="cur">$</span><span class="num">' + p.price + '</span><span class="per">/箱</span>' +
        '<span class="unitp">每' + esc(p.unit_label || "件") + ' ' + (p.unit_price != null ? money(p.unit_price) : "—") + ' · 每磅 ' + (p.per_lb != null ? money(p.per_lb) : "—") + '</span></div>';
      specHTML = '<p class="card-spec">' + esc(p.spec || "") + " · " + qtyFmt(p.units) + " " + esc(p.unit_label || "件") + "/箱</p>";
    }
    if (quoteOnly(p)) {
      priceHTML = '<div class="price"><span class="unitp">非临期清仓 · 价格请咨询客服</span></div>';
    }
    return (
      '<article class="card' + (p.instock ? "" : " oos") + (exp ? " expired" : "") + '" data-code="' + esc(p.code) + '">' +
        '<div class="card-img' + (p.image ? "" : " noimg") + '">' + img +
          '<span class="badge t-' + esc(p.tier) + '">' + esc(p.tier) + "</span>" + stockBadge +
          (quoteOnly(p) ? '<span class="stock-badge nc">非临期清仓</span>' : "") + "</div>" +
        '<div class="card-body">' +
          '<p class="card-brand">' + esc(p.brand) + " · " + esc(p.cat) + "</p>" +
          '<h3 class="card-title">' + esc(p.name) + "</h3>" +
          specHTML +
          '<div class="card-foot">' +
            priceHTML +
            action +
          "</div>" +
          '<p class="card-meta"><span>效期 <b>' + esc(p.exp || '见包装') + '</b></span><span>' +
            (exp ? "已过期" : (p.instock ? '现货 <b>' + qtyFmt(p.stock || 0) + " 箱</b>" : (p.nostock ? "无货" : "可订购（问客服）"))) +
          "</span></p>" +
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
    var inStockCount = DATA.filter(function (p) { return p.instock && !isExpired(p); }).length;
    var expCount = DATA.filter(isExpired).length;
    var orderableCount = DATA.filter(function (p) { return !isExpired(p) && !p.instock && !p.nostock; }).length;
    var noStockCount = DATA.filter(function (p) { return !isExpired(p) && !p.instock && p.nostock; }).length;
    $("#result-count").textContent = "共 " + list.length + " 款 · 现货 " + inStockCount + " 款 · 可订购 " + orderableCount + " 款 · 无货 " + noStockCount + " 款" + (expCount ? " · 已过期 " + expCount + " 款（排在最后）" : "") + " · 更新 " + TODAY + " · 价格/库存以客服确认为准";
    var more = $("#more");
    more.parentNode.classList.toggle("hide", list.length <= state.limit);
    grid.querySelectorAll(".card").forEach(function (el) {
      el.addEventListener("click", function (ev) {
        var code = el.getAttribute("data-code");
        var p = byCode(code);
        if (!p) return;
        if (ev.target.closest("[data-add]")) { ev.stopPropagation(); addToCart(code); return; }
        if (ev.target.closest("[data-addbox]")) { ev.stopPropagation(); addBox(code); return; }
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
    $("#m-brand").textContent = p.brand + " · " + p.cat + (p.barcode ? " · " + p.barcode : "");
    $("#m-title").textContent = p.name;
    $("#m-sub").textContent = (p.name_en && p.name_en !== p.name ? p.name_en + " · " : "") + (p.spec || "") + (quoteOnly(p) ? " · 非临期清仓" : "");
    $("#m-price").textContent = quoteOnly(p) ? "非临期清仓 · 价格请咨询客服" : ("$" + p.price + " / 箱");
    var mr = document.getElementById("m-retail");
    if (mr) mr.textContent = (p.retail && p.retail_count) ? money(p.retail) + " / " + unitLabel(p) + "（" + (p.retail_spec || p.spec || "") + "）× " + p.retail_count + " = " + money(p.retail_box) : "—";
    $("#m-units").textContent = qtyFmt(p.units) + " " + (p.unit_label || "件");
    var ul = document.getElementById("m-unit-label"); if (ul) ul.textContent = "折合每" + (p.unit_label || "件");
    $("#m-unit").textContent = (!quoteOnly(p) && p.unit_price != null) ? "约 " + money(p.unit_price) + " / " + (p.unit_label || "件") : "—";
    var pl = document.getElementById("m-perlb"); if (pl) pl.textContent = (!quoteOnly(p) && p.per_lb != null) ? money(p.per_lb) + " / 磅" : "—";
    var wl = document.getElementById("m-weight"); if (wl) wl.textContent = p.net_lb != null ? qtyFmt(p.net_lb) + " 磅 (" + qtyFmt(p.net_kg) + " kg)" : "—";
    $("#m-exp").textContent = p.exp ? (p.exp + (isExpired(p) ? "（已过期）" : "")) : "见包装";
    $("#m-qty").textContent = isExpired(p) ? "已过期" : (p.instock ? ("现货 " + qtyFmt(p.stock || 0) + " 箱") : (p.nostock ? "无货" : "可订购（问客服）"));
    
    $("#m-hint").textContent = "";
    var addBtn = $("#m-add");
    if (addBtn) {
      if (p.instock && !isExpired(p)) { addBtn.disabled = false; addBtn.textContent = "加入购物车（1 " + unitLabel(p) + "）"; }
      else if (!isExpired(p) && quoteOnly(p)) { addBtn.disabled = true; addBtn.textContent = "价格请咨询客服（点下方复制询价）"; }
      else if (!p.nostock && !isExpired(p)) { addBtn.disabled = false; addBtn.textContent = "预定 1 " + unitLabel(p) + "（" + (p.retail ? "$" + p.retail : "$" + p.price) + "）"; }
      else { addBtn.disabled = true; addBtn.textContent = isExpired(p) ? "已过期" : "无货"; }
    }
    var addBoxBtn = document.getElementById("m-addbox");
    if (addBoxBtn) {
      if (!isExpired(p) && !p.nostock && !quoteOnly(p) && p.retail && p.retail_count) {
        addBoxBtn.style.display = "";
        addBoxBtn.disabled = false;
        addBoxBtn.textContent = "整箱加入购物车（$" + p.price + " / " + p.retail_count + unitLabel(p) + "）";
      } else {
        addBoxBtn.style.display = "none";
        addBoxBtn.disabled = true;
      }
    }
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
    var text = "【询价】" + current.name + "\n规格：" + (current.spec || "") + "（" + qtyFmt(current.units) + "件/箱）\n" + (quoteOnly(current) ? "" : ("整箱价：$" + current.price + "/箱\n")) + "效期至：" + current.exp + "\n想了解库存和取货方式，谢谢";
    copyText(text).then(function () { $("#m-hint").textContent = "已复制，发给客服微信即可"; });
  });
  var mAdd = document.getElementById("m-add");
  if (mAdd) mAdd.addEventListener("click", function () {
    if (!current || isExpired(current)) return;
    if (!current.instock && current.nostock) return;
    var ok = addToCart(current.code);
    $("#m-hint").textContent = ok ? (current.instock ? "已加入购物车" : "已加入购物车（预定）") : "已达到数量上限";
  });
  var mAddBox = document.getElementById("m-addbox");
  if (mAddBox) mAddBox.addEventListener("click", function () {
    if (!current || isExpired(current) || current.nostock || quoteOnly(current)) return;
    var ok = addBox(current.code);
    $("#m-hint").textContent = ok ? (current.instock ? "已加入购物车（1 箱）" : "已加入购物车（预定 1 箱）") : "已达到数量上限";
  });
  $("#modal").addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeModal(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!$("#modal").hidden) closeModal();
      if (!$("#cart-drawer").hidden) closeCart();
    }
  });

  // cart events
  var cartFab = document.getElementById("cart-fab");
  if (cartFab) cartFab.addEventListener("click", openCart);
  var cartDrawer = document.getElementById("cart-drawer");
  if (cartDrawer) {
    cartDrawer.addEventListener("click", function (e) {
      if (e.target.closest("[data-cart-close]")) { closeCart(); return; }
      var row = e.target.closest(".cart-row");
      if (!row) return;
      var code = row.getAttribute("data-code");
      var p = byCode(code); if (!p) return;
      if (e.target.closest("[data-inc]")) {
        if (p.instock ? ((cart[code] || 0) < maxUnits(p)) : ((cart[code] || 0) < 999)) { cart[code] = (cart[code] || 0) + 1; saveCart(); }
      } else if (e.target.closest("[data-dec]")) {
        cart[code] = (cart[code] || 0) - 1;
        if (cart[code] <= 0) delete cart[code];
        saveCart();
      }
    });
  }
  var cartSubmit = document.getElementById("cart-submit");
  if (cartSubmit) cartSubmit.addEventListener("click", function () {
    if (!cartCount()) { $("#cart-hint").textContent = "购物车是空的"; return; }
    copyText(cartText()).then(function () { $("#cart-hint").textContent = "已复制订单，发给客服微信确认即可"; });
  });
  var cartClear = document.getElementById("cart-clear");
  if (cartClear) cartClear.addEventListener("click", function () { cart = {}; saveCart(); renderCart(); });

  $("#search").addEventListener("input", function (e) { state.q = e.target.value.trim(); state.limit = 9999; render(); });
  try { var sel0 = $("#sort"); if (sel0) sel0.value = state.sort; } catch (e) {}
  $("#sort").addEventListener("change", function (e) { state.sort = e.target.value; state.limit = 9999; render(); });
  var onlyStock = document.getElementById("only-stock");
  if (onlyStock) onlyStock.addEventListener("change", function (e) { state.stockOnly = e.target.checked; state.limit = 9999; render(); });
  $("#more").addEventListener("click", function () { state.limit += 24; render(); });

  var heroCount = document.querySelector('.t4 .t-k');
  if (heroCount) heroCount.textContent = DATA.length;
  updateCartBadge();
  renderCatChips();
  renderTierChips();
  render();
})();
