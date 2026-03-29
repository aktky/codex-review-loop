# Codex Review Loop with [Rigg](https://github.com/tryrigg/rigg)

Automated code review loop: Codex reviews your code, Claude fixes the findings, repeat until clean.

## Architecture

```
Claude Code (orchestrator)
  |
  |  /codex-review skill
  |  controls the outer loop
  |
  +---> rigg run codex-review-fix --headless
  |       |
  |       |  1. codex review (finds issues)
  |       |  2. claude fix (applies fixes)
  |       |
  |       +---> returns JSON with findings
  |
  |  findings > 0? ---> run again
  |  findings = 0? ---> done
```

Each iteration runs as an isolated rigg workflow, so codex and claude
contexts reset every cycle. No context window bloat even after many
iterations. Claude Code stays the orchestrator -- it reads the
structured JSON result and decides whether to loop.

## Setup

### 1. Install [Rigg](https://github.com/tryrigg/rigg)

```bash
curl -fsSL https://tryrigg.com/install | bash
```

### 2. Initialize Rigg in your project

```bash
cd /path/to/your/project
rigg init
```

This creates a `.rigg/` directory with example workflows and reference
docs (`workflow-syntax.md`, `schema-reference.md`, `examples.md`).

### 3. Add the workflow

Copy `codex-review-fix.yaml` into your project's `.rigg/` directory:

```bash
cp .rigg/codex-review-fix.yaml /path/to/your/project/.rigg/
```

### 4. Add the Claude Code skill

```bash
mkdir -p /path/to/your/project/.claude/skills/codex-review
cp .claude/skills/codex-review/SKILL.md /path/to/your/project/.claude/skills/codex-review/
```

### 5. Run

This skill runs `rigg` commands repeatedly in the background. To avoid
being prompted for permission on every `rigg history` / `rigg logs`
call, run Claude Code in auto-accept mode:

```bash
claude --dangerously-skip-permissions
```

Then type:

```
/codex-review
```

Claude Code will:
1. Launch `rigg run codex-review-fix --headless --output-format json` in the background
2. Monitor progress via `rigg logs` and report step completions
3. Parse the result, check if findings remain
4. Loop until all findings are resolved (max 5 iterations)
5. Report the outcome

## How it works

### The workflow (`.rigg/codex-review-fix.yaml`)

A single iteration of review and fix:

```yaml
id: codex-review-fix
steps:
  - id: review
    type: codex
    with:
      kind: review
      target:
        type: uncommitted

  - id: fix
    if: ${{ len(steps.review.result.findings) > 0 }}
    type: claude
    with:
      permission_mode: accept_edits
      prompt: |
        Fix these code review findings:
        ${{ toJSON(steps.review.result.findings) }}
```

- **review**: Codex reviews uncommitted changes and returns structured findings
- **fix**: If findings exist, Claude fixes them. Skipped if the code is clean.

### The skill (`.claude/skills/codex-review/SKILL.md`)

Claude Code reads this skill and acts as the loop controller:

1. Runs the workflow via `rigg run ... --headless --output-format json`
2. Gets back a JSON summary including each step's result
3. Checks if `review.result.findings` is empty
4. If not, runs again. If clean, stops and reports.

### Monitoring runs

Each workflow run is recorded. You can inspect progress and results:

```bash
rigg history                    # list all recorded runs
rigg history --status running   # check if a run is still active
rigg show <run_id>              # show details of a specific run
rigg logs                       # view step output of the latest run
rigg logs --step review         # view output of a specific step
```

The skill uses these commands to monitor background runs and report
step-level progress to the user while the workflow executes.

### Why this split?

- **Context isolation**: Each workflow run is a fresh process. Codex and Claude don't accumulate stale context across iterations.
- **Claude Code as orchestrator**: The parent agent holds minimal state (just "are there still findings?"), keeping its context window clean for decision-making.
- **Composable**: The workflow is a standalone unit. You can run it manually (`rigg run codex-review-fix`), from CI, or from any parent agent.

## Customization

### Review target

Change `target.type` in the workflow to control what gets reviewed:

```yaml
# Review uncommitted changes (default)
target:
  type: uncommitted

# Review all changes since a base branch
target:
  type: base
  branch: main
```

### Max iterations

Edit the skill's loop max (default 5) in `.claude/skills/codex-review/SKILL.md`.

### Models

Add `model` to the codex or claude steps:

```yaml
- id: review
  type: codex
  with:
    kind: review
    model: gpt-5.4
    target:
      type: uncommitted

- id: fix
  type: claude
  with:
    model: claude-opus-4-6
    permission_mode: accept_edits
    prompt: ...
```
