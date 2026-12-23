-- Up Migration
-- The schema the thesis app was running on, in an order that works.
-- Kept faithful on purpose, including its missing UNIQUE: later migrations fix it.
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE fields (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    location VARCHAR(255),
    price_per_hour DECIMAL(10,2) NOT NULL,
    image_path TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE time_slots (
    id SERIAL PRIMARY KEY,
    slot_name VARCHAR(50) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL
);

CREATE TABLE reservations (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    field_id INT REFERENCES fields(id) ON DELETE CASCADE,
    reservation_date DATE NOT NULL,
    time_slot_id INT REFERENCES time_slots(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    guest_name VARCHAR(100),
    guest_phone VARCHAR(20),
    created_by INT REFERENCES users(id)
);

CREATE TABLE reset_password (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code VARCHAR(64) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO time_slots (slot_name, start_time, end_time) VALUES
    ('10:00 AM - 11:30 AM', '10:00', '11:30'),
    ('11:30 AM - 1:00 PM',  '11:30', '13:00'),
    ('1:00 PM - 2:30 PM',   '13:00', '14:30'),
    ('2:30 PM - 4:00 PM',   '14:30', '16:00'),
    ('4:00 PM - 5:30 PM',   '16:00', '17:30'),
    ('5:30 PM - 7:00 PM',   '17:30', '19:00'),
    ('7:00 PM - 8:30 PM',   '19:00', '20:30'),
    ('8:30 PM - 10:00 PM',  '20:30', '22:00');

-- Down Migration
DROP TABLE reset_password, reservations, time_slots, fields, users;
