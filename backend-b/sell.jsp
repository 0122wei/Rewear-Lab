<%@ page contentType="text/html;charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/WEB-INF/db-config.jspf" %>
<%@ include file="/WEB-INF/product-sell.jspf" %>
<%
request.setCharacterEncoding("UTF-8");
Long currentUserId = sessionUserId(
    session.getAttribute("userId"), session.getAttribute("uid"), session.getAttribute("memberId"));
if (currentUserId == null) {
  response.sendRedirect("login.jsp?next=sell.jsp");
  return;
}

String error = "";
String name = "";
String priceText = "";
String category = "women";
String condition = "good";
String size = "";
String description = "";

if ("POST".equals(request.getMethod())) {
  try {
    Map<String, String> fields = new HashMap<String, String>();
    List<byte[]> photos = new ArrayList<byte[]>();
    collectSellForm(
        readMultipart(request.getInputStream(), request.getContentType()), fields, photos);
    name = trim(fields.get("name"));
    priceText = trim(fields.get("price"));
    category = trim(fields.get("category"));
    condition = trim(fields.get("condition"));
    size = trim(fields.get("size"));
    description = trim(fields.get("description"));
    String uploadPath = application.getRealPath("/images/upload");
    if (uploadPath == null) throw new IllegalStateException("無法取得圖片上傳目錄");
    try (Connection c = getConn()) {
      submitApplication(c, currentUserId.longValue(), fields, photos, new File(uploadPath));
    }
    response.sendRedirect("sell.jsp?done=1#status");
    return;
  } catch (IllegalArgumentException e) {
    String detail = e.getMessage() == null ? "" : e.getMessage();
    int split = detail.indexOf('|');
    error = split > 0 ? detail.substring(split + 1) : "送出的資料格式錯誤";
  } catch (Exception e) {
    application.log("ReWear B sell.jsp submit failed", e);
    error = "送出失敗，請確認資料庫、圖片目錄權限後再試。";
  }
}

List<ApplicationData> applications = new ArrayList<ApplicationData>();
String listError = "";
try (Connection c = getConn()) {
  applications = queryApplications(c, currentUserId, null, false);
} catch (Exception e) {
  application.log("ReWear B sell.jsp list failed", e);
  listError = "申請紀錄讀取失敗，請確認資料庫設定。";
}
out.print(pageHead("我要賣"));
out.print(navHtml(currentUserId));
%>
<h1>我要賣</h1>
<form class="box" method="post" enctype="multipart/form-data">
  <% if (request.getParameter("done") != null) { %>
  <p class="message">已送出上架申請，請等待審核。</p>
  <% } %>
  <% if (!error.isEmpty()) { %><p class="message error"><%=esc(error)%></p><% } %>
  <label>商品名稱
    <input name="name" value="<%=esc(name)%>" maxlength="120" required>
  </label>
  <label>期望回收估價
    <input name="price" value="<%=esc(priceText)%>" type="number" min="1" max="9999999" required>
  </label>
  <label>分類
    <select name="category">
      <option value="women"<%=selected(category, "women")%>>女裝</option>
      <option value="men"<%=selected(category, "men")%>>男裝</option>
      <option value="kids"<%=selected(category, "kids")%>>童裝</option>
    </select>
  </label>
  <label>衣況
    <select name="condition">
      <option value="new"<%=selected(condition, "new")%>>全新</option>
      <option value="good"<%=selected(condition, "good")%>>狀況良好</option>
      <option value="fair"<%=selected(condition, "fair")%>>狀況尚可</option>
    </select>
  </label>
  <label>尺寸
    <input name="size" value="<%=esc(size)%>" maxlength="20" placeholder="例如 M、110、F">
  </label>
  <label>商品說明
    <textarea name="description" rows="4" maxlength="5000" required><%=esc(description)%></textarea>
  </label>
  <label>照片（1～5 張，每張 5MB 內）
    <input type="file" name="photos" accept="image/jpeg,image/png,image/webp,image/gif" multiple required>
  </label>
  <p class="meta">商品經審核通過後才會上架；圖片會存到 images/upload/，資料庫只存路徑。</p>
  <button type="submit">送出申請</button>
</form>

<section id="status" class="box">
  <h2>我的上架申請</h2>
  <% if (!listError.isEmpty()) { %><p class="message error"><%=esc(listError)%></p><% } %>
  <% if (applications.isEmpty() && listError.isEmpty()) { %><p>尚無上架申請。</p><% } %>
  <%
  for (ApplicationData application : applications) {
    out.print("<article class=\"card\">");
    if (!application.images.isEmpty()) {
      out.print("<img class=\"thumb\" alt=\"" + esc(application.name)
          + "\" src=\"" + esc(application.images.get(0)) + "\">");
    }
    out.print("<h3>" + esc(application.name) + "</h3>");
    out.print("<p class=\"price\">NT$" + application.price + "</p>");
    out.print("<p class=\"meta\">" + esc(categoryLabel(application.category))
        + "｜尺寸 " + esc(application.size)
        + "｜" + esc(conditionLabel(application.condition)) + "</p>");
    out.print("<p>狀態：" + esc(statusLabel(application.status))
        + "｜送出時間：" + esc(String.valueOf(application.createdAt)) + "</p>");
    if (application.reviewedAt != null) {
      out.print("<p>審核時間：" + esc(String.valueOf(application.reviewedAt)) + "</p>");
    }
    if (application.reviewNote != null && !application.reviewNote.isEmpty()) {
      out.print("<p>審核備註：" + esc(application.reviewNote) + "</p>");
    }
    if (application.productId != null) {
      out.print("<p><a href=\"product.jsp?id=" + application.productId + "\">查看上架商品</a></p>");
    }
    out.print("</article>");
  }
  %>
</section>
<%=pageFoot()%>
