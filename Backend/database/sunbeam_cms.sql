-- ============================================================
-- PROJECT  : SUNBEAM COURSE MANAGEMENT SYSTEM
-- DATABASE : sunbeam_cms
-- ENGINE   : MySQL 8.0.16+
--
-- PURPOSE:
-- Manages courses, modules, schedules and teaching logs maintained
-- by Sunbeam ADMIN and STAFF users.
--
-- ROLES:
--   ADMIN - manages courses, modules, schedules and log reviews.
--   STAFF - conducts assigned sessions and submits teaching logs.
--
-- SCOPE:
--   No student, batch, enrollment or attendance functionality.
--
-- IMPORTANT:
--   This is a fresh-install script. It does not drop existing tables
--   or data. Run it against a new/empty sunbeam_cms database.
--
-- DATABASE-LEVEL VALIDATIONS:
--   * Course and module hours must be positive.
--   * Sum of module planned hours cannot exceed course planned hours.
--   * Course dates must be valid and schedules must fall within them.
--   * Schedule end time must be later than start time.
--   * A staff member cannot have overlapping non-cancelled schedules.
--   * Schedule assignee must be an active STAFF user.
--   * Schedule creator and teaching-log reviewer must be active ADMINs.
--   * Each schedule can have at most one teaching log.
--   * Submitted/reviewed teaching logs must contain required details.
--   * Actual teaching hours are calculated automatically.
--
-- NOTE ON CONCURRENCY:
--   The schedule-overlap triggers provide a database-side check.
--   For high-concurrency use, the backend should also perform the
--   overlap check inside a transaction with suitable locking.
-- ============================================================


-- ============================================================
-- 1. CREATE AND SELECT DATABASE
-- ============================================================

CREATE DATABASE IF NOT EXISTS sunbeam_cms
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_0900_ai_ci;

USE sunbeam_cms;


-- ============================================================
-- 2. USERS
-- ============================================================
-- Stores login credentials and profile details for ADMIN and STAFF.
-- Passwords must be securely hashed by the backend before insertion.
-- Never store plain-text passwords.
-- ============================================================

CREATE TABLE users (
    user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    full_name VARCHAR(100) NOT NULL,

    email VARCHAR(100) NOT NULL UNIQUE,

    -- Store a password hash (for example, bcrypt/Argon2), not plaintext.
    password_hash VARCHAR(255) NOT NULL,

    role ENUM('ADMIN', 'STAFF') NOT NULL DEFAULT 'STAFF',

    status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',

    designation VARCHAR(100),

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT chk_user_full_name
        CHECK (CHAR_LENGTH(TRIM(full_name)) > 0)
) ENGINE = InnoDB;


-- ============================================================
-- 3. COURSES
-- ============================================================
-- One course can contain multiple modules.
-- total_planned_hours represents the planned teaching hours for the
-- complete course. The sum of module planned hours cannot exceed it.
-- ============================================================

CREATE TABLE courses (
    course_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    course_name VARCHAR(150) NOT NULL,

    description TEXT,

    start_date DATE NOT NULL,

    end_date DATE NOT NULL,

    total_planned_hours DECIMAL(7,2) NOT NULL,

    status ENUM(
        'PLANNED',
        'ONGOING',
        'COMPLETED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'PLANNED',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT chk_course_name
        CHECK (CHAR_LENGTH(TRIM(course_name)) > 0),

    CONSTRAINT chk_course_dates
        CHECK (end_date >= start_date),

    CONSTRAINT chk_course_hours
        CHECK (total_planned_hours > 0)
) ENGINE = InnoDB;


-- ============================================================
-- 4. MODULES
-- ============================================================
-- Each module belongs to exactly one course.
-- module_order determines its sequence within that course.
-- The same module_order cannot be repeated within one course.
-- ============================================================

CREATE TABLE modules (
    module_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    course_id INT UNSIGNED NOT NULL,

    module_order INT UNSIGNED NOT NULL,

    module_name VARCHAR(150) NOT NULL,

    description TEXT,

    planned_hours DECIMAL(7,2) NOT NULL,

    status ENUM(
        'PLANNED',
        'ONGOING',
        'COMPLETED',
        'INACTIVE'
    ) NOT NULL DEFAULT 'PLANNED',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_module_course
        FOREIGN KEY (course_id)
        REFERENCES courses(course_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT uq_course_module_order
        UNIQUE (course_id, module_order),

    CONSTRAINT chk_module_order
        CHECK (module_order > 0),

    CONSTRAINT chk_module_name
        CHECK (CHAR_LENGTH(TRIM(module_name)) > 0),

    CONSTRAINT chk_module_hours
        CHECK (planned_hours > 0)

    -- The UNIQUE(course_id, module_order) index also supports
    -- lookups by course_id, so a separate course_id index is not needed.
) ENGINE = InnoDB;


-- ============================================================
-- 5. SCHEDULES
-- ============================================================
-- Each schedule belongs to one module and is assigned to one STAFF user.
-- created_by identifies the ADMIN who created the schedule.
-- The course is obtained through schedules -> modules -> courses;
-- course_id is intentionally not duplicated here.
-- ============================================================

CREATE TABLE schedules (
    schedule_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    module_id INT UNSIGNED NOT NULL,

    staff_id INT UNSIGNED NOT NULL,

    created_by INT UNSIGNED NOT NULL,

    schedule_date DATE NOT NULL,

    start_time TIME NOT NULL,

    end_time TIME NOT NULL,

    session_type ENUM(
        'LECTURE',
        'PRACTICAL',
        'LAB',
        'OTHER'
    ) NOT NULL,

    topic VARCHAR(255),

    status ENUM(
        'SCHEDULED',
        'COMPLETED',
        'CANCELLED'
    ) NOT NULL DEFAULT 'SCHEDULED',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_schedule_module
        FOREIGN KEY (module_id)
        REFERENCES modules(module_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT fk_schedule_staff
        FOREIGN KEY (staff_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT fk_schedule_creator
        FOREIGN KEY (created_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT chk_schedule_time
        CHECK (end_time > start_time),

    INDEX idx_schedule_staff_date (staff_id, schedule_date),

    INDEX idx_schedule_date (schedule_date),

    INDEX idx_schedule_creator (created_by)
) ENGINE = InnoDB;


-- ============================================================
-- 6. TEACHING_LOGS
-- ============================================================
-- A schedule can have at most ONE teaching log.
-- STAFF submits the actual teaching details after conducting a session.
-- ADMIN reviews and approves or rejects the submitted log.
--
-- staff_id is not duplicated: assigned staff is obtained from schedules.
-- hours_completed is generated automatically from actual start/end times.
-- The application must not insert/update hours_completed directly.
-- ============================================================

CREATE TABLE teaching_logs (
    log_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    schedule_id INT UNSIGNED NOT NULL UNIQUE,

    topics_covered TEXT NOT NULL,

    actual_start_time TIME,

    actual_end_time TIME,

    hours_completed DECIMAL(5,2)
        GENERATED ALWAYS AS (
            ROUND(
                TIME_TO_SEC(
                    TIMEDIFF(actual_end_time, actual_start_time)
                ) / 3600,
                2
            )
        ) STORED,

    remarks TEXT,

    status ENUM(
        'DRAFT',
        'SUBMITTED',
        'APPROVED',
        'REJECTED'
    ) NOT NULL DEFAULT 'DRAFT',

    reviewed_by INT UNSIGNED,

    rejection_reason TEXT,

    submitted_at TIMESTAMP NULL DEFAULT NULL,

    reviewed_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_log_schedule
        FOREIGN KEY (schedule_id)
        REFERENCES schedules(schedule_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT fk_log_reviewer
        FOREIGN KEY (reviewed_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    -- Actual start and end times must either both be NULL or both be
    -- present, with the end time later than the start time.
    CONSTRAINT chk_actual_teaching_time
        CHECK (
            (actual_start_time IS NULL AND actual_end_time IS NULL)
            OR
            (
                actual_start_time IS NOT NULL
                AND actual_end_time IS NOT NULL
                AND actual_end_time > actual_start_time
            )
        ),

    -- Submitted and reviewed logs must have a submission timestamp,
    -- both actual times, and non-empty topics.
    CONSTRAINT chk_log_submission_details
        CHECK (
            status = 'DRAFT'
            OR (
                submitted_at IS NOT NULL
                AND actual_start_time IS NOT NULL
                AND actual_end_time IS NOT NULL
                AND CHAR_LENGTH(TRIM(topics_covered)) > 0
            )
        ),

    -- Approved/rejected logs must have an ADMIN reviewer and review time.
    CONSTRAINT chk_log_review_details
        CHECK (
            status NOT IN ('APPROVED', 'REJECTED')
            OR (
                reviewed_by IS NOT NULL
                AND reviewed_at IS NOT NULL
            )
        ),

    -- A rejected log must contain a reason.
    CONSTRAINT chk_log_rejection_reason
        CHECK (
            status <> 'REJECTED'
            OR (
                rejection_reason IS NOT NULL
                AND CHAR_LENGTH(TRIM(rejection_reason)) > 0
            )
        ),

    INDEX idx_log_status (status),

    INDEX idx_log_reviewer (reviewed_by)
) ENGINE = InnoDB;


-- ============================================================
-- 7. TRIGGERS
-- ============================================================
-- Triggers enforce business rules that ordinary foreign keys and
-- CHECK constraints cannot enforce by themselves.
-- ============================================================

DELIMITER $$


-- ------------------------------------------------------------
-- 7.1 Validate course planned hours before reducing them.
-- A course's total planned hours cannot become lower than the sum
-- of the planned hours of its existing modules.
-- ------------------------------------------------------------

CREATE TRIGGER trg_course_hours_before_update
BEFORE UPDATE ON courses
FOR EACH ROW
BEGIN
    DECLARE v_module_hours DECIMAL(10,2) DEFAULT 0;

    SELECT COALESCE(SUM(planned_hours), 0)
      INTO v_module_hours
      FROM modules
     WHERE course_id = OLD.course_id;

    IF NEW.total_planned_hours < v_module_hours THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Course planned hours cannot be less than the sum of its module planned hours';
    END IF;
END$$


-- ------------------------------------------------------------
-- 7.2 Validate module hours before inserting a module.
-- The total planned hours of all modules in a course cannot exceed
-- the course's total_planned_hours.
-- ------------------------------------------------------------

CREATE TRIGGER trg_module_hours_before_insert
BEFORE INSERT ON modules
FOR EACH ROW
BEGIN
    DECLARE v_course_hours DECIMAL(7,2);
    DECLARE v_existing_module_hours DECIMAL(10,2) DEFAULT 0;

    SELECT total_planned_hours
      INTO v_course_hours
      FROM courses
     WHERE course_id = NEW.course_id;

    SELECT COALESCE(SUM(planned_hours), 0)
      INTO v_existing_module_hours
      FROM modules
     WHERE course_id = NEW.course_id;

    IF v_existing_module_hours + NEW.planned_hours > v_course_hours THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Total module planned hours cannot exceed course planned hours';
    END IF;
END$$


-- ------------------------------------------------------------
-- 7.3 Validate module hours before updating a module.
-- Excludes the current module from the existing-hours calculation.
-- ------------------------------------------------------------

CREATE TRIGGER trg_module_hours_before_update
BEFORE UPDATE ON modules
FOR EACH ROW
BEGIN
    DECLARE v_course_hours DECIMAL(7,2);
    DECLARE v_existing_module_hours DECIMAL(10,2) DEFAULT 0;

    SELECT total_planned_hours
      INTO v_course_hours
      FROM courses
     WHERE course_id = NEW.course_id;

    SELECT COALESCE(SUM(planned_hours), 0)
      INTO v_existing_module_hours
      FROM modules
     WHERE course_id = NEW.course_id
       AND module_id <> OLD.module_id;

    IF v_existing_module_hours + NEW.planned_hours > v_course_hours THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Total module planned hours cannot exceed course planned hours';
    END IF;
END$$


-- ------------------------------------------------------------
-- 7.4 Validate a new schedule.
-- Checks:
--   * Assigned user exists, is ACTIVE and has STAFF role.
--   * Creator exists, is ACTIVE and has ADMIN role.
--   * Schedule date is within the related course dates.
--   * No overlapping non-cancelled schedule exists for that staff user.
-- ------------------------------------------------------------

CREATE TRIGGER trg_schedule_before_insert
BEFORE INSERT ON schedules
FOR EACH ROW
BEGIN
    DECLARE v_staff_role VARCHAR(10);
    DECLARE v_staff_status VARCHAR(10);
    DECLARE v_creator_role VARCHAR(10);
    DECLARE v_creator_status VARCHAR(10);
    DECLARE v_course_start DATE;
    DECLARE v_course_end DATE;
    DECLARE v_overlap_count INT DEFAULT 0;

    SELECT role, status
      INTO v_staff_role, v_staff_status
      FROM users
     WHERE user_id = NEW.staff_id;

    IF v_staff_role <> 'STAFF' OR v_staff_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Assigned user must be an ACTIVE STAFF member';
    END IF;

    SELECT role, status
      INTO v_creator_role, v_creator_status
      FROM users
     WHERE user_id = NEW.created_by;

    IF v_creator_role <> 'ADMIN' OR v_creator_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Schedule creator must be an ACTIVE ADMIN';
    END IF;

    SELECT c.start_date, c.end_date
      INTO v_course_start, v_course_end
      FROM modules m
      JOIN courses c ON c.course_id = m.course_id
     WHERE m.module_id = NEW.module_id;

    IF NEW.schedule_date < v_course_start
       OR NEW.schedule_date > v_course_end THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Schedule date must fall within the course start and end dates';
    END IF;

    IF NEW.status <> 'CANCELLED' THEN
        SELECT COUNT(*)
          INTO v_overlap_count
          FROM schedules s
         WHERE s.staff_id = NEW.staff_id
           AND s.schedule_date = NEW.schedule_date
           AND s.status <> 'CANCELLED'
           AND NEW.start_time < s.end_time
           AND NEW.end_time > s.start_time;

        IF v_overlap_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT =
                    'Staff member already has an overlapping schedule on this date';
        END IF;
    END IF;
END$$


-- ------------------------------------------------------------
-- 7.5 Validate schedule updates.
-- Repeats the insert validations and excludes the current schedule
-- from the overlap check.
-- ------------------------------------------------------------

CREATE TRIGGER trg_schedule_before_update
BEFORE UPDATE ON schedules
FOR EACH ROW
BEGIN
    DECLARE v_staff_role VARCHAR(10);
    DECLARE v_staff_status VARCHAR(10);
    DECLARE v_creator_role VARCHAR(10);
    DECLARE v_creator_status VARCHAR(10);
    DECLARE v_course_start DATE;
    DECLARE v_course_end DATE;
    DECLARE v_overlap_count INT DEFAULT 0;

    SELECT role, status
      INTO v_staff_role, v_staff_status
      FROM users
     WHERE user_id = NEW.staff_id;

    IF v_staff_role <> 'STAFF' OR v_staff_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Assigned user must be an ACTIVE STAFF member';
    END IF;

    SELECT role, status
      INTO v_creator_role, v_creator_status
      FROM users
     WHERE user_id = NEW.created_by;

    IF v_creator_role <> 'ADMIN' OR v_creator_status <> 'ACTIVE' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Schedule creator must be an ACTIVE ADMIN';
    END IF;

    SELECT c.start_date, c.end_date
      INTO v_course_start, v_course_end
      FROM modules m
      JOIN courses c ON c.course_id = m.course_id
     WHERE m.module_id = NEW.module_id;

    IF NEW.schedule_date < v_course_start
       OR NEW.schedule_date > v_course_end THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT =
                'Schedule date must fall within the course start and end dates';
    END IF;

    IF NEW.status <> 'CANCELLED' THEN
        SELECT COUNT(*)
          INTO v_overlap_count
          FROM schedules s
         WHERE s.staff_id = NEW.staff_id
           AND s.schedule_date = NEW.schedule_date
           AND s.schedule_id <> OLD.schedule_id
           AND s.status <> 'CANCELLED'
           AND NEW.start_time < s.end_time
           AND NEW.end_time > s.start_time;

        IF v_overlap_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT =
                    'Staff member already has an overlapping schedule on this date';
        END IF;
    END IF;
END$$


-- ------------------------------------------------------------
-- 7.6 Validate teaching-log reviewer.
-- If reviewed_by is provided, that user must be an ACTIVE ADMIN.
-- ------------------------------------------------------------

CREATE TRIGGER trg_teaching_log_before_insert
BEFORE INSERT ON teaching_logs
FOR EACH ROW
BEGIN
    DECLARE v_reviewer_role VARCHAR(10);
    DECLARE v_reviewer_status VARCHAR(10);

    IF NEW.reviewed_by IS NOT NULL THEN
        SELECT role, status
          INTO v_reviewer_role, v_reviewer_status
          FROM users
         WHERE user_id = NEW.reviewed_by;

        IF v_reviewer_role <> 'ADMIN'
           OR v_reviewer_status <> 'ACTIVE' THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT =
                    'Teaching log reviewer must be an ACTIVE ADMIN';
        END IF;
    END IF;
END$$


-- ------------------------------------------------------------
-- 7.7 Validate teaching-log reviewer on update as well.
-- ------------------------------------------------------------

CREATE TRIGGER trg_teaching_log_before_update
BEFORE UPDATE ON teaching_logs
FOR EACH ROW
BEGIN
    DECLARE v_reviewer_role VARCHAR(10);
    DECLARE v_reviewer_status VARCHAR(10);

    IF NEW.reviewed_by IS NOT NULL THEN
        SELECT role, status
          INTO v_reviewer_role, v_reviewer_status
          FROM users
         WHERE user_id = NEW.reviewed_by;

        IF v_reviewer_role <> 'ADMIN'
           OR v_reviewer_status <> 'ACTIVE' THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT =
                    'Teaching log reviewer must be an ACTIVE ADMIN';
        END IF;
    END IF;
END$$


-- ------------------------------------------------------------
-- 7.8 Prevent a user role/status change from invalidating existing
-- schedule assignments, schedule creators or teaching-log reviews.
-- ------------------------------------------------------------

CREATE TRIGGER trg_user_role_before_update
BEFORE UPDATE ON users
FOR EACH ROW
BEGIN
    IF NEW.role <> OLD.role OR NEW.status <> OLD.status THEN

        IF EXISTS (
            SELECT 1
              FROM schedules
             WHERE staff_id = OLD.user_id
               AND (NEW.role <> 'STAFF' OR NEW.status <> 'ACTIVE')
        ) THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT =
                    'Cannot change role/status: user has existing staff schedule assignments';
        END IF;

        IF EXISTS (
            SELECT 1
              FROM schedules
             WHERE created_by = OLD.user_id
               AND (NEW.role <> 'ADMIN' OR NEW.status <> 'ACTIVE')
        ) THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT =
                    'Cannot change role/status: user created existing schedules as ADMIN';
        END IF;

        IF EXISTS (
            SELECT 1
              FROM teaching_logs
             WHERE reviewed_by = OLD.user_id
               AND (NEW.role <> 'ADMIN' OR NEW.status <> 'ACTIVE')
        ) THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT =
                    'Cannot change role/status: user reviewed existing teaching logs as ADMIN';
        END IF;

    END IF;
END$$


DELIMITER ;


-- ============================================================
-- 8. MODIFICATIONS: DAILY MULTIPLE STAFF & WEEKLY SCHEDULING
-- ============================================================
-- Added weekly scheduling tables, multiple staff assignment
-- tables (schedule_staff, weekly_session_staff), and ALTER TABLE
-- on schedules to reference weekly plans and session templates.
-- ============================================================

CREATE TABLE weekly_schedules (
    weekly_schedule_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    module_id INT UNSIGNED NOT NULL,

    created_by INT UNSIGNED NOT NULL,

    start_date DATE NOT NULL,

    end_date DATE NOT NULL,

    status ENUM('ACTIVE', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_weekly_schedule_module
        FOREIGN KEY (module_id)
        REFERENCES modules(module_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT fk_weekly_schedule_creator
        FOREIGN KEY (created_by)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    CONSTRAINT chk_weekly_schedule_dates
        CHECK (end_date >= start_date),

    INDEX idx_weekly_schedule_module (module_id),

    INDEX idx_weekly_schedule_creator (created_by),

    INDEX idx_weekly_schedule_dates (start_date, end_date)
) ENGINE = InnoDB;


CREATE TABLE weekly_schedule_working_days (
    weekly_schedule_id INT UNSIGNED NOT NULL,

    working_day ENUM(
        'MONDAY',
        'TUESDAY',
        'WEDNESDAY',
        'THURSDAY',
        'FRIDAY',
        'SATURDAY',
        'SUNDAY'
    ) NOT NULL,

    PRIMARY KEY (weekly_schedule_id, working_day),

    CONSTRAINT fk_working_day_weekly_schedule
        FOREIGN KEY (weekly_schedule_id)
        REFERENCES weekly_schedules(weekly_schedule_id)
        ON DELETE CASCADE
        ON UPDATE RESTRICT
) ENGINE = InnoDB;


CREATE TABLE weekly_schedule_sessions (
    weekly_session_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    weekly_schedule_id INT UNSIGNED NOT NULL,

    start_time TIME NOT NULL,

    end_time TIME NOT NULL,

    session_type ENUM(
        'LECTURE',
        'PRACTICAL',
        'LAB',
        'OTHER'
    ) NOT NULL,

    topic VARCHAR(255),

    CONSTRAINT fk_weekly_session_schedule
        FOREIGN KEY (weekly_schedule_id)
        REFERENCES weekly_schedules(weekly_schedule_id)
        ON DELETE CASCADE
        ON UPDATE RESTRICT,

    CONSTRAINT chk_weekly_session_time
        CHECK (end_time > start_time),

    INDEX idx_weekly_session_schedule (weekly_schedule_id)
) ENGINE = InnoDB;


CREATE TABLE weekly_session_staff (
    weekly_session_id INT UNSIGNED NOT NULL,

    staff_id INT UNSIGNED NOT NULL,

    PRIMARY KEY (weekly_session_id, staff_id),

    CONSTRAINT fk_weekly_session_staff_session
        FOREIGN KEY (weekly_session_id)
        REFERENCES weekly_schedule_sessions(weekly_session_id)
        ON DELETE CASCADE
        ON UPDATE RESTRICT,

    CONSTRAINT fk_weekly_session_staff_user
        FOREIGN KEY (staff_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    INDEX idx_weekly_session_staff_user (staff_id)
) ENGINE = InnoDB;


ALTER TABLE schedules
    ADD COLUMN weekly_schedule_id INT UNSIGNED NULL AFTER module_id,
    ADD COLUMN weekly_session_id INT UNSIGNED NULL AFTER weekly_schedule_id,
    ADD INDEX idx_schedule_weekly_schedule (weekly_schedule_id),
    ADD INDEX idx_schedule_weekly_session (weekly_session_id),
    ADD CONSTRAINT fk_schedule_weekly_schedule
        FOREIGN KEY (weekly_schedule_id)
        REFERENCES weekly_schedules(weekly_schedule_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,
    ADD CONSTRAINT fk_schedule_weekly_session
        FOREIGN KEY (weekly_session_id)
        REFERENCES weekly_schedule_sessions(weekly_session_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT;


CREATE TABLE schedule_staff (
    schedule_id INT UNSIGNED NOT NULL,

    staff_id INT UNSIGNED NOT NULL,

    PRIMARY KEY (schedule_id, staff_id),

    CONSTRAINT fk_schedule_staff_schedule
        FOREIGN KEY (schedule_id)
        REFERENCES schedules(schedule_id)
        ON DELETE CASCADE
        ON UPDATE RESTRICT,

    CONSTRAINT fk_schedule_staff_user
        FOREIGN KEY (staff_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT,

    INDEX idx_schedule_staff_user (staff_id)
) ENGINE = InnoDB;


-- MODIFICATION: Support individual teaching logs per assigned staff member
ALTER TABLE teaching_logs
    ADD COLUMN staff_id INT UNSIGNED NOT NULL AFTER schedule_id,
    ADD UNIQUE KEY uq_teaching_log_schedule_staff (schedule_id, staff_id),
    DROP INDEX schedule_id,
    ADD INDEX idx_log_staff (staff_id),
    ADD CONSTRAINT fk_log_staff
        FOREIGN KEY (staff_id)
        REFERENCES users(user_id)
        ON DELETE RESTRICT
        ON UPDATE RESTRICT;


-- ============================================================
-- 9. VERIFY DATABASE CREATION
-- ============================================================

SHOW TABLES;

-- Inspect table structures when needed:
-- DESCRIBE users;
-- DESCRIBE courses;
-- DESCRIBE modules;
-- DESCRIBE schedules;
-- DESCRIBE teaching_logs;

-- Inspect created triggers:
-- SHOW TRIGGERS;

-- ============================================================
-- END OF SUNBEAM COURSE MANAGEMENT SYSTEM DATABASE SCRIPT
-- ============================================================
