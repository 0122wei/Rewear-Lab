<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db_conn.jsp" %>
<%
  Object uidObj = session.getAttribute("user_id");
  if (uidObj == null) {
    response.sendRedirect("../pages/login.html");
    return;
  }
  int userId = Integer.parseInt(uidObj.toString());
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>我的訂單與出貨進度｜Rewear-Lab</title>
  <style>
    body { font-family: "Noto Sans TC", sans-serif; background: #f7f7f5; color: #222; margin: 0; padding: 32px; }
    .container { max-width: 820px; margin: 0 auto; }
    .order-card { background: #fff; border: 1px solid #e5e5e5; border-radius: 10px; padding: 20px; margin-bottom: 20px; }
    .order-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
    .steps { display: flex; list-style: none; padding: 0; gap: 8px; margin: 16px 0; }
    .steps li { flex: 1; text-align: center; padding: 8px 4px; border-bottom: 4px solid #e0e0e0; color: #999; font-size: 14px; }
    .steps li.active { border-bottom-color: #2e7d32; color: #2e7d32; font-weight: 700; }
    .cancelled { color: #c62828; font-weight: 700; margin: 10px 0; }
  </style>
</head>
<body>
  <div class="container">
    <h2>我的訂單與出貨進度</h2>
<%
  try (Connection conn = getDBConnection();
       PreparedStatement ps = conn.prepareStatement("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC")) {
    ps.setInt(1, userId);
    try (ResultSet rs = ps.executeQuery()) {
      boolean hasOrders = false;
      while (rs.next()) {
        hasOrders = true;
        int orderId = rs.getInt("id");
        String status = rs.getString("status");
        int stepLevel = "pending".equals(status) ? 1
                      : "processing".equals(status) ? 2
                      : "shipped".equals(status) ? 3
                      : "delivered".equals(status) ? 4 : 0;
%>
    <div class="order-card">
      <div class="order-meta">
        <span><strong>訂單編號：<%= esc(rs.getString("order_no")) %></strong></span>
        <span>總金額：<strong>NT$ <%= (int)rs.getDouble("total_amount") %></strong></span>
        <span>下單時間：<%= rs.getTimestamp("created_at") %></span>
      </div>
      <div>收件人：<%= esc(rs.getString("recipient_name")) %>（<%= esc(rs.getString("recipient_phone")) %>）｜地址：<%= esc(rs.getString("shipping_address")) %></div>
      <% if (rs.getString("tracking_number") != null && !rs.getString("tracking_number").isEmpty()) { %>
        <div style="margin-top:6px;">物流單號：<strong><%= esc(rs.getString("tracking_number")) %></strong></div>
      <% } %>

      <% if ("cancelled".equals(status)) { %>
        <div class="cancelled">此訂單已取消</div>
      <% } else { %>
        <ol class="steps">
          <li class="<%= stepLevel >= 1 ? "active" : "" %>">1. 訂單成立</li>
          <li class="<%= stepLevel >= 2 ? "active" : "" %>">2. 備貨中</li>
          <li class="<%= stepLevel >= 3 ? "active" : "" %>">3. 已出貨</li>
          <li class="<%= stepLevel >= 4 ? "active" : "" %>">4. 已送達</li>
        </ol>
      <% } %>

      <ul>
      <%
        try (PreparedStatement ips = conn.prepareStatement("SELECT product_name, unit_price, quantity FROM order_items WHERE order_id = ?")) {
          ips.setInt(1, orderId);
          try (ResultSet irs = ips.executeQuery()) {
            while (irs.next()) {
      %>
        <li><%= esc(irs.getString("product_name")) %> × <%= irs.getInt("quantity") %>（單價 NT$ <%= (int)irs.getDouble("unit_price") %>）</li>
      <%
            }
          }
        }
      %>
      </ul>
    </div>
<%
      }
      if (!hasOrders) { out.println("<p>目前尚無訂單紀錄。</p>"); }
    }
  }
%>
  </div>
</body>
</html>
