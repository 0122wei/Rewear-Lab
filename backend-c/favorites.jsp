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
  <title>我的收藏清單｜Rewear-Lab</title>
  <style>
    body { font-family: "Noto Sans TC", sans-serif; background: #f7f7f5; padding: 32px; }
    .container { max-width: 760px; margin: 0 auto; background: #fff; padding: 24px; border-radius: 10px; }
    .fav-item { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #eee; padding: 14px 0; }
    button { padding: 6px 12px; border: 1px solid #c62828; color: #c62828; background: #fff; border-radius: 6px; cursor: pointer; }
    button:hover { background: #c62828; color: #fff; }
  </style>
</head>
<body>
  <div class="container">
    <h2>我的收藏清單</h2>
    <div id="fav-list">
<%
  String sql = "SELECT p.id, p.name, p.price FROM favorites f " +
               "JOIN products p ON f.product_id = p.id WHERE f.user_id = ? ORDER BY f.created_at DESC";
  try (Connection conn = getDBConnection();
       PreparedStatement ps = conn.prepareStatement(sql)) {
    ps.setInt(1, userId);
    try (ResultSet rs = ps.executeQuery()) {
      boolean hasFav = false;
      while (rs.next()) {
        hasFav = true;
        int pid = rs.getInt("id");
%>
      <div class="fav-item" id="fav-item-<%= pid %>">
        <div>
          <strong><%= esc(rs.getString("name")) %></strong>
          <span> — NT$ <%= (int)rs.getDouble("price") %></span>
        </div>
        <div>
          <a href="../pages/product-detail.html?id=<%= pid %>" style="margin-right:12px;">查看商品</a>
          <button onclick="removeFav(<%= pid %>)">取消收藏</button>
        </div>
      </div>
<%
      }
      if (!hasFav) { out.println("<p>目前還沒有收藏任何商品。</p>"); }
    }
  }
%>
    </div>
  </div>
  <script>
    async function removeFav(productId) {
      const res = await fetch('favorite_toggle.jsp?product_id=' + productId, { method: 'POST' });
      const data = await res.json();
      if (data.ok && !data.favorited) {
        const el = document.getElementById('fav-item-' + productId);
        if (el) el.remove();
      } else {
        alert(data.message);
      }
    }
  </script>
</body>
</html>
