# Contributing

Thanks for your interest in contributing.

## Workflow

1. Fork the repository
2. Create a feature branch
3. Make small, reviewable commits
4. Run the required checks
5. Open a pull request with a clear summary

## Before Opening a Pull Request

- Run `npm run typecheck`
- Run `npm run lint` if your changes affect application logic or UI structure
- Keep sensitive local files out of the repository
- Update `README.md` when setup or behavior changes
- Update `CHANGELOG.md` for user-visible changes

## Commit Guidance

- Use short, descriptive commit messages
- Keep unrelated changes in separate commits
- Do not commit secrets, logs, local configs, or generated user data

## Good Contribution Areas

- UI improvements
- Bug fixes
- Performance improvements
- Documentation updates
- Safer setup and configuration flows

Please avoid bundling unrelated refactors into the same pull request unless they are required for the fix.
