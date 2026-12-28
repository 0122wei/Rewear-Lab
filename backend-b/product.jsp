<%@ page contentType="text/html;charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/WEB-INF/db-config.jspf" %>
<%@ include file="/WEB-INF/product-sell.jspf" %>
<%
request.setCharacterEncoding("UTF-8");
Long currentUserId = sessionUserId(
    session.getAttribute("userId"), session.getAttribute("uid"), session.getAttribute("memberId"));
ProductData product = null;
List<ProductData> related = new ArrayList<ProductData>();
String error = "";
try {
  Long id = parseLongId(request.getParameter("id"), "id", "商品編號");
  if (id == null) throw bad("id", "缺少商品編號");
  try (Connection c = getConn()) {
    product = queryProduct(c, id.longValue());
    if (product != null) {
      related = queryProducts(c, "", product.category, "", "", null, null,
          "false", "newest", 4, 0, Long.valueOf(product.id));
    }
  }
} catch (IllegalArgumentException e) {
  String detail = e.getMessage() == null ? "" : e.getMessage();
  int split = detail.indexOf('|');
  error = split > 0 ? detail.substring(split + 1) : "商品編號格式錯誤";
} catch (Exception e) {
  application.log("ReWear B product.jsp failed", e);
  error = "商品讀取失敗，請確認資料庫與 db-config.jspf 設定。";
}
if (product == null && error.isEmpty()) response.setStatus(404);
out.print(pageHead(product == null ? "商品詳情" : product.name));
out.print(navHtml(currentUserId));
if (!error.isEmpty()) {
  out.print("<p class=\"message error\">" + esc(error) + "</p>");
} else if (product == null) {
  out.print("<div class=\"box\"><h1>找不到這件商品</h1>"
      + "<p><a class=\"button\" href=\"products.jsp\">回商品列表</a></p></div>");
} else {
%>
<article class="box">
  <h1><%=esc(product.name)%></h1>
  <div class="grid">
  <% for (String image : product.images) { %>
    <img alt="<%=esc(product.name)%>" src="<%=esc(image)%>">
  <% } %>
  </div>
  <p class="price">NT$<%=product.price%></p>
  <p class="meta"><%=esc(categoryLabel(product.category))%>｜尺寸 <%=esc(product.size)%>
    ｜<%=esc(conditionLabel(product.condition))%>｜<%=product.sold ? "已售出" : "未售出"%></p>
  <p><%=esc(product.description)%></p>
  <% if (product.sold) { %>
    <button type="button" disabled>已售出</button>
  <% } else { %>
    <form method="post" action="addCart.jsp">
      <input type="hidden" name="productId" value="<%=product.id%>">
      <input type="hidden" name="qty" value="1">
      <button type="submit">加入購物車</button>
    </form>
  <% } %>
</article>
<% if (!related.isEmpty()) { %>
<h2>相關商品</h2>
<div class="grid">
<%
  for (ProductData item : related) {
    out.print("<article class=\"card\">");
    if (!item.images.isEmpty()) {
      out.print("<a href=\"product.jsp?id=" + item.id + "\"><img class=\"thumb\" alt=\""
          + esc(item.name) + "\" src=\"" + esc(item.images.get(0)) + "\"></a>");
    }
    out.print("<h3><a href=\"product.jsp?id=" + item.id + "\">" + esc(item.name) + "</a></h3>");
    out.print("<p class=\"price\">NT$" + item.price + "</p></article>");
  }
%>
</div>
<% } %>
<% } %>
<%=pageFoot()%>
