# Final integration

Following release acceptance, we will prepare the completed application for
integration into the original repository. All application code, tests, assets,
and supporting documentation will be included in a single implementation commit.

```text
Delegate this task to a fresh subagent using gpt-6.2-astra
with medium reasoning effort.

Read the implementation tickets and release acceptance results.

Verify that all implementation deliverables are integrated into
the supplied project workspace. Check each category.

- Application source code and dependencies.
- Approved visual assets and Agent character artwork.
- Automated tests and shared fixtures.
- Deployment configuration and documentation.
- Implementation tickets and validation results.

Ensure the project does not contain duplicate workspaces,
temporary repositories, dependency caches, generated builds,
local credentials, or unnecessary execution artifacts.

Preserve required runtime assets, dependency lockfiles, licenses,
technical prototypes, and approved design documentation.

Verify that the ignore rules exclude generated files and local
configuration containing credentials.

Ensure implementation tickets accurately reflect their final
status and record any outstanding limitations.

Perform final consistency checks without introducing new features
or unnecessary changes to the accepted application.

Do not assume that the supplied workspace contains a Git repository.
Do not initialize a repository or create Git commits.

Wait for the subagent to complete and report its deliverables.
```

Hand the completed workspace and validation evidence to the maintainer.
Keep logs and milestone snapshots available outside the application transfer.
Identify the implementation and release acceptance deliverables for the
maintainer's single final commit. Leave the transfer and commit to the
maintainer.
