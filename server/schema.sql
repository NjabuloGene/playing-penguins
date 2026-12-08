CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. USERS (Admin / Principal, Teachers, Parents)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    phone VARCHAR(20) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'teacher', 'parent')),
    assigned_grade VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. ONLINE ADMISSIONS / SIGNUP APPLICATIONS
CREATE TABLE admissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    learner_first_name VARCHAR(80) NOT NULL,
    learner_last_name VARCHAR(80) NOT NULL,
    date_of_birth DATE NOT NULL,
    applying_grade VARCHAR(20) NOT NULL CHECK (applying_grade IN (
        'Grade RR', 'Grade R', 'Grade 1', 'Grade 2', 'Grade 3',
        'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7'
    )),
    requires_aftercare BOOLEAN DEFAULT FALSE,
    parent_full_name VARCHAR(120) NOT NULL,
    parent_id_number VARCHAR(20) NOT NULL,
    parent_phone VARCHAR(20) NOT NULL,
    parent_email VARCHAR(150),
    residential_address TEXT NOT NULL,
    medical_notes TEXT,
    popia_consent BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined')),
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. LEARNERS
CREATE TABLE learners (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_number VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    grade VARCHAR(20) NOT NULL,
    aftercare_enrolled BOOLEAN DEFAULT FALSE,
    parent_id UUID REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. HOMEWORK & CLASS RESOURCES (LMS)
CREATE TABLE homework (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    grade VARCHAR(20) NOT NULL,
    subject VARCHAR(60) NOT NULL,
    title VARCHAR(150) NOT NULL,
    instructions TEXT NOT NULL,
    due_date DATE NOT NULL,
    attachment_url TEXT,
    teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. HOMEWORK SUBMISSIONS
CREATE TABLE homework_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    homework_id UUID REFERENCES homework(id) ON DELETE CASCADE,
    learner_id UUID REFERENCES learners(id) ON DELETE CASCADE,
    parent_notes TEXT,
    submission_file_url TEXT,
    teacher_feedback TEXT,
    status VARCHAR(20) DEFAULT 'submitted' CHECK (status IN ('submitted', 'reviewed')),
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. PARENT - TEACHER DIRECT MESSAGES
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sender_id UUID REFERENCES users(id) ON DELETE CASCADE,
    receiver_id UUID REFERENCES users(id) ON DELETE CASCADE,
    learner_id UUID REFERENCES learners(id) ON DELETE SET NULL,
    subject VARCHAR(120),
    body TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. SCHOOL FEES & PROOF OF PAYMENT (POP)
CREATE TABLE fee_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    learner_id UUID REFERENCES learners(id) ON DELETE CASCADE,
    billing_month VARCHAR(30) NOT NULL,
    amount_due NUMERIC(10, 2) NOT NULL,
    amount_paid NUMERIC(10, 2) DEFAULT 0.00,
    pop_file_url TEXT,
    payment_reference VARCHAR(60),
    status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'pending_verification', 'paid')),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 8. SCHOOL AI KNOWLEDGE BASE
CREATE TABLE school_faq (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category VARCHAR(50) NOT NULL,
    keywords TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL
);