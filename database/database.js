const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'eldercare.db');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

function initDatabase() {
  // Users table (common auth)
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('senior', 'assistant')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Senior citizens profile
  db.exec(`
    CREATE TABLE IF NOT EXISTS seniors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      photo TEXT DEFAULT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Assistants profile
  db.exec(`
    CREATE TABLE IF NOT EXISTS assistants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL,
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      experience TEXT NOT NULL,
      skills TEXT NOT NULL,
      availability TEXT DEFAULT 'Available' CHECK(availability IN ('Available', 'Unavailable')),
      photo TEXT DEFAULT NULL,
      completed_services INTEGER DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Services catalog
  db.exec(`
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      price REAL NOT NULL
    )
  `);

  // Service requests / bookings
  db.exec(`
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      senior_id INTEGER NOT NULL,
      assistant_id INTEGER DEFAULT NULL,
      service_id INTEGER NOT NULL,
      service_date TEXT NOT NULL,
      service_time TEXT NOT NULL,
      address TEXT NOT NULL,
      instructions TEXT DEFAULT '',
      status TEXT DEFAULT 'Pending' CHECK(status IN (
        'Pending', 'Accepted', 'Rejected', 'On the way', 'Arrived',
        'Service started', 'Service completed', 'Paid', 'Cancelled'
      )),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (senior_id) REFERENCES seniors(id) ON DELETE CASCADE,
      FOREIGN KEY (assistant_id) REFERENCES assistants(id) ON DELETE SET NULL,
      FOREIGN KEY (service_id) REFERENCES services(id)
    )
  `);

  // Location updates for active bookings
  db.exec(`
    CREATE TABLE IF NOT EXISTS locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER NOT NULL,
      assistant_id INTEGER NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      is_demo INTEGER DEFAULT 0,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
      FOREIGN KEY (assistant_id) REFERENCES assistants(id) ON DELETE CASCADE
    )
  `);

  // Payments
  db.exec(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER UNIQUE NOT NULL,
      senior_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      method TEXT NOT NULL,
      status TEXT DEFAULT 'Completed' CHECK(status IN ('Pending', 'Completed', 'Failed')),
      transaction_id TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
      FOREIGN KEY (senior_id) REFERENCES seniors(id) ON DELETE CASCADE
    )
  `);

  // Ratings & feedback
  db.exec(`
    CREATE TABLE IF NOT EXISTS ratings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id INTEGER UNIQUE NOT NULL,
      senior_id INTEGER NOT NULL,
      assistant_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
      feedback TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
      FOREIGN KEY (senior_id) REFERENCES seniors(id) ON DELETE CASCADE,
      FOREIGN KEY (assistant_id) REFERENCES assistants(id) ON DELETE CASCADE
    )
  `);

  // Seed services if empty
  const serviceCount = db.prepare('SELECT COUNT(*) as c FROM services').get().c;
  if (serviceCount === 0) {
    const insertService = db.prepare(
      'INSERT INTO services (name, description, icon, price) VALUES (?, ?, ?, ?)'
    );
    const services = [
      ['Personal Care Assistance', 'Help with bathing, dressing, grooming and personal hygiene.', 'fa-hand-holding-heart', 400],
      ['Medicine Pickup', 'Collect prescribed medicines from the pharmacy and deliver them safely.', 'fa-pills', 150],
      ['Doctor Appointment Assistance', 'Accompany to doctor visits, help with registration and notes.', 'fa-user-doctor', 500],
      ['Grocery Shopping', 'Buy groceries and daily essentials as per your list and deliver them.', 'fa-cart-shopping', 250],
      ['Household Assistance', 'Light cleaning, organizing and basic household chores.', 'fa-broom', 350],
      ['Walking Companion', 'Friendly company for a safe daily walk or outdoor time.', 'fa-person-walking', 200],
      ['Hospital Visit Assistance', 'Support during hospital visits, admission formalities and waiting.', 'fa-hospital', 600],
      ['Daily Activity Support', 'Help with daily routines, reminders and light activity support.', 'fa-calendar-check', 300]
    ];
    const insertMany = db.transaction((items) => {
      for (const s of items) insertService.run(...s);
    });
    insertMany(services);
  }

  console.log('Database initialized successfully.');
}

function getDb() {
  return db;
}

module.exports = { initDatabase, getDb, dbPath };
