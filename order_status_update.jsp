<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db_conn.jsp" %>
<%
  request.setCharacterEncoding("UTF-8");
  // 若為 POST 請求，執行出貨進度更新
  if ("POST".equalsIgnoreCase(request.getMethod())) {
    String orderIdStr = request.getParameter("order_id");
    String status = request.getParameter("status");
    String trackingNo = request.getParameter("tracking_number");

    if (orderIdStr != null && status != null) {
      try (Connection conn = getDBConnection();
           PreparedStatement ps = conn.prepareStatement("UPDATE orders SET status = ?, tracking_number = ? WHERE id = ?")) {
        ps.setString(1, status);
        ps.setString(2, (trackingNo == null || trackingNo.trim().isEmpty()) ? null : trackingNo.trim());
        ps.setInt(3, Integer.parseInt(orderIdStr));
        ps.executeUpdate();
      }
    }
    response.sendRedirect("order_status_update.jsp?updated=1");
    return;
  }
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <title>訂單出貨進度管理｜Rewear-Lab 後台</title>
  <style>
    body { font-family: "Noto Sans TC", sans-serif; padding: 28px; background: #f7f7f5; }
    table { width: 100%; border-collapse: collapse; background: #fff; }
    th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
    th { background: #eee; }
    .msg { color: #2e7d32; font-weight: bold; margin-bottom: 12px; }
  </style>
</head>
<body>
  <h2>後台訂單出貨進度管理</h2>
  <% if ("1".equals(request.getParameter("updated"))) { %>
    <div class="msg">出貨進度已更新！</div>
  <% } %>
  <table>
    <tr>
      <th>訂單編號</th>
      <th>收件人</th>
      <th>總金額</th>
      <th>出貨狀態與物流單號更新</th>
    </tr>
<%
  try (Connection conn = getDBConnection();
       PreparedStatement ps = conn.prepareStatement("SELECT id, order_no, recipient_name, total_amount, status, tracking_number FROM orders ORDER BY created_at DESC");
       ResultSet rs = ps.executeQuery()) {
    while (rs.next()) {
      int oid = rs.getInt("id");
      String st = rs.getString("status");
      String tn = rs.getString("tracking_number");
%>
    <tr>
      <td><%= esc(rs.getString("order_no")) %></td>
      <td><%= esc(rs.getString("recipient_name")) %></td>
      <td>NT$ <%= (int)rs.getDouble("total_amount") %></td>
      <td>
        <form action="order_status_update.jsp" method="post" style="display:flex; gap:8px; align-items:center;">
          <input type="hidden" name="order_id" value="<%= oid %>">
          <select name="status">
            <option value="pending"    <%= "pending".equals(st) ? "selected" : "" %>>1. 訂單成立</option>
            <option value="processing" <%= "processing".equals(st) ? "selected" : "" %>>2. 備貨中</option>
            <option value="shipped"    <%= "shipped".equals(st) ? "selected" : "" %>>3. 已出貨</option>
            <option value="delivered"  <%= "delivered".equals(st) ? "selected" : "" %>>4. 已送達</option>
            <option value="cancelled"  <%= "cancelled".equals(st) ? "selected" : "" %>>已取消</option>
          </select>
          <input type="text" name="tracking_number" value="<%= esc(tn) %>" placeholder="輸入物流單號">
          <button type="submit">更新進度</button>
        </form>
      </td>
    </tr>
<%
    }
  }
%>
  </table>
</body>
</html>
