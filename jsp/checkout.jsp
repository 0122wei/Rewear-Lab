<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db_conn.jsp" %>
<%
  Object uidObj = session.getAttribute("user_id");
  if (uidObj == null) {
    response.sendRedirect("../pages/login.html");
    return;
  }
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>結帳確認｜Rewear-Lab</title>
  <style>
    body { font-family: "Noto Sans TC", sans-serif; background: #f7f7f5; color: #222; margin: 0; padding: 32px; }
    .container { max-width: 600px; margin: 0 auto; background: #fff; padding: 28px; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.06); }
    h2 { margin-top: 0; }
    .form-group { margin-bottom: 16px; }
    label { display: block; font-weight: 600; margin-bottom: 6px; }
    input { width: 100%; padding: 10px; border: 1px solid #ccc; border-radius: 6px; box-sizing: border-box; }
    button { width: 100%; padding: 12px; background: #2e7d32; color: #fff; border: none; border-radius: 6px; font-size: 16px; cursor: pointer; }
    button:hover { background: #1b5e20; }
  </style>
</head>
<body>
  <div class="container">
    <h2>填寫收件資訊與結帳</h2>
    <form action="order_create.jsp" method="post">
      <div class="form-group">
        <label>收件人姓名</label>
        <input type="text" name="recipient_name" required placeholder="請輸入真實姓名">
      </div>
      <div class="form-group">
        <label>聯絡電話</label>
        <input type="text" name="recipient_phone" required placeholder="例如：0912-345-678">
      </div>
      <div class="form-group">
        <label>收件地址</label>
        <input type="text" name="shipping_address" required placeholder="請輸入完整寄送地址">
      </div>
      <div class="form-group">
        <label>收信 Email（用於寄送訂單確認信）</label>
        <input type="email" name="recipient_email" required placeholder="example@gmail.com">
      </div>
      <button type="submit">確認送出訂單</button>
    </form>
  </div>
</body>
</html>
