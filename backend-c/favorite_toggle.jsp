<%@ page language="java" contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db_conn.jsp" %>
<%
  Object uidObj = session.getAttribute("user_id");
  if (uidObj == null) {
    out.print("{\"ok\":false,\"message\":\"請先登入會員\"}");
    return;
  }
  String pidStr = request.getParameter("product_id");
  if (pidStr == null || pidStr.trim().isEmpty()) {
    out.print("{\"ok\":false,\"message\":\"缺少商品編號\"}");
    return;
  }

  int userId = Integer.parseInt(uidObj.toString());
  int productId = Integer.parseInt(pidStr);

  try (Connection conn = getDBConnection()) {
    try (PreparedStatement check = conn.prepareStatement("SELECT id FROM favorites WHERE user_id = ? AND product_id = ?")) {
      check.setInt(1, userId);
      check.setInt(2, productId);
      try (ResultSet rs = check.executeQuery()) {
        if (rs.next()) {
          try (PreparedStatement del = conn.prepareStatement("DELETE FROM favorites WHERE id = ?")) {
            del.setInt(1, rs.getInt("id"));
            del.executeUpdate();
          }
          out.print("{\"ok\":true,\"favorited\":false,\"message\":\"已取消收藏\"}");
        } else {
          try (PreparedStatement ins = conn.prepareStatement("INSERT INTO favorites (user_id, product_id) VALUES (?, ?)")) {
            ins.setInt(1, userId);
            ins.setInt(2, productId);
            ins.executeUpdate();
          }
          out.print("{\"ok\":true,\"favorited\":true,\"message\":\"已加入收藏\"}");
        }
      }
    }
  } catch (Exception e) {
    out.print("{\"ok\":false,\"message\":\"收藏操作失敗\"}");
  }
%>
