<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db.jspf" %>
<%
  // 確認購買（C 負責的起點）：先檢查庫存（老師規定）
  Object userIdObj = session.getAttribute("userId");
  if (userIdObj == null) {
    response.sendRedirect("login.jsp?msg=" + java.net.URLEncoder.encode("請先登入會員", "UTF-8"));
    return;
  }
  long userId = ((Number) userIdObj).longValue();

  String sql = "SELECT c.quantity, p.name, p.stock, p.sold "
             + "FROM cart_items c JOIN products p ON p.id = c.product_id "
             + "WHERE c.user_id = ?";
  try (Connection con = getConnection();
       PreparedStatement ps = con.prepareStatement(sql)) {
    ps.setLong(1, userId);
    try (ResultSet rs = ps.executeQuery()) {
      boolean hasItem = false;
      while (rs.next()) {
        hasItem = true;
        // 庫存不足：回購物車頁面修改（老師規定）
        if (rs.getBoolean("sold") || rs.getInt("quantity") > rs.getInt("stock")) {
          response.sendRedirect("cart.jsp?msg=" + java.net.URLEncoder.encode(
              "「" + rs.getString("name") + "」庫存不足，請修改購物車", "UTF-8"));
          return;
        }
      }
      if (!hasItem) {
        response.sendRedirect("cart.jsp?msg=" + java.net.URLEncoder.encode("購物車是空的", "UTF-8"));
        return;
      }
    }
  }
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head><meta charset="UTF-8"><title>確認購買｜續衣所</title>
<style>body{font-family:"Microsoft JhengHei",sans-serif;background:#faf7f2}
.box{max-width:420px;margin:60px auto;background:#fff;padding:28px;border-radius:12px;box-shadow:0 2px 8px rgba(0,0,0,.08)}
input,select{width:100%;padding:10px;margin:8px 0 16px;box-sizing:border-box}
button{width:100%;background:#5b7553;color:#fff;border:0;padding:12px;border-radius:8px;cursor:pointer}</style></head>
<body>
<div class="box">
  <h2>輸入收貨人資料</h2>
  <!-- 庫存足夠後跳到這裡輸入收貨人與金流（老師規定）；送出後由 C 的 doCheckout.jsp
       減少庫存、清除購物車、建立訂單 -->
  <form method="post" action="doCheckout.jsp">
    <label>收貨人姓名</label><input type="text" name="receiver" required>
    <label>收貨地址</label><input type="text" name="address" required>
    <label>付款方式</label>
    <select name="payment">
      <option value="貨到付款">貨到付款</option>
      <option value="信用卡">信用卡</option>
      <option value="超商取貨付款">超商取貨付款</option>
    </select>
    <button type="submit">送出訂單</button>
  </form>
  <p><a href="cart.jsp">回購物車</a></p>
</div>
</body>
</html>
