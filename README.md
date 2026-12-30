# צ׳יפס וקטשופ - הנינג׳ה

משחק פלטפורמה בתלת־ממד: מטפסים על מגדל, נלחמים באוכל כועס ומנצחים את הבוס בפסגה. 4 שלבים, מחשב וטלפון.

**לשחק:** https://arieli88.github.io/yoni1/

להרצה מקומית: `python -m http.server` ואז http://localhost:8000. בדיקת המפות: `node check-level.js`.

## טבלת תחרות (Google Sheets)

1. פותחים גיליון חדש, ואז תוספים > Apps Script.
2. מוחקים את מה שיש שם, מדביקים את `leaderboard.gs` ושומרים.
3. Deploy > New deployment > Web app. ב־Execute as בוחרים Me, וב־Who has access בוחרים Anyone.
4. מעתיקים את הכתובת שמסתיימת ב־`/exec` לתוך `BOARD_URL` בקובץ `index.html`.

כל עוד `BOARD_URL` ריק, השיאים נשמרים רק במכשיר. מחיקת שורה בגיליון מוחקת אותה מהטבלה. בדיקה: `node check-leaderboard.js`.
