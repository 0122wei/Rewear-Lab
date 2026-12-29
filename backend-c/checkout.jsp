<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" trimDirectiveWhitespaces="true" %>
<%@ include file="WEB-INF/db-config.jspf" %>
<%@ include file="WEB-INF/common-c.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");

  Long currentUserId = null;
  for (String _sk : new String[]{"userId", "user_id", "uid", "rewear_user_id", "memberId", "member_id"}) {
    Long _parsed = cExtractUserId(session.getAttribute(_sk));
    if (_parsed != null && _parsed.longValue() > 0) {
      currentUserId = _parsed;
      break;
    }
  }

  if (currentUserId == null) {
    Long singlePidParam = cParseLong(request.getParameter("product_id"));
    String back = "../backend-c/checkout.jsp" + (singlePidParam != null ? "?product_id=" + singlePidParam : "");
    response.sendRedirect(C_LOGIN_URL + "?redirect=" + cUrlEnc(back));
    return;
  }

  Long singleProductId = cParseLong(request.getParameter("product_id"));
  String mode = (singleProductId != null && singleProductId.longValue() > 0) ? "single" : "cart";

  String buyerName = "";
  String buyerEmail = "";
  String buyerPhone = "";
  List<Map<String, Object>> items = new ArrayList<Map<String, Object>>();
  int availableTotal = 0;
  int unavailableCount = 0;
  String dbErr = null;

  Connection conn = null;
  PreparedStatement ps = null;
  ResultSet rs = null;

  try {
    conn = getConn();

    ps = conn.prepareStatement("SELECT name, email, phone FROM users WHERE id = ?");
    ps.setLong(1, currentUserId.longValue());
    rs = ps.executeQuery();
    if (rs.next()) {
      buyerName = rs.getString("name");
      buyerEmail = rs.getString("email");
      buyerPhone = rs.getString("phone");
    }
    rs.close(); rs = null;
    ps.close(); ps = null;

    if ("single".equals(mode)) {
      ps = conn.prepareStatement(
        "SELECT p.id, p.name, p.price, p.stock, p.category, p.condition_code, p.size, p.sold, p.status, " +
        "       (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id " +
        "        ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS cover_url " +
        "FROM products p WHERE p.id = ?"
      );
      ps.setLong(1, singleProductId.longValue());
    } else {
      ps = conn.prepareStatement(
        "SELECT p.id, p.name, p.price, p.stock, p.category, p.condition_code, p.size, p.sold, p.status, " +
        "       (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id " +
        "        ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS cover_url " +
        "FROM cart_items c " +
        "JOIN products p ON p.id = c.product_id " +
        "WHERE c.user_id = ? " +
        "ORDER BY c.created_at DESC"
      );
      ps.setLong(1, currentUserId.longValue());
    }
    rs = ps.executeQuery();
    while (rs.next()) {
      boolean sold = rs.getBoolean("sold");
      int stock = rs.getInt("stock");
      if (rs.wasNull()) stock = 0;
      String status = rs.getString("status");
      boolean available = !sold && stock > 0 && "on_sale".equals(status);
      int price = rs.getInt("price");
      if (available) {
        availableTotal += price;
      } else {
        unavailableCount++;
      }
      Map<String, Object> m = new HashMap<String, Object>();
      m.put("id", Long.valueOf(rs.getLong("id")));
      m.put("name", rs.getString("name"));
      m.put("price", Integer.valueOf(price));
      m.put("stock", Integer.valueOf(stock));
      m.put("category", rs.getString("category"));
      m.put("condition_code", rs.getString("condition_code"));
      m.put("size", rs.getString("size"));
      m.put("sold", Boolean.valueOf(sold));
      m.put("status", status);
      m.put("available", Boolean.valueOf(available));
      m.put("cover_url", rs.getString("cover_url"));
      items.add(m);
    }
  } catch (Exception e) {
    dbErr = "載入結帳資料失敗：" + e.getMessage();
  } finally {
    if (rs != null) try { rs.close(); } catch (Exception ignore) { }
    if (ps != null) try { ps.close(); } catch (Exception ignore) { }
    if (conn != null) try { conn.close(); } catch (Exception ignore) { }
  }

  String err = request.getParameter("err");
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>結帳｜續衣所 ReWear Lab</title>
  <%= cPageStyles() %>
</head>
<body>
<%= cNavBar("checkout") %>
<div class="wrap">
  <h1>結帳確認（<%= "single".equals(mode) ? "單件立即購買" : "購物車商品" %>）</h1>

  <% if (err != null && !err.trim().isEmpty()) { %>
    <div class="notice err"><%= cEscHtml(err) %></div>
  <% } %>
  <% if (dbErr != null) { %>
    <div class="notice err"><%= cEscHtml(dbErr) %></div>
  <% } %>

  <% if (items.isEmpty() && dbErr == null) { %>
    <div class="card empty">
      <p><%= "single".equals(mode) ? "找不到這件商品，可能已下架或編號有誤。" : "你的購物車目前是空的，也可以從收藏頁面點「立即結帳」直接購買單件商品。" %></p>
      <a class="btn" href="<%= cEscHtml(C_PRODUCTS_URL) %>">去逛逛商品</a>
      <a class="btn ghost" href="favorites.jsp">前往我的收藏</a>
    </div>
  <% } else { %>
    <% if (unavailableCount > 0) { %>
      <div class="notice warn">注意：清單中有 <%= unavailableCount %> 件商品已售出或未上架，無法下單，請返回移除或改選其他商品。</div>
    <% } %>

    <div class="card">
      <h2>結帳商品</h2>
      <% for (Map<String, Object> it : items) {
           long pid = ((Long) it.get("id")).longValue();
           String pname = (String) it.get("name");
           int price = ((Integer) it.get("price")).intValue();
           int stock = ((Integer) it.get("stock")).intValue();
           boolean available = ((Boolean) it.get("available")).booleanValue();
           boolean sold = ((Boolean) it.get("sold")).booleanValue();
           String cover = cResolveImgUrl((String) it.get("cover_url"));
      %>
        <div class="line-item">
          <% if (!cover.isEmpty()) { %>
            <img class="thumb" src="<%= cEscHtml(cover) %>" alt="<%= cEscHtml(pname) %>">
          <% } else { %>
            <div class="thumb thumb-empty">無圖</div>
          <% } %>
          <div style="flex:1;">
            <div style="font-weight:600;"><%= cEscHtml(pname) %></div>
            <div class="muted">
              <%= cEscHtml(cCategoryLabel((String) it.get("category"))) %> ·
              <%= cEscHtml(cConditionLabel((String) it.get("condition_code"))) %> ·
              尺寸 <%= cEscHtml((String) it.get("size")) %> ·
              庫存 <%= stock %> 件
            </div>
            <% if (!available) { %>
              <span class="badge sold"><%= (sold || stock <= 0) ? "已售出／無庫存" : "未上架" %></span>
            <% } %>
          </div>
          <div class="price"><%= cEscHtml(cFormatMoney(price)) %></div>
        </div>
      <% } %>
      <div class="row-between" style="margin-top:16px;padding-top:12px;border-top:2px solid var(--line);">
        <div><strong>應付總金額（共 <%= items.size() %> 件）</strong></div>
        <div class="price" style="font-size:22px;"><%= cEscHtml(cFormatMoney(availableTotal)) %></div>
      </div>
    </div>

    <div class="card">
      <h2>收件與付款資訊</h2>
      <p class="muted" style="margin-top:0;">
        訂購會員：<strong><%= cEscHtml(buyerName) %></strong>（<%= cEscHtml(buyerPhone) %>）<br>
        確認信將寄送至：<strong><%= cEscHtml(buyerEmail) %></strong>
      </p>

      <form method="post" action="order_create.jsp">
        <input type="hidden" name="mode" value="<%= cEscHtml(mode) %>">
        <% if ("single".equals(mode)) { %>
          <input type="hidden" name="product_id" value="<%= singleProductId.longValue() %>">
        <% } else {
             for (Map<String, Object> it : items) {
               if (((Boolean) it.get("available")).booleanValue()) { %>
                 <input type="hidden" name="product_ids" value="<%= it.get("id") %>">
        <%     }
             }
           } %>

        <div class="field">
          <label>配送方式</label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-weight:400;margin-right:18px;">
            <input type="radio" name="shipping" value="home" checked onchange="syncAddrPlaceholder()"> 宅配到府（home）
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px;font-weight:400;">
            <input type="radio" name="shipping" value="store" onchange="syncAddrPlaceholder()"> 超商取貨（store）
          </label>
        </div>

        <div class="field">
          <label for="address" id="addrLabel">收件地址</label>
          <input class="input" type="text" id="address" name="address" maxlength="500" required
                 placeholder="請輸入完整宅配地址，例如：桃園市中壢區中北路 200 號">
        </div>

        <div class="field">
          <label for="payment">付款方式</label>
          <select class="select" id="payment" name="payment">
            <option value="貨到付款" selected>貨到付款</option>
            <option value="轉帳匯款">轉帳匯款</option>
            <option value="信用卡">信用卡</option>
          </select>
        </div>

        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
          <% if (unavailableCount == 0 && availableTotal >= 0 && !items.isEmpty()) { %>
            <button class="btn" type="submit">確認下單（<%= cEscHtml(cFormatMoney(availableTotal)) %>）</button>
          <% } else { %>
            <button class="btn" type="button" disabled style="opacity:0.5;cursor:not-allowed;">尚有無法購買的商品</button>
          <% } %>
          <a class="btn ghost" href="favorites.jsp">返回收藏</a>
        </div>
      </form>
    </div>
  <% } %>
</div>
<script>
function syncAddrPlaceholder() {
  var store = document.querySelector('input[name="shipping"][value="store"]').checked;
  var label = document.getElementById('addrLabel');
  var input = document.getElementById('address');
  if (store) {
    label.textContent = '超商門市名稱／地址';
    input.placeholder = '例如：7-ELEVEN 中原門市（桃園市中壢區中北路）';
  } else {
    label.textContent = '收件地址';
    input.placeholder = '請輸入完整宅配地址，例如：桃園市中壢區中北路 200 號';
  }
}
</script>
</body>
</html>
