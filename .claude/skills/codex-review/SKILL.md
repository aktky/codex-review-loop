---
name: codex-review
description: Run codex review → claude fix loop until all findings are resolved
user-invocable: true
---

# Codex Review Loop

Each iteration runs a rigg workflow where codex reviews and claude fixes.
This skill controls the outer loop, re-running the workflow until codex
reports zero findings.

## Execution

Run the following loop (max 5 iterations):

### 1. Launch workflow

Run via Bash with `timeout: 600000` and `run_in_background: true`:
```
rigg run codex-review-fix --headless --output-format json
```

### 2. Monitor progress

While the workflow runs in the background:

1. Run `rigg history --status running --json` to confirm the run started
2. Use `rigg logs --json` to check step-level progress (defaults to the
   latest run)
3. Report each step's completion to the user as it finishes
   (e.g. "Step 1/2 `review` completed, 3 findings")
4. Poll at reasonable intervals based on the workflow's expected duration.
   Start with ~30 seconds, increase if steps are still in progress

### 3. Parse result

Once the workflow finishes, parse the JSON output. Find the step where
`id` is `"review"` in the `steps` array. Extract `result.findings`.

### 4. Decision

- `status` is `"failed"` -> stop, report the error
- review findings length is `0` -> all clean, stop the loop
- review findings length is `> 0` -> fix was applied, run again (step 1)

### 5. Max iterations

If max iterations reached with findings still remaining, report them
and ask the user how to proceed.

## Useful commands

These commands help inspect workflow runs:

- `rigg history` -- list all recorded runs
- `rigg history --status running` -- check if a run is still active
- `rigg show <run_id>` -- show details of a specific run
- `rigg logs` -- view step output of the latest run
- `rigg logs --step review` -- view output of a specific step

## Output

Report the number of iterations completed and whether all findings
were resolved. If findings remain, summarize them.
