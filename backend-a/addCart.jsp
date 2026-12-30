<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");

  // 登入控制：只有會員能購物（老師規定）
  Object userIdObj = session.getAttribute("userId");
  if (userIdObj == null) {
    response.sendRedirect("login.jsp?msg=" + java.net.URLEncoder.encode("請先登入會員再加入購物車", "UTF-8"));
    return;
  }
  long userId = ((Number) userIdObj).longValue();
  long productId = Long.parseLong(request.getParameter("productId"));
  int quantity = Integer.parseInt(request.getParameter("quantity"));

  try (Connection con = getConnection()) {
    // 先查庫存，數量不能超過庫存
    int stock = 0;
    boolean sold = true;
    try (PreparedStatement ps = con.prepareStatement(
        "SELECT stock, sold FROM products WHERE id = ?")) {
      ps.setLong(1, productId);
      try (ResultSet rs = ps.executeQuery()) {
        if (rs.next()) {
          stock = rs.getInt("stock");
          sold = rs.getBoolean("sold");
        }
      }
    }
    if (sold || stock <= 0 || quantity < 1 || quantity > stock) {
      response.sendRedirect("products.jsp?msg=" + java.net.URLEncoder.encode("庫存不足，無法加入購物車", "UTF-8"));
      return;
    }

    // 購物車已有同一件時，合計也不能超過庫存
    int inCart = 0;
    try (PreparedStatement ps = con.prepareStatement(
        "SELECT quantity FROM cart_items WHERE user_id = ? AND product_id = ?")) {
      ps.setLong(1, userId);
      ps.setLong(2, productId);
      try (ResultSet rs = ps.executeQuery()) {
        if (rs.next()) inCart = rs.getInt("quantity");
      }
    }
    if (inCart + quantity > stock) {
      response.sendRedirect("cart.jsp?msg=" + java.net.URLEncoder.encode("購物車數量已達庫存上限", "UTF-8"));
      return;
    }

    // 寫入購物車資料表（老師規定）
    try (PreparedStatement ps = con.prepareStatement(
        "INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?) "
        + "ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity)")) {
      ps.setLong(1, userId);
      ps.setLong(2, productId);
      ps.setInt(3, quantity);
      ps.executeUpdate();
    }
  } catch (Exception e) {
    response.sendRedirect("products.jsp?msg=" + java.net.URLEncoder.encode("加入購物車失敗：" + e.getMessage(), "UTF-8"));
    return;
  }

  // 加入後跳轉到購物車頁面（老師規定）
  response.sendRedirect("cart.jsp");
%>
