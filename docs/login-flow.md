# Login Endpoint — Complete Flow

**Endpoint:** `POST /auth/login`  
**Request body:** `{ "email": "jane@example.com", "password": "hunter2" }`  
**Success response (200):** `{ "accessToken": "eyJ...", "accessTokenExpiresIn": 900, "refreshToken": "eyJ...", "refreshTokenExpiresIn": 604800 }`

---

## The NestJS Request Pipeline

Before diving into any specific step, you must understand one foundational fact about NestJS: **every incoming HTTP request passes through a fixed sequence of layers**, and that order is non-negotiable.

```
Middleware → Guards → Interceptors (pre) → Pipes → Route Handler → Interceptors (post)
```

The critical insight for the login flow is that **Guards run before Pipes**. The global `ValidationPipe` — which normally validates and transforms DTOs — only runs after all guards have already passed. This means that if we relied purely on the `ValidationPipe`, Passport's strategy would receive completely raw, unvalidated request body input. An attacker could send `{ "email": null, "password": [] }` and crash deep inside the strategy. We solve this deliberately, as you will see in Step 2.

---

## Files Involved

| File                                            | Role                                                   |
| ----------------------------------------------- | ------------------------------------------------------ |
| `src/auth/auth.controller.ts`                   | Declares the route and owns the `@UseGuards` decorator |
| `src/auth/guards/local-auth.guard.ts`           | DTO validation before Passport                         |
| `src/auth/dto/login.dto.ts`                     | Shape and validation rules of the login request        |
| `src/auth/strategies/local.strategy.ts`         | Delegates to the service; Passport integration point   |
| `src/auth/auth.service.ts` — `validateUser()`   | All credential and account status checks               |
| `src/user/user.service.ts`                      | Database query layer                                   |
| `src/user/entities/user.entity.ts`              | The TypeORM entity (database row shape)                |
| `src/app.module.ts`                             | Registers `ThrottlerGuard` globally as `APP_GUARD`     |
| `src/auth/decorators/current-user.decorator.ts` | Custom param decorator that extracts `req.user`        |

---

## Step 1 — Global ThrottlerGuard

Before your code runs at all, the `ThrottlerGuard` registered in `AppModule` as `APP_GUARD` fires. Being a global guard, it inspects every request first.

The `AuthController` class carries this decorator:

```typescript
@Throttle({ default: { ttl: 60000, limit: 5 } })
```

This overrides the global default (20 requests/minute) and tightens the limit to **5 requests per minute** specifically for all auth endpoints. The reason is the threat model: login, register, and refresh are the prime targets for credential brute-forcing and token-stuffing attacks. A tighter rate limit significantly raises the cost of those attacks.

If this limit is exceeded, NestJS returns `429 Too Many Requests` immediately. The request never reaches your guard or your service.

---

## Step 2 — `LocalAuthGuard.canActivate()` — DTO Validation Before Passport

**File:** `src/auth/guards/local-auth.guard.ts`

```typescript
@Injectable()
export class LocalAuthGuard extends AuthGuard("local") {
    canActivate(context: ExecutionContext) {
        const request = context.switchToHttp().getRequest<{ body: unknown }>()
        const dto = plainToInstance(LoginDto, request.body)
        const errors = validateSync(dto, { whitelist: true })

        if (errors.length > 0) {
            const messages = errors.flatMap((e) =>
                Object.values(e.constraints ?? {}),
            )
            throw new BadRequestException(messages)
        }

        return super.canActivate(context)
    }
}
```

This guard exists because of the pipeline order problem described above. It extends Passport's built-in `AuthGuard("local")` and adds a body validation step before calling `super.canActivate()`.

**Line by line:**

`context.switchToHttp().getRequest()` — NestJS wraps the Express `Request` object inside its own `ExecutionContext` abstraction. This call unwraps it and hands you the raw Express request. The type annotation `{ body: unknown }` is explicit — at this point we know nothing about the body shape.

`plainToInstance(LoginDto, request.body)` — The raw JSON body is a plain JavaScript object (e.g. `{ email: "...", password: "..." }`). The `class-transformer` library's `plainToInstance` converts it into a real `LoginDto` class instance. This step is necessary because `class-validator` only knows how to validate class instances — it reads the decorator metadata attached to the class properties.

`validateSync(dto, { whitelist: true })` — Runs all the validation decorators defined on `LoginDto` **synchronously**. The `whitelist: true` option strips any properties from the body that are not declared on the DTO. This is a security measure: it prevents property injection, where an attacker sends extra fields hoping they leak into downstream code. The decorators being checked are:

- `@IsEmail()` on `email` — RFC 5322 email format validation
- `@IsNotEmpty()` on both fields — rejects empty strings
- `@IsString()` on `password` — rejects non-string types like `null`, arrays, or objects

If `validateSync` finds any violations, it returns an array of `ValidationError` objects. Each error object has a `constraints` map: keys are the validator names, values are the error messages. The `.flatMap` call collects all messages across all fields into a flat string array, and a `400 Bad Request` is thrown with those messages in the response body.

**Passport never runs if this throws.**

`return super.canActivate(context)` — If validation passes, control is handed to the real `AuthGuard("local")`. This triggers Passport's internal request handling for the "local" strategy.

---

## Step 3 — Passport Extracts Credentials and Calls the Strategy

Passport's `AuthGuard("local")` reads the request body looking for the credential fields. By default it looks for a field named `username`, but our `LocalStrategy` constructor overrides this:

```typescript
super({ usernameField: "email" })
```

So Passport extracts `request.body.email` and `request.body.password` and passes them as positional arguments to `LocalStrategy.validate()`.

---

## Step 4 — `LocalStrategy.validate()` — Delegation

**File:** `src/auth/strategies/local.strategy.ts`

```typescript
async validate(email: string, password: string): Promise<UserEntity> {
    return this.authService.validateUser(email, password)
}
```

`validate()` is the contract method that Passport requires you to implement. Passport calls it with the extracted credentials and expects one of:

- A returned user object → success; Passport attaches it to `req.user`
- A thrown exception → failure; the exception propagates to the client

The strategy is intentionally thin. All logic lives in `AuthService.validateUser()`. The strategy's only job is to be the bridge between Passport's calling convention and the service layer. This keeps the strategy testable in isolation and keeps business logic out of infrastructure code.

Since `validateUser` now throws explicit typed exceptions for every failure case (rather than returning `null`), there is no null check here. Any exception thrown by the service propagates directly through Passport and out to the HTTP response.

---

## Step 5 — `AuthService.validateUser()` — The Core Business Logic

**File:** `src/auth/auth.service.ts`

This is where every security decision is made. The method no longer returns `null` — it either returns a valid `UserEntity` or throws a specific exception. Each check is its own independent gate.

### Gate 1 — Does the account exist?

```typescript
const user = await this.userService.findByEmail(email)

if (!user) {
    throw new NotFoundException(
        "No user account found with the provided credentials.",
    )
}
```

`userService.findByEmail(email)` executes:

```sql
SELECT * FROM users WHERE email = ? LIMIT 1
```

If no row is found, `null` is returned from the repository and a `404 Not Found` is thrown immediately. The client receives a clear message that no account exists for this email.

### Gate 2 — Is password-based authentication available?

```typescript
if (user.passwordHash === null) {
    throw new ForbiddenException(
        "Password-based authentication is not available for this account.",
    )
}
```

The `UserEntity` has `passwordHash: string | null`. It is nullable by design to support future OAuth2 users (Google Sign-In, GitHub OAuth, etc.) who authenticate via a third-party provider and never set a password. If someone tries to log in with a password on such an account, this gate catches it cleanly and returns `403 Forbidden` with a clear explanation. Without this check, passing `null` to `bcrypt.compare()` would crash.

### Gate 3 — What is the account status?

```typescript
switch (user.status) {
    case UserStatusEnum.ACTIVE:
        break
    case UserStatusEnum.PENDING:
        throw new ForbiddenException(
            "Account activation pending. Please check your inbox and verify your email address.",
        )
    case UserStatusEnum.INACTIVE:
        throw new ForbiddenException(
            "This account has been deactivated. Please contact support.",
        )
    case UserStatusEnum.BANNED:
        throw new ForbiddenException(
            "This account has been banned. Please contact support.",
        )
    default:
        throw new ForbiddenException(
            "This account is not authorized to sign in.",
        )
}
```

The `UserStatusEnum` has four values: `PENDING`, `ACTIVE`, `INACTIVE`, `BANNED`.

- `PENDING` — newly registered accounts start here, held until email verification completes
- `ACTIVE` — the only status that is allowed through
- `INACTIVE` — manually deactivated by an admin
- `BANNED` — policy violation

A `switch` statement is used (rather than `if (status !== ACTIVE)`) for two reasons. First, each status gets its own specific message, making the error actionable for the user. Second, the `default` branch is a safety net: if a new status value is added to the enum in the future and the developer forgets to handle it here, the default throws `403` rather than silently proceeding to the password check. This is defensive programming — new code paths fail safely by default.

All status failures return `403 Forbidden` (not `401`): the user is known to exist and is authenticated in the sense that the email is real, but they are not permitted to access the system.

### Gate 4 — Does the password match?

```typescript
if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw new UnauthorizedException("Incorrect password.")
}
```

`bcrypt.compare(plaintext, hash)` is the cryptographic password check. Understanding how it works is important:

When the user registered, their password was processed with `bcrypt.hash(password, 12)`. Bcrypt does not simply hash the password. It:

1. Generates a random 128-bit **salt**
2. Combines the salt with the password
3. Runs an intentionally slow hashing algorithm (cost factor `12` means $2^{12} = 4096$ iterations)
4. Embeds the salt directly into the output hash string

The hash string stored in the database looks like: `$2b$12$<22-char-salt><31-char-hash>`

When `bcrypt.compare()` is called:

1. It reads the salt embedded in the stored hash
2. Re-hashes the provided plaintext password using that same salt
3. Compares the result with the stored hash

Two important security properties:

- **Salting** prevents rainbow table attacks (pre-computed hash lookups) — every user has a unique salt so identical passwords produce different hashes
- **Timing safety** — bcrypt always performs the full comparison regardless of where the strings diverge, preventing timing attacks where an attacker measures small response time differences to infer partial hash information

If the comparison fails, `401 Unauthorized` is thrown with the message "Incorrect password." This is the only case that returns 401 — it specifically means "you are who you say you are but your credential is wrong."

### After all gates pass — strip the hash

```typescript
user.passwordHash = null
return user
```

The `passwordHash` is set to `null` on the in-memory object before returning. This ensures the hash cannot accidentally be serialized into any downstream JSON response. The entity's type (`string | null`) makes this assignment type-safe. The database row is not touched — this is a memory-only operation.

---

## Step 6 — Back Through Passport and Into the Controller

`validateUser()` returned a `UserEntity`. Passport intercepts the return value from `LocalStrategy.validate()` and **attaches it to `req.user`**. This is Passport's central mechanism — from this point forward, the authenticated user object is available anywhere in the request lifecycle via `req.user`.

The `LocalAuthGuard.canActivate()` call resolves to `true`, so NestJS allows the request to proceed to the route handler.

---

## Step 7 — The Controller Handler Invokes `AuthService.login()`

**File:** `src/auth/auth.controller.ts`

```typescript
@UseGuards(LocalAuthGuard)
@Post("login")
@HttpCode(HttpStatus.OK)
login(@CurrentUser() user: UserEntity) {
    return this.authService.login(user)
}
```

`@HttpCode(HttpStatus.OK)` — NestJS defaults to `201 Created` for `POST` endpoints. This overrides it to `200 OK` because login doesn't create a resource; it authenticates an existing one.

`@CurrentUser() user: UserEntity` — `CurrentUser` is a custom parameter decorator defined in `src/auth/decorators/current-user.decorator.ts`. Internally it calls `ctx.switchToHttp().getRequest().user` — the same `req.user` that Passport attached — and returns it directly as the parameter value. The handler receives a clean, typed `UserEntity` rather than a whole request bag. The type annotation is a TypeScript signal; it is safe because the guard would have thrown before reaching this line if `req.user` were not a valid `UserEntity`.

---

## Step 8 — `AuthService.login()` — Token Generation

**File:** `src/auth/auth.service.ts`

```typescript
login(user: UserEntity): LoginResponseInterface {
    const payload: JwtPayloadInterface = { sub: user.id, email: user.email }

    void this.userService.updateLastLogin(user.id)

    const accessExpiresIn = this.config.getOrThrow<string>("JWT_ACCESS_EXPIRES_IN")
    const refreshExpiresIn = this.config.getOrThrow<string>("JWT_REFRESH_EXPIRES_IN")

    const accessToken = this.jwtService.sign(payload, {
        secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        expiresIn: accessExpiresIn as StringValue,
    })

    const refreshPayload: JwtRefreshPayloadInterface = { ...payload, refresh: true }
    const refreshToken = this.jwtService.sign(refreshPayload, {
        secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
        expiresIn: refreshExpiresIn as StringValue,
    })

    return {
        accessToken,
        accessTokenExpiresIn: ms(accessExpiresIn as StringValue) / 1000,
        refreshToken,
        refreshTokenExpiresIn: ms(refreshExpiresIn as StringValue) / 1000,
    }
}
```

### The JWT Payload

```typescript
const payload: JwtPayloadInterface = { sub: user.id, email: user.email }
```

`JwtPayloadInterface` is `{ sub: string; email: string }`. `sub` is a registered JWT claim meaning "subject" — the entity the token represents. Using the user's UUID is correct: it is opaque (carries no sensitive meaning on its own), globally unique, and stable. The `email` is included for convenience so protected endpoints can read it from the token without a database lookup.

### Fire-and-Forget Last Login Update

```typescript
void this.userService.updateLastLogin(user.id)
```

`updateLastLogin` issues `UPDATE users SET lastLogin = NOW() WHERE id = ?`. This is a non-critical side effect. We do not `await` it — doing so would add a database round-trip to every login response. Instead, `void` explicitly discards the returned `Promise`, signaling that the result is intentionally ignored. Without `void`, TypeScript or ESLint would warn about a floating (unhandled) promise.

### Access Token

```typescript
const accessExpiresIn = this.config.getOrThrow<string>("JWT_ACCESS_EXPIRES_IN")
const accessToken = this.jwtService.sign(payload, {
    secret: this.config.getOrThrow<string>("JWT_ACCESS_SECRET"),
    expiresIn: accessExpiresIn as StringValue,
})
```

The config value (e.g. `"15m"`) is read into a local variable first so it can be reused when computing `accessTokenExpiresIn`. The access token itself is a short-lived JWT. The client sends it in the `Authorization: Bearer <token>` header on every protected API request. The `JwtStrategy` validates it on arrival.

`config.getOrThrow` (not `config.get`) will throw a hard startup error if `JWT_ACCESS_SECRET` is missing from the environment. This is intentional — the app should refuse to boot rather than silently run without secrets.

### Refresh Token

```typescript
const refreshExpiresIn = this.config.getOrThrow<string>(
    "JWT_REFRESH_EXPIRES_IN",
)
const refreshPayload: JwtRefreshPayloadInterface = { ...payload, refresh: true }
const refreshToken = this.jwtService.sign(refreshPayload, {
    secret: this.config.getOrThrow<string>("JWT_REFRESH_SECRET"),
    expiresIn: refreshExpiresIn as StringValue,
})
```

`JwtRefreshPayloadInterface` extends `JwtPayloadInterface` and adds `refresh: true`. This flag is a **type discriminator** — the `JwtRefreshStrategy` that handles `POST /auth/refresh` checks for its presence to ensure a regular access token cannot be used to obtain new tokens. The refresh token is also signed with a **different secret** (`JWT_REFRESH_SECRET`), providing a second independent layer of separation: even if an attacker extracted one secret, they cannot forge the other token type.

The refresh token has a longer expiry (e.g. `7d`). When the access token expires, the client sends the refresh token to `POST /auth/refresh` to receive a new rotated pair.

### Token Expiry Values

```typescript
return {
    accessToken,
    accessTokenExpiresIn: ms(accessExpiresIn as StringValue) / 1000,
    refreshToken,
    refreshTokenExpiresIn: ms(refreshExpiresIn as StringValue) / 1000,
}
```

`accessTokenExpiresIn` and `refreshTokenExpiresIn` are the **duration in seconds** until each token expires. They are computed by parsing the config duration string through the `ms()` function:

- `ms("15m")` → `900000` milliseconds ÷ `1000` → **`900` seconds**
- `ms("7d")` → `604800000` milliseconds ÷ `1000` → **`604800` seconds**

Returning the lifetime alongside the token allows the frontend to work without parsing the JWT itself:

```javascript
// Frontend usage example
const {
    accessToken,
    accessTokenExpiresIn,
    refreshToken,
    refreshTokenExpiresIn,
} = await res.json()
const accessExpiresAt = Date.now() + accessTokenExpiresIn * 1000

// Schedule a proactive refresh 30 seconds before the access token expires
setTimeout(refreshTokens, accessTokenExpiresIn * 1000 - 30_000)
```

This follows the **OAuth 2.0 standard** (`expires_in` field defined in RFC 6749 §5.1). Using whole seconds matches what `jsonwebtoken`'s own `exp` claim stores internally, keeping client-side arithmetic straightforward.

---

## Complete Flow Diagram

```
POST /auth/login  { email, password }
         │
         ▼
 [ThrottlerGuard — Global]
   > 5 req/min for this IP?
         │ yes ──► 429 Too Many Requests
         │ no
         ▼
 [LocalAuthGuard.canActivate()]
   plainToInstance(LoginDto, body)
   validateSync(dto, { whitelist: true })
         │ errors? ──► 400 Bad Request { messages[] }
         │ ok
   super.canActivate(context)  →  triggers Passport
         │
         ▼
 [Passport: AuthGuard("local")]
   reads body.email, body.password
   calls LocalStrategy.validate(email, password)
         │
         ▼
 [LocalStrategy.validate()]
   delegates to authService.validateUser(email, password)
         │
         ▼
 [AuthService.validateUser()]
   findByEmail(email)
         │ null? ──► 404 NotFoundException
   user.passwordHash === null?
         │ yes ──► 403 ForbiddenException
   switch (user.status)
         │ PENDING  ──► 403 ForbiddenException
         │ INACTIVE ──► 403 ForbiddenException
         │ BANNED   ──► 403 ForbiddenException
         │ ACTIVE: continue
   bcrypt.compare(password, passwordHash)
         │ false ──► 401 UnauthorizedException
         │ true
   user.passwordHash = null  (memory only, strip the hash)
   return user
         │
         ▼
 [Passport] attaches user → req.user
         │
         ▼
 [login(@Request() req)]  controller handler
   authService.login(req.user)
         │
         ▼
 [AuthService.login()]
   build payload { sub: user.id, email }
   void updateLastLogin(user.id)   ← fire and forget
   accessExpiresIn  = getOrThrow("JWT_ACCESS_EXPIRES_IN")
   refreshExpiresIn = getOrThrow("JWT_REFRESH_EXPIRES_IN")
   jwtService.sign(payload, JWT_ACCESS_SECRET, accessExpiresIn)      → accessToken
   jwtService.sign({...payload, refresh:true},
                   JWT_REFRESH_SECRET, refreshExpiresIn)               → refreshToken
   return { accessToken, accessTokenExpiresIn: ms(accessExpiresIn)/1000,
            refreshToken, refreshTokenExpiresIn: ms(refreshExpiresIn)/1000 }
         │
         ▼
 200 OK  { "accessToken": "eyJ...", "accessTokenExpiresIn": 900,
           "refreshToken": "eyJ...", "refreshTokenExpiresIn": 604800 }
```

---

## Response Table — All Possible Outcomes

| Scenario                                      | Status | Message                                                                            |
| --------------------------------------------- | ------ | ---------------------------------------------------------------------------------- |
| Rate limit exceeded                           | `429`  | — (ThrottlerGuard default)                                                         |
| Missing or invalid `email` / `password` field | `400`  | Validator constraint messages                                                      |
| Email not found in database                   | `404`  | No user account found with the provided credentials.                               |
| Account has no password (OAuth-only)          | `403`  | Password-based authentication is not available for this account.                   |
| Account is `PENDING`                          | `403`  | Account activation pending. Please check your inbox and verify your email address. |
| Account is `INACTIVE`                         | `403`  | This account has been deactivated. Please contact support.                         |
| Account is `BANNED`                           | `403`  | This account has been banned. Please contact support.                              |
| Correct email, wrong password                 | `401`  | Incorrect password.                                                                |
| All checks pass                               | `200`  | `{ accessToken, accessTokenExpiresIn, refreshToken, refreshTokenExpiresIn }`       |
