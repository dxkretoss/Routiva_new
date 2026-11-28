-- ==============================================================================
-- Routiva Super Administrator Database Seeder
-- Email:    admin@routiva.com
-- Password: wqlRtq5sTEOdD7wd (bcrypt hashed via pgcrypto gen_salt('bf'))
-- ==============================================================================

INSERT INTO public.profiles (
    id,
    email,
    phone,
    password_hash,
    role,
    status,
    is_email_verified,
    otp_verified,
    full_name,
    profession,
    city,
    is_verified,
    onboarding_complete,
    created_at,
    updated_at
)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'admin@routiva.com',
    '+919876543210',
    crypt('wqlRtq5sTEOdD7wd', gen_salt('bf', 10)),
    'super_admin',
    'active',
    true,
    true,
    'Super Administrator',
    'Platform Operations & Governance',
    'Ahmedabad',
    true,
    true,
    NOW(),
    NOW()
)
ON CONFLICT (email) DO UPDATE SET
    role = 'super_admin',
    password_hash = crypt('wqlRtq5sTEOdD7wd', gen_salt('bf', 10)),
    is_email_verified = true,
    otp_verified = true,
    is_verified = true,
    status = 'active',
    full_name = 'Super Administrator',
    updated_at = NOW();
