<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" trimDirectiveWhitespaces="true" %>
<%@ include file="WEB-INF/db-config.jspf" %>
<%@ include file="WEB-INF/common-c.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");
  String format = request.getParameter("format");
  String accept = request.getHeader("Accept");
  boolean wantJson = "json".equalsIgnoreCase(format) || (accept != null && accept.contains("application/json"));

  Long currentUserId = null;
  for (String _sk : new String[]{"userId", "user_id", "uid", "rewear_user_id", "memberId", "member_id"}) {
    Long _parsed = cExtractUserId(session.getAttribute(_sk));
    if (_parsed != null && _parsed.longValue() > 0) {
      currentUserId = _parsed;
      break;
    }
  }

  if (currentUserId == null) {
    if (wantJson) {
      response.setStatus(401);
      response.setContentType("application/json; charset=UTF-8");
      out.print("{\"ok\":false,\"error\":\"請先登入會員\"}");
      return;
    }
    response.sendRedirect(C_LOGIN_URL + "?redirect=" + cUrlEnc("../backend-c/favorites.jsp"));
    return;
  }

  List<Map<String, Object>> items = new ArrayList<Map<String, Object>>();
  String dbErr = null;
  Connection conn = null;
  PreparedStatement ps = null;
  ResultSet rs = null;

  try {
    conn = getConn();
    ps = conn.prepareStatement(
      "SELECT p.id, p.name, p.price, p.stock, p.category, p.condition_code, p.size, p.sold, p.status, " +
      "       f.created_at AS fav_at, " +
      "       (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id " +
      "        ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS cover_url " +
      "FROM favorites f " +
      "JOIN products p ON p.id = f.product_id " +
      "WHERE f.user_id = ? " +
      "ORDER BY f.created_at DESC"
    );
    ps.setLong(1, currentUserId.longValue());
    rs = ps.executeQuery();
    while (rs.next()) {
      Map<String, Object> m = new HashMap<String, Object>();
      m.put("id", Long.valueOf(rs.getLong("id")));
      m.put("name", rs.getString("name"));
      m.put("price", Integer.valueOf(rs.getInt("price")));
      int fstock = rs.getInt("stock");
      if (rs.wasNull()) fstock = 0;
      m.put("stock", Integer.valueOf(fstock));
      m.put("category", rs.getString("category"));
      m.put("condition_code", rs.getString("condition_code"));
      m.put("size", rs.getString("size"));
      m.put("sold", Boolean.valueOf(rs.getBoolean("sold")));
      m.put("status", rs.getString("status"));
      m.put("fav_at", rs.getTimestamp("fav_at"));
      m.put("cover_url", rs.getString("cover_url"));
      items.add(m);
    }
  } catch (Exception e) {
    dbErr = "讀取收藏清單失敗：" + e.getMessage();
  } finally {
    if (rs != null) try { rs.close(); } catch (Exception ignore) { }
    if (ps != null) try { ps.close(); } catch (Exception ignore) { }
    if (conn != null) try { conn.close(); } catch (Exception ignore) { }
  }

  if (wantJson) {
    response.setContentType("application/json; charset=UTF-8");
    if (dbErr != null) {
      response.setStatus(500);
      out.print("{\"ok\":false,\"error\":\"" + cEscJson(dbErr) + "\"}");
      return;
    }
    StringBuilder jb = new StringBuilder("{\"ok\":true,\"items\":[");
    for (int i = 0; i < items.size(); i++) {
      Map<String, Object> it = items.get(i);
      if (i > 0) jb.append(",");
      jb.append("{")
        .append("\"id\":").append(it.get("id")).append(",")
        .append("\"name\":\"").append(cEscJson((String) it.get("name"))).append("\",")
        .append("\"price\":").append(it.get("price")).append(",").append("\"stock\":").append(it.get("stock")).append(",")
        .append("\"category\":\"").append(cEscJson((String) it.get("category"))).append("\",")
        .append("\"condition_code\":\"").append(cEscJson((String) it.get("condition_code"))).append("\",")
        .append("\"size\":\"").append(cEscJson((String) it.get("size"))).append("\",")
        .append("\"sold\":").append(it.get("sold")).append(",")
        .append("\"status\":\"").append(cEscJson((String) it.get("status"))).append("\",")
        .append("\"cover_url\":\"").append(cEscJson((String) it.get("cover_url"))).append("\",")
        .append("\"created_at\":\"").append(cEscJson(cFormatTime((Timestamp) it.get("fav_at")))).append("\"")
        .append("}");
    }
    jb.append("]}");
    out.print(jb.toString());
    return;
  }

  String msg = request.getParameter("msg");
  String err = request.getParameter("err");
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>我的收藏｜續衣所 ReWear Lab</title>
  <%= cPageStyles() %>
</head>
<body>
<%= cNavBar("favorites") %>
<div class="wrap">
  <div class="row-between">
    <h1>我的收藏（<%= items.size() %>）</h1>
    <a class="btn ghost sm" href="<%= cEscHtml(C_PRODUCTS_URL) %>">繼續逛二手衣</a>
  </div>

  <% if (msg != null && !msg.trim().isEmpty()) { %>
    <div class="notice"><%= cEscHtml(msg) %></div>
  <% } %>
  <% if (err != null && !err.trim().isEmpty()) { %>
    <div class="notice err"><%= cEscHtml(err) %></div>
  <% } %>
  <% if (dbErr != null) { %>
    <div class="notice err"><%= cEscHtml(dbErr) %></div>
  <% } %>

  <% if (items.isEmpty() && dbErr == null) { %>
    <div class="card empty">
      <p>目前尚未收藏任何商品。</p>
      <a class="btn" href="<%= cEscHtml(C_PRODUCTS_URL) %>">去逛逛商品</a>
    </div>
  <% } else { %>
    <div class="grid">
      <% for (Map<String, Object> it : items) {
           long pid = ((Long) it.get("id")).longValue();
           String pname = (String) it.get("name");
           int price = ((Integer) it.get("price")).intValue();
           int stock = ((Integer) it.get("stock")).intValue();
           boolean sold = ((Boolean) it.get("sold")).booleanValue();
           String status = (String) it.get("status");
           boolean available = !sold && stock > 0 && "on_sale".equals(status);
           String cover = cResolveImgUrl((String) it.get("cover_url"));
      %>
        <div class="card" style="padding:14px;display:flex;flex-direction:column;gap:10px;">
          <% if (!cover.isEmpty()) { %>
            <img class="item-img" src="<%= cEscHtml(cover) %>" alt="<%= cEscHtml(pname) %>">
          <% } else { %>
            <div class="item-img thumb-empty">暫無圖片</div>
          <% } %>
          <div>
            <span class="badge"><%= cEscHtml(cCategoryLabel((String) it.get("category"))) %></span>
            <span class="badge"><%= cEscHtml(cConditionLabel((String) it.get("condition_code"))) %></span>
            <span class="badge"><%= cEscHtml((String) it.get("size")) %></span>
            <span class="badge">庫存 <%= stock %></span>
            <% if (sold || stock <= 0) { %>
              <span class="badge sold">已售出／無庫存</span>
            <% } else if (!"on_sale".equals(status)) { %>
              <span class="badge sold">未上架</span>
            <% } %>
          </div>
          <div style="font-weight:600;min-height:42px;">
            <a href="<%= cEscHtml(C_PRODUCT_URL + pid) %>" style="color:var(--ink);"><%= cEscHtml(pname) %></a>
          </div>
          <div class="price"><%= cEscHtml(cFormatMoney(price)) %></div>
          <div class="muted">收藏於 <%= cEscHtml(cFormatTime((Timestamp) it.get("fav_at"))) %></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
            <% if (available) { %>
              <a class="btn sm" href="checkout.jsp?product_id=<%= pid %>">立即結帳</a>
            <% } %>
            <a class="btn ghost sm" href="product_reviews.jsp?product_id=<%= pid %>">看評論</a>
            <form method="post" action="favorite_toggle.jsp" style="display:inline;">
              <input type="hidden" name="product_id" value="<%= pid %>">
              <input type="hidden" name="action" value="remove">
              <input type="hidden" name="redirect" value="favorites.jsp">
              <button class="btn danger sm" type="submit">移除</button>
            </form>
          </div>
        </div>
      <% } %>
    </div>
  <% } %>
</div>
</body>
</html>
