const sqlite3 = require("sqlite3").verbose();
const db = new sqlite3.Database("database.sqlite");
const now = Date.now();
db.get(`SELECT st.token, st.expires_at, u.username, u.role, u.permissions FROM session_tokens st JOIN users u ON u.id = st.user_id WHERE st.expires_at > ? ORDER BY st.expires_at DESC LIMIT 1`, [now], (err, row) => {
  if (err) { console.error(err); process.exit(1); }
  console.log(JSON.stringify(row || null));
  db.close();
});
