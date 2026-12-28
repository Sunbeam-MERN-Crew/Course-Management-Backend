-- =====================================================
-- INSERT TEST USERS
-- =====================================================

INSERT INTO users
(user_id, full_name, email, password_hash, role, status, designation)
VALUES
(1, 'Rahul Sharma',
 'rahul.updated@sunbeam.com',
 'TEMP_TEST_HASH_1', 'ADMIN', 'ACTIVE',
 'Senior Administrator'),

(2, 'Priya Patil',
 'priya.updated@sunbeam.com',
 'TEMP_TEST_HASH_2', 'ADMIN', 'ACTIVE',
 'Senior Administrator'),

(3, 'Amit Verma',
 'staff@sunbeam.com',
 'TEMP_TEST_HASH_3', 'STAFF', 'ACTIVE',
 'Software Trainer'),

(4, 'Neha Kulkarni',
 'neha.staff@sunbeam.com',
 'TEMP_TEST_HASH_4', 'STAFF', 'ACTIVE',
 'Technical Trainer'),

(5, 'Rahul Varma',
 'rahul@sunbeam.com',
 'TEMP_TEST_HASH_5', 'ADMIN', 'ACTIVE',
 'System Administrator');

 -- =====================================================
-- INSERT SAMPLE COURSES
-- =====================================================

INSERT INTO courses
(
    course_name,
    description,
    start_date,
    end_date,
    total_planned_hours,
    status
)
VALUES

(
    'MERN Stack Development',
    'Full stack web development using MongoDB, Express.js, React.js and Node.js.',
    '2026-12-14',
    '2027-01-15',
    120,
    'ONGOING'
),

(
    'Java Full Stack Development',
    'Core Java, Advanced Java, Spring Boot, REST APIs and database integration.',
    '2027-01-05',
    '2027-02-15',
    150,
    'PLANNED'
),

(
    'Python Programming',
    'Python fundamentals, OOP, file handling, libraries and practical programming.',
    '2026-11-01',
    '2026-12-15',
    100,
    'COMPLETED'
),

(
    'Data Science and Machine Learning',
    'Data preprocessing, exploratory data analysis, machine learning algorithms and model evaluation.',
    '2027-02-01',
    '2027-03-30',
    180,
    'PLANNED'
),

(
    'Artificial Intelligence Fundamentals',
    'Introduction to artificial intelligence, search algorithms, neural networks and deep learning.',
    '2026-12-20',
    '2027-02-20',
    160,
    'ONGOING'
),

(
    'Database Management System',
    'Relational databases, SQL queries, normalization, transactions and database design.',
    '2026-10-01',
    '2026-11-15',
    80,
    'COMPLETED'
),

(
    'Web Development with React',
    'Frontend development using React, hooks, routing, state management and API integration.',
    '2027-03-01',
    '2027-04-15',
    90,
    'PLANNED'
),

(
    'C Programming Fundamentals',
    'Introduction to C programming, pointers, arrays, structures and memory management.',
    '2027-01-10',
    '2027-02-10',
    75,
    'CANCELLED'
);

USE sunbeam_cms;

-- ============================================================
-- DUMMY DATA: MODULES
-- ============================================================

INSERT INTO modules
(
    module_id,
    course_id,
    module_order,
    module_name,
    description,
    planned_hours,
    status
)
VALUES

-- Course 1: MERN Stack Development
(1, 1, 1, 'HTML, CSS and JavaScript',
 'Frontend development fundamentals, DOM manipulation and ES6 features.',
 40, 'COMPLETED'),

(2, 1, 2, 'Node.js and Express.js',
 'Backend development, REST APIs, middleware and server-side programming.',
 35, 'ONGOING'),

-- Course 2: Java Full Stack Development
(3, 2, 1, 'Core Java and OOP',
 'Java fundamentals, classes, objects, inheritance, polymorphism and exception handling.',
 50, 'PLANNED'),

(4, 2, 2, 'Spring Boot and REST APIs',
 'Spring Boot architecture, dependency injection and REST API development.',
 45, 'PLANNED'),

-- Course 3: Python Programming
(5, 3, 1, 'Python Fundamentals',
 'Variables, operators, conditional statements, loops and functions.',
 30, 'COMPLETED'),

(6, 3, 2, 'Python OOP and Libraries',
 'Classes, objects, inheritance and commonly used Python libraries.',
 30, 'COMPLETED'),

-- Course 4: Data Science and Machine Learning
(7, 4, 1, 'Data Analysis and Visualization',
 'Data cleaning, preprocessing, Pandas, NumPy and data visualization.',
 60, 'PLANNED'),

(8, 4, 2, 'Machine Learning Algorithms',
 'Supervised learning, unsupervised learning and model evaluation.',
 50, 'PLANNED'),

-- Course 5: Artificial Intelligence Fundamentals
(9, 5, 1, 'Introduction to Artificial Intelligence',
 'AI concepts, intelligent agents and problem-solving techniques.',
 45, 'ONGOING'),

(10, 5, 2, 'Neural Networks and Deep Learning',
 'Neural networks, activation functions and deep learning fundamentals.',
 40, 'PLANNED'),

-- Course 6: Database Management System
(11, 6, 1, 'Relational Database Fundamentals',
 'Database concepts, ER diagrams, keys and relational models.',
 25, 'COMPLETED'),

(12, 6, 2, 'SQL and Database Normalization',
 'SQL queries, joins, constraints, normalization and transactions.',
 20, 'COMPLETED'),

-- Course 7: Web Development with React
(13, 7, 1, 'React Fundamentals',
 'Components, JSX, props, state and React hooks.',
 30, 'PLANNED'),

(14, 7, 2, 'React Routing and API Integration',
 'React Router, API calls and frontend-backend integration.',
 25, 'PLANNED'),

-- Course 8: C Programming Fundamentals
(15, 8, 1, 'C Programming Basics',
 'Data types, operators, loops, conditional statements and functions.',
 20, 'INACTIVE'),

(16, 8, 2, 'Pointers and Memory Management',
 'Pointers, arrays, structures and dynamic memory allocation.',
 20, 'INACTIVE');


 -- ============================================================
-- DUMMY DATA: SCHEDULES
-- ============================================================

INSERT INTO schedules
(
    schedule_id,
    module_id,
    staff_id,
    created_by,
    schedule_date,
    start_time,
    end_time,
    session_type,
    topic,
    status
)
VALUES

-- MERN Stack Development (Course 1)

(1, 1, 3, 1,
 '2026-12-15', '09:00:00', '11:00:00',
 'LECTURE', 'Introduction to HTML and CSS',
 'COMPLETED'),

(2, 1, 4, 2,
 '2026-12-16', '10:00:00', '12:00:00',
 'PRACTICAL', 'Building Responsive Web Pages',
 'COMPLETED'),

(3, 2, 3, 1,
 '2026-12-29', '09:00:00', '12:00:00',
 'LECTURE', 'Introduction to Node.js',
 'SCHEDULED'),

-- Python Programming (Course 3)

(4, 5, 4, 1,
 '2026-11-05', '09:00:00', '11:00:00',
 'LECTURE', 'Python Variables and Data Types',
 'COMPLETED'),

(5, 6, 3, 2,
 '2026-11-10', '13:00:00', '16:00:00',
 'LAB', 'Python Object Oriented Programming',
 'COMPLETED'),

-- Artificial Intelligence (Course 5)

(6, 9, 3, 5,
 '2026-12-22', '10:00:00', '12:00:00',
 'LECTURE', 'Introduction to Artificial Intelligence',
 'COMPLETED'),

(7, 9, 4, 1,
 '2026-12-23', '09:00:00', '12:00:00',
 'PRACTICAL', 'Intelligent Agents Practical',
 'COMPLETED'),

(8, 10, 3, 2,
 '2027-01-05', '10:00:00', '13:00:00',
 'LAB', 'Building a Basic Neural Network',
 'SCHEDULED'),

-- Java Full Stack Development (Course 2)

(9, 3, 4, 5,
 '2027-01-06', '09:00:00', '12:00:00',
 'LECTURE', 'Java Classes and Objects',
 'SCHEDULED'),

-- Data Science (Course 4)

(10, 7, 3, 1,
 '2027-02-03', '09:00:00', '12:00:00',
 'PRACTICAL', 'Data Analysis using Pandas',
 'SCHEDULED'),

-- React Development (Course 7)

(11, 13, 4, 2,
 '2027-03-05', '13:00:00', '16:00:00',
 'LAB', 'React Components and Props',
 'SCHEDULED'),

-- Cancelled C Programming Course (Course 8)

(12, 15, 3, 5,
 '2027-01-15', '09:00:00', '11:00:00',
 'LECTURE', 'Introduction to C Programming',
 'CANCELLED');


 -- ============================================================
-- DUMMY DATA: TEACHING_LOGS
-- ============================================================

INSERT INTO teaching_logs
(
    log_id,
    schedule_id,
    topics_covered,
    actual_start_time,
    actual_end_time,
    remarks,
    status,
    reviewed_by,
    rejection_reason,
    submitted_at,
    reviewed_at
)
VALUES

-- 1. APPROVED TEACHING LOG
-- Schedule 1: HTML and CSS

(
    1,
    1,
    'Introduction to HTML elements, document structure, headings, paragraphs, links, images and CSS styling.',
    '09:05:00',
    '11:00:00',
    'Students understood the basic HTML structure and CSS styling concepts.',
    'APPROVED',
    1,
    NULL,
    '2026-12-15 11:15:00',
    '2026-12-15 12:00:00'
),

-- 2. SUBMITTED TEACHING LOG
-- Schedule 2: Responsive Web Pages

(
    2,
    2,
    'Covered CSS Flexbox, Grid layout, media queries and responsive web page design.',
    '10:00:00',
    '11:50:00',
    'Practical session completed successfully. Submitted for admin review.',
    'SUBMITTED',
    NULL,
    NULL,
    '2026-12-16 12:00:00',
    NULL
),

-- 3. APPROVED TEACHING LOG
-- Schedule 4: Python Fundamentals

(
    3,
    4,
    'Covered Python variables, data types, operators, conditional statements and loops.',
    '09:10:00',
    '11:00:00',
    'Good student participation and practical problem solving.',
    'APPROVED',
    2,
    NULL,
    '2026-11-05 11:15:00',
    '2026-11-05 14:00:00'
),

-- 4. REJECTED TEACHING LOG
-- Schedule 5: Python OOP

(
    4,
    5,
    'Covered classes, objects, constructors, inheritance and polymorphism in Python.',
    '13:00:00',
    '15:30:00',
    'Completed the practical session.',
    'REJECTED',
    1,
    'Topics covered are not sufficiently detailed. Please provide a proper explanation of the practical exercises conducted.',
    '2026-11-10 16:00:00',
    '2026-11-11 09:30:00'
),

-- 5. APPROVED TEACHING LOG
-- Schedule 6: Introduction to AI

(
    5,
    6,
    'Introduction to Artificial Intelligence, history of AI, applications, intelligent agents and problem-solving approaches.',
    '10:00:00',
    '12:00:00',
    'The session covered all planned introductory concepts.',
    'APPROVED',
    5,
    NULL,
    '2026-12-22 12:15:00',
    '2026-12-22 13:00:00'
),

-- 6. DRAFT TEACHING LOG
-- Schedule 7: Intelligent Agents

(
    6,
    7,
    'Initial notes about intelligent agents and their environment.',
    NULL,
    NULL,
    'Draft prepared. Actual session details are yet to be entered.',
    'DRAFT',
    NULL,
    NULL,
    NULL,
    NULL
),

-- 7. DRAFT TEACHING LOG
-- Schedule 12: Cancelled C Programming session

(
    7,
    12,
    'Initial draft for the introduction to C programming session.',
    NULL,
    NULL,
    'Session was cancelled. This draft is retained for testing.',
    'DRAFT',
    NULL,
    NULL,
    NULL,
    NULL
);
