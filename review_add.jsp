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
  int productId = Integer.parseInt(request.getParameter("product_id"));
  int rating = Integer.parseInt(request.getParameter("rating"));
  String comment = request.getParameter("comment");

  if (rating >= 1 && rating <= 5 && comment != null && !comment.trim().isEmpty()) {
    try (Connection conn = getDBConnection();
         PreparedStatement ps = conn.prepareStatement("INSERT INTO reviews (user_id, product_id, rating, comment) VALUES (?, ?, ?, ?)")) {
      ps.setInt(1, userId);
      ps.setInt(2, productId);
      ps.setInt(3, rating);
      ps.setString(4, comment.trim());
      ps.executeUpdate();
    }
  }
  response.sendRedirect("product_reviews.jsp?id=" + productId);
%>
