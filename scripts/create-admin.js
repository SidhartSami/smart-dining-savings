import { randomUUID } from 'node:crypto';
import { rows } from '../src/db.js';
import { hashPassword, validEmail, validPassword } from '../src/passwords.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;

if (!validEmail(email) || !validPassword(password)) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 10 characters).');
  process.exitCode = 1;
} else {
  const [admin] = await rows(
    `INSERT INTO accounts (id,name,email,password_hash,role) VALUES ($1,'Administrator',$2,$3,'admin')
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [randomUUID(), email, await hashPassword(password)],
  );
  if (admin) console.log('Administrator created.');
  else {
    console.error('An account already exists for this email.');
    process.exitCode = 1;
  }
}
