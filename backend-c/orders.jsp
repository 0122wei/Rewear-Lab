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
    response.sendRedirect(C_LOGIN_URL + "?redirect=" + cUrlEnc("../backend-c/orders.jsp"));
    return;
  }

  List<Map<String, Object>> orders = new ArrayList<Map<String, Object>>();
  String dbErr = null;
  Connection conn = null;
  PreparedStatement ps = null;
  PreparedStatement psItems = null;
  ResultSet rs = null;
  ResultSet rsItems = null;

  try {
    conn = getConn();
    ps = conn.prepareStatement(
      "SELECT id, shipping, address, payment, total, status, reviewed, created_at, updated_at " +
      "FROM orders WHERE user_id = ? ORDER BY created_at DESC"
    );
    ps.setLong(1, currentUserId.longValue());
    rs = ps.executeQuery();

    psItems = conn.prepareStatement(
      "SELECT oi.product_id, oi.price AS order_price, p.name, p.size, p.condition_code, " +
      "       (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id " +
      "        ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS cover_url, " +
      "       r.id AS review_id, r.stars, r.tags, r.comment " +
      "FROM order_items oi " +
      "JOIN products p ON p.id = oi.product_id " +
      "LEFT JOIN reviews r ON r.order_id = oi.order_id AND r.product_id = oi.product_id " +
      "WHERE oi.order_id = ? ORDER BY oi.product_id ASC"
    );

    while (rs.next()) {
      String oid = rs.getString("id");
      Map<String, Object> ord = new HashMap<String, Object>();
      ord.put("id", oid);
      ord.put("shipping", rs.getString("shipping"));
      ord.put("address", rs.getString("address"));
      ord.put("payment", rs.getString("payment"));
      ord.put("total", Integer.valueOf(rs.getInt("total")));
      ord.put("status", rs.getString("status"));
      ord.put("reviewed", Boolean.valueOf(rs.getBoolean("reviewed")));
      ord.put("created_at", rs.getTimestamp("created_at"));
      ord.put("updated_at", rs.getTimestamp("updated_at"));

      List<Map<String, Object>> lineItems = new ArrayList<Map<String, Object>>();
      psItems.setString(1, oid);
      rsItems = psItems.executeQuery();
      while (rsItems.next()) {
        Map<String, Object> li = new HashMap<String, Object>();
        li.put("product_id", Long.valueOf(rsItems.getLong("product_id")));
        li.put("order_price", Integer.valueOf(rsItems.getInt("order_price")));
        li.put("name", rsItems.getString("name"));
        li.put("size", rsItems.getString("size"));
        li.put("condition_code", rsItems.getString("condition_code"));
        li.put("cover_url", rsItems.getString("cover_url"));
        long rid = rsItems.getLong("review_id");
        li.put("has_review", Boolean.valueOf(!rsItems.wasNull() && rid > 0));
        int s = rsItems.getInt("stars");
        li.put("stars", rsItems.wasNull() ? null : Integer.valueOf(s));
        li.put("tags", rsItems.getString("tags"));
        li.put("comment", rsItems.getString("comment"));
        lineItems.add(li);
      }
      rsItems.close(); rsItems = null;
      ord.put("items", lineItems);
      orders.add(ord);
    }
  } catch (Exception e) {
    dbErr = "讀取訂單失敗：" + e.getMessage();
  } finally {
    if (rsItems != null) try { rsItems.close(); } catch (Exception ignore) { }
    if (psItems != null) try { psItems.close(); } catch (Exception ignore) { }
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
    StringBuilder jb = new StringBuilder("{\"ok\":true,\"orders\":[");
    for (int i = 0; i < orders.size(); i++) {
      Map<String, Object> o = orders.get(i);
      if (i > 0) jb.append(",");
      jb.append("{")
        .append("\"id\":\"").append(cEscJson((String) o.get("id"))).append("\",")
        .append("\"shipping\":\"").append(cEscJson((String) o.get("shipping"))).append("\",")
        .append("\"address\":\"").append(cEscJson((String) o.get("address"))).append("\",")
        .append("\"payment\":\"").append(cEscJson((String) o.get("payment"))).append("\",")
        .append("\"total\":").append(o.get("total")).append(",")
        .append("\"status\":\"").append(cEscJson((String) o.get("status"))).append("\",")
        .append("\"reviewed\":").append(o.get("reviewed")).append(",")
        .append("\"created_at\":\"").append(cEscJson(cFormatTime((Timestamp) o.get("created_at")))).append("\",")
        .append("\"items\":[");
      @SuppressWarnings("unchecked")
      List<Map<String, Object>> lis = (List<Map<String, Object>>) o.get("items");
      for (int j = 0; j < lis.size(); j++) {
        Map<String, Object> li = lis.get(j);
        if (j > 0) jb.append(",");
        jb.append("{")
          .append("\"product_id\":").append(li.get("product_id")).append(",")
          .append("\"name\":\"").append(cEscJson((String) li.get("name"))).append("\",")
          .append("\"price\":").append(li.get("order_price")).append(",")
          .append("\"has_review\":").append(li.get("has_review"))
          .append("}");
      }
      jb.append("]}");
    }
    jb.append("]}");
    out.print(jb.toString());
    return;
  }

  String msg = request.getParameter("msg");
  String err = request.getParameter("err");
  String[] tagChoices = new String[]{"match", "fit", "clean", "fast", "value", "pack"};
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>我的訂單｜續衣所 ReWear Lab</title>
  <%= cPageStyles() %>
</head>
<body>
<%= cNavBar("orders") %>
<div class="wrap">
  <h1>我的訂單（<%= orders.size() %>）</h1>

  <% if (msg != null && !msg.trim().isEmpty()) { %>
    <div class="notice"><%= cEscHtml(msg) %></div>
  <% } %>
  <% if (err != null && !err.trim().isEmpty()) { %>
    <div class="notice err"><%= cEscHtml(err) %></div>
  <% } %>
  <% if (dbErr != null) { %>
    <div class="notice err"><%= cEscHtml(dbErr) %></div>
  <% } %>

  <% if (orders.isEmpty() && dbErr == null) { %>
    <div class="card empty">
      <p>目前還沒有訂單紀錄。</p>
      <a class="btn" href="<%= cEscHtml(C_PRODUCTS_URL) %>">去挑選二手衣</a>
    </div>
  <% } else { %>
    <% for (Map<String, Object> o : orders) {
         String oid = (String) o.get("id");
         String status = (String) o.get("status");
         boolean reviewed = ((Boolean) o.get("reviewed")).booleanValue();
         int total = ((Integer) o.get("total")).intValue();
         String badgeCls = "placed".equals(status) ? "wait" : ("shipped".equals(status) ? "ship" : ("delivered".equals(status) ? "ok" : "sold"));
         @SuppressWarnings("unchecked")
         List<Map<String, Object>> lis = (List<Map<String, Object>>) o.get("items");
    %>
      <div class="card">
        <div class="row-between">
          <div>
            <strong style="font-size:17px;">訂單 <%= cEscHtml(oid) %></strong>
            <span class="badge <%= badgeCls %>" style="margin-left:8px;"><%= cEscHtml(cStatusLabel(status)) %></span>
            <% if (reviewed) { %>
              <span class="badge ok">已評論</span>
            <% } %>
          </div>
          <div class="muted">下單時間：<%= cEscHtml(cFormatTime((Timestamp) o.get("created_at"))) %></div>
        </div>

        <% if (!"cancelled".equals(status)) { %>
          <div class="steps">
            <div class="step <%= "placed".equals(status) ? "active" : "done" %>">1. 已下單／待出貨</div>
            <div class="step <%= "shipped".equals(status) ? "active" : ("delivered".equals(status) ? "done" : "") %>">2. 已出貨</div>
            <div class="step <%= "delivered".equals(status) ? "active" : "" %>">3. 已送達</div>
          </div>
        <% } %>

        <div class="muted" style="margin-bottom:10px;">
          配送：<%= cEscHtml(cShippingLabel((String) o.get("shipping"))) %>｜<%= cEscHtml((String) o.get("address")) %><br>
          付款：<%= cEscHtml((String) o.get("payment")) %>
        </div>

        <% for (Map<String, Object> li : lis) {
             long pid = ((Long) li.get("product_id")).longValue();
             String pname = (String) li.get("name");
             String cover = cResolveImgUrl((String) li.get("cover_url"));
             boolean hasReview = ((Boolean) li.get("has_review")).booleanValue();
        %>
          <div class="line-item">
            <% if (!cover.isEmpty()) { %>
              <img class="thumb" src="<%= cEscHtml(cover) %>" alt="<%= cEscHtml(pname) %>">
            <% } else { %>
              <div class="thumb thumb-empty">無圖</div>
            <% } %>
            <div style="flex:1;">
              <div><a href="<%= cEscHtml(C_PRODUCT_URL + pid) %>" style="font-weight:600;color:var(--ink);"><%= cEscHtml(pname) %></a></div>
              <div class="muted">尺寸 <%= cEscHtml((String) li.get("size")) %> · <%= cEscHtml(cConditionLabel((String) li.get("condition_code"))) %></div>
              <div style="margin-top:4px;"><a class="muted" href="product_reviews.jsp?product_id=<%= pid %>">查看商品評論 »</a></div>
              <% if (hasReview) {
                   List<String> rtags = cParseJsonTags((String) li.get("tags"));
                   String rcmt = (String) li.get("comment");
              %>
                <div style="margin-top:6px;padding:8px 10px;background:#f7f5f0;border-radius:8px;font-size:13px;">
                  <span class="stars"><%= cEscHtml(cStarsText((Integer) li.get("stars"))) %></span>
                  <% for (String tg : rtags) { %>
                    <span class="badge"><%= cEscHtml(cTagLabel(tg)) %></span>
                  <% } %>
                  <% if (rcmt != null && !rcmt.isEmpty()) { %>
                    <div style="margin-top:4px;"><%= cEscHtml(rcmt) %></div>
                  <% } %>
                </div>
              <% } %>
            </div>
            <div class="price"><%= cEscHtml(cFormatMoney(((Integer) li.get("order_price")).intValue())) %></div>
          </div>
        <% } %>

        <div class="row-between" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--line);">
          <div>訂單總金額：<strong class="price"><%= cEscHtml(cFormatMoney(total)) %></strong></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <% if ("placed".equals(status)) { %>
              <form method="post" action="order_status_update.jsp" style="display:inline;">
                <input type="hidden" name="order_id" value="<%= cEscHtml(oid) %>">
                <input type="hidden" name="status" value="shipped">
                <button class="btn ghost sm" type="submit">模擬出貨</button>
              </form>
              <form method="post" action="order_status_update.jsp" style="display:inline;"
                    onsubmit="return confirm('確定要取消這張訂單嗎？取消後商品將恢復可購買。');">
                <input type="hidden" name="order_id" value="<%= cEscHtml(oid) %>">
                <input type="hidden" name="status" value="cancelled">
                <button class="btn danger sm" type="submit">取消訂單</button>
              </form>
            <% } else if ("shipped".equals(status)) { %>
              <form method="post" action="order_status_update.jsp" style="display:inline;">
                <input type="hidden" name="order_id" value="<%= cEscHtml(oid) %>">
                <input type="hidden" name="status" value="delivered">
                <button class="btn sm" type="submit">確認收貨（已送達）</button>
              </form>
            <% } %>
          </div>
        </div>

        <% if ("delivered".equals(status) && !reviewed && !lis.isEmpty()) { %>
          <details style="margin-top:14px;border-top:1px dashed var(--line);padding-top:12px;">
            <summary style="cursor:pointer;font-weight:600;color:var(--brand);">填寫訂單評論（每張訂單限一次）</summary>
            <form method="post" action="review_add.jsp" style="margin-top:12px;">
              <input type="hidden" name="order_id" value="<%= cEscHtml(oid) %>">
              <% for (Map<String, Object> li : lis) {
                   long pid = ((Long) li.get("product_id")).longValue();
              %>
                <div style="padding:12px;background:#faf9f6;border:1px solid var(--line);border-radius:8px;margin-bottom:10px;">
                  <input type="hidden" name="product_ids" value="<%= pid %>">
                  <div style="font-weight:600;margin-bottom:8px;"><%= cEscHtml((String) li.get("name")) %></div>
                  <div class="field">
                    <label>評分（選填，1～5 星）</label>
                    <select class="select" name="stars_<%= pid %>" style="max-width:200px;">
                      <option value="">不評星等</option>
                      <option value="5" selected>5 顆星（非常滿意）</option>
                      <option value="4">4 顆星（滿意）</option>
                      <option value="3">3 顆星（普通）</option>
                      <option value="2">2 顆星（待改進）</option>
                      <option value="1">1 顆星（不滿意）</option>
                    </select>
                  </div>
                  <div class="field">
                    <label>快速標籤（選填，可複選）</label>
                    <div class="tags">
                      <% for (String tc : tagChoices) { %>
                        <label class="tag-opt">
                          <input type="checkbox" name="tags_<%= pid %>" value="<%= tc %>"> <%= cEscHtml(cTagLabel(tc)) %>
                        </label>
                      <% } %>
                    </div>
                  </div>
                  <div class="field" style="margin-bottom:0;">
                    <label>文字心得（選填）</label>
                    <textarea class="textarea" name="comment_<%= pid %>" placeholder="分享衣物況狀、尺寸與出貨體驗..."></textarea>
                  </div>
                </div>
              <% } %>
              <button class="btn" type="submit">送出評論</button>
            </form>
          </details>
        <% } %>
      </div>
    <% } %>
  <% } %>
</div>
</body>
</html>
