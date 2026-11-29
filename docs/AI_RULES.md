# AI Coding Rules & Development Standards

> **Purpose:** These rules define the mandatory development standards for AI coding assistants working on this project. Follow them for all new features, components, pages, APIs, database changes, and refactoring unless the project owner explicitly instructs otherwise.

---

## 1. General Development Rules

1. Before making changes, inspect the existing project structure, dependencies, coding conventions, and current implementation.
2. Reuse existing components, utilities, hooks, and services wherever practical. Avoid unnecessary duplication.
3. Keep code modular, reusable, readable, and maintainable.
4. Do not remove or break existing functionality while implementing new features.
5. Do not use mock data in production flows when a real backend integration is expected. Clearly isolate temporary mock data.
6. Handle loading, success, empty, and error states for asynchronous operations.
7. Validate inputs on both the client and server. Never rely only on frontend validation.
8. Keep secrets, service-role keys, private API keys, and signing secrets on the server. Never expose them in frontend code or public environment variables.
9. Follow the project's existing JavaScript/TypeScript conventions. Do not introduce a different language or framework without approval.
10. After changes, check for relevant build, lint, type, and runtime errors where the project provides those checks.

---

## 2. Supabase & Backend Rules

### 2.1 Edge Functions

1. **Use Supabase Edge Functions for backend operations** that require privileged access, business logic, secret keys, or trusted server-side processing.
2. Create an appropriate Edge Function for each backend workflow rather than putting privileged logic in the frontend.
3. Keep functions focused: use clear names, validate request methods and payloads, and return consistent response structures.
4. Handle errors safely. Return useful client-facing messages without exposing stack traces, secrets, or internal implementation details.
5. Keep database access and business rules on the server when they must not be controlled by the client.
6. Use environment secrets for credentials and configuration. Never hardcode secrets in source files.

### 2.2 Custom Authentication

1. Implement the project's requested **custom authentication flow through Supabase Edge Functions**. Do not use Supabase's prebuilt client-side authentication methods such as `signInWithPassword`, `signUp`, or `getSession` unless the project owner explicitly approves a change.
2. Provide dedicated backend endpoints/functions for the required authentication operations, such as:
   - User registration
   - User login
   - Access-token verification
   - Token refresh and rotation, if refresh tokens are used
   - Logout and token revocation, where supported
   - Password reset and password change, if required
3. Never implement password verification, token signing, or other trusted authentication decisions only in the frontend.
4. On registration, hash passwords on the server using a suitable password-hashing algorithm such as **Argon2id** or **bcrypt**, with secure parameters. Never store plaintext passwords or reversibly encrypted passwords.
5. On login, verify the submitted password against the stored password hash using the password-hashing library's verification function. Never compare plaintext passwords.
6. Generate cryptographically secure, signed authentication tokens on the backend. Use a maintained JWT library and a strong signing secret stored only in server-side environment secrets.
7. Tokens must include appropriate claims and expiry. Validate signature, issuer, audience, expiry, and other required claims on every protected request.
8. Implement rate limiting and sensible protections against brute-force login attempts. Avoid revealing whether an email address or account exists.
9. Never return password hashes, signing secrets, or other sensitive authentication data to the frontend.

### 2.3 Token Storage & Protected API Requests

1. After successful login, return the required authentication token from the backend.
2. The requested frontend implementation may store the access token in `localStorage`; use a consistent, documented storage key and never store passwords or password hashes there.
3. **Security note:** `localStorage` is accessible to JavaScript and therefore exposed if an XSS vulnerability occurs. Prefer secure, `HttpOnly`, `Secure`, `SameSite` cookies where the architecture supports them. If `localStorage` is explicitly required, use short-lived access tokens, strong XSS prevention, and a secure refresh/revocation strategy.
4. Every protected API request must include the access token in the standard header:
   `Authorization: Bearer <access_token>`
5. Verify the token on the backend for every protected endpoint. Never trust a user ID, role, or permission supplied only by the frontend.
6. Centralize API calls and authorization-header handling in a reusable API client/service. Do not manually duplicate token logic across components.
7. Handle expired or invalid tokens consistently. Clear invalid local authentication state and redirect or prompt the user to sign in again.
8. Apply authorization checks in addition to authentication. Users must only access records and actions permitted by their role and ownership.

### 2.4 Database & Row Level Security

1. Design tables with appropriate primary keys, foreign keys, constraints, indexes, and timestamps.
2. Enable **Row Level Security (RLS)** on tables exposed through the Supabase API.
3. Create explicit least-privilege RLS policies for read, insert, update, and delete operations.
4. Do not assume that hiding frontend UI or passing a user ID makes a database operation secure.
5. Ensure custom-authenticated requests are securely verified and mapped to the database authorization model. Do not assume a custom JWT automatically works with Supabase RLS: configure and validate the supported JWT integration, or perform privileged database operations through verified Edge Functions using a server-side service-role key.
6. Never expose the Supabase service-role key in the frontend. Use it only in trusted server-side environments and enforce authorization in the Edge Function before accessing data.
7. Use database migrations or documented SQL changes for schema updates. Avoid undocumented manual production changes.

### 2.5 Image & File Storage

1. **Whenever the application needs to save images or uploaded files, create and use a dedicated Supabase Storage bucket** appropriate to the file category.
2. Use clear bucket names, such as `profile-images`, `product-images`, or `post-media`.
3. Define appropriate bucket visibility and Storage access policies. Keep private files private.
4. Validate file type, file size, and upload permissions on the backend. Do not trust the filename or MIME type supplied by the browser alone.
5. Use unique file paths to avoid accidental overwrites and filename collisions.
6. Save the file path or storage key in the relevant database record. Avoid storing image binary data directly in database rows.
7. For private files, use authenticated access or short-lived signed URLs. Do not expose permanent public URLs for private content.
8. Handle upload progress, failures, replacement, and deletion appropriately.

---

## 3. Frontend, CSS & Responsive Design Rules

### 3.1 Responsive Design

1. **Every newly created page and component must be fully responsive** across mobile, tablet, laptop, and desktop screen sizes.
2. Build mobile-first layouts and progressively enhance them for larger screens.
3. Avoid fixed widths and heights where they cause overflow or break layouts. Prefer flexible layouts, responsive units, and sensible max-width constraints.
4. Check navigation, forms, dialogs, tables, cards, images, and interactive elements at different viewport sizes.
5. Prevent horizontal scrolling unless it is an intentional part of the design.
6. Ensure readable typography, sufficient spacing, and comfortable touch targets on mobile devices.
7. Use the project's established breakpoints and design tokens consistently.

### 3.2 Icons

1. **Never use emoji as interface icons.**
2. Use **Lucide React** or **React Icons** for icons.
3. Keep icon style, stroke weight, size, and alignment consistent throughout the application.
4. Use accessible labels or tooltips for icon-only interactive controls.
5. Do not use Unicode symbols or text characters as substitutes for interface icons.

### 3.3 CSS & UI Quality

1. Follow the styling system already used in the project (for example, Tailwind CSS, CSS Modules, or the existing global CSS architecture).
2. Avoid unnecessary inline styles and duplicated CSS.
3. Use reusable design tokens for colors, typography, spacing, borders, shadows, and radii.
4. Maintain consistent visual hierarchy, alignment, spacing, and component states.
5. Include hover, focus, active, disabled, loading, and error states where relevant.
6. Ensure sufficient color contrast and visible keyboard focus.
7. Do not sacrifice usability or accessibility for visual effects and animations.

---

## 4. Component & Page Architecture

1. Build reusable components instead of repeating the same UI and logic across pages.
2. Keep components focused on a clear responsibility. Move complex business logic into hooks, services, or utility modules.
3. Separate UI components, API services, hooks, types/models, and configuration according to the existing project structure.
4. Keep API and database logic out of presentational components.
5. Use consistent naming conventions for files, components, functions, hooks, and variables.
6. Avoid oversized components. Split complex pages into smaller, maintainable sections.
7. Use semantic HTML and accessible form controls.
8. Ensure forms have validation, clear error messages, and submission/loading states.

---

## 5. API Integration & Error Handling

1. Use a centralized API service for backend requests.
2. Use consistent request and response formats across Edge Functions.
3. Validate and sanitize all untrusted input on the backend.
4. Handle network errors, unauthorized responses, server errors, and empty responses gracefully.
5. Never display raw internal server errors or sensitive backend details to users.
6. Prevent duplicate submissions where appropriate.
7. Do not expose private database fields or unnecessary user data in API responses.
8. Keep frontend state synchronized with successful backend changes; do not show a success state before the server confirms the operation.

---

## 6. Performance & Accessibility

1. Avoid unnecessary re-renders, repeated API requests, and expensive calculations during rendering.
2. Lazy-load routes and large assets when appropriate.
3. Optimize images and use suitable formats and dimensions.
4. Provide meaningful alternative text for informative images.
5. Support keyboard navigation and visible focus states.
6. Use appropriate labels, semantic landmarks, and accessible dialog behavior.
7. Respect reduced-motion preferences when implementing animations.

---

## 7. Mandatory Pre-Completion Checklist

Before considering a task complete, verify the relevant items:

- [ ] Existing project structure and conventions were followed.
- [ ] No existing functionality was unintentionally broken.
- [ ] Backend workflows use Edge Functions where required.
- [ ] Custom authentication rules are followed; passwords are securely hashed.
- [ ] Protected APIs verify tokens and permissions server-side.
- [ ] No service-role key or private secret is exposed to the frontend.
- [ ] RLS and Storage policies are configured where applicable.
- [ ] Image/file uploads use an appropriate Supabase Storage bucket.
- [ ] Every new page and component is responsive on mobile, tablet, and desktop.
- [ ] No emoji are used as interface icons; Lucide React or React Icons are used.
- [ ] Loading, empty, success, and error states are handled.
- [ ] Relevant build, lint, and runtime checks have been completed.

---

## 8. AI Assistant Execution Instructions

When working on this project:

1. Read and follow this file before implementing a task.
2. First inspect the existing implementation and identify which files and systems need changes.
3. Make the smallest complete set of changes that satisfies the task while preserving existing behavior.
4. Do not silently replace the project's architecture, authentication flow, libraries, or styling system.
5. If a requested implementation conflicts with a security requirement, explain the risk and implement the safest compatible approach. Ask for clarification when the conflict cannot be resolved safely.
6. Do not claim that a feature is complete, tested, secure, or production-ready unless the corresponding work and checks have actually been performed.
7. At completion, summarize the changes, list important files affected, identify any database migrations or Edge Functions required, and report tests or checks that were run and any remaining limitations.

**These rules are mandatory project standards. Apply them consistently to all future development work.**
