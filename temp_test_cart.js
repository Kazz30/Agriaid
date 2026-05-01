const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('agriaid.db');
db.all("SELECT id, role, email, name FROM users WHERE role='buyer' LIMIT 5", (err, rows) => {
  if (err) {
    console.error(err);
    process.exit(1);
  }
  console.log('Buyers:', rows);
  db.close();
});