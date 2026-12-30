<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="WEB-INF/bcrypt.jspf" %>
<%@ include file="db.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");
  String account = request.getParameter("account");
  String password = request.getParameter("password");
  if (account == null || password == null) {
    response.sendRedirect("login.jsp?msg=" + java.net.URLEncoder.encode("請輸入帳號與密碼", "UTF-8"));
    return;
  }
  account = account.trim();
  String phone = account.replace("-", "");
  String sql = "SELECT id, name, password_hash FROM users WHERE email = ? OR phone = ?";
  try (Connection con = getConnection();
       PreparedStatement ps = con.prepareStatement(sql)) {
    ps.setString(1, account.toLowerCase());
    ps.setString(2, phone);
    try (ResultSet rs = ps.executeQuery()) {
      if (rs.next() && bcryptVerify(password, rs.getString("password_hash"))) {
        // 登入控制：把會員資訊放進 session
        session.setAttribute("userId", rs.getLong("id"));
        session.setAttribute("userName", rs.getString("name"));
        response.sendRedirect("products.jsp");
        return;
      }
    }
  } catch (Exception e) {
    response.sendRedirect("login.jsp?msg=" + java.net.URLEncoder.encode("登入失敗：" + e.getMessage(), "UTF-8"));
    return;
  }
  response.sendRedirect("login.jsp?msg=" + java.net.URLEncoder.encode("帳號或密碼錯誤", "UTF-8"));
%>
