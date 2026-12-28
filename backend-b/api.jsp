<%@ page contentType="application/json;charset=UTF-8" pageEncoding="UTF-8" trimDirectiveWhitespaces="true" %>
<%@ include file="/WEB-INF/db-config.jspf" %>
<%@ include file="/WEB-INF/product-sell.jspf" %>
<%
/*
 * B｜商品＋我要賣 API（JSP-only，接 rewear_lab）。
 * rewrite.config 將 /api/* 轉到本檔並帶 path 參數；也可直接呼叫 api.jsp?path=products。
 * A/C 的會員、購物車、訂單、收藏、評論 API 不在本檔。
 */
request.setCharacterEncoding("UTF-8");
String path = trim(request.getParameter("path"));
while (path.startsWith("/")) path = path.substring(1);
while (path.endsWith("/") && path.length() > 1) path = path.substring(0, path.length() - 1);
String method = request.getMethod();
String origin = headerValue(request.getHeader("Origin"));
String allowedOrigin = "https://0122wei.github.io";
if (allowedOrigin.equals(origin)) {
  response.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  response.setHeader("Access-Control-Allow-Credentials", "true");
  response.setHeader("Vary", "Origin");
}
response.setHeader("Cache-Control", "no-store");
if ("OPTIONS".equals(method)) {
  if (allowedOrigin.equals(origin)) {
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    response.setHeader("Access-Control-Max-Age", "86400");
  }
  response.setStatus(204);
  return;
}

String baseUrl = publicBaseUrl(
    request.getHeader("X-Forwarded-Proto"),
    request.getHeader("X-Forwarded-Host"),
    request.getHeader("Host"),
    request.getScheme(), request.getServerName(), request.getServerPort(),
    request.getContextPath());
Long currentUserId = sessionUserId(
    session.getAttribute("userId"),
    session.getAttribute("uid"),
    session.getAttribute("memberId"));
String output = null;

try (Connection c = getConn()) {
  if (path.equals("products")) {
    if (!"GET".equals(method)) throw fail(405, "METHOD_NOT_ALLOWED", "", "不支援這個操作");
    String keyword = firstNonBlank(
        request.getParameter("q"), request.getParameter("keyword"), request.getParameter("search"));
    Integer minPrice = trim(request.getParameter("minPrice")).isEmpty() ? null
        : Integer.valueOf(parseInt(request.getParameter("minPrice"), 0, 0, 999999999,
            "minPrice", "最低價格"));
    Integer maxPrice = trim(request.getParameter("maxPrice")).isEmpty() ? null
        : Integer.valueOf(parseInt(request.getParameter("maxPrice"), 0, 0, 999999999,
            "maxPrice", "最高價格"));
    int limit = parseInt(request.getParameter("limit"), -1, 0, 500, "limit", "顯示數量");
    int offset = parseInt(request.getParameter("offset"), 0, 0, 100000, "offset", "起始位置");
    Long exclude = parseLongId(request.getParameter("exclude"), "exclude", "排除商品");
    List<ProductData> products = queryProducts(c, keyword,
        request.getParameter("category"), request.getParameter("condition"),
        request.getParameter("size"), minPrice, maxPrice, request.getParameter("sold"),
        request.getParameter("sort"), limit, offset, exclude);
    StringJoiner joiner = new StringJoiner(",", "[", "]");
    for (ProductData product : products) joiner.add(productJson(product, baseUrl));
    output = joiner.toString();
  } else if (path.matches("products/\\d+")) {
    if (!"GET".equals(method)) throw fail(405, "METHOD_NOT_ALLOWED", "", "不支援這個操作");
    long id = Long.parseLong(path.substring("products/".length()));
    ProductData product = queryProduct(c, id);
    if (product == null) throw fail(404, "NOT_FOUND", "", "找不到這件商品");
    output = productJson(product, baseUrl);
  } else if (path.equals("banners")) {
    if (!"GET".equals(method)) throw fail(405, "METHOD_NOT_ALLOWED", "", "不支援這個操作");
    StringJoiner joiner = new StringJoiner(",", "[", "]");
    try (PreparedStatement ps = q(c,
            "SELECT title, link, background_color, image, image_alt FROM banners"
            + " WHERE is_active=TRUE ORDER BY sort_order, id");
         ResultSet rs = ps.executeQuery()) {
      while (rs.next()) {
        joiner.add("{\"title\":" + json(rs.getString("title"))
            + ",\"link\":" + json(rs.getString("link"))
            + ",\"backgroundColor\":" + json(rs.getString("background_color"))
            + ",\"image\":" + json(absoluteUrl(rs.getString("image"), baseUrl))
            + ",\"imageAlt\":" + json(rs.getString("image_alt")) + "}");
      }
    }
    output = joiner.toString();
  } else if (path.equals("items") || path.matches("items/\\d+")) {
    if (currentUserId == null) throw fail(401, "UNAUTHORIZED", "", "請先登入");
    if ("GET".equals(method)) {
      boolean single = path.startsWith("items/");
      Long applicationId = single
          ? Long.valueOf(Long.parseLong(path.substring("items/".length()))) : null;
      List<ApplicationData> applications =
          queryApplications(c, currentUserId, applicationId, false);
      if (single && applications.isEmpty()) {
        throw fail(404, "NOT_FOUND", "", "找不到這筆上架申請");
      }
      StringJoiner joiner = new StringJoiner(",", "[", "]");
      for (ApplicationData application : applications) {
        joiner.add(applicationJson(application, baseUrl));
      }
      String array = joiner.toString();
      output = single ? array.substring(1, array.length() - 1) : array;
    } else if ("POST".equals(method) && path.equals("items")) {
      Map<String, String> fields = new HashMap<String, String>();
      List<byte[]> photos = new ArrayList<byte[]>();
      collectSellForm(
          readMultipart(request.getInputStream(), request.getContentType()), fields, photos);
      String uploadPath = application.getRealPath("/images/upload");
      if (uploadPath == null) throw new IllegalStateException("無法取得圖片上傳目錄");
      long applicationId = submitApplication(
          c, currentUserId.longValue(), fields, photos, new File(uploadPath));
      response.setStatus(201);
      output = "{\"id\":" + applicationId
          + ",\"status\":\"pending\",\"message\":\"已送出上架申請\"}";
    } else {
      throw fail(405, "METHOD_NOT_ALLOWED", "", "不支援這個操作");
    }
  } else {
    throw fail(404, "NOT_FOUND", "", "找不到資源");
  }
} catch (ApiFailure e) {
  response.setStatus(e.status);
  output = errorJson(e.getMessage(), e.code, e.field);
} catch (IllegalArgumentException e) {
  String detail = e.getMessage() == null ? "" : e.getMessage();
  int split = detail.indexOf('|');
  response.setStatus(400);
  output = split > 0
      ? errorJson(detail.substring(split + 1), "VALIDATION", detail.substring(0, split))
      : errorJson("送出的資料格式錯誤", "VALIDATION", "");
} catch (Exception e) {
  application.log("ReWear B api.jsp failed: " + method + " /api/" + path, e);
  response.setStatus(500);
  output = errorJson("伺服器發生錯誤，請稍後再試", "SERVER_ERROR", "");
}

if (allowedOrigin.equals(origin) && baseUrl.startsWith("https://")) {
  response.addHeader("Set-Cookie", "JSESSIONID=" + session.getId() + "; Path="
      + (request.getContextPath().isEmpty() ? "/" : request.getContextPath())
      + "; HttpOnly; Secure; SameSite=None");
}
if (output != null && !output.isEmpty()) out.print(output);
%>
