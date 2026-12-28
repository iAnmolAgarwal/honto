#!/bin/zsh
# build.sh <name>   gives studio/BRIEF-<name>.md to Astra on medium effort, outside the IDE. It may write only in this project.
cd "${0:A:h}/.." && codex exec -m gpt-6.3-astra -c model_reasoning_effort=medium -c 'approval_policy="never"' -s workspace-write --skip-git-repo-check -C "$PWD" -o "studio/look/REPORT-$1.md" - < "studio/BRIEF-$1.md" > "studio/look/astra-$1.log" 2>&1
