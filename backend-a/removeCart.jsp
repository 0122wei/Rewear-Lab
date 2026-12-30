<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db.jspf" %>
<%
  Object userIdObj = session.getAttribute("userId");
  if (userIdObj == null) {
    response.sendRedirect("login.jsp");
    return;
  }
  long userId = ((Number) userIdObj).longValue();
  long productId = Long.parseLong(request.getParameter("productId"));
  try (Connection con = getConnection();
       PreparedStatement ps = con.prepareStatement(
           "DELETE FROM cart_items WHERE user_id = ? AND product_id = ?")) {
    ps.setLong(1, userId);
    ps.setLong(2, productId);
    ps.executeUpdate();
  }
  response.sendRedirect("cart.jsp");
%>
