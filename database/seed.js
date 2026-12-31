const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const { initDatabase, getDb, dbPath } = require('./database');

const reset = process.argv.includes('--reset');

if (reset && fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log('Existing database deleted.');
}

initDatabase();
const db = getDb();

function seed() {
  // Clear existing data except services
  db.exec(`
    DELETE FROM ratings;
    DELETE FROM payments;
    DELETE FROM locations;
    DELETE FROM requests;
    DELETE FROM assistants;
    DELETE FROM seniors;
    DELETE FROM users;
  `);

  const hash = (pwd) => bcrypt.hashSync(pwd, 10);

  // Demo seniors
  const seniorsData = [
    {
      email: 'senior1@demo.com',
      password: hash('Senior@123'),
      name: 'Kamala Devi',
      age: 72,
      phone: '9876543210',
      address: '12, Rose Villa, Anna Nagar, Chennai - 600040'
    },
    {
      email: 'senior2@demo.com',
      password: hash('Senior@123'),
      name: 'Ramesh Iyer',
      age: 68,
      phone: '9876543211',
      address: '45, Green Park, T. Nagar, Chennai - 600017'
    }
  ];

  const insertUser = db.prepare(
    'INSERT INTO users (email, password, role) VALUES (?, ?, ?)'
  );
  const insertSenior = db.prepare(
    'INSERT INTO seniors (user_id, name, age, phone, address) VALUES (?, ?, ?, ?, ?)'
  );

  const seniorIds = [];
  for (const s of seniorsData) {
    const result = insertUser.run(s.email, s.password, 'senior');
    const seniorResult = insertSenior.run(result.lastInsertRowid, s.name, s.age, s.phone, s.address);
    seniorIds.push(seniorResult.lastInsertRowid);
  }

  // Demo assistants
  const assistantsData = [
    {
      email: 'assistant1@demo.com',
      password: hash('Assist@123'),
      name: 'Priya Sharma',
      age: 28,
      phone: '9123456780',
      address: 'Adyar, Chennai',
      experience: '4 years in elder care and home nursing',
      skills: 'Personal care, Medicine management, Companionship',
      availability: 'Available'
    },
    {
      email: 'assistant2@demo.com',
      password: hash('Assist@123'),
      name: 'Arjun Kumar',
      age: 32,
      phone: '9123456781',
      address: 'Velachery, Chennai',
      experience: '6 years as healthcare assistant',
      skills: 'Hospital visits, Grocery, Walking companion, Household help',
      availability: 'Available'
    },
    {
      email: 'assistant3@demo.com',
      password: hash('Assist@123'),
      name: 'Lakshmi Nair',
      age: 35,
      phone: '9123456782',
      address: 'Mylapore, Chennai',
      experience: '5 years in senior citizen support',
      skills: 'Doctor appointments, Daily activity support, Personal care',
      availability: 'Available'
    }
  ];

  const insertAssistant = db.prepare(
    `INSERT INTO assistants (user_id, name, age, phone, address, experience, skills, availability, completed_services)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const assistantIds = [];
  for (const a of assistantsData) {
    const result = insertUser.run(a.email, a.password, 'assistant');
    const asstResult = insertAssistant.run(
      result.lastInsertRowid, a.name, a.age, a.phone, a.address,
      a.experience, a.skills, a.availability, 2
    );
    assistantIds.push(asstResult.lastInsertRowid);
  }

  // Sample requests with different statuses
  const insertRequest = db.prepare(
    `INSERT INTO requests (senior_id, assistant_id, service_id, service_date, service_time, address, instructions, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // Pending request (no assistant yet)
  insertRequest.run(
    seniorIds[0], null, 2, '2026-11-18', '10:00',
    seniorsData[0].address, 'Need blood pressure medicine from nearby pharmacy',
    'Pending'
  );

  // Accepted request
  insertRequest.run(
    seniorIds[0], assistantIds[0], 1, '2026-11-17', '09:00',
    seniorsData[0].address, 'Please help with morning routine',
    'Accepted'
  );

  // On the way
  insertRequest.run(
    seniorIds[1], assistantIds[1], 4, '2026-11-16', '14:00',
    seniorsData[1].address, 'List: milk, bread, fruits, vegetables',
    'On the way'
  );

  // Completed + paid + rated
  const completedReq = insertRequest.run(
    seniorIds[1], assistantIds[2], 3, '2026-11-14', '11:00',
    'Apollo Hospital, Greams Road, Chennai',
    'Cardiology follow-up appointment',
    'Paid'
  );

  // Another completed for rating display
  insertRequest.run(
    seniorIds[0], assistantIds[0], 6, '2026-11-10', '07:30',
    seniorsData[0].address, 'Morning walk in the park',
    'Paid'
  );

  // Payment for the completed one
  const insertPayment = db.prepare(
    `INSERT INTO payments (request_id, senior_id, amount, method, status, transaction_id)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  insertPayment.run(completedReq.lastInsertRowid, seniorIds[1], 500, 'UPI', 'Completed', 'DEMO-TXN-001');

  // Ratings
  const insertRating = db.prepare(
    `INSERT INTO ratings (request_id, senior_id, assistant_id, rating, feedback)
     VALUES (?, ?, ?, ?, ?)`
  );
  insertRating.run(completedReq.lastInsertRowid, seniorIds[1], assistantIds[2], 5, 'Very caring and punctual. Helped a lot at the hospital.');
  
  // Extra rating for first assistant
  const extraReq = db.prepare('SELECT id FROM requests WHERE status = ? AND assistant_id = ? LIMIT 1')
    .get('Paid', assistantIds[0]);
  if (extraReq) {
    insertRating.run(extraReq.id, seniorIds[0], assistantIds[0], 4, 'Good companion for the walk. Felt safe.');
  }

  console.log('Database seeded successfully with demo data.');
  console.log('\n=== DEMO CREDENTIALS ===');
  console.log('Senior Citizens:');
  console.log('  Email: senior1@demo.com  | Password: Senior@123  (Kamala Devi)');
  console.log('  Email: senior2@demo.com  | Password: Senior@123  (Ramesh Iyer)');
  console.log('Personal Assistants:');
  console.log('  Email: assistant1@demo.com | Password: Assist@123  (Priya Sharma)');
  console.log('  Email: assistant2@demo.com | Password: Assist@123  (Arjun Kumar)');
  console.log('  Email: assistant3@demo.com | Password: Assist@123  (Lakshmi Nair)');
  console.log('========================\n');
}

seed();
