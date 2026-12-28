<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db_conn.jsp" %>
<%
  String idParam = request.getParameter("id");
  int currentProductId = (idParam != null && !idParam.isEmpty()) ? Integer.parseInt(idParam) : 1;
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <title>商品收藏與評論｜Rewear-Lab</title>
  <style>
    body { font-family: "Noto Sans TC", sans-serif; background: #f7f7f5; padding: 32px; }
    .box { max-width: 720px; margin: 0 auto; background: #fff; padding: 24px; border-radius: 10px; }
    .review-card { border-top: 1px solid #eee; padding: 12px 0; }
    .fav-btn { padding: 8px 16px; border: 1px solid #d32f2f; color: #d32f2f; background: #fff; border-radius: 6px; cursor: pointer; }
    textarea { width: 100%; box-sizing: border-box; padding: 10px; margin: 8px 0; border-radius: 6px; border: 1px solid #ccc; }
    .submit-btn { padding: 10px 18px; background: #2e7d32; color: #fff; border: none; border-radius: 6px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="box">
    <h3>商品收藏與評論（商品編號 #<%= currentProductId %>）</h3>
    <button type="button" id="favBtn" class="fav-btn" onclick="toggleFavorite(<%= currentProductId %>)">♡ 加入／取消收藏</button>

    <form action="review_add.jsp" method="post" style="margin-top:20px;">
      <input type="hidden" name="product_id" value="<%= currentProductId %>">
      <label>評分：
        <select name="rating" required>
          <option value="5">★★★★★ (5)</option>
          <option value="4">★★★★☆ (4)</option>
          <option value="3">★★★☆☆ (3)</option>
          <option value="2">★★☆☆☆ (2)</option>
          <option value="1">★☆☆☆☆ (1)</option>
        </select>
      </label>
      <textarea name="comment" rows="3" placeholder="寫下您對這件二手衣物的實際評價..." required></textarea>
      <button type="submit" class="submit-btn">送出評論</button>
    </form>

    <div style="margin-top:24px;">
      <h4>買家評論列表</h4>
<%
  String revSql = "SELECT r.rating, r.comment, r.created_at, u.name AS user_name " +
                  "FROM reviews r JOIN users u ON r.user_id = u.id " +
                  "WHERE r.product_id = ? ORDER BY r.created_at DESC";
  try (Connection conn = getDBConnection();
       PreparedStatement ps = conn.prepareStatement(revSql)) {
    ps.setInt(1, currentProductId);
    try (ResultSet rs = ps.executeQuery()) {
      boolean hasRev = false;
      while (rs.next()) {
        hasRev = true;
%>
      <div class="review-card">
        <strong><%= esc(rs.getString("user_name")) %></strong>
        ｜評分：<%= rs.getInt("rating") %> / 5
        ｜<small><%= rs.getTimestamp("created_at") %></small>
        <p style="margin:6px 0 0;"><%= esc(rs.getString("comment")) %></p>
      </div>
<%
      }
      if (!hasRev) { out.println("<p>尚無評論，成為第一位留言的買家吧！</p>"); }
    }
  }
%>
    </div>
  </div>

  <script>
    async function toggleFavorite(productId) {
      const res = await fetch('favorite_toggle.jsp?product_id=' + productId, { method: 'POST' });
      const data = await res.json();
      alert(data.message);
      if (data.ok) {
        document.getElementById('favBtn').textContent = data.favorited ? '♥ 已收藏' : '♡ 加入收藏';
      }
    }
  </script>
</body>
</html>
