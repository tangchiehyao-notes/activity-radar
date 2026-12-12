# 活動雷達 Activity Radar

全台活動探索工具：市集、特賣會、歌手演出、煙火、燈光秀、地方節慶、展覽、美食、親子、休閒。
地圖＋清單雙檢視，依縣市、日期、類型篩選。

- 正式站（雙站同步同一版本）：
  - Cloudflare Pages：https://activityradar.pages.dev/
  - GitHub Pages：https://tangchiehyao-notes.github.io/activity-radar/
- 舊站 https://activity-radar-open.fruitygnat64.chatgpt.site 為早期 ChatGPT Sites 預覽，已停用、不再更新，請改用上述正式站。
- 資料來源：文化部開放資料＋人工整理（附官方公告連結）
- 版本：v0.6.6（含每活動獨立網址 `#/event/<id>`、複製活動連結、首頁主標「這週要去哪？」、詳情頁按鈕間距與官方公告開新頁修復、畸形深連結防護）
- 使用方式：靜態網站，直接用任何靜態主機託管即可，不需後端。發布包即本目錄全部檔案（index.html、app.mjs、model.mjs、style.css、sw.js、manifest.webmanifest、release.json、events.json、data-land.json、icon-192.png、icon-512.png、vendor/）。
