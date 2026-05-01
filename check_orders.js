const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('agriaid.db');

db.all('SELECT * FROM orders', (err, rows) => {
  if (err) {
    console.error('ERROR', err);
    process.exit(1);
  }
  console.log(JSON.stringify(rows, null, 2));
  db.close();
});