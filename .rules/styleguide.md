# Universal Code Review Guidelines

> Language- and framework-independent review principles that complement the
> standard review dimensions (correctness, efficiency, maintainability,
> security).
>
> Foundation: The Art of Readable Code + Clean Code + SOLID.

---

## Review comment language

**Write all code review comments in US English.**

- Be specific and easy to understand.
- Include the reason ("why") in every improvement suggestion.
- Code examples stay in English (identifier names, keywords).
- Keep technical terms as-is rather than translating them into regional jargon.

**Example:**

```
❌ Bad:
This function has too many responsibilities. Consider splitting it.

✅ Good:
This function has several responsibilities. Following the single-responsibility
principle, split validation, the database update, and the email send into
separate functions.
```

---

## Security first (CRITICAL)

### Problems that must always be raised

```
❌ Bad:
const API_KEY = "sk-1234567890abcdef"; // hard-coded
const query = `SELECT * FROM users WHERE id = ${userId}`; // SQL injection
```

```
✅ Good:
const API_KEY = process.env.API_KEY; // environment variable
const query = db.prepare("SELECT * FROM users WHERE id = ?").bind(userId); // parameterized
```

**Review points:**

- Hard-coded API keys, passwords, or tokens
- Unvalidated user input (SQL injection, XSS)
- Internal details leaked in error messages (stack traces, file paths)
- Possible authentication or authorization bypasses

---

## Readability and clean code (HIGH)

### 1. Names that convey intent

```
❌ Bad:
const d = new Date(); // what is d?
const tmp = data.filter(x => x.active); // is tmp temporary?
function proc(x) { ... } // what does proc do?
```

```
✅ Good:
const currentDate = new Date();
const activeUsers = data.filter(user => user.active);
function calculateTotalPrice(items) { ... }
```

**Review points:**

- Do variable names express intent?
- Single-character variables outside loop counters
- Overly abbreviated names (`calc`, `proc`, `tmp`)
- Type information smuggled into names (`userArray` → `users`)

### 2. Small functions that do one thing

```
❌ Bad:
function handleUserData(user) {
  // validation
  if (!user.email) throw new Error("email required");

  // database update
  db.update("users", user);

  // email
  sendEmail(user.email, "Welcome!");

  // logging
  logger.info(`User ${user.id} updated`);
}
```

```
✅ Good:
function handleUserData(user) {
  validateUser(user);
  updateUserInDatabase(user);
  sendWelcomeEmail(user);
  logUserUpdate(user);
}
```

**Review points:**

- Function longer than 50 lines
- More than one responsibility (single-responsibility violation)
- Function name does not match the implementation
- Hidden side effects (changes the name does not predict)

### 3. Shallow nesting

```
❌ Bad:
if (user) {
  if (user.isActive) {
    if (user.hasPermission) {
      if (user.subscription) {
        // too deep...
      }
    }
  }
}
```

```
✅ Good:
if (!user) return;
if (!user.isActive) return;
if (!user.hasPermission) return;
if (!user.subscription) return;

// flat logic
```

**Review points:**

- Nesting deeper than three levels
- Could be improved with early returns (guard clauses)
- Conditional logic that could be extracted into a function

### 4. Magic numbers and magic strings

```
❌ Bad:
if (status === 1) { ... } // what is 1?
setTimeout(callback, 86400000); // what is this number?
```

```
✅ Good:
const STATUS_ACTIVE = 1;
if (status === STATUS_ACTIVE) { ... }

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
setTimeout(callback, ONE_DAY_MS);
```

**Review points:**

- Numeric literals with no meaning
- Constants used in several places but never defined
- Business rules embedded as bare numbers

---

## Quality assurance (HIGH)

> "Code without tests is legacy code." — Michael Feathers

### 1. Tests exist and run

```
❌ Bad:
function calculateDiscount(price, coupon) {
  return price * (1 - coupon); // no tests
}
```

```
✅ Good:
function calculateDiscount(price, coupon) {
  if (typeof price !== "number" || typeof coupon !== "number") {
    throw new Error("Invalid input");
  }
  return price * (1 - coupon);
}

// test/calculateDiscount.test.js
describe("calculateDiscount", () => {
  it("happy path: applies a 10% discount", () => {
    expect(calculateDiscount(1000, 0.1)).toBe(900);
  });

  it("edge case: zero price", () => {
    expect(calculateDiscount(0, 0.1)).toBe(0);
  });

  it("edge case: no coupon", () => {
    expect(calculateDiscount(1000, 0)).toBe(1000);
  });

  it("edge case: 100% discount", () => {
    expect(calculateDiscount(1000, 1)).toBe(0);
  });

  it("error case: invalid input", () => {
    expect(() => calculateDiscount("abc", 0.1)).toThrow();
  });
});
```

**Review points:**

- Unit tests exist for the main functions and classes
- Error paths are tested, not just the happy path
- Edge cases (null, undefined, empty arrays, boundaries) are covered
- Tests run automatically in CI/CD
- `pnpm run test:gas` (and the other suites) passes before committing
- Tests pass against the current code

### 2. Implementation matches the specification

```
❌ Bad:
// Requirement: confirm the user is 18 or older
function checkAge(age) {
  return age > 17; // boundary is ambiguous (what about 17.5?)
}
```

```
✅ Good:
// Acceptance criteria: return true when age >= 18 (fractions truncated)
function isAdult(age) {
  if (typeof age !== "number" || age < 0) {
    return false;
  }
  return Math.floor(age) >= 18;
}

// test
it("acceptance: exactly 18 is an adult", () => {
  expect(isAdult(18)).toBe(true);
});

it("acceptance: 17.9 is not an adult", () => {
  expect(isAdult(17.9)).toBe(false);
});

it("acceptance: 18.1 is an adult", () => {
  expect(isAdult(18.1)).toBe(true);
});
```

**Review points:**

- Implementation matches the issue, spec, or PRD
- Acceptance criteria are explicit and verifiable
- Boundary handling matches the spec (inclusive vs exclusive)
- All required behavior is implemented
- Business rules are encoded accurately

### 3. Boundaries and error paths

```
❌ Bad:
function getFirstUser(users) {
  return users[0].name; // crashes on null or an empty array
}

function divide(a, b) {
  return a / b; // Infinity on division by zero
}
```

```
✅ Good:
function getFirstUser(users) {
  if (!Array.isArray(users) || users.length === 0) {
    return null;
  }
  return users[0]?.name ?? "Unknown";
}

function divide(a, b) {
  if (typeof a !== "number" || typeof b !== "number") {
    throw new TypeError("Arguments must be numbers");
  }
  if (b === 0) {
    throw new Error("Cannot divide by zero");
  }
  return a / b;
}
```

**Review points:**

- null/undefined handled
- Empty arrays, objects, and strings handled
- Boundaries (0, maximum, minimum, negatives) handled
- Type mismatches handled (defensive programming)
- Division by zero, out-of-bounds access, and overflow prevented
- Guard clauses for unexpected input

---

## Best practices (MEDIUM)

### 1. Comment quality

```
❌ Bad comment (what):
// increment i
i++;

// loop over users
for (const user of users) { ... }
```

```
✅ Good comment (why):
// Wait one second to stay under the API rate limit
await sleep(1000);

// Convert to UTC for compatibility with the legacy system
const utcDate = convertToUTC(date);
```

**Review points:**

- Comments repeat what the code already says
- Complex logic has no "why" explanation
- Commented-out code left behind
- TODO comments left unresolved

### 2. Error handling

```
❌ Bad:
try {
  await fetchData();
} catch (e) {
  console.log(e); // logging only
}

try {
  await processPayment();
} catch {
  // error ignored
}
```

```
✅ Good:
try {
  await fetchData();
} catch (error) {
  logger.error("Failed to fetch data", { error, context });
  throw new DataFetchError("Data retrieval failed", { cause: error });
}
```

**Review points:**

- Errors are swallowed (nothing after the catch)
- Error information is lost when rethrowing
- Internal error details are returned to users
- Recoverable and fatal errors are not distinguished

### 3. DRY (Don't Repeat Yourself)

```
❌ Bad:
const userEmail = user.email?.toLowerCase().trim();
const adminEmail = admin.email?.toLowerCase().trim();
const supportEmail = support.email?.toLowerCase().trim();
```

```
✅ Good:
function normalizeEmail(email) {
  return email?.toLowerCase().trim();
}

const userEmail = normalizeEmail(user.email);
const adminEmail = normalizeEmail(admin.email);
const supportEmail = normalizeEmail(support.email);
```

**Review points:**

- The same logic appears three or more times
- Copy-pasted code with only the names changed
- Duplicated patterns that could be abstracted

### 4. Type safety (typed languages)

```
❌ Bad (TypeScript):
function process(data: any) { ... } // any defeats type safety
const result = JSON.parse(response) as User; // unchecked assertion
```

```
✅ Good:
function process(data: User) { ... }

function parseUser(response: string): User {
  const parsed = JSON.parse(response);
  return UserSchema.parse(parsed); // runtime validation
}
```

**Review points:**

- Use of `any` (TypeScript and other typed languages)
- `unknown` misuse and excessive type assertions (`as`)
- Narrowing without type guards
- Missing runtime validation

---

## Applying SOLID

### S — Single Responsibility

A class or function has one reason to change.

### O — Open/Closed

Open for extension, closed for modification.

### L — Liskov Substitution

Derived classes can replace their base class.

### I — Interface Segregation

Do not force dependencies on methods that are not used.

### D — Dependency Inversion

Depend on abstractions, not concretions.

**Review points:**

- God objects (huge classes or functions)
- Hard-coded dependencies
- Misused inheritance (inheritance where there is no is-a relationship)

---

## Testability

```
❌ Hard to test:
function processOrder() {
  const now = new Date(); // depends on the clock
  const user = fetchCurrentUser(); // global state
  database.save(order); // direct external dependency
}
```

```
✅ Easy to test:
function processOrder(order, currentTime, user, database) {
  // dependencies are injected
  database.save({ ...order, processedAt: currentTime });
}
```

**Review points:**

- Dependency on global state
- Direct dependency on the clock or randomness
- Hard-coded external service calls
- Side effects that are not separated

---

## Performance (only when it matters)

**Premature optimization is the root of all evil.** First make it work, then make
it right, then make it fast.

```
⚠️ Obvious performance problems worth raising:
- unnecessary API calls inside loops
- O(n²) or worse when processing large data
- memory leaks (listeners never removed)
- unnecessary re-renders (frontend)
```

**Review points:**

- Network or database calls inside loops
- Needless array copies or transformation chains
- Repeated computation that could be cached
- **Avoid performance claims without measurements.**

---

## Review checklist

Check in this order during a review:

### 1️⃣ Security (top priority)

- [ ] No secret leakage
- [ ] Input is validated
- [ ] No internal information leaked in errors

### 2️⃣ Readability

- [ ] Names convey intent
- [ ] Functions are the right size
- [ ] Nesting is shallow

### 3️⃣ Quality assurance

- [ ] Tests exist and pass
- [ ] Implementation matches the spec and acceptance criteria
- [ ] Boundaries and error paths are handled

### 4️⃣ Maintainability

- [ ] Single responsibility
- [ ] DRY
- [ ] Error handling is appropriate

### 5️⃣ Other quality

- [ ] Type safety (where applicable)
- [ ] Testability
- [ ] Documentation

---

## References

- **The Art of Readable Code** — Dustin Boswell, Trevor Foucher
- **Clean Code** — Robert C. Martin
- **Refactoring** — Martin Fowler
- **OWASP Top 10** — https://owasp.org/www-project-top-ten/

---

## Review mindset

1. **Clarity over cleverness** — clear code beats clever code
2. **Code is read more than it is written** — be kind to the reader
3. **Boy scout rule** — leave it cleaner than you found it
4. **Premature optimization is harmful** — working, correct, then fast
5. **Do not demand perfection** — improve continuously
