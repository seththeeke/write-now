# Coding Conventions

Status: Standard. Applies to every package. Lint rules enforce these conventions (`docs/standards/enforcement.md`); fix the code, not the rule.

## 1. Types and Validation

1. TypeScript strict everywhere, with `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` and `isolatedModules`. No `any`.
2. Every external input is parsed with zod at the trust boundary where it enters: a controller parses its trigger payload (API event body, queue message, schedule input, stream record) before anything else; a DAO parses responses from third-party APIs; a web service parses every API response; each app parses its runtime config.
3. `models/` holds one type per file: a zod schema and the type inferred from it. Models used across layers live there, never next to the one module that uses them most.
4. Enum values are `ALL_CAPS` strings (`"IN_PROGRESS"`). Physical AWS names follow `docs/standards/aws.md` section 7, and `Error.name` follows PascalCase.

## 2. Files and Naming

1. React component files are PascalCase, one component per file, named after the export. Every other TypeScript file is camelCase and named after its primary export.
2. Swift types are PascalCase, one primary type per file.
3. Web components stay under 200 lines.

## 3. Structure

1. Each runtime has one composition root that reads configuration and builds every provider: the Lambda handler file for a deployed bundle, `backend/src/local/providers.ts` for the local server. Services receive providers and DAOs as dependencies and never import an implementation.
2. DAOs and SDK clients are built lazily inside the function that needs them, through a small getter (`const orderDao = deps.orderDao ?? getOrderDao();`), never as module-scope singletons. Importing a module for one export never pays for another export's environment variables, which is what stops a Lambda from crashing at cold start on a variable it never uses.
3. Errors are a typed hierarchy in `models/errors.ts` (`ValidationError`, `NotFoundError`, `ConflictError`, `ForbiddenError`, `TransientError`, `TerminalError`). API controllers map them to HTTP status codes. Asynchronous controllers rethrow them, so queue retries and Step Functions `Catch` blocks route on `name`.
4. API errors have the shape `{ "error": { "code": "<ALL_CAPS>", "message": "...", "details": {} } }`. A 5xx response never includes internal messages, stack traces or AWS error text.
5. Time and randomness are injected (`now: () => Date`, a seeded generator), never read from globals inside business logic.

## 4. Comments

1. Block comments only (`/* */`, `/** */`). `//` is allowed only for tooling directives (`eslint-disable`, `@ts-expect-error`, `prettier-ignore`). Swift uses `///` and `//` as the language convention.
2. Comment prose is at most 500 characters. JSDoc tag lines do not count.
3. Comments explain why, not what. `npx eslint . --fix` merges `//` runs into block comments; the length cap needs a rewrite.

## 5. Logging

1. Structured JSON through each package's `logger.ts` (`os.Logger` in Swift), at `INFO` in Prod.
2. Logging is pessimistic: when in doubt, log it. A controller logs the request and response of every call, a service logs each branch and business decision, and a DAO logs the inputs of every read and write.
3. Never log secrets, tokens, passwords or full email addresses. Personal data is redacted at the logger.

## 6. Dependencies

1. Versions are pinned exactly (`npm install --save-exact`) and every package commits its lockfile.
2. A dependency is added only when it replaces more than a small helper. The spec or leg that adds a runtime dependency names it.

## 7. Content

1. No emojis in code, docs, commit messages or UI copy. Apps draw icons as inline SVG or SF Symbols, each with a text alternative.
2. Accessibility is a requirement: semantic HTML, full keyboard operation, visible focus, targets of at least 44 by 44 points, WCAG 2.2 AA contrast, and respect for reduced motion.
