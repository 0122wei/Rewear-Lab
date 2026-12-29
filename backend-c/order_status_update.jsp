<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" trimDirectiveWhitespaces="true" %>
<%@ include file="WEB-INF/db-config.jspf" %>
<%@ include file="WEB-INF/common-c.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");
  String format = request.getParameter("format");
  String accept = request.getHeader("Accept");
  boolean wantJson = "json".equalsIgnoreCase(format) || (accept != null && accept.contains("application/json"));

  if (!"POST".equalsIgnoreCase(request.getMethod())) {
    if (wantJson) {
      response.setStatus(405);
      response.setContentType("application/json; charset=UTF-8");
      out.print("{\"ok\":false,\"error\":\"請使用 POST 方法更新訂單狀態\"}");
    } else {
      response.sendRedirect("orders.jsp");
    }
    return;
  }

  Long currentUserId = null;
  for (String _sk : new String[]{"userId", "user_id", "uid", "rewear_user_id", "memberId", "member_id"}) {
    Long _parsed = cExtractUserId(session.getAttribute(_sk));
    if (_parsed != null && _parsed.longValue() > 0) {
      currentUserId = _parsed;
      break;
    }
  }

  if (currentUserId == null) {
    if (wantJson) {
      response.setStatus(401);
      response.setContentType("application/json; charset=UTF-8");
      out.print("{\"ok\":false,\"error\":\"請先登入會員\"}");
    } else {
      response.sendRedirect(C_LOGIN_URL + "?redirect=" + cUrlEnc("../backend-c/orders.jsp"));
    }
    return;
  }

  String orderId = request.getParameter("order_id");
  String newStatus = request.getParameter("status");
  if (orderId != null) orderId = orderId.trim();
  if (newStatus != null) newStatus = newStatus.trim().toLowerCase(Locale.ROOT);
  String redirectTo = cSafeRedirectPath(request.getParameter("redirect"), "orders.jsp");

  String err = null;
  int httpStatus = 200;
  String msg = "";

  if (orderId == null || orderId.isEmpty()) {
    err = "缺少訂單編號 order_id。";
    httpStatus = 400;
  } else if (!"shipped".equals(newStatus) && !"delivered".equals(newStatus) && !"cancelled".equals(newStatus)) {
    err = "不支援的目標狀態（僅允許 shipped、delivered、cancelled）。";
    httpStatus = 400;
  } else {
    Connection conn = null;
    PreparedStatement ps = null;
    ResultSet rs = null;
    try {
      conn = getConn();
      conn.setAutoCommit(false);

      ps = conn.prepareStatement("SELECT user_id, status FROM orders WHERE id = ? FOR UPDATE");
      ps.setString(1, orderId);
      rs = ps.executeQuery();
      if (!rs.next()) {
        throw new IllegalArgumentException("找不到訂單 " + orderId + "。");
      }
      long ownerId = rs.getLong("user_id");
      String oldStatus = rs.getString("status");
      rs.close(); rs = null;
      ps.close(); ps = null;

      if (ownerId != currentUserId.longValue()) {
        httpStatus = 403;
        throw new SecurityException("無權操作其他會員的訂單。");
      }

      if (!cIsValidTransition(oldStatus, newStatus)) {
        httpStatus = 409;
        throw new IllegalStateException("無法從「" + cStatusLabel(oldStatus) + "」變更為「" + cStatusLabel(newStatus) + "」。");
      }

      ps = conn.prepareStatement("UPDATE orders SET status = ? WHERE id = ?");
      ps.setString(1, newStatus);
      ps.setString(2, orderId);
      ps.executeUpdate();
      ps.close(); ps = null;

      // 取消訂單時，自動加回庫存並恢復為未售出（sold = FALSE）
      if ("cancelled".equals(newStatus)) {
        ps = conn.prepareStatement(
          "UPDATE products p " +
          "JOIN order_items oi ON oi.product_id = p.id " +
          "SET p.stock = COALESCE(p.stock, 0) + 1, p.sold = FALSE " +
          "WHERE oi.order_id = ?"
        );
        ps.setString(1, orderId);
        ps.executeUpdate();
        ps.close(); ps = null;
        msg = "訂單 " + orderId + " 已取消，庫存已加回並恢復可購買狀態。";
      } else {
        msg = "訂單 " + orderId + " 狀態已更新為「" + cStatusLabel(newStatus) + "」。";
      }

      conn.commit();
    } catch (SecurityException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
    } catch (IllegalArgumentException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
      httpStatus = 404;
    } catch (IllegalStateException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
    } catch (Exception e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = "更新訂單狀態失敗：" + e.getMessage();
      httpStatus = 500;
    } finally {
      if (rs != null) try { rs.close(); } catch (Exception ignore) { }
      if (ps != null) try { ps.close(); } catch (Exception ignore) { }
      if (conn != null) {
        try { conn.setAutoCommit(true); } catch (Exception ignore) { }
        try { conn.close(); } catch (Exception ignore) { }
      }
    }
  }

  if (wantJson) {
    response.setStatus(httpStatus);
    response.setContentType("application/json; charset=UTF-8");
    if (err != null) {
      out.print("{\"ok\":false,\"error\":\"" + cEscJson(err) + "\"}");
    } else {
      out.print("{\"ok\":true,\"order_id\":\"" + cEscJson(orderId) + "\",\"status\":\"" + cEscJson(newStatus) + "\",\"message\":\"" + cEscJson(msg) + "\"}");
    }
    return;
  }

  String sep = redirectTo.contains("?") ? "&" : "?";
  if (err != null) {
    response.sendRedirect(redirectTo + sep + "err=" + cUrlEnc(err));
  } else {
    response.sendRedirect(redirectTo + sep + "msg=" + cUrlEnc(msg));
  }
%>
