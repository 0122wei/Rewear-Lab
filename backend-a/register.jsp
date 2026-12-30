<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!DOCTYPE html>
<html lang="zh-Hant">
<head><meta charset="UTF-8"><title>會員註冊｜續衣所</title>
<style>body{font-family:"Microsoft JhengHei",sans-serif;background:#faf7f2}
.box{max-width:360px;margin:60px auto;background:#fff;padding:28px;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.08)}
input{width:100%;padding:10px;margin:8px 0 16px;box-sizing:border-box}
button{width:100%;background:#5b7553;color:#fff;border:0;padding:12px;border-radius:8px;cursor:pointer}
.msg{color:#b00020}</style></head>
<body>
<div class="box">
  <h2>會員註冊</h2>
  <%
    String msg = request.getParameter("msg");
    if (msg != null) out.print("<p class='msg'>" + msg.replace("<","&lt;") + "</p>");
  %>
  <form method="post" action="doRegister.jsp">
    <label>姓名</label><input type="text" name="name" required>
    <label>信箱</label><input type="email" name="email" required>
    <label>電話</label><input type="text" name="phone" required>
    <label>密碼（至少 6 碼）</label><input type="password" name="password" required minlength="6">
    <button type="submit">註冊</button>
  </form>
  <p>已有帳號？<a href="login.jsp">登入</a></p>
</div>
</body>
</html>
