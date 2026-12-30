<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db.jspf" %>
<%
  // 登入控制
  Object userIdObj = session.getAttribute("userId");
  if (userIdObj == null) {
    response.sendRedirect("login.jsp?msg=" + java.net.URLEncoder.encode("請先登入會員", "UTF-8"));
    return;
  }
  long userId = ((Number) userIdObj).longValue();
%>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<title>購物車｜續衣所 ReWear Lab</title>
<style>
  body{font-family:"Microsoft JhengHei",sans-serif;margin:0;background:#faf7f2;color:#333}
  header{background:#5b7553;color:#fff;padding:16px 24px}
  table{width:calc(100% - 48px);margin:24px;background:#fff;border-collapse:collapse;border-radius:12px;overflow:hidden}
  th,td{padding:12px;border-bottom:1px solid #eee;text-align:left}
  td img{width:72px;height:72px;object-fit:cover;border-radius:8px}
  .actions{display:flex;gap:12px;margin:0 24px 24px}
  button{background:#5b7553;color:#fff;border:0;padding:10px 18px;border-radius:8px;cursor:pointer}
  .danger{background:#b3541e}.ghost{background:#888}
  .msg{margin:16px 24px;padding:12px;background:#fdecea;border-radius:8px}
</style>
</head>
<body>
<header><strong>購物車</strong>　<%= esc(session.getAttribute("userName")) %> 您好</header>
<%
  String msg = request.getParameter("msg");
  if (msg != null) out.print("<div class='msg'>" + esc(msg) + "</div>");

  // 購物車頁面：讀出購物車資料表內容（老師規定）
  String sql = "SELECT c.product_id, c.quantity, p.name, p.price, "
             + "(SELECT image_url FROM product_images i WHERE i.product_id = p.id "
             + " ORDER BY i.sort_order LIMIT 1) AS cover "
             + "FROM cart_items c JOIN products p ON p.id = c.product_id "
             + "WHERE c.user_id = ? ORDER BY c.created_at";
  int total = 0;
  boolean empty = true;
  try (Connection con = getConnection();
       PreparedStatement ps = con.prepareStatement(sql)) {
    ps.setLong(1, userId);
    try (ResultSet rs = ps.executeQuery()) {
      out.print("<table><tr><th>圖片</th><th>產品</th><th>單價</th><th>數量</th><th>金額</th><th></th></tr>");
      while (rs.next()) {
        empty = false;
        int price = rs.getInt("price");
        int qty = rs.getInt("quantity");
        int amount = price * qty;
        total += amount;
        out.print("<tr>");
        out.print("<td><img src='" + esc(rs.getString("cover")) + "'></td>");
        out.print("<td>" + esc(rs.getString("name")) + "</td>");
        out.print("<td>NT$ " + price + "</td>");
        out.print("<td>" + qty + "</td>");
        out.print("<td>NT$ " + amount + "</td>");
        out.print("<td><form method='post' action='removeCart.jsp'>"
            + "<input type='hidden' name='productId' value='" + rs.getLong("product_id") + "'>"
            + "<button type='submit' class='ghost'>移除</button></form></td>");
        out.print("</tr>");
      }
      if (empty) {
        out.print("<tr><td colspan='6'>購物車是空的</td></tr>");
      } else {
        out.print("<tr><td colspan='4'><strong>總金額</strong></td><td colspan='2'><strong>NT$ " + total + "</strong></td></tr>");
      }
      out.print("</table>");
    }
  } catch (Exception e) {
    out.print("<div class='msg'>讀取購物車失敗：" + esc(e.getMessage()) + "</div>");
  }
%>

<!-- Form 控制項：確認購買／回產品列表／清除購物車，各自 action 到特定 JSP（老師規定） -->
<div class="actions">
  <form method="post" action="checkout.jsp">
    <button type="submit" <%= empty ? "disabled" : "" %>>確認購買</button>
  </form>
  <form method="get" action="products.jsp">
    <button type="submit" class="ghost">回產品列表</button>
  </form>
  <form method="post" action="clearCart.jsp">
    <button type="submit" class="danger">清除購物車</button>
  </form>
</div>
</body>
</html>
