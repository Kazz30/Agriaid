const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'agriaid.db');

// Create database connection
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Initialize database with schema
async function initDatabase() {
  return new Promise((resolve, reject) => {
    // First check if data already exists
    db.get('SELECT COUNT(*) as count FROM users', (err, row) => {
      // If users table has data, skip initialization
      if (!err && row && row.count > 0) {
        console.log('Database already initialized with data, skipping...');
        resolve();
        return;
      }

      // Read SQL schema file
      const sqlPath = path.join(__dirname, 'agriaid_database.sql');
      if (!fs.existsSync(sqlPath)) {
        reject(new Error('SQL schema file not found'));
        return;
      }

      const sql = fs.readFileSync(sqlPath, 'utf8');

      // Split SQL into individual statements
      const statements = sql
        .split(';')
        .map(stmt => {
          // Remove comments from the statement
          const lines = stmt.split('\n');
          const sqlLines = lines.filter(line => !line.trim().match(/^\s*--/));
          return sqlLines.join('\n').trim();
        })
        .filter(stmt => stmt);

    const executeStatement = (index) => {
      if (index >= statements.length) {
        console.log('Database initialized successfully');
        resolve();
        return;
      }

      const statement = statements[index];
      db.run(statement, (err) => {
        if (err) {
          console.error(`Error executing statement ${index + 1}:`, err.message);
          reject(err);
          return;
        }

        executeStatement(index + 1);
      });
    };

    executeStatement(0);
    });
  });
}

// Helper functions for database operations
const dbHelpers = {
  // Get single row
  get: (query, params = []) => {
    return new Promise((resolve, reject) => {
      db.get(query, params, (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });
  },

  // Get all rows
  all: (query, params = []) => {
    return new Promise((resolve, reject) => {
      db.all(query, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows);
      });
    });
  },

  // Run query (INSERT, UPDATE, DELETE)
  run: (query, params = []) => {
    return new Promise((resolve, reject) => {
      db.run(query, params, function(err) {
        if (err) reject(err);
        else resolve({ id: this.lastID, changes: this.changes });
      });
    });
  },

  // Close database connection
  close: () => {
    return new Promise((resolve, reject) => {
      db.close((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
};

module.exports = {
  db,
  initDatabase,
  ...dbHelpers
};