# Hospital Management System — API Backend Commands

## Prerequisites

Ensure dependencies are installed before running any command:

```bash
npm install
```

---

## Development

### Start in watch mode (recommended for development)

Recompiles and restarts automatically on file changes using SWC.

```bash
npm run start:dev
```

### Start in debug + watch mode

Same as watch mode but also starts the Node.js inspector on port `9229`.
Attach a debugger (VS Code, Chrome DevTools) to `localhost:9229`.

```bash
npm run start:debug
```

### Start once (no watch)

Compiles and starts the server a single time. Does not restart on changes.

```bash
npm run start
```

---

## Production

### Build for production

Compiles TypeScript to JavaScript using SWC into the `dist/` folder.

```bash
npm run build
```

### Run the production build

Runs the compiled output directly with Node.js. Always run `build` first.

```bash
npm run start:prod
```

---

## Testing

### Run all unit tests (once)

```bash
npm run test
```

### Run unit tests in watch mode

Re-runs affected tests on file changes.

```bash
npm run test:watch
```

### Run unit tests with coverage report

Generates a coverage report in the `coverage/` directory.

```bash
npm run test:cov
```

### Run end-to-end (E2E) tests

```bash
npm run test:e2e
```

### Debug unit tests

Starts Jest with the Node.js inspector paused at start. Attach a debugger to `localhost:9229`.

```bash
npm run test:debug
```

---

## Code Quality

### Lint and auto-fix

Runs ESLint across all source and test files and applies auto-fixable fixes.

```bash
npm run lint
```

### Format code

Runs Prettier across all `.ts` files in `src/` and `test/`.

```bash
npm run format
```

---

## Quick Reference

| Command               | Description                                 |
| --------------------- | ------------------------------------------- |
| `npm run start`       | Start server once (no watch)                |
| `npm run start:dev`   | Start with file watching (SWC, recommended) |
| `npm run start:debug` | Start with file watching + Node.js debugger |
| `npm run build`       | Compile to `dist/` for production           |
| `npm run start:prod`  | Run compiled production build               |
| `npm run test`        | Run unit tests once                         |
| `npm run test:watch`  | Run unit tests in watch mode                |
| `npm run test:cov`    | Run unit tests with coverage report         |
| `npm run test:e2e`    | Run end-to-end tests                        |
| `npm run test:debug`  | Debug unit tests with Node.js inspector     |
| `npm run lint`        | Lint and auto-fix all source files          |
| `npm run format`      | Format all source files with Prettier       |
