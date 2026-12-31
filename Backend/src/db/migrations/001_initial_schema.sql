CREATE TABLE centers (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  address VARCHAR(500) NULL,
  email VARCHAR(254) NULL,
  phone VARCHAR(40) NULL,
  website VARCHAR(255) NULL,
  description TEXT NULL,
  logo_file_key VARCHAR(512) NULL,
  seal_file_key VARCHAR(512) NULL,
  signature_file_key VARCHAR(512) NULL,
  require_full_payment_for_certificate BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_centers_slug (slug),
  KEY idx_centers_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  center_id CHAR(36) NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NULL,
  role ENUM('system_admin', 'admin', 'student') NOT NULL,
  status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  student_id VARCHAR(40) NULL,
  profile_file_key VARCHAR(512) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_student_id (student_id),
  KEY idx_users_center_role_status (center_id, role, status),
  CONSTRAINT fk_users_center FOREIGN KEY (center_id) REFERENCES centers (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_system_admin_without_center CHECK (role <> 'system_admin' OR center_id IS NULL),
  CONSTRAINT chk_center_user_has_center CHECK (role = 'system_admin' OR center_id IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash BINARY(32) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_seen_at DATETIME(3) NULL,
  UNIQUE KEY uq_sessions_token_hash (token_hash),
  KEY idx_sessions_user_expiry (user_id, expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE training_programs (
  id CHAR(36) NOT NULL PRIMARY KEY,
  center_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  description TEXT NULL,
  duration_months SMALLINT UNSIGNED NOT NULL,
  fee_etb DECIMAL(12,2) NOT NULL,
  status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  created_by CHAR(36) NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_programs_center_status (center_id, status),
  CONSTRAINT fk_programs_center FOREIGN KEY (center_id) REFERENCES centers (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_programs_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_program_duration CHECK (duration_months > 0),
  CONSTRAINT chk_program_fee CHECK (fee_etb >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE enrollments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  center_id CHAR(36) NOT NULL,
  student_id CHAR(36) NOT NULL,
  program_id CHAR(36) NOT NULL,
  batch_name VARCHAR(100) NULL,
  started_at DATETIME(3) NOT NULL,
  expected_completion_at DATETIME(3) NOT NULL,
  status ENUM('enrolled', 'in_progress', 'completed', 'paused') NOT NULL DEFAULT 'enrolled',
  completed_at DATETIME(3) NULL,
  completion_confirmed_by CHAR(36) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY idx_enrollments_center_status (center_id, status),
  KEY idx_enrollments_student (student_id, started_at),
  KEY idx_enrollments_program (program_id),
  CONSTRAINT fk_enrollments_center FOREIGN KEY (center_id) REFERENCES centers (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_enrollments_student FOREIGN KEY (student_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_enrollments_program FOREIGN KEY (program_id) REFERENCES training_programs (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_enrollments_completer FOREIGN KEY (completion_confirmed_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_enrollment_dates CHECK (expected_completion_at >= started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE fee_assignments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  enrollment_id CHAR(36) NOT NULL,
  assigned_amount_etb DECIMAL(12,2) NOT NULL,
  discount_amount_etb DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount_reason VARCHAR(500) NULL,
  created_by CHAR(36) NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_fee_assignments_enrollment (enrollment_id, created_at),
  CONSTRAINT fk_fee_assignments_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_fee_assignments_creator FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_fee_assignment_amount CHECK (assigned_amount_etb >= 0 AND discount_amount_etb >= 0 AND discount_amount_etb <= assigned_amount_etb)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  enrollment_id CHAR(36) NOT NULL,
  amount_etb DECIMAL(12,2) NOT NULL,
  method ENUM('cash', 'bank_transfer') NOT NULL,
  reference VARCHAR(120) NULL,
  status ENUM('confirmed', 'reversed') NOT NULL DEFAULT 'confirmed',
  recorded_by CHAR(36) NOT NULL,
  paid_at DATETIME(3) NOT NULL,
  reversed_at DATETIME(3) NULL,
  reversed_by CHAR(36) NULL,
  reversal_reason VARCHAR(500) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_payments_enrollment_paid (enrollment_id, paid_at),
  KEY idx_payments_actor_paid (recorded_by, paid_at),
  CONSTRAINT fk_payments_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_payments_recorder FOREIGN KEY (recorded_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_payments_reverser FOREIGN KEY (reversed_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_payment_amount CHECK (amount_etb > 0),
  CONSTRAINT chk_payment_reversal CHECK ((status = 'confirmed' AND reversed_at IS NULL AND reversed_by IS NULL) OR (status = 'reversed' AND reversed_at IS NOT NULL AND reversed_by IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE certificates (
  id CHAR(36) NOT NULL PRIMARY KEY,
  certificate_number VARCHAR(80) NOT NULL,
  enrollment_id CHAR(36) NOT NULL,
  status ENUM('pending', 'issued', 'revoked') NOT NULL DEFAULT 'pending',
  issued_at DATETIME(3) NULL,
  issued_by CHAR(36) NULL,
  revoked_at DATETIME(3) NULL,
  revoked_by CHAR(36) NULL,
  revocation_reason VARCHAR(500) NULL,
  reissued_from_id CHAR(36) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_certificates_number (certificate_number),
  KEY idx_certificates_enrollment_status (enrollment_id, status),
  CONSTRAINT fk_certificates_enrollment FOREIGN KEY (enrollment_id) REFERENCES enrollments (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_certificates_issuer FOREIGN KEY (issued_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_certificates_revoker FOREIGN KEY (revoked_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_certificates_reissue FOREIGN KEY (reissued_from_id) REFERENCES certificates (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE system_settings (
  setting_key VARCHAR(120) NOT NULL PRIMARY KEY,
  setting_value JSON NOT NULL,
  updated_by CHAR(36) NULL,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_system_settings_updater FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_events (
  id CHAR(36) NOT NULL PRIMARY KEY,
  center_id CHAR(36) NULL,
  actor_user_id CHAR(36) NULL,
  action VARCHAR(160) NOT NULL,
  target_type VARCHAR(100) NOT NULL,
  target_id VARCHAR(100) NULL,
  metadata JSON NULL,
  occurred_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_audit_center_time (center_id, occurred_at),
  KEY idx_audit_actor_time (actor_user_id, occurred_at),
  CONSTRAINT fk_audit_center FOREIGN KEY (center_id) REFERENCES centers (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE registration_inquiries (
  id CHAR(36) NOT NULL PRIMARY KEY,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  email VARCHAR(254) NOT NULL,
  gender VARCHAR(40) NOT NULL,
  age TINYINT UNSIGNED NOT NULL,
  city VARCHAR(120) NOT NULL,
  course VARCHAR(160) NOT NULL,
  level VARCHAR(40) NOT NULL,
  schedule VARCHAR(60) NOT NULL,
  message VARCHAR(1000) NULL,
  source VARCHAR(120) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_registration_email_time (email, created_at),
  KEY idx_registration_created (created_at),
  CONSTRAINT chk_registration_age CHECK (age BETWEEN 10 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE notification_outbox (
  id CHAR(36) NOT NULL PRIMARY KEY,
  inquiry_id CHAR(36) NOT NULL,
  channel ENUM('telegram') NOT NULL,
  status ENUM('pending', 'processing', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_error_code VARCHAR(100) NULL,
  sent_at DATETIME(3) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_outbox_delivery (status, available_at),
  CONSTRAINT fk_outbox_inquiry FOREIGN KEY (inquiry_id) REFERENCES registration_inquiries (id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE verification_events (
  id CHAR(36) NOT NULL PRIMARY KEY,
  certificate_id CHAR(36) NULL,
  certificate_number VARCHAR(80) NOT NULL,
  result ENUM('issued', 'pending', 'revoked', 'not_found') NOT NULL,
  accessed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_verification_number_time (certificate_number, accessed_at),
  KEY idx_verification_time (accessed_at),
  CONSTRAINT fk_verification_certificate FOREIGN KEY (certificate_id) REFERENCES certificates (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

