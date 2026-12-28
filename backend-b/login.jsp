<%@ page contentType="text/html;charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/WEB-INF/db-config.jspf" %>
<%@ include file="/WEB-INF/bcrypt.jspf" %>
<%@ include file="/WEB-INF/product-sell.jspf" %>
<%
/*
 * B 的 JSP 整合測試登入入口。
 * 正式會員註冊／登入屬 A；A 的 Node session 不會自動出現在 JSP session。
 * 本頁只驗證 users.password_hash（bcrypt），成功後在 JSP session 寫入 userId，
 * 讓 sell.jsp / admin.jsp / GET+POST /api/items 可獨立測試。
 */
request.setCharacterEncoding("UTF-8");
Long currentUserId = sessionUserId(
    session.getAttribute("userId"), session.getAttribute("uid"), session.getAttribute("memberId"));
String next = trim(request.getParameter("next"));
if (!next.matches("sell\\.jsp|admin\\.jsp|products\\.jsp")) next = "sell.jsp";
String account = "";
String error = "";

if ("POST".equals(request.getMethod())) {
  account = trim(request.getParameter("account"));
  String password = request.getParameter("password");
  if (password == null) password = "";
  String phoneAccount = account.replace("-", "").replace(" ", "");
  try (Connection c = getConn();
       PreparedStatement ps = q(c,
           "SELECT id, name, password_hash FROM users WHERE email=? OR phone=? LIMIT 1",
           account, phoneAccount);
       ResultSet rs = ps.executeQuery()) {
    boolean found = rs.next();
    String storedHash = found
        ? rs.getString("password_hash")
        : "$2b$10$.....................................................";
    boolean ok = bcryptVerify(password, storedHash);
    if (!found || !ok) {
      error = "帳號或密碼錯誤。";
    } else {
      Long userId = Long.valueOf(rs.getLong("id"));
      session.setAttribute("userId", userId);
      session.setAttribute("uid", userId);
      session.setAttribute("memberId", userId);
      session.setAttribute("userName", rs.getString("name"));
      response.sendRedirect(next);
      return;
    }
  } catch (Exception e) {
    application.log("ReWear B login.jsp failed", e);
    error = "登入失敗，請確認資料庫與 db-config.jspf 設定。";
  }
}
out.print(pageHead("登入"));
out.print(navHtml(currentUserId));
%>
<h1>登入</h1>
<div class="box">
  <p class="meta">這是 B 的 JSP 整合測試登入入口；正式會員功能由 A 負責。登入成功後，JSP session 會寫入 <code>userId</code>。</p>
  <% if (currentUserId != null) { %>
  <p class="message">目前已登入（userId=<%=currentUserId%>）。可前往
    <a href="sell.jsp">我要賣</a> 或 <a href="admin.jsp">審核後台</a>，或
    <a href="logout.jsp">登出</a>。</p>
  <% } %>
  <% if (!error.isEmpty()) { %><p class="message error"><%=esc(error)%></p><% } %>
  <form method="post">
    <input type="hidden" name="next" value="<%=esc(next)%>">
    <label>電子信箱或電話
      <input name="account" value="<%=esc(account)%>" autocomplete="username" required>
    </label>
    <label>密碼
      <input name="password" type="password" autocomplete="current-password" required>
    </label>
    <button type="submit">登入</button>
  </form>
</div>
<%=pageFoot()%>
