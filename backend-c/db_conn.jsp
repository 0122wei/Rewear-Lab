<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.sql.*, java.util.*, java.io.*, java.net.*, javax.net.ssl.*" %>
<%!
  // =========================================================
  // 資料庫連線參數（部署前請依本機 MySQL 環境修改，切勿上傳真實密碼至公開 GitHub）
  // =========================================================
  private static final String DB_URL  = "jdbc:mysql://localhost:3306/rewear_lab?useUnicode=true&characterEncoding=UTF-8&serverTimezone=Asia/Taipei";
  private static final String DB_USER = "root";
  private static final String DB_PASS = "your_password";

  // 取得資料庫連線（使用 Tomcat lib 內建 MySQL JDBC Driver，專案內不放任何 .jar）
  public Connection getDBConnection() throws Exception {
    Class.forName("com.mysql.cj.jdbc.Driver");
    return DriverManager.getConnection(DB_URL, DB_USER, DB_PASS);
  }

  // 防 XSS 的 HTML 字串跳脫工具
  public String esc(String s) {
    if (s == null) return "";
    return s.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;");
  }

  // 純 JDK SSLSocket 寄送 Gmail 訂單確認信（不需任何外部 .jar 檔案）
  public boolean sendOrderEmail(String toEmail, String subject, String htmlBody) {
    final String MAIL_USER = "your_gmail@gmail.com";     // 寄件者 Gmail
    final String MAIL_PASS = "your_16_char_app_password"; // Google 16 碼應用程式密碼

    if (MAIL_USER.contains("your_gmail") || toEmail == null || toEmail.trim().isEmpty()) {
      return false; // 尚未設定寄信帳密時略過，不影響訂單建立
    }

    try (SSLSocket socket = (SSLSocket) SSLSocketFactory.getDefault().createSocket("smtp.gmail.com", 465);
         BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), "UTF-8"));
         BufferedWriter out = new BufferedWriter(new OutputStreamWriter(socket.getOutputStream(), "UTF-8"))) {

      in.readLine(); // 220 banner
      out.write("EHLO localhost\r\n"); out.flush();
      String line;
      while ((line = in.readLine()) != null && line.startsWith("250-")) {}

      out.write("AUTH LOGIN\r\n"); out.flush(); in.readLine();
      out.write(Base64.getEncoder().encodeToString(MAIL_USER.getBytes("UTF-8")) + "\r\n"); out.flush(); in.readLine();
      out.write(Base64.getEncoder().encodeToString(MAIL_PASS.getBytes("UTF-8")) + "\r\n"); out.flush(); in.readLine();

      out.write("MAIL FROM:<" + MAIL_USER + ">\r\n"); out.flush(); in.readLine();
      out.write("RCPT TO:<" + toEmail + ">\r\n"); out.flush(); in.readLine();
      out.write("DATA\r\n"); out.flush(); in.readLine();

      String encodedSubject = "=?UTF-8?B?" + Base64.getEncoder().encodeToString(subject.getBytes("UTF-8")) + "?=";
      out.write("From: Rewear-Lab <" + MAIL_USER + ">\r\n");
      out.write("To: <" + toEmail + ">\r\n");
      out.write("Subject: " + encodedSubject + "\r\n");
      out.write("MIME-Version: 1.0\r\n");
      out.write("Content-Type: text/html; charset=UTF-8\r\n\r\n");
      out.write(htmlBody + "\r\n.\r\n"); out.flush(); in.readLine();

      out.write("QUIT\r\n"); out.flush();
      return true;
    } catch (Exception e) {
      return false;
    }
  }
%>
