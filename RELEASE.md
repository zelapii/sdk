# Release Guide

This document describes how to release `@zelailabs/sdk`.

## Versioning

- Follow Semantic Versioning (`MAJOR.MINOR.PATCH`).
- Update version in `package.json`.
- Ensure changelog/release notes reflect user-visible changes.

## Pre-release Checklist

- [ ] Working tree clean except intended release changes
- [ ] `npm run typecheck` passes
- [ ] `npm run build` passes
- [ ] `npm test` passes
- [ ] README/examples/docs updated
- [ ] No secrets, tokens, or sensitive data in repo or logs
- [ ] License metadata is correct (`Apache-2.0`)

## Build and Verify

```bash
npm install
npm run typecheck
npm run build
npm test
```

Optional package inspection:

```bash
npm pack --dry-run
```

## Publish to npm

Authenticate first:

```bash
npm login
# or set NPM_TOKEN in CI
```

Publish:

```bash
npm publish --access public
```

## Git Tag and GitHub Release

After publishing:

```bash
git tag vX.Y.Z
git push origin vX.Y.Z
```

Create a GitHub Release for the tag with:
- Summary
- Breaking changes (if any)
- New features
- Fixes
- Migration notes

## Post-release

- [ ] Verify package on npm
- [ ] Verify install in a clean project
- [ ] Verify README badges/links
- [ ] Announce release if needed
