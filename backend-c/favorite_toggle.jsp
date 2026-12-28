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
      out.print("{\"ok\":false,\"error\":\"請使用 POST 方法\"}");
    } else {
      response.sendRedirect("favorites.jsp");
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
      response.sendRedirect(C_LOGIN_URL + "?redirect=" + cUrlEnc("../backend-c/favorites.jsp"));
    }
    return;
  }

  Long productId = cParseLong(request.getParameter("product_id"));
  if (productId == null) productId = cParseLong(request.getParameter("id"));
  String action = request.getParameter("action");
  if (action == null || action.trim().isEmpty()) action = "toggle";
  action = action.trim().toLowerCase(Locale.ROOT);
  String redirectTo = cSafeRedirectPath(request.getParameter("redirect"), "favorites.jsp");

  if (productId == null || productId.longValue() <= 0) {
    if (wantJson) {
      response.setStatus(400);
      response.setContentType("application/json; charset=UTF-8");
      out.print("{\"ok\":false,\"error\":\"缺少有效的商品編號 product_id\"}");
    } else {
      response.sendRedirect(redirectTo + (redirectTo.contains("?") ? "&" : "?") + "err=" + cUrlEnc("缺少有效的商品編號"));
    }
    return;
  }

  Connection conn = null;
  PreparedStatement ps = null;
  ResultSet rs = null;
  boolean favorited = false;
  String msg = "";
  String err = null;
  int statusCode = 200;

  try {
    conn = getConn();

    ps = conn.prepareStatement("SELECT id FROM products WHERE id = ?");
    ps.setLong(1, productId.longValue());
    rs = ps.executeQuery();
    if (!rs.next()) {
      err = "找不到這件商品";
      statusCode = 404;
    } else {
      rs.close(); rs = null;
      ps.close(); ps = null;

      ps = conn.prepareStatement("SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?");
      ps.setLong(1, currentUserId.longValue());
      ps.setLong(2, productId.longValue());
      rs = ps.executeQuery();
      boolean exists = rs.next();
      rs.close(); rs = null;
      ps.close(); ps = null;

      boolean shouldAdd;
      if ("add".equals(action)) {
        shouldAdd = true;
      } else if ("remove".equals(action)) {
        shouldAdd = false;
      } else {
        shouldAdd = !exists;
      }

      if (shouldAdd) {
        ps = conn.prepareStatement("INSERT IGNORE INTO favorites (user_id, product_id) VALUES (?, ?)");
        ps.setLong(1, currentUserId.longValue());
        ps.setLong(2, productId.longValue());
        ps.executeUpdate();
        favorited = true;
        msg = "已加入收藏";
      } else {
        ps = conn.prepareStatement("DELETE FROM favorites WHERE user_id = ? AND product_id = ?");
        ps.setLong(1, currentUserId.longValue());
        ps.setLong(2, productId.longValue());
        ps.executeUpdate();
        favorited = false;
        msg = "已移除收藏";
      }
    }
  } catch (Exception e) {
    err = "收藏操作失敗：" + e.getMessage();
    statusCode = 500;
  } finally {
    if (rs != null) try { rs.close(); } catch (Exception ignore) { }
    if (ps != null) try { ps.close(); } catch (Exception ignore) { }
    if (conn != null) try { conn.close(); } catch (Exception ignore) { }
  }

  if (wantJson) {
    response.setStatus(statusCode);
    response.setContentType("application/json; charset=UTF-8");
    if (err != null) {
      out.print("{\"ok\":false,\"error\":\"" + cEscJson(err) + "\"}");
    } else {
      out.print("{\"ok\":true,\"product_id\":" + productId.longValue() + ",\"favorited\":" + favorited + ",\"message\":\"" + cEscJson(msg) + "\"}");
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
