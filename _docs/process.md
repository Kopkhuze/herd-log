# Process

- Tasks are GitHub issues in Kopkhuze/herd-log, one at a time
- Read the issue before starting, and check it again before finishing
- Mention the issue number in commit messages, e.g. "Add test runner (#1)"
- No branches or pull requests: commit straight to main
- Commit regularly

## Roles

- PM - grooms an issue before anyone implements it, follows `_docs/team/pm.md`
- Engineer - implements one groomed issue, follows `_docs/team/software-engineer.md`
- QA - checks the result against the acceptance criteria, follows `_docs/team/qa-engineer.md`

## Orchestrator

The main session is the orchestrator. It launches the PM, the engineer
and QA as subagents. It does not groom, implement or test itself.

Lifecycle:

1. Pick the lowest-numbered open issue, skipping #20 (the owner's phone check)
2. PM grooms it, unless it is already groomed
3. If the PM lists questions for the owner, stop and report them
4. Engineer implements it
5. QA verifies it
6. On FAIL, back to step 4 with the QA comment as input
7. On PASS, report it and move to the next issue

Rules:

- Do not skip step 2
- The engineer does not close the issue
- QA does not fix the code, only outputs PASS or FAIL
- Stop after 3 FAILs on the same issue and report
- Only the owner closes issues