<%@ page contentType="text/html;charset=UTF-8" pageEncoding="UTF-8" %>
<%@ include file="/WEB-INF/db-config.jspf" %>
<%@ include file="/WEB-INF/product-sell.jspf" %>
<%
request.setCharacterEncoding("UTF-8");
Long currentUserId = sessionUserId(
    session.getAttribute("userId"), session.getAttribute("uid"), session.getAttribute("memberId"));
if (currentUserId == null) {
  response.sendRedirect("login.jsp?next=admin.jsp");
  return;
}

String error = "";
boolean isAdmin = false;
try (Connection c = getConn()) {
  isAdmin = userIsAdmin(c, currentUserId.longValue());
} catch (SQLException e) {
  application.log("ReWear B admin.jsp is_admin check failed", e);
  error = "無法確認管理者權限。請先經組員同意執行 database/update-b.sql，新增 users.is_admin。";
} catch (Exception e) {
  application.log("ReWear B admin.jsp failed", e);
  error = "後台讀取失敗，請確認資料庫與 db-config.jspf 設定。";
}

if (isAdmin && "POST".equals(request.getMethod())) {
  try {
    Long applicationId = parseLongId(request.getParameter("id"), "id", "申請編號");
    if (applicationId == null) throw bad("id", "缺少申請編號");
    String act = trim(request.getParameter("act"));
    try (Connection c = getConn()) {
      if ("approve".equals(act)) {
        approveApplication(c, applicationId.longValue(),
            request.getParameter("size"), request.getParameter("note"));
      } else if ("reject".equals(act)) {
        rejectApplication(c, applicationId.longValue(), request.getParameter("note"));
      } else {
        throw bad("act", "審核操作錯誤");
      }
    }
    response.sendRedirect("admin.jsp?done=1");
    return;
  } catch (IllegalArgumentException e) {
    String detail = e.getMessage() == null ? "" : e.getMessage();
    int split = detail.indexOf('|');
    error = split > 0 ? detail.substring(split + 1) : "送出的資料格式錯誤";
  } catch (ApiFailure e) {
    error = e.getMessage();
  } catch (Exception e) {
    application.log("ReWear B admin.jsp review failed", e);
    error = "審核失敗，請確認資料庫狀態後再試。";
  }
}

List<ApplicationData> pending = new ArrayList<ApplicationData>();
if (isAdmin) {
  try (Connection c = getConn()) {
    pending = queryApplications(c, null, null, true);
  } catch (Exception e) {
    application.log("ReWear B admin.jsp pending list failed", e);
    error = "待審核清單讀取失敗，請確認資料庫設定。";
  }
}
out.print(pageHead("賣家申請審核"));
out.print(navHtml(currentUserId));
%>
<h1>賣家申請審核</h1>
<% if (request.getParameter("done") != null) { %>
<p class="message">審核已完成。</p>
<% } %>
<% if (!error.isEmpty()) { %><p class="message error"><%=esc(error)%></p><% } %>
<% if (!isAdmin && error.isEmpty()) { %>
<div class="box">
  <p>你沒有管理者權限。請管理者執行 B migration 後，將你的 users.is_admin 設為 1，再重新登入。</p>
</div>
<% } %>
<% if (isAdmin && pending.isEmpty() && error.isEmpty()) { %>
<p>目前沒有待審核申請。</p>
<% } %>
<%
for (ApplicationData application : pending) {
  out.print("<form class=\"box\" method=\"post\">");
  if (!application.images.isEmpty()) {
    out.print("<img class=\"thumb\" alt=\"" + esc(application.name)
        + "\" src=\"" + esc(application.images.get(0)) + "\">");
  }
  out.print("<h2>" + esc(application.name) + "</h2>");
  out.print("<p class=\"price\">NT$" + application.price + "</p>");
  out.print("<p class=\"meta\">賣家：" + esc(application.sellerName)
      + "（" + esc(application.sellerEmail) + "）｜"
      + esc(categoryLabel(application.category)) + "｜"
      + esc(conditionLabel(application.condition))
      + "｜送出時間：" + esc(String.valueOf(application.createdAt)) + "</p>");
  out.print("<p>" + esc(application.description) + "</p>");
  out.print("<input type=\"hidden\" name=\"id\" value=\"" + application.id + "\">");
  out.print("<label>尺寸<input name=\"size\" value=\"" + esc(application.size)
      + "\" maxlength=\"20\"></label>");
  out.print("<label>審核備註<input name=\"note\" maxlength=\"500\"></label>");
  out.print("<button type=\"submit\" name=\"act\" value=\"approve\">通過並上架</button> ");
  out.print("<button type=\"submit\" class=\"ghost\" name=\"act\" value=\"reject\">退回</button>");
  out.print("</form>");
}
%>
<%=pageFoot()%>
