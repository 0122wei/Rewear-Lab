<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" trimDirectiveWhitespaces="true" %>
<%@ include file="WEB-INF/db-config.jspf" %>
<%@ include file="WEB-INF/mail-config.jspf" %>
<%@ include file="WEB-INF/common-c.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");
  String format = request.getParameter("format");
  String accept = request.getHeader("Accept");
  boolean wantJson = "json".equalsIgnoreCase(format) || (accept != null && accept.contains("application/json"));

  if (!"POST".equalsIgnoreCase(request.getMethod())) {
    if (wantJson) {
      response.setStatus(405);
      response.setContentType("application/json; charset=UTF-8");
      out.print("{\"ok\":false,\"error\":\"請使用 POST 方法建立訂單\"}");
    } else {
      response.sendRedirect("checkout.jsp");
    }
    return;
  }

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
    } else {
      response.sendRedirect(C_LOGIN_URL + "?redirect=" + cUrlEnc("../backend-c/checkout.jsp"));
    }
    return;
  }

  String mode = request.getParameter("mode");
  if (mode == null || mode.trim().isEmpty()) {
    mode = (request.getParameter("product_id") != null) ? "single" : "cart";
  }
  String shipping = request.getParameter("shipping");
  if (shipping != null) shipping = shipping.trim().toLowerCase(Locale.ROOT);
  String address = request.getParameter("address");
  if (address != null) address = address.trim();
  String payment = request.getParameter("payment");
  if (payment == null || payment.trim().isEmpty()) payment = "貨到付款";
  payment = payment.trim();

  String err = null;
  int httpStatus = 200;

  if (!"home".equals(shipping) && !"store".equals(shipping)) {
    err = "配送方式無效，僅支援 home（宅配）或 store（超商取貨）。";
    httpStatus = 400;
  } else if (address == null || address.isEmpty()) {
    err = "請填寫收件地址或超商門市資訊。";
    httpStatus = 400;
  } else if (address.length() > 500) {
    err = "收件地址不可超過 500 字。";
    httpStatus = 400;
  } else if (payment.length() > 50) {
    err = "付款方式不可超過 50 字。";
    httpStatus = 400;
  }

  String orderId = null;
  int total = 0;
  String buyerName = "";
  String buyerEmail = "";
  List<Map<String, Object>> orderedItems = new ArrayList<Map<String, Object>>();
  String emailPreview = "";
  Map<String, String> mailResult = new HashMap<String, String>();
  mailResult.put("sent", "false");
  mailResult.put("mode", "preview");
  mailResult.put("message", "");

  if (err == null) {
    Connection conn = null;
    PreparedStatement ps = null;
    ResultSet rs = null;
    try {
      conn = getConn();
      conn.setAutoCommit(false);

      // 1. 決定要結帳的 product_id 清單（去重並排序避免死鎖）
      TreeSet<Long> targetIds = new TreeSet<Long>();
      if ("single".equals(mode)) {
        Long pid = cParseLong(request.getParameter("product_id"));
        if (pid == null || pid.longValue() <= 0) {
          throw new IllegalArgumentException("缺少有效的商品編號 product_id。");
        }
        targetIds.add(pid);
      } else {
        ps = conn.prepareStatement("SELECT product_id FROM cart_items WHERE user_id = ? ORDER BY product_id ASC");
        ps.setLong(1, currentUserId.longValue());
        rs = ps.executeQuery();
        while (rs.next()) {
          targetIds.add(Long.valueOf(rs.getLong(1)));
        }
        rs.close(); rs = null;
        ps.close(); ps = null;

        if (targetIds.isEmpty()) {
          throw new IllegalArgumentException("購物車是空的，無法建立訂單。");
        }
      }

      // 2. 鎖定商品資料列並驗證庫存足夠、尚未售出、狀態為 on_sale
      StringBuilder inClause = new StringBuilder();
      for (int i = 0; i < targetIds.size(); i++) {
        if (i > 0) inClause.append(",");
        inClause.append("?");
      }
      ps = conn.prepareStatement(
        "SELECT id, name, price, stock, sold, status FROM products " +
        "WHERE id IN (" + inClause.toString() + ") ORDER BY id ASC FOR UPDATE"
      );
      int idx = 1;
      for (Long pid : targetIds) ps.setLong(idx++, pid.longValue());
      rs = ps.executeQuery();

      while (rs.next()) {
        long pid = rs.getLong("id");
        String pname = rs.getString("name");
        int price = rs.getInt("price");
        int stock = rs.getInt("stock");
        boolean stockNull = rs.wasNull();
        boolean sold = rs.getBoolean("sold");
        String st = rs.getString("status");
        if (sold || stockNull || stock <= 0) {
          throw new IllegalStateException("商品「" + pname + "」已售出或庫存不足，請重新確認購物車。");
        }
        if (!"on_sale".equals(st)) {
          throw new IllegalStateException("商品「" + pname + "」目前未上架，無法購買。");
        }
        Map<String, Object> m = new HashMap<String, Object>();
        m.put("id", Long.valueOf(pid));
        m.put("name", pname);
        m.put("price", Integer.valueOf(price));
        m.put("stock", Integer.valueOf(stock));
        orderedItems.add(m);
        total += price;
      }
      rs.close(); rs = null;
      ps.close(); ps = null;

      if (orderedItems.size() != targetIds.size()) {
        throw new IllegalStateException("部分商品不存在或已被移除，請重新確認。");
      }

      // 3. 讀取買家資料（供確認信使用）
      ps = conn.prepareStatement("SELECT name, email FROM users WHERE id = ?");
      ps.setLong(1, currentUserId.longValue());
      rs = ps.executeQuery();
      if (!rs.next()) {
        throw new IllegalStateException("找不到會員資料，請重新登入。");
      }
      buyerName = rs.getString("name");
      buyerEmail = rs.getString("email");
      rs.close(); rs = null;
      ps.close(); ps = null;

      // 4. 產生訂單編號 RW + YYYYMMDD + 序號（VARCHAR(20)）
      orderId = cGenerateOrderId(conn);

      // 5. 寫入 orders
      ps = conn.prepareStatement(
        "INSERT INTO orders (id, user_id, shipping, address, payment, total, status, reviewed) " +
        "VALUES (?, ?, ?, ?, ?, ?, 'placed', FALSE)"
      );
      ps.setString(1, orderId);
      ps.setLong(2, currentUserId.longValue());
      ps.setString(3, shipping);
      ps.setString(4, address);
      ps.setString(5, payment);
      ps.setInt(6, total);
      ps.executeUpdate();
      ps.close(); ps = null;

      // 6. 寫入 order_items 價格快照 & 原子扣除 stock（扣到 0 才標記 sold = TRUE）
      PreparedStatement psItem = null;
      PreparedStatement psSold = null;
      try {
        psItem = conn.prepareStatement("INSERT INTO order_items (order_id, product_id, price) VALUES (?, ?, ?)");
        psSold = conn.prepareStatement(
          "UPDATE products SET stock = stock - 1, sold = ? " +
          "WHERE id = ? AND sold = FALSE AND status = 'on_sale' AND stock >= 1"
        );
        for (Map<String, Object> m : orderedItems) {
          long pid = ((Long) m.get("id")).longValue();
          int price = ((Integer) m.get("price")).intValue();
          int lockedStock = ((Integer) m.get("stock")).intValue();
          boolean willBeSoldOut = (lockedStock - 1) <= 0;

          psItem.setString(1, orderId);
          psItem.setLong(2, pid);
          psItem.setInt(3, price);
          psItem.executeUpdate();

          psSold.setBoolean(1, willBeSoldOut);
          psSold.setLong(2, pid);
          int updated = psSold.executeUpdate();
          if (updated != 1) {
            throw new IllegalStateException("商品「" + m.get("name") + "」已被搶先購買或庫存不足，請重新確認。");
          }
        }
      } finally {
        if (psItem != null) try { psItem.close(); } catch (Exception ignore) { }
        if (psSold != null) try { psSold.close(); } catch (Exception ignore) { }
      }

      // 7. 清除購物車中已購買的商品
      ps = conn.prepareStatement("DELETE FROM cart_items WHERE user_id = ? AND product_id IN (" + inClause.toString() + ")");
      idx = 1;
      ps.setLong(idx++, currentUserId.longValue());
      for (Long pid : targetIds) ps.setLong(idx++, pid.longValue());
      ps.executeUpdate();
      ps.close(); ps = null;

      conn.commit();
    } catch (IllegalArgumentException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
      httpStatus = 400;
    } catch (IllegalStateException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
      httpStatus = 409;
    } catch (Exception e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = "建立訂單失敗：" + e.getMessage();
      httpStatus = 500;
    } finally {
      if (rs != null) try { rs.close(); } catch (Exception ignore) { }
      if (ps != null) try { ps.close(); } catch (Exception ignore) { }
      if (conn != null) {
        try { conn.setAutoCommit(true); } catch (Exception ignore) { }
        try { conn.close(); } catch (Exception ignore) { }
      }
    }
  }

  // 8. 交易完成後才寄送確認信（避免 SMTP 拖住資料庫鎖）
  if (err == null && orderId != null) {
    SimpleDateFormat nowFmt = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");
    nowFmt.setTimeZone(TimeZone.getTimeZone("Asia/Taipei"));
    StringBuilder body = new StringBuilder();
    body.append(buyerName).append(" 您好，\n\n");
    body.append("感謝您在「續衣所 ReWear Lab」訂購！我們已收到您的訂單，明細如下：\n\n");
    body.append("訂單編號：").append(orderId).append("\n");
    body.append("下單時間：").append(nowFmt.format(new Date())).append("\n");
    body.append("出貨進度：已下單／待出貨\n");
    body.append("配送方式：").append(cShippingLabel(shipping)).append("\n");
    body.append("收件資訊：").append(address).append("\n");
    body.append("付款方式：").append(payment).append("\n\n");
    body.append("訂購商品：\n");
    for (Map<String, Object> m : orderedItems) {
      body.append("- ").append(m.get("name")).append("（").append(cFormatMoney(((Integer) m.get("price")).intValue())).append("）\n");
    }
    body.append("\n訂單總金額：").append(cFormatMoney(total)).append("\n\n");
    body.append("如需查詢出貨進度或進行評論，請前往「我的訂單」頁面。\n");
    body.append("續衣所 ReWear Lab 敬上");

    emailPreview = body.toString();
    String subject = "【續衣所 ReWear Lab】訂單確認信 #" + orderId;
    mailResult = cSendOrderEmail(buyerEmail, subject, emailPreview);
  }

  if (wantJson) {
    response.setStatus(httpStatus);
    response.setContentType("application/json; charset=UTF-8");
    if (err != null) {
      out.print("{\"ok\":false,\"error\":\"" + cEscJson(err) + "\"}");
    } else {
      out.print("{\"ok\":true,\"order_id\":\"" + cEscJson(orderId) + "\",\"total\":" + total
        + ",\"status\":\"placed\",\"email_sent\":" + ("true".equals(mailResult.get("sent")))
        + ",\"email_mode\":\"" + cEscJson(mailResult.get("mode"))
        + "\",\"email_message\":\"" + cEscJson(mailResult.get("message"))
        + "\",\"email_preview\":\"" + cEscJson(emailPreview) + "\"}");
    }
    return;
  }
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title><%= err == null ? "訂單已成立" : "下單失敗" %>｜續衣所 ReWear Lab</title>
  <%= cPageStyles() %>
</head>
<body>
<%= cNavBar("orders") %>
<div class="wrap">
  <% if (err != null) { %>
    <div class="notice err"><%= cEscHtml(err) %></div>
    <a class="btn" href="checkout.jsp">返回結帳頁</a>
    <a class="btn ghost" href="favorites.jsp">前往我的收藏</a>
  <% } else { %>
    <div class="card">
      <h1>訂單建立成功！</h1>
      <p>訂單編號：<strong><%= cEscHtml(orderId) %></strong></p>
      <p>訂單金額：<strong class="price"><%= cEscHtml(cFormatMoney(total)) %></strong></p>
      <p>配送方式：<%= cEscHtml(cShippingLabel(shipping)) %>｜<%= cEscHtml(address) %></p>
      <p>付款方式：<%= cEscHtml(payment) %></p>

      <div class="notice <%= "true".equals(mailResult.get("sent")) ? "" : "warn" %>">
        <%= cEscHtml(mailResult.get("message")) %>
      </div>

      <h2>訂單確認信內容<%= "true".equals(mailResult.get("sent")) ? "（備份檢視）" : "（預覽模式）" %></h2>
      <div class="pre-box"><%= cEscHtml(emailPreview) %></div>

      <div style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap;">
        <a class="btn" href="orders.jsp">查看我的訂單</a>
        <a class="btn ghost" href="<%= cEscHtml(C_PRODUCTS_URL) %>">繼續逛商品</a>
      </div>
    </div>
  <% } %>
</div>
</body>
</html>
