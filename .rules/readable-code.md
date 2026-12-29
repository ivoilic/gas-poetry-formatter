---
description: 'Principles of writing readable and maintainable code based on "The Art of Readable Code"'
applyTo: "**/*.{ts,js,gs,html}"
---

# Readable Code Guidelines

> "Code should be written so that another person can understand it in the
> shortest possible time."

## 1. Naming

### Choose specific names

- Instead of `get`, use `fetch`, `retrieve`, `calculate`, or `extract` as the
  situation warrants.
- Prefer `height`, `num_nodes`, or `memory_bytes` over `size`, so the kind of
  value is obvious.

### Avoid generic names

- Replace `tmp`, `data`, `item`, and `value` with names that describe what they
  hold.
  - _Exception: `tmp` is fine when the scope is a few lines and its temporary
    nature is obvious._
- Instead of loop variables `i`, `j`, `k`, consider `user_index` or
  `column_idx` so nested loops cannot be confused.

### Add attributes

- Put units on numeric values: `timeout_ms`, `max_kb`, `delay_seconds`.
- Prefix dangerous or unprocessed data: `untrusted_input`, `raw_html`.

### Naming booleans

- Use `is`, `has`, `can`, or `should` so the truth value is unambiguous.
- Prefer positive names (`is_authenticated`) over negative ones
  (`is_not_authenticated`).

## 2. Control flow

### Ordering conditions

- Put the changing value under investigation on the left and the fixed value on
  the right: `if (length >= 10)` is good; `if (10 <= length)` is not.

### Ordering if/else branches

- Put the positive case first.
- Put the simpler case first.
- Put the more interesting or prominent case first.

### Guard clauses (early return)

- Return early for errors and edge cases so functions stay shallow.
- Keep the normal path at the lowest indentation level.

### Conditional operator

- Use it only for short, simple assignments. Use `if/else` for anything complex.

## 3. Breaking down expressions

### Explaining variables

- Introduce a variable that names the meaning of a complex condition or
  calculation.

  ```typescript
  const is_admin = user.role === "ADMIN";
  const has_expired = subscription.end_date < Date.now();
  if (is_admin || !has_expired) {
  	// ...
  }
  ```

### Summary variables

- When a specific value from a large data structure is used repeatedly, assign it
  to a short, well-named variable.

### De Morgan's laws

- `!(a && b)` is equivalent to `(!a || !b)`. Use the more intuitive form.

## 4. Variables and scope

### Keep scope small

- Give variables the smallest possible lifetime.
- Global variables are prohibited in principle. Prefer module or class private
  state.

### Write a variable once (immutable)

- The more times a variable is assigned, the harder it is to follow. Prefer
  `const` and assign once.

## 5. Comments

### Do not comment what the code already says

- Explain **why** rather than what, and how the code is meant to be used.
- Fix the code instead of covering it up with comments.

### Record your reasoning

- "Why this algorithm?"
- "This constant 720 means 24 hours × 30 minutes."
- "Watch out for this when changing that."

### Supervisory commentary / defect markers

- `// TODO:` do this later
- `// FIXME:` known defect
- `// HACK:` a compromise that works but is not clean
- `// XXX:` dangerous, a serious problem

## 6. Aesthetics

### Paragraphing

- Group related code into blocks and use blank lines at logical boundaries.

### Vertical alignment

- When similar assignments or parameters line up, keep the structure aligned so a
  diff is readable at a glance.

### Consistency

- Apply the same naming and structure for similar work across the project.
