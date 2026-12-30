<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="WEB-INF/bcrypt.jspf" %>
<%@ include file="db.jspf" %>
<%
  request.setCharacterEncoding("UTF-8");
  String name = request.getParameter("name");
  String email = request.getParameter("email");
  String phone = request.getParameter("phone");
  String password = request.getParameter("password");
  if (name == null || email == null || phone == null || password == null || password.length() < 6) {
    response.sendRedirect("register.jsp?msg=" + java.net.URLEncoder.encode("資料不完整，密碼至少 6 碼", "UTF-8"));
    return;
  }
  name = name.trim();
  email = email.trim().toLowerCase();
  phone = phone.trim().replace("-", "");
  // 密碼只存 bcrypt 雜湊，不存明碼
  String hash = bcryptHash(password);
  String sql = "INSERT INTO users (name, email, phone, password_hash) VALUES (?, ?, ?, ?)";
  try (Connection con = getConnection();
       PreparedStatement ps = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
    ps.setString(1, name);
    ps.setString(2, email);
    ps.setString(3, phone);
    ps.setString(4, hash);
    ps.executeUpdate();
    try (ResultSet keys = ps.getGeneratedKeys()) {
      if (keys.next()) {
        session.setAttribute("userId", keys.getLong(1));
        session.setAttribute("userName", name);
      }
    }
    response.sendRedirect("products.jsp");
  } catch (SQLIntegrityConstraintViolationException e) {
    response.sendRedirect("register.jsp?msg=" + java.net.URLEncoder.encode("信箱或電話已被註冊", "UTF-8"));
  } catch (Exception e) {
    response.sendRedirect("register.jsp?msg=" + java.net.URLEncoder.encode("註冊失敗：" + e.getMessage(), "UTF-8"));
  }
%>
