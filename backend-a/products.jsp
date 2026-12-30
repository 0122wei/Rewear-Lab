<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="db.jspf" %>
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<title>續衣所 ReWear Lab｜產品列表</title>
<style>
  body{font-family:"Microsoft JhengHei",sans-serif;margin:0;background:#faf7f2;color:#333}
  header{background:#5b7553;color:#fff;padding:16px 24px;display:flex;justify-content:space-between;align-items:center}
  header a{color:#fff;margin-left:16px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px;padding:24px}
  .card{background:#fff;border-radius:12px;padding:16px;box-shadow:0 2px 8px rgba(0,0,0,.08)}
  .card img{width:100%;height:220px;object-fit:cover;border-radius:8px}
  .price{color:#b3541e;font-weight:bold;font-size:20px}
  .msg{margin:16px 24px;padding:12px;background:#fdecea;border-radius:8px}
  button{background:#5b7553;color:#fff;border:0;padding:8px 16px;border-radius:8px;cursor:pointer}
  button:disabled{background:#aaa}
</style>
</head>
<body>
<header>
  <strong>續衣所 ReWear Lab</strong>
  <nav>
  <%
    Object userName = session.getAttribute("userName");
    if (userName == null) {
      out.print("<a href='login.jsp'>登入</a><a href='register.jsp'>註冊</a>");
    } else {
      out.print(esc(userName) + " 您好<a href='cart.jsp'>購物車</a><a href='logout.jsp'>登出</a>");
    }
  %>
  </nav>
</header>

<%
  String msg = request.getParameter("msg");
  if (msg != null) {
    out.print("<div class='msg'>" + esc(msg) + "</div>");
  }

  // 產品列表：從後端資料庫讀出，用迴圈印出（老師規定）
  String sql = "SELECT p.id, p.name, p.price, p.size, p.description, p.sold, p.stock, "
             + "(SELECT image_url FROM product_images i WHERE i.product_id = p.id "
             + " ORDER BY i.sort_order LIMIT 1) AS cover "
             + "FROM products p WHERE p.status = 'on_sale' ORDER BY p.id";
  try (Connection con = getConnection();
       PreparedStatement ps = con.prepareStatement(sql);
       ResultSet rs = ps.executeQuery()) {
    out.print("<div class='grid'>");
    while (rs.next()) {
      long id = rs.getLong("id");
      int stock = rs.getInt("stock");
      boolean soldOut = rs.getBoolean("sold") || stock <= 0;
      out.print("<div class='card'>");
      out.print("<img src='" + esc(rs.getString("cover")) + "' alt='" + esc(rs.getString("name")) + "'>");
      out.print("<h3>" + esc(rs.getString("name")) + "</h3>");
      out.print("<p>" + esc(rs.getString("description")) + "</p>");
      out.print("<p>尺寸：" + esc(rs.getString("size")) + "｜庫存數量：" + stock + "</p>");
      out.print("<p class='price'>NT$ " + rs.getInt("price") + "</p>");
      // 每個產品一個 Form，action 到加入購物車的 JSP（老師規定）
      out.print("<form method='post' action='addCart.jsp'>");
      out.print("<input type='hidden' name='productId' value='" + id + "'>");
      out.print("<label>數量 <select name='quantity'>");
      // 下拉選單控制數量不能超過庫存（老師規定）
      for (int i = 1; i <= stock; i++) {
        out.print("<option value='" + i + "'>" + i + "</option>");
      }
      out.print("</select></label> ");
      if (soldOut) {
        out.print("<button type='submit' disabled>已售出</button>");
      } else {
        out.print("<button type='submit'>加入購物車</button>");
      }
      out.print("</form>");
      out.print("</div>");
    }
    out.print("</div>");
  } catch (Exception e) {
    out.print("<div class='msg'>讀取產品失敗：" + esc(e.getMessage()) + "</div>");
  }
%>
</body>
</html>
