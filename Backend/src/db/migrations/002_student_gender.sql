ALTER TABLE users
  ADD COLUMN gender ENUM('female', 'male', 'other', 'prefer_not_to_say') NULL AFTER phone;
