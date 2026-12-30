<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db.jspf" %>
<%
  Object userIdObj = session.getAttribute("userId");
  if (userIdObj == null) {
    response.sendRedirect("login.jsp");
    return;
  }
  long userId = ((Number) userIdObj).longValue();
  try (Connection con = getConnection();
       PreparedStatement ps = con.prepareStatement(
           "DELETE FROM cart_items WHERE user_id = ?")) {
    ps.setLong(1, userId);
    ps.executeUpdate();
  }
  // 清除購物車後跳轉回產品列表（老師規定）
  response.sendRedirect("products.jsp");
%>
