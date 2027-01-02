/* ==========================================================
   config.js｜後端 API 網址（每個 HTML 檔最先載入）
   - 留空：使用 mock.js 假資料。GitHub 靜態版用這個設定，任何時候打開都能正常瀏覽
   - 填入網址：連到後端（整合版）。例如本機 Tomcat 透過 ngrok 對外的網址
   切換版本時只要改這一個檔案，16 個 HTML 檔都不用動
   ========================================================== */

window.REWEAR_API_BASE = '';

/* 整合版：改用下面這行（把上面那行刪掉或改成註解） */
/* window.REWEAR_API_BASE = 'https://deny-moonrise-monetize.ngrok-free.dev/rewear/api'; */
