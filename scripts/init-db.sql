-- Create additional databases if needed
CREATE DATABASE mini_ec_shadow;

-- Set timezone
SET timezone = 'Asia/Tokyo';

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";