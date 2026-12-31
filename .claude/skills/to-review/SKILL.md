---
name: to-review
description: Role of the worker in db-inventory. Use when the user writes $toreview, or asks to hand over finished work for a review or to answer the findings of a review. Describes the solved problem or feature in to_review.md, for a separate session.
---

# Worker: hand over the work for a review

You solved a problem or built a feature. Describe it in `db-inventory/to_review.md`, so that a separate session (the reviewer, skill `review-work`) can check it. The reviewer does not know this conversation: the entry has to make sense without it.

The file is local (ignored by git). If it is missing, create it with the heading `# To review`.

## A new entry

1. Without an argument, describe the work of this session that has no entry yet; with one (`$toreview layout`), only that. One entry for one problem. If later work changed something already described, update its entry instead of adding another one.
2. Look at the real changes (`git status`, `git diff`), not only at what you remember.
3. Add the entry at the end, with the next number, from the template below. Then tell the user in one line what was added.

Rules:

- Only finished work, after its checks were run.
- The problem first, then the solution: the reviewer has to be able to say that the solution is wrong, not only that the code is.
- Say honestly what was not checked. Say which decisions the user made, so that the reviewer does not question them again.
- Never write under `Review` and never approve your own work.
- Do not commit.

## Answering a review

For entries with the status `changes requested`: check each finding first, it may be wrong. Fix it, or explain why not, under `Answer`. A fix that changes the approved solution needs the acceptance of the user. Run the checks again and set the status back to `to review`.

## Status

`to review` → `approved`, or `changes requested` → (worker) → `to review`. The user removes approved entries after the commit.

## Template

```markdown
### <number>. <title>

- **Status:** to review
- **Base:** <commit the change starts from>
- **Files:** <the main ones>

**Problem.** What was wrong or missing, for whom, and how to see it.

**Solution.** What was done and why this way. Rejected options, if there were any.

**Decisions of the user.** What is settled.

**Checked.** What was run and with what result.

**Not checked / doubts.** Where to look first.

#### Review

#### Answer
```
