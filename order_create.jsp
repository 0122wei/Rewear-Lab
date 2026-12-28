<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db_conn.jsp" %>
<%
  request.setCharacterEncoding("UTF-8");
  Object uidObj = session.getAttribute("user_id");
  if (uidObj == null) {
    response.sendRedirect("../pages/login.html");
    return;
  }
  int userId = Integer.parseInt(uidObj.toString());

  String recipientName = request.getParameter("recipient_name");
  String recipientPhone = request.getParameter("recipient_phone");
  String shippingAddress = request.getParameter("shipping_address");
  String recipientEmail = request.getParameter("recipient_email");

  if (recipientName == null || recipientPhone == null || shippingAddress == null) {
    out.println("<script>alert('請完整填寫收件資料！'); history.back();</script>");
    return;
  }

  Connection conn = null;
  String orderNo = "RW" + System.currentTimeMillis();
  double totalAmount = 0;
  boolean mailSent = false;
  StringBuilder itemsHtml = new StringBuilder();

  try {
    conn = getDBConnection();
    conn.setAutoCommit(false);

    // 1. 讀取會員購物車內容（若你們資料表名稱不同，請修改 cart_items 與 products 欄位）
    String cartSql = "SELECT c.product_id, c.quantity, p.name, p.price " +
                     "FROM cart_items c JOIN products p ON c.product_id = p.id WHERE c.user_id = ?";
    List<Map<String, Object>> cartList = new ArrayList<>();
    try (PreparedStatement ps = conn.prepareStatement(cartSql)) {
      ps.setInt(1, userId);
      try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
          Map<String, Object> row = new HashMap<>();
          row.put("product_id", rs.getInt("product_id"));
          row.put("quantity", rs.getInt("quantity"));
          row.put("name", rs.getString("name"));
          row.put("price", rs.getDouble("price"));
          totalAmount += rs.getDouble("price") * rs.getInt("quantity");
          cartList.add(row);
        }
      }
    }

    if (cartList.isEmpty()) {
      conn.rollback();
      out.println("<script>alert('購物車內沒有商品，無法建立訂單！'); history.back();</script>");
      return;
    }

    // 2. 寫入訂單主表
    int orderId = 0;
    String insertOrder = "INSERT INTO orders (order_no, user_id, recipient_name, recipient_phone, recipient_email, shipping_address, total_amount, status) " +
                         "VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')";
    try (PreparedStatement ps = conn.prepareStatement(insertOrder, Statement.RETURN_GENERATED_KEYS)) {
      ps.setString(1, orderNo);
      ps.setInt(2, userId);
      ps.setString(3, recipientName.trim());
      ps.setString(4, recipientPhone.trim());
      ps.setString(5, recipientEmail == null ? "" : recipientEmail.trim());
      ps.setString(6, shippingAddress.trim());
      ps.setDouble(7, totalAmount);
      ps.executeUpdate();
      try (ResultSet keys = ps.getGeneratedKeys()) {
        if (keys.next()) orderId = keys.getInt(1);
      }
    }

    // 3. 寫入訂單明細表
    String insertItem = "INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)";
    try (PreparedStatement ps = conn.prepareStatement(insertItem)) {
      for (Map<String, Object> item : cartList) {
        String pName = (String) item.get("name");
        double pPrice = (Double) item.get("price");
        int qty = (Integer) item.get("quantity");

        ps.setInt(1, orderId);
        ps.setInt(2, (Integer) item.get("product_id"));
        ps.setString(3, pName);
        ps.setDouble(4, pPrice);
        ps.setInt(5, qty);
        ps.addBatch();

        itemsHtml.append("<li>").append(esc(pName)).append(" × ").append(qty)
                 .append(" — NT$ ").append((int)(pPrice * qty)).append("</li>");
      }
      ps.executeBatch();
    }

    // 4. 清空購物車
    try (PreparedStatement ps = conn.prepareStatement("DELETE FROM cart_items WHERE user_id = ?")) {
      ps.setInt(1, userId);
      ps.executeUpdate();
    }

    conn.commit();

    // 5. 寄送訂單確認信
    String mailBody = "<h2>感謝您在 Rewear-Lab 訂購！</h2>" +
                      "<p>訂單編號：<strong>" + orderNo + "</strong></p>" +
                      "<p>收件人：" + esc(recipientName) + "（" + esc(recipientPhone) + "）</p>" +
                      "<p>收件地址：" + esc(shippingAddress) + "</p>" +
                      "<ul>" + itemsHtml.toString() + "</ul>" +
                      "<p><strong>訂單總金額：NT$ " + (int)totalAmount + "</strong></p>" +
                      "<p>您可隨時至「我的訂單」查詢最新出貨進度。</p>";
    mailSent = sendOrderEmail(recipientEmail, "【Rewear-Lab】訂單確認通知 #" + orderNo, mailBody);

  } catch (Exception e) {
    if (conn != null) try { conn.rollback(); } catch (Exception ignore) {}
    out.println("建立訂單失敗：" + esc(e.getMessage()));
    return;
  } finally {
    if (conn != null) try { conn.close(); } catch (Exception ignore) {}
  }
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <title>訂單成立｜Rewear-Lab</title>
  <style>
    body { font-family: "Noto Sans TC", sans-serif; background: #f7f7f5; padding: 32px; }
    .box { max-width: 640px; margin: 0 auto; background: #fff; padding: 28px; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.06); }
    .preview { background: #fafafa; border: 1px dashed #bbb; padding: 16px; border-radius: 8px; margin: 16px 0; }
    .btn { display: inline-block; padding: 10px 18px; background: #2e7d32; color: #fff; text-decoration: none; border-radius: 6px; }
  </style>
</head>
<body>
  <div class="box">
    <h2>訂單建立成功！</h2>
    <p>訂單編號：<strong><%= orderNo %></strong></p>
    <p>訂單總金額：<strong>NT$ <%= (int)totalAmount %></strong></p>
    <p>確認信狀態：<%= mailSent ? "已寄送至 " + esc(recipientEmail) : "訂單已成立（尚未設定 SMTP，以下為訂單確認信內容預覽）" %></p>
    <div class="preview">
      <p><strong>收件人：</strong><%= esc(recipientName) %>（<%= esc(recipientPhone) %>）</p>
      <p><strong>收件地址：</strong><%= esc(shippingAddress) %></p>
      <ul><%= itemsHtml.toString() %></ul>
    </div>
    <a class="btn" href="orders.jsp">查看我的訂單與出貨進度</a>
  </div>
</body>
</html>
