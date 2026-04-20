# Hospital Management System — API Backend

NestJS REST API backend for the Hospital Management System. Handles authentication, user management, and serves as the foundation for future hospital domain modules (appointments, patients, staff, etc.).

## Tech Stack

- **Framework**: NestJS (TypeScript)
- **Database**: MySQL via TypeORM (`synchronize: true` in development)
- **Auth**: Passport.js — Local strategy (login) + JWT (access & refresh tokens)
- **Validation**: `class-validator` / `class-transformer`
- **Rate limiting**: `@nestjs/throttler` — 5 req/min on all auth endpoints

## Prerequisites

- Node.js ≥ 20
- MySQL running locally
- `.env` file (copy `.env.example` and fill in values)

## Setup

```bash
npm install
cp .env.example .env   # then fill in your DB credentials and JWT secrets
```

## Running

```bash
# development (watch mode — recommended)
npm run start:dev

# debug mode
npm run start:debug

# production
npm run build && npm run start:prod
```

## Testing

```bash
npm run test          # unit tests
npm run test:watch    # unit tests in watch mode
npm run test:cov      # unit tests with coverage report
npm run test:e2e      # end-to-end tests
```

## Code Quality

```bash
npm run lint          # ESLint + auto-fix
npm run format        # Prettier
```

---

## API Reference

Base URL: `http://localhost:<PORT>`

All endpoints that require authentication expect:

```
Authorization: Bearer <accessToken>
```

### Auth — `POST /auth/*`

Rate limited: **5 requests / minute** per IP across all auth endpoints.

| Method | Path                             | Auth                | Body                                         | Response                    |
| ------ | -------------------------------- | ------------------- | -------------------------------------------- | --------------------------- |
| POST   | `/auth/register`                 | —                   | `{ email, password, firstName?, lastName? }` | `201 { id, email, status }` |
| POST   | `/auth/login`                    | —                   | `{ email, password }`                        | `200 LoginSuccess`          |
| POST   | `/auth/refresh`                  | Bearer refreshToken | —                                            | `200 LoginSuccess`          |
| POST   | `/auth/activate-account`         | —                   | `{ email, code }`                            | `200 LoginSuccess`          |
| POST   | `/auth/verification-code/resend` | —                   | `{ email, type }`                            | `200`                       |
| POST   | `/auth/forgot-password`          | —                   | `{ email }`                                  | `204`                       |
| POST   | `/auth/reset-password`           | —                   | `{ email, code, newPassword }`               | `204`                       |

**LoginSuccess** response shape:

```json
{
    "accessToken": "...",
    "accessTokenExpiresIn": 900,
    "refreshToken": "...",
    "refreshTokenExpiresIn": 604800,
    "userInfo": {
        "id": "uuid",
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@example.com",
        "emailVerified": true,
        "roles": ["PATIENT"],
        "status": "active",
        "lastLogin": "2026-04-20T10:00:00.000Z",
        "joinedAt": "2026-04-20T09:00:00.000Z"
    }
}
```

### Users — `/users/*`

| Method | Path         | Auth | Role  | Body                                                | Response                    |
| ------ | ------------ | ---- | ----- | --------------------------------------------------- | --------------------------- |
| GET    | `/users/me`  | ✓    | any   | —                                                   | `200 UserInfo`              |
| PATCH  | `/users/me`  | ✓    | any   | `{ firstName?, lastName? }`                         | `200 UserInfo`              |
| DELETE | `/users/me`  | ✓    | any   | —                                                   | `204` (deactivates account) |
| GET    | `/users`     | ✓    | ADMIN | —                                                   | `200 UserInfo[]`            |
| POST   | `/users`     | ✓    | ADMIN | `{ email, password, roles, firstName?, lastName? }` | `201 UserInfo`              |
| PATCH  | `/users/:id` | ✓    | ADMIN | `{ firstName?, lastName?, status?, roles? }`        | `200 UserInfo`              |
| DELETE | `/users/:id` | ✓    | ADMIN | —                                                   | `204` (hard delete)         |

---

## Environment Variables

See `.env.example` for all required variables. Key ones:

| Variable                                      | Description                     |
| --------------------------------------------- | ------------------------------- |
| `DB_HOST` / `DB_PORT` / `DB_NAME`             | MySQL connection                |
| `DB_USERNAME` / `DB_PASSWORD`                 | MySQL credentials               |
| `JWT_ACCESS_SECRET`                           | HS256 secret for access tokens  |
| `JWT_ACCESS_EXPIRES_IN`                       | e.g. `15m`                      |
| `JWT_REFRESH_SECRET`                          | HS256 secret for refresh tokens |
| `JWT_REFRESH_EXPIRES_IN`                      | e.g. `7d`                       |
| `ACCOUNT_ACTIVATION_CODE_LIFETIME_IN_SECONDS` | Default `900` (15 min)          |
| `PASSWORD_RESET_CODE_LIFETIME_IN_SECONDS`     | Default `600` (10 min)          |

---

## Project Structure

```
src/
├── auth/               # Auth module — login, register, JWT, verification codes
│   ├── decorators/     # @CurrentUser()
│   ├── dto/            # LoginDto, RegisterDto, ActivateAccountDto, ...
│   ├── entities/       # VerificationCodeEntity
│   ├── enums/          # VerificationCodeTypeEnum
│   ├── guards/         # LocalAuthGuard, JwtAuthGuard
│   ├── interfaces/     # JwtPayloadInterface, LoginSuccessResponseInterface, ...
│   └── strategies/     # LocalStrategy, JwtStrategy, JwtRefreshStrategy
├── user/               # User module — CRUD, roles, profile
│   ├── decorators/     # @Roles()
│   ├── dto/            # UpdateProfileDto, AdminCreateUserDto, AdminUpdateUserDto
│   ├── entities/       # UserEntity, UserRoleEntryEntity
│   ├── enums/          # UserStatusEnum, UserRoleEnum
│   ├── guards/         # RolesGuard
│   └── interfaces/     # UserInfoInterface, CreateUserDataInterface
├── common/             # Shared utilities
├── database/           # TypeORM configuration
└── main.ts             # Bootstrap
```
