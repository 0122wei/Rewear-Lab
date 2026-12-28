<%@ page contentType="text/html;charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/WEB-INF/db-config.jspf" %>
<%@ include file="/WEB-INF/product-sell.jspf" %>
<%
request.setCharacterEncoding("UTF-8");
Long currentUserId = sessionUserId(
    session.getAttribute("userId"), session.getAttribute("uid"), session.getAttribute("memberId"));
String keyword = firstNonBlank(
    request.getParameter("q"), request.getParameter("keyword"), request.getParameter("search"));
String category = trim(request.getParameter("category"));
String condition = trim(request.getParameter("condition"));
String size = trim(request.getParameter("size"));
String minPriceText = trim(request.getParameter("minPrice"));
String maxPriceText = trim(request.getParameter("maxPrice"));
String sold = trim(request.getParameter("sold"));
String sort = trim(request.getParameter("sort"));
String error = "";
List<ProductData> products = new ArrayList<ProductData>();
try {
  Integer minPrice = minPriceText.isEmpty() ? null
      : Integer.valueOf(parseInt(minPriceText, 0, 0, 999999999, "minPrice", "最低價格"));
  Integer maxPrice = maxPriceText.isEmpty() ? null
      : Integer.valueOf(parseInt(maxPriceText, 0, 0, 999999999, "maxPrice", "最高價格"));
  try (Connection c = getConn()) {
    products = queryProducts(c, keyword, category, condition, size, minPrice, maxPrice,
        sold, sort, -1, 0, null);
  }
} catch (IllegalArgumentException e) {
  String detail = e.getMessage() == null ? "" : e.getMessage();
  int split = detail.indexOf('|');
  error = split > 0 ? detail.substring(split + 1) : "查詢條件格式錯誤";
} catch (Exception e) {
  application.log("ReWear B products.jsp failed", e);
  error = "商品讀取失敗，請確認資料庫與 db-config.jspf 設定。";
}
out.print(pageHead("商品列表"));
out.print(navHtml(currentUserId));
%>
<h1>商品列表</h1>
<form class="box filters" method="get" action="products.jsp">
  <label>關鍵字<input name="q" value="<%=esc(keyword)%>" placeholder="搜尋名稱或描述"></label>
  <label>分類
    <select name="category">
      <option value="">全部</option>
      <option value="women"<%=selected(category, "women")%>>女裝</option>
      <option value="men"<%=selected(category, "men")%>>男裝</option>
      <option value="kids"<%=selected(category, "kids")%>>童裝</option>
    </select>
  </label>
  <label>衣況
    <select name="condition">
      <option value="">全部</option>
      <option value="new"<%=selected(condition, "new")%>>全新</option>
      <option value="good"<%=selected(condition, "good")%>>狀況良好</option>
      <option value="fair"<%=selected(condition, "fair")%>>狀況尚可</option>
    </select>
  </label>
  <label>尺寸<input name="size" value="<%=esc(size)%>" maxlength="20" placeholder="M、110、F"></label>
  <label>最低價格<input name="minPrice" type="number" min="0" value="<%=esc(minPriceText)%>"></label>
  <label>最高價格<input name="maxPrice" type="number" min="0" value="<%=esc(maxPriceText)%>"></label>
  <label>售出狀態
    <select name="sold">
      <option value="">全部</option>
      <option value="false"<%=selected(sold, "false")%>>未售出</option>
      <option value="true"<%=selected(sold, "true")%>>已售出</option>
    </select>
  </label>
  <label>排序
    <select name="sort">
      <option value="oldest"<%=selected(sort, "oldest")%>>預設</option>
      <option value="newest"<%=selected(sort, "newest")%>>最新上架</option>
      <option value="priceAsc"<%=selected(sort, "priceAsc")%>>價格低到高</option>
      <option value="priceDesc"<%=selected(sort, "priceDesc")%>>價格高到低</option>
    </select>
  </label>
  <button type="submit">搜尋／篩選</button>
</form>
<% if (!error.isEmpty()) { %><p class="message error"><%=esc(error)%></p><% } %>
<div class="grid">
<%
if (products.isEmpty() && error.isEmpty()) {
  out.print("<p>目前沒有符合條件的商品。</p>");
}
for (ProductData product : products) {
  out.print("<article class=\"card\">");
  if (!product.images.isEmpty()) {
    out.print("<a href=\"product.jsp?id=" + product.id + "\"><img class=\"thumb\" alt=\""
        + esc(product.name) + "\" src=\"" + esc(product.images.get(0)) + "\"></a>");
  }
  out.print("<h2><a href=\"product.jsp?id=" + product.id + "\">"
      + esc(product.name) + "</a></h2>");
  out.print("<p>" + esc(product.description) + "</p>");
  out.print("<p class=\"meta\">" + esc(categoryLabel(product.category))
      + "｜尺寸 " + esc(product.size)
      + "｜" + esc(conditionLabel(product.condition)) + "</p>");
  out.print("<p class=\"price\">NT$" + product.price + "</p>");
  if (product.sold) {
    out.print("<button type=\"button\" disabled>已售出</button>");
  } else {
    out.print("<form method=\"post\" action=\"addCart.jsp\">");
    out.print("<input type=\"hidden\" name=\"productId\" value=\"" + product.id + "\">");
    out.print("<input type=\"hidden\" name=\"qty\" value=\"1\">");
    out.print("<button type=\"submit\">加入購物車</button></form>");
  }
  out.print("</article>");
}
%>
</div>
<%=pageFoot()%>
