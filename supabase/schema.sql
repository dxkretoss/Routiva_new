-- ==============================================================================
-- ROUTIVA CONSOLIDATED SUPABASE DATABASE SCHEMA
-- Single-source-of-truth user identity, auth, OTP, role & profile in `profiles`
-- ==============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES (Unified User Auth, OTP, Role, Session Token & Commuter Profile)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'seeker' CHECK (role IN ('rider', 'seeker', 'both', 'admin', 'super_admin')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('active', 'suspended', 'pending')),
    is_email_verified BOOLEAN DEFAULT FALSE,

    -- Inline Email OTP verification fields (replaces separate email_otps table)
    otp_code VARCHAR(6),
    otp_expires_at TIMESTAMPTZ,
    otp_verified BOOLEAN DEFAULT FALSE,

    -- Opaque Random Bearer Token Auth (saved in localStorage on login)
    auth_token TEXT UNIQUE,
    token_expires_at TIMESTAMPTZ,

    -- Commuter Profile details
    full_name TEXT NOT NULL DEFAULT '',
    age INTEGER,
    gender TEXT CHECK (gender IN ('male', 'female', 'other', 'prefer_not_to_say')),
    occupation_type TEXT,
    profession TEXT,
    company_name TEXT,
    work_email TEXT,
    bio TEXT,
    city TEXT DEFAULT 'Ahmedabad',
    area TEXT,
    home_locality TEXT,
    work_locality TEXT,
    landmark TEXT,
    avatar_url TEXT,
    phone_verified BOOLEAN DEFAULT FALSE,
    identity_verified BOOLEAN DEFAULT FALSE,
    is_corporate_verified BOOLEAN DEFAULT FALSE,
    is_verified BOOLEAN DEFAULT FALSE,
    onboarding_complete BOOLEAN DEFAULT FALSE,
    rating NUMERIC(3, 2) DEFAULT 5.00,
    trips_completed INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- IDEMPOTENT MIGRATION FROM LEGACY MULTI-TABLE AUTH (app_users/user_roles/email_otps)
-- Safely migrates existing rows into `profiles` and removes redundant tables.
-- ==============================================================================
DO $$
DECLARE
    fk_rec RECORD;
BEGIN
    -- Ensure all new columns exist if `profiles` already existed from legacy schema
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS password_hash TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'seeker';
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN DEFAULT FALSE;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS otp_code VARCHAR(6);
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMPTZ;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN DEFAULT FALSE;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS auth_token TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS token_expires_at TIMESTAMPTZ;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS company_name TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS work_email TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS home_locality TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS work_locality TEXT;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_corporate_verified BOOLEAN DEFAULT FALSE;
    ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT FALSE;

    -- Drop old FK from profiles.id -> app_users(id) if present
    IF EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'profiles' AND constraint_name = 'profiles_id_fkey'
    ) THEN
        ALTER TABLE public.profiles DROP CONSTRAINT profiles_id_fkey;
    END IF;

    ALTER TABLE public.profiles ALTER COLUMN id SET DEFAULT uuid_generate_v4();

    -- Migrate data from legacy `app_users` and `user_roles` if they exist
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'app_users'
    ) THEN
        INSERT INTO public.profiles (
            id, email, phone, password_hash, is_email_verified, status, full_name, created_at, updated_at
        )
        SELECT
            u.id,
            u.email,
            COALESCE(u.phone, ''),
            u.password_hash,
            COALESCE(u.is_email_verified, FALSE),
            COALESCE(u.status, 'active'),
            COALESCE(NULLIF(split_part(u.email, '@', 1), ''), 'Routiva Commuter'),
            COALESCE(u.created_at, NOW()),
            COALESCE(u.updated_at, NOW())
        FROM public.app_users u
        ON CONFLICT (id) DO UPDATE SET
            email = COALESCE(public.profiles.email, EXCLUDED.email),
            phone = COALESCE(NULLIF(public.profiles.phone, ''), EXCLUDED.phone),
            password_hash = COALESCE(public.profiles.password_hash, EXCLUDED.password_hash),
            is_email_verified = COALESCE(public.profiles.is_email_verified, EXCLUDED.is_email_verified),
            status = COALESCE(public.profiles.status, EXCLUDED.status);

        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = 'user_roles'
        ) THEN
            UPDATE public.profiles p
            SET role = r.role
            FROM public.user_roles r
            WHERE p.id = r.user_id;
        END IF;

        -- Drop any foreign key constraints across public schema referencing app_users
        FOR fk_rec IN
            SELECT tc.table_name, tc.constraint_name
            FROM information_schema.table_constraints tc
            JOIN information_schema.constraint_column_usage ccu
              ON tc.constraint_name = ccu.constraint_name
             AND tc.table_schema = ccu.table_schema
            WHERE tc.constraint_type = 'FOREIGN KEY'
              AND tc.table_schema = 'public'
              AND ccu.table_name = 'app_users'
        LOOP
            EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', fk_rec.table_name, fk_rec.constraint_name);
        END LOOP;
    END IF;

    -- Ensure constraints/indexes on migrated profiles columns
    ALTER TABLE public.profiles ALTER COLUMN full_name SET DEFAULT '';
    UPDATE public.profiles SET password_hash = '' WHERE password_hash IS NULL;
    ALTER TABLE public.profiles ALTER COLUMN password_hash SET NOT NULL;
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'profiles' AND indexname = 'idx_profiles_email_unique'
    ) THEN
        CREATE UNIQUE INDEX idx_profiles_email_unique ON public.profiles (email);
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'profiles' AND indexname = 'idx_profiles_auth_token_unique'
    ) THEN
        CREATE UNIQUE INDEX idx_profiles_auth_token_unique ON public.profiles (auth_token) WHERE auth_token IS NOT NULL;
    END IF;
END $$;

-- Drop redundant auth/OTP/role tables
DROP TABLE IF EXISTS public.email_otps CASCADE;
DROP TABLE IF EXISTS public.user_roles CASCADE;
DROP TABLE IF EXISTS public.app_users CASCADE;

-- 2. VEHICLES (Rider only)
CREATE TABLE IF NOT EXISTS public.vehicles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('car', 'bike', 'scooter', 'ev_car', 'ev_scooter')),
    brand TEXT NOT NULL,
    model TEXT NOT NULL,
    colour TEXT NOT NULL,
    registration_number TEXT NOT NULL,
    available_seats INTEGER NOT NULL DEFAULT 1 CHECK (available_seats >= 1),
    has_ac BOOLEAN DEFAULT TRUE,
    smoking_allowed BOOLEAN DEFAULT FALSE,
    fuel_type TEXT DEFAULT 'petrol',
    vehicle_year INTEGER,
    driving_license_number TEXT,
    has_valid_insurance BOOLEAN DEFAULT FALSE,
    helmet_available BOOLEAN DEFAULT FALSE,
    safety_declaration BOOLEAN DEFAULT FALSE,
    rc_verified BOOLEAN DEFAULT FALSE,
    vehicle_image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS has_ac BOOLEAN DEFAULT TRUE;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS smoking_allowed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS fuel_type TEXT DEFAULT 'petrol';
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS vehicle_year INTEGER;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS driving_license_number TEXT;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS has_valid_insurance BOOLEAN DEFAULT FALSE;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS helmet_available BOOLEAN DEFAULT FALSE;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS safety_declaration BOOLEAN DEFAULT FALSE;
ALTER TABLE public.vehicles ADD COLUMN IF NOT EXISTS rc_verified BOOLEAN DEFAULT FALSE;
CREATE UNIQUE INDEX IF NOT EXISTS idx_vehicles_user_id ON public.vehicles (user_id);

-- 3. COMMUTES (Daily Recurring Commutes)
CREATE TABLE IF NOT EXISTS public.commutes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    commute_type TEXT NOT NULL CHECK (commute_type IN ('rider', 'seeker')),
    start_location TEXT NOT NULL,
    start_city TEXT DEFAULT 'Ahmedabad',
    start_lat NUMERIC(10, 7) NOT NULL,
    start_lng NUMERIC(10, 7) NOT NULL,
    destination_location TEXT NOT NULL,
    destination_city TEXT DEFAULT 'Ahmedabad',
    destination_lat NUMERIC(10, 7) NOT NULL,
    destination_lng NUMERIC(10, 7) NOT NULL,
    days TEXT[] NOT NULL DEFAULT ARRAY['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    departure_time TIME NOT NULL,
    flexibility_minutes INTEGER DEFAULT 15,
    return_time TIME,
    verified_only BOOLEAN DEFAULT FALSE,
    gender_preference TEXT DEFAULT 'any' CHECK (gender_preference IN ('any', 'same_gender', 'female_only')),
    occupation_preference TEXT DEFAULT 'any',
    max_pickup_km NUMERIC(4, 2) DEFAULT 2.50,
    max_drop_km NUMERIC(4, 2) DEFAULT 2.50,
    contribution_type TEXT DEFAULT 'petrol_split' CHECK (contribution_type IN ('free', 'petrol_split', 'fixed_daily')),
    contribution_amount NUMERIC(8, 2) DEFAULT 50.00,
    available_seats INTEGER DEFAULT 1,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. ROUTE POINTS (The Full Route Sequence)
CREATE TABLE IF NOT EXISTS public.route_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    commute_id UUID NOT NULL REFERENCES public.commutes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    sequence_order INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_route_points_commute ON public.route_points (commute_id, sequence_order);

-- 5. PREFERRED ROUTE POINTS (Preferred Pickup & Drop Points near route)
CREATE TABLE IF NOT EXISTS public.preferred_route_points (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    commute_id UUID NOT NULL REFERENCES public.commutes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    address TEXT,
    latitude NUMERIC(10, 7) NOT NULL,
    longitude NUMERIC(10, 7) NOT NULL,
    point_type TEXT NOT NULL CHECK (point_type IN ('pickup', 'drop')),
    sequence_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. CONNECTION REQUESTS
CREATE TABLE IF NOT EXISTS public.connection_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    from_user UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    to_user UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    from_commute_id UUID NOT NULL REFERENCES public.commutes(id) ON DELETE CASCADE,
    to_commute_id UUID NOT NULL REFERENCES public.commutes(id) ON DELETE CASCADE,
    pickup_point TEXT,
    drop_point TEXT,
    message TEXT,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
    responded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_request
ON public.connection_requests (from_user, to_user, from_commute_id, to_commute_id)
WHERE status = 'pending';

-- 7. CONVERSATIONS & CHAT
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    connection_request_id UUID REFERENCES public.connection_requests(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.conversation_members (
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON public.messages (conversation_id, created_at ASC);

-- 8. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    metadata JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications (user_id, is_read, created_at DESC);

-- 9. CONTACT FORM SUBMISSIONS
CREATE TABLE IF NOT EXISTS public.contact_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure foreign keys on child tables point to public.profiles(id) after migration
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'vehicles' AND constraint_name = 'vehicles_user_id_fkey'
    ) THEN
        ALTER TABLE public.vehicles ADD CONSTRAINT vehicles_user_id_fkey
            FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'commutes' AND constraint_name = 'commutes_user_id_fkey'
    ) THEN
        ALTER TABLE public.commutes ADD CONSTRAINT commutes_user_id_fkey
            FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'connection_requests' AND constraint_name = 'connection_requests_from_user_fkey'
    ) THEN
        ALTER TABLE public.connection_requests ADD CONSTRAINT connection_requests_from_user_fkey
            FOREIGN KEY (from_user) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'connection_requests' AND constraint_name = 'connection_requests_to_user_fkey'
    ) THEN
        ALTER TABLE public.connection_requests ADD CONSTRAINT connection_requests_to_user_fkey
            FOREIGN KEY (to_user) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'conversation_members' AND constraint_name = 'conversation_members_user_id_fkey'
    ) THEN
        ALTER TABLE public.conversation_members ADD CONSTRAINT conversation_members_user_id_fkey
            FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'messages' AND constraint_name = 'messages_sender_id_fkey'
    ) THEN
        ALTER TABLE public.messages ADD CONSTRAINT messages_sender_id_fkey
            FOREIGN KEY (sender_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = 'notifications' AND constraint_name = 'notifications_user_id_fkey'
    ) THEN
        ALTER TABLE public.notifications ADD CONSTRAINT notifications_user_id_fkey
            FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;
END $$;

-- ROW LEVEL SECURITY (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.route_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferred_route_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connection_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
-- Note: All client mutations are routed through secure Supabase Edge Functions with Service Role Key

-- 10. STORAGE BUCKET (Avatars & Vehicle Photos)
INSERT INTO storage.buckets (id, name, public)
VALUES ('routiva-media', 'routiva-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Public read access for profile pictures and vehicle images
DROP POLICY IF EXISTS "Public Media Access" ON storage.objects;
CREATE POLICY "Public Media Access" ON storage.objects
FOR SELECT USING (bucket_id = 'routiva-media');

-- Authenticated and Service Role upload access
DROP POLICY IF EXISTS "Upload Media Access" ON storage.objects;
CREATE POLICY "Upload Media Access" ON storage.objects
FOR INSERT WITH CHECK (bucket_id = 'routiva-media');

DROP POLICY IF EXISTS "Update Media Access" ON storage.objects;
CREATE POLICY "Update Media Access" ON storage.objects
FOR UPDATE USING (bucket_id = 'routiva-media');
