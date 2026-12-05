export const schema = `
  CREATE TABLE IF NOT EXISTS accounts (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text UNIQUE NOT NULL,
    password_hash text NOT NULL,
    role text NOT NULL CHECK (role IN ('diner', 'merchant', 'admin'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash text PRIMARY KEY,
    account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL
  );
  CREATE TABLE IF NOT EXISTS auth_attempts (
    key text PRIMARY KEY,
    attempts integer NOT NULL,
    resets_at timestamptz NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions (expires_at);
  CREATE TABLE IF NOT EXISTS card_products (
    id text PRIMARY KEY,
    bank text NOT NULL,
    name text NOT NULL,
    active boolean NOT NULL DEFAULT true,
    UNIQUE (bank, name)
  );
  CREATE TABLE IF NOT EXISTS saved_cards (
    account_id text REFERENCES accounts(id) ON DELETE CASCADE,
    card_id text REFERENCES card_products(id),
    PRIMARY KEY (account_id, card_id)
  );
  CREATE TABLE IF NOT EXISTS preferences (
    account_id text PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    city text NOT NULL,
    cuisine text NOT NULL
  );
  CREATE TABLE IF NOT EXISTS restaurants (
    id text PRIMARY KEY,
    owner_id text REFERENCES accounts(id),
    name text NOT NULL,
    city text NOT NULL,
    area text NOT NULL,
    cuisine text NOT NULL,
    description text NOT NULL,
    price integer NOT NULL CHECK (price > 0),
    service_bps integer NOT NULL DEFAULT 0 CHECK (service_bps BETWEEN 0 AND 10000),
    tax_bps integer NOT NULL DEFAULT 0 CHECK (tax_bps BETWEEN 0 AND 10000),
    image text,
    status text NOT NULL CHECK (status IN ('pending', 'published', 'hidden')),
    demo boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE IF NOT EXISTS offers (
    id text PRIMARY KEY,
    restaurant_id text NOT NULL REFERENCES restaurants(id),
    card_id text NOT NULL REFERENCES card_products(id),
    discount_bps integer NOT NULL CHECK (discount_bps BETWEEN 1 AND 10000),
    cap integer CHECK (cap > 0),
    minimum_spend integer NOT NULL CHECK (minimum_spend >= 0),
    starts_on date NOT NULL,
    ends_on date NOT NULL CHECK (ends_on >= starts_on),
    weekdays integer[] NOT NULL,
    terms text NOT NULL,
    status text NOT NULL CHECK (status IN ('pending', 'published', 'hidden')),
    verified_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS offers_restaurant_idx ON offers (restaurant_id, status, ends_on);
  CREATE INDEX IF NOT EXISTS restaurants_owner_idx ON restaurants (owner_id);
  ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;
  ALTER TABLE offers ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;
  CREATE TABLE IF NOT EXISTS favorites (
    account_id text REFERENCES accounts(id) ON DELETE CASCADE,
    restaurant_id text REFERENCES restaurants(id),
    PRIMARY KEY (account_id, restaurant_id)
  );
  CREATE TABLE IF NOT EXISTS savings (
    id text PRIMARY KEY,
    account_id text NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    restaurant_id text NOT NULL REFERENCES restaurants(id),
    amount integer NOT NULL CHECK (amount > 0),
    dined_on date NOT NULL
  );
`;
