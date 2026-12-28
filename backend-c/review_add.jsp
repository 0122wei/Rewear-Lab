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
      out.print("{\"ok\":false,\"error\":\"請使用 POST 方法送出評論\"}");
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
  if (orderId != null) orderId = orderId.trim();
  String redirectTo = cSafeRedirectPath(request.getParameter("redirect"), "orders.jsp");

  String err = null;
  int httpStatus = 200;
  int insertedCount = 0;

  if (orderId == null || orderId.isEmpty()) {
    err = "缺少訂單編號 order_id。";
    httpStatus = 400;
  } else {
    Connection conn = null;
    PreparedStatement ps = null;
    ResultSet rs = null;
    try {
      conn = getConn();
      conn.setAutoCommit(false);

      ps = conn.prepareStatement("SELECT user_id, status, reviewed FROM orders WHERE id = ? FOR UPDATE");
      ps.setString(1, orderId);
      rs = ps.executeQuery();
      if (!rs.next()) {
        httpStatus = 404;
        throw new IllegalArgumentException("找不到這張訂單。");
      }
      long ownerId = rs.getLong("user_id");
      String status = rs.getString("status");
      boolean reviewed = rs.getBoolean("reviewed");
      rs.close(); rs = null;
      ps.close(); ps = null;

      if (ownerId != currentUserId.longValue()) {
        httpStatus = 403;
        throw new SecurityException("無權評論其他會員的訂單。");
      }
      if (!"delivered".equals(status)) {
        httpStatus = 409;
        throw new IllegalStateException("訂單必須在「已送達」狀態後才能評論。");
      }
      if (reviewed) {
        httpStatus = 409;
        throw new IllegalStateException("這張訂單已經評論過了（每張訂單限評論一次）。");
      }

      // 查詢此訂單包含的所有商品
      Set<Long> validProductIds = new LinkedHashSet<Long>();
      ps = conn.prepareStatement("SELECT product_id FROM order_items WHERE order_id = ?");
      ps.setString(1, orderId);
      rs = ps.executeQuery();
      while (rs.next()) {
        validProductIds.add(Long.valueOf(rs.getLong(1)));
      }
      rs.close(); rs = null;
      ps.close(); ps = null;

      if (validProductIds.isEmpty()) {
        httpStatus = 400;
        throw new IllegalArgumentException("此訂單沒有任何商品明細。");
      }

      // 支援兩種送出格式：
      // (A) 整張訂單表單：product_ids + stars_<pid> / tags_<pid> / comment_<pid>
      // (B) 單一商品呼叫：product_id + stars / tags / comment
      List<Map<String, Object>> toInsert = new ArrayList<Map<String, Object>>();
      String singlePidStr = request.getParameter("product_id");
      String[] multiPidStrs = request.getParameterValues("product_ids");

      if (singlePidStr != null && !singlePidStr.trim().isEmpty()) {
        Long pid = cParseLong(singlePidStr);
        if (pid == null || !validProductIds.contains(pid)) {
          httpStatus = 400;
          throw new IllegalArgumentException("指定的商品不屬於這張訂單。");
        }
        String starsStr = request.getParameter("stars");
        Integer starsVal = null;
        if (starsStr != null && !starsStr.trim().isEmpty()) {
          try {
            int s = Integer.parseInt(starsStr.trim());
            if (s < 1 || s > 5) throw new IllegalArgumentException("星等必須介於 1 到 5。");
            starsVal = Integer.valueOf(s);
          } catch (NumberFormatException nfe) {
            throw new IllegalArgumentException("星等格式錯誤。");
          }
        }
        String tagsJson = cBuildTagsJson(request.getParameterValues("tags"));
        String comment = request.getParameter("comment");
        comment = (comment == null || comment.trim().isEmpty()) ? null : comment.trim();
        if (starsVal == null && tagsJson == null && comment == null) {
          throw new IllegalArgumentException("請至少填寫星等、標籤或文字評論中的一項。");
        }
        Map<String, Object> row = new HashMap<String, Object>();
        row.put("product_id", pid);
        row.put("stars", starsVal);
        row.put("tags", tagsJson);
        row.put("comment", comment);
        toInsert.add(row);
      } else if (multiPidStrs != null && multiPidStrs.length > 0) {
        LinkedHashSet<Long> seen = new LinkedHashSet<Long>();
        for (String pidStr : multiPidStrs) {
          Long pid = cParseLong(pidStr);
          if (pid == null || !validProductIds.contains(pid) || seen.contains(pid)) continue;
          seen.add(pid);

          String starsStr = request.getParameter("stars_" + pid);
          Integer starsVal = null;
          if (starsStr != null && !starsStr.trim().isEmpty()) {
            try {
              int s = Integer.parseInt(starsStr.trim());
              if (s < 1 || s > 5) throw new IllegalArgumentException("星等必須介於 1 到 5。");
              starsVal = Integer.valueOf(s);
            } catch (NumberFormatException nfe) {
              throw new IllegalArgumentException("星等格式錯誤。");
            }
          }
          String tagsJson = cBuildTagsJson(request.getParameterValues("tags_" + pid));
          String comment = request.getParameter("comment_" + pid);
          comment = (comment == null || comment.trim().isEmpty()) ? null : comment.trim();
          if (starsVal != null || tagsJson != null || comment != null) {
            Map<String, Object> row = new HashMap<String, Object>();
            row.put("product_id", pid);
            row.put("stars", starsVal);
            row.put("tags", tagsJson);
            row.put("comment", comment);
            toInsert.add(row);
          }
        }
        if (toInsert.isEmpty()) {
          httpStatus = 400;
          throw new IllegalArgumentException("請至少為一件商品填寫星等、標籤或文字評論。");
        }
      } else {
        httpStatus = 400;
        throw new IllegalArgumentException("缺少評論商品資訊。");
      }

      ps = conn.prepareStatement(
        "INSERT INTO reviews (order_id, product_id, user_id, stars, tags, comment) VALUES (?, ?, ?, ?, ?, ?)"
      );
      for (Map<String, Object> row : toInsert) {
        ps.setString(1, orderId);
        ps.setLong(2, ((Long) row.get("product_id")).longValue());
        ps.setLong(3, currentUserId.longValue());

        Integer starsVal = (Integer) row.get("stars");
        if (starsVal == null) {
          ps.setNull(4, Types.TINYINT);
        } else {
          ps.setInt(4, starsVal.intValue());
        }

        String tagsJson = (String) row.get("tags");
        if (tagsJson == null) {
          ps.setNull(5, Types.VARCHAR);
        } else {
          ps.setString(5, tagsJson);
        }

        String comment = (String) row.get("comment");
        if (comment == null) {
          ps.setNull(6, Types.LONGVARCHAR);
        } else {
          ps.setString(6, comment);
        }

        ps.executeUpdate();
        insertedCount++;
      }
      ps.close(); ps = null;

      // 依 schema 規範：一張訂單只能評論一次
      ps = conn.prepareStatement("UPDATE orders SET reviewed = TRUE WHERE id = ?");
      ps.setString(1, orderId);
      ps.executeUpdate();
      ps.close(); ps = null;

      conn.commit();
    } catch (SQLIntegrityConstraintViolationException dup) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = "這筆商品在此訂單中已經評論過了。";
      httpStatus = 409;
    } catch (SecurityException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
    } catch (IllegalArgumentException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
      if (httpStatus == 200) httpStatus = 400;
    } catch (IllegalStateException e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = e.getMessage();
    } catch (Exception e) {
      if (conn != null) try { conn.rollback(); } catch (Exception ignore) { }
      err = "送出評論失敗：" + e.getMessage();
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
      out.print("{\"ok\":true,\"order_id\":\"" + cEscJson(orderId) + "\",\"count\":" + insertedCount + ",\"message\":\"感謝您的評論！\"}");
    }
    return;
  }

  String sep = redirectTo.contains("?") ? "&" : "?";
  if (err != null) {
    response.sendRedirect(redirectTo + sep + "err=" + cUrlEnc(err));
  } else {
    response.sendRedirect(redirectTo + sep + "msg=" + cUrlEnc("已送出 " + insertedCount + " 筆商品評論，感謝您的回饋！"));
  }
%>
