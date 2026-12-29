<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" trimDirectiveWhitespaces="true" %>
<%@ include file="WEB-INF/db-config.jspf" %>
<%@ include file="WEB-INF/common-c.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");
  String format = request.getParameter("format");
  String accept = request.getHeader("Accept");
  boolean wantJson = "json".equalsIgnoreCase(format) || (accept != null && accept.contains("application/json"));

  Long productId = cParseLong(request.getParameter("product_id"));
  if (productId == null) productId = cParseLong(request.getParameter("id"));

  Long currentUserId = null;
  for (String _sk : new String[]{"userId", "user_id", "uid", "rewear_user_id", "memberId", "member_id"}) {
    Long _parsed = cExtractUserId(session.getAttribute(_sk));
    if (_parsed != null && _parsed.longValue() > 0) {
      currentUserId = _parsed;
      break;
    }
  }

  if (productId == null || productId.longValue() <= 0) {
    if (wantJson) {
      response.setStatus(400);
      response.setContentType("application/json; charset=UTF-8");
      out.print("{\"ok\":false,\"error\":\"缺少有效的商品編號 product_id\"}");
      return;
    }
    response.setStatus(400);
  }

  String pname = null;
  int pprice = 0;
  String pcat = "";
  String pcond = "";
  String psize = "";
  int pstock = 0;
  boolean psold = false;
  String pstatus = "";
  String pcover = "";
  boolean isFav = false;

  List<Map<String, Object>> reviews = new ArrayList<Map<String, Object>>();
  int ratedCount = 0;
  int starSum = 0;
  int[] starDist = new int[6]; // index 1..5
  LinkedHashMap<String, Integer> tagCounts = new LinkedHashMap<String, Integer>();
  String dbErr = null;

  if (productId != null && productId.longValue() > 0) {
    Connection conn = null;
    PreparedStatement ps = null;
    ResultSet rs = null;
    try {
      conn = getConn();

      ps = conn.prepareStatement(
        "SELECT p.id, p.name, p.price, p.stock, p.category, p.condition_code, p.size, p.sold, p.status, " +
        "       (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id " +
        "        ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS cover_url " +
        "FROM products p WHERE p.id = ?"
      );
      ps.setLong(1, productId.longValue());
      rs = ps.executeQuery();
      if (rs.next()) {
        pname = rs.getString("name");
        pprice = rs.getInt("price");
        pstock = rs.getInt("stock");
        if (rs.wasNull()) pstock = 0;
        pcat = rs.getString("category");
        pcond = rs.getString("condition_code");
        psize = rs.getString("size");
        psold = rs.getBoolean("sold");
        pstatus = rs.getString("status");
        pcover = rs.getString("cover_url");
      }
      rs.close(); rs = null;
      ps.close(); ps = null;

      if (pname != null && currentUserId != null) {
        ps = conn.prepareStatement("SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?");
        ps.setLong(1, currentUserId.longValue());
        ps.setLong(2, productId.longValue());
        rs = ps.executeQuery();
        isFav = rs.next();
        rs.close(); rs = null;
        ps.close(); ps = null;
      }

      if (pname != null) {
        ps = conn.prepareStatement(
          "SELECT r.id, r.stars, r.tags, r.comment, r.created_at, u.name AS user_name " +
          "FROM reviews r " +
          "JOIN users u ON u.id = r.user_id " +
          "WHERE r.product_id = ? " +
          "ORDER BY r.created_at DESC"
        );
        ps.setLong(1, productId.longValue());
        rs = ps.executeQuery();
        while (rs.next()) {
          int s = rs.getInt("stars");
          Integer starsObj = rs.wasNull() ? null : Integer.valueOf(s);
          if (starsObj != null && s >= 1 && s <= 5) {
            ratedCount++;
            starSum += s;
            starDist[s]++;
          }
          List<String> tagList = cParseJsonTags(rs.getString("tags"));
          for (String tg : tagList) {
            Integer prev = tagCounts.get(tg);
            tagCounts.put(tg, Integer.valueOf(prev == null ? 1 : prev.intValue() + 1));
          }
          Map<String, Object> rm = new HashMap<String, Object>();
          rm.put("id", Long.valueOf(rs.getLong("id")));
          rm.put("stars", starsObj);
          rm.put("tags", tagList);
          rm.put("comment", rs.getString("comment"));
          rm.put("created_at", rs.getTimestamp("created_at"));
          rm.put("user_name", cMaskName(rs.getString("user_name")));
          reviews.add(rm);
        }
      }
    } catch (Exception e) {
      dbErr = "載入評論失敗：" + e.getMessage();
    } finally {
      if (rs != null) try { rs.close(); } catch (Exception ignore) { }
      if (ps != null) try { ps.close(); } catch (Exception ignore) { }
      if (conn != null) try { conn.close(); } catch (Exception ignore) { }
    }
  }

  double avgStars = ratedCount > 0 ? ((double) starSum / ratedCount) : 0.0;

  if (wantJson) {
    response.setContentType("application/json; charset=UTF-8");
    if (dbErr != null) {
      response.setStatus(500);
      out.print("{\"ok\":false,\"error\":\"" + cEscJson(dbErr) + "\"}");
      return;
    }
    if (pname == null) {
      response.setStatus(404);
      out.print("{\"ok\":false,\"error\":\"找不到商品\"}");
      return;
    }
    StringBuilder jb = new StringBuilder();
    jb.append("{\"ok\":true,\"product_id\":").append(productId.longValue())
      .append(",\"stock\":").append(pstock)
      .append(",\"review_count\":").append(reviews.size())
      .append(",\"rated_count\":").append(ratedCount)
      .append(",\"avg_stars\":").append(String.format(Locale.US, "%.1f", avgStars))
      .append(",\"reviews\":[");
    for (int i = 0; i < reviews.size(); i++) {
      Map<String, Object> rm = reviews.get(i);
      if (i > 0) jb.append(",");
      @SuppressWarnings("unchecked")
      List<String> tagList = (List<String>) rm.get("tags");
      jb.append("{")
        .append("\"id\":").append(rm.get("id")).append(",")
        .append("\"user_name\":\"").append(cEscJson((String) rm.get("user_name"))).append("\",")
        .append("\"stars\":").append(rm.get("stars") == null ? "null" : rm.get("stars")).append(",")
        .append("\"tags\":[");
      for (int j = 0; j < tagList.size(); j++) {
        if (j > 0) jb.append(",");
        jb.append("\"").append(cEscJson(tagList.get(j))).append("\"");
      }
      jb.append("],\"comment\":\"").append(cEscJson((String) rm.get("comment"))).append("\",")
        .append("\"created_at\":\"").append(cEscJson(cFormatTime((Timestamp) rm.get("created_at")))).append("\"")
        .append("}");
    }
    jb.append("]}");
    out.print(jb.toString());
    return;
  }

  String msg = request.getParameter("msg");
  String err = request.getParameter("err");
  String resolvedCover = cResolveImgUrl(pcover);
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>商品評論｜續衣所 ReWear Lab</title>
  <%= cPageStyles() %>
</head>
<body>
<%= cNavBar("") %>
<div class="wrap">
  <% if (msg != null && !msg.trim().isEmpty()) { %>
    <div class="notice"><%= cEscHtml(msg) %></div>
  <% } %>
  <% if (err != null && !err.trim().isEmpty()) { %>
    <div class="notice err"><%= cEscHtml(err) %></div>
  <% } %>
  <% if (dbErr != null) { %>
    <div class="notice err"><%= cEscHtml(dbErr) %></div>
  <% } %>

  <% if (productId == null || productId.longValue() <= 0 || (pname == null && dbErr == null)) { %>
    <div class="card empty">
      <p>找不到對應的商品，請確認連結中的 product_id。</p>
      <a class="btn" href="<%= cEscHtml(C_PRODUCTS_URL) %>">瀏覽商品列表</a>
    </div>
  <% } else if (pname != null) { %>
    <div class="card row" style="align-items:center;flex-wrap:wrap;">
      <% if (!resolvedCover.isEmpty()) { %>
        <img class="thumb" style="width:96px;height:96px;" src="<%= cEscHtml(resolvedCover) %>" alt="<%= cEscHtml(pname) %>">
      <% } else { %>
        <div class="thumb thumb-empty" style="width:96px;height:96px;">無圖</div>
      <% } %>
      <div style="flex:1;min-width:220px;">
        <h1 style="margin:0 0 6px;"><%= cEscHtml(pname) %></h1>
        <div>
          <span class="badge"><%= cEscHtml(cCategoryLabel(pcat)) %></span>
          <span class="badge"><%= cEscHtml(cConditionLabel(pcond)) %></span>
          <span class="badge">尺寸 <%= cEscHtml(psize) %></span>
          <span class="badge">庫存 <%= pstock %></span>
          <% if (psold || pstock <= 0) { %><span class="badge sold">已售出／無庫存</span><% } %>
        </div>
        <div class="price" style="margin-top:8px;"><%= cEscHtml(cFormatMoney(pprice)) %></div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <a class="btn ghost sm" href="<%= cEscHtml(C_PRODUCT_URL + productId.longValue()) %>">商品詳情</a>
        <% if (!psold && pstock > 0 && "on_sale".equals(pstatus)) { %>
          <a class="btn sm" href="checkout.jsp?product_id=<%= productId.longValue() %>">立即結帳</a>
        <% } %>
        <form method="post" action="favorite_toggle.jsp" style="display:inline;">
          <input type="hidden" name="product_id" value="<%= productId.longValue() %>">
          <input type="hidden" name="redirect" value="product_reviews.jsp?product_id=<%= productId.longValue() %>">
          <button class="btn ghost sm" type="submit"><%= isFav ? "已收藏（取消）" : "加入收藏" %></button>
        </form>
      </div>
    </div>

    <div class="card">
      <div class="row-between" style="flex-wrap:wrap;">
        <div>
          <h2 style="margin-bottom:4px;">買家評價（共 <%= reviews.size() %> 則）</h2>
          <% if (ratedCount > 0) { %>
            <div>
              <span class="stars" style="font-size:20px;"><%= cEscHtml(cStarsText(Integer.valueOf((int) Math.round(avgStars)))) %></span>
              <strong style="font-size:20px;margin-left:6px;"><%= String.format(Locale.US, "%.1f", avgStars) %></strong>
              <span class="muted">（<%= ratedCount %> 筆星等評分）</span>
            </div>
          <% } else { %>
            <div class="muted">尚無星等評分</div>
          <% } %>
        </div>
        <% if (!tagCounts.isEmpty()) { %>
          <div class="tags">
            <% for (Map.Entry<String, Integer> te : tagCounts.entrySet()) { %>
              <span class="badge"><%= cEscHtml(cTagLabel(te.getKey())) %>（<%= te.getValue() %>）</span>
            <% } %>
          </div>
        <% } %>
      </div>
    </div>

    <% if (reviews.isEmpty()) { %>
      <div class="card empty">這件商品目前還沒有評論。</div>
    <% } else { %>
      <% for (Map<String, Object> rm : reviews) {
           @SuppressWarnings("unchecked")
           List<String> tagList = (List<String>) rm.get("tags");
           String cmt = (String) rm.get("comment");
      %>
        <div class="card">
          <div class="row-between">
            <div>
              <strong><%= cEscHtml((String) rm.get("user_name")) %></strong>
              <span class="stars" style="margin-left:8px;"><%= cEscHtml(cStarsText((Integer) rm.get("stars"))) %></span>
            </div>
            <div class="muted"><%= cEscHtml(cFormatTime((Timestamp) rm.get("created_at"))) %></div>
          </div>
          <% if (!tagList.isEmpty()) { %>
            <div class="tags" style="margin-top:8px;">
              <% for (String tg : tagList) { %>
                <span class="badge"><%= cEscHtml(cTagLabel(tg)) %></span>
              <% } %>
            </div>
          <% } %>
          <% if (cmt != null && !cmt.trim().isEmpty()) { %>
            <p style="margin:10px 0 0;white-space:pre-wrap;"><%= cEscHtml(cmt) %></p>
          <% } %>
        </div>
      <% } %>
    <% } %>
  <% } %>
</div>
</body>
</html>
