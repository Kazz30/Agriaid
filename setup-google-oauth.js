/**
 * Google OAuth Setup Script
 * Adds the googleId column to the users table for existing databases
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, 'agriaid.db');

// Create database connection
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Add googleId column if it doesn't exist
function setupGoogleOAuth() {
  db.all("PRAGMA table_info(users)", (err, columns) => {
    if (err) {
      console.error('Error checking table schema:', err.message);
      db.close();
      process.exit(1);
      return;
    }

    // Check if googleId column already exists
    const hasGoogleId = columns.some(col => col.name === 'googleId');

    if (hasGoogleId) {
      console.log('✓ googleId column already exists');
      db.close();
      process.exit(0);
      return;
    }

    console.log('Adding googleId column to users table...');
    
    db.run('ALTER TABLE users ADD COLUMN googleId TEXT', (err) => {
      if (err) {
        console.error('Error adding googleId column:', err.message);
        db.close();
        process.exit(1);
        return;
      }

      console.log('✓ Successfully added googleId column to users table');
      console.log('✓ Google OAuth setup complete!');
      db.close();
      process.exit(0);
    });
  });
}

// Run setup
console.log('Setting up Google OAuth support...');
setupGoogleOAuth();
