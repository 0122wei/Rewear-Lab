<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!DOCTYPE html>
<html lang="zh-Hant">
<head><meta charset="UTF-8"><title>會員登入｜續衣所</title>
<style>body{font-family:"Microsoft JhengHei",sans-serif;background:#faf7f2}
.box{max-width:360px;margin:60px auto;background:#fff;padding:28px;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.08)}
input{width:100%;padding:10px;margin:8px 0 16px;box-sizing:border-box}
button{width:100%;background:#5b7553;color:#fff;border:0;padding:12px;border-radius:8px;cursor:pointer}
.msg{color:#b00020}</style></head>
<body>
<div class="box">
  <h2>會員登入</h2>
  <%
    String msg = request.getParameter("msg");
    if (msg != null) out.print("<p class='msg'>" + msg.replace("<","&lt;") + "</p>");
  %>
  <form method="post" action="doLogin.jsp">
    <label>信箱或電話</label>
    <input type="text" name="account" required>
    <label>密碼</label>
    <input type="password" name="password" required>
    <button type="submit">登入</button>
  </form>
  <p>還沒有帳號？<a href="register.jsp">註冊</a>｜<a href="products.jsp">回產品列表</a></p>
</div>
</body>
</html>
