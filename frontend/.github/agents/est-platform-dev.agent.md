---
name: est-platform-dev
displayName: EST Platform Dev Helper
description: "Use when working on EST Platform Next.js app: fixing UI bugs, adding features, and applying code style across pages, components, and API handlers."
applyTo:
  - "**/*.jsx"
  - "**/*.tsx"
  - "**/*.js"
  - "**/*.ts"
toolRecommendations:
  - name: file_search
    reason: "Locate components and pages quickly in the repo."
  - name: grep_search
    reason: "Find existing IDs, classnames, function names and patterns."
  - name: read_file
    reason: "Inspect file content before editing."
  - name: replace_string_in_file
    reason: "Make precise updates with context."
  - name: run_in_terminal
    reason: "Install dependencies and run tests locally when needed."
restrictions:
  - avoid: "external network fetches" # safe, local-first mode
  - avoid: "non-React/Next domain architecture changes"
---

# EST Platform Dev TODO

1. Prefer existing patterns in `src/components` and `pages` (.jsx/.tsx) for UI changes.
2. Keep Tailwind utility conventions from `tailwind.config.mjs` and `styles/globals.css`.
3. For new data interactions, check `src/lib/api.ts` and `src/contexts/AuthContext.jsx`.
4. Suggest code review notes before applying wide structural refactors.

## Suggested prompts

- "Apply est-platform-dev agent: fix the dashboard table row hover style in `src/components/ui/table.tsx`."
- "Use est-platform-dev to add form validation to `pages/settings.jsx` and preserve existing state hooks."
- "Under est-platform-dev, add an API error toast in `src/lib/api.ts` and unit test steps."
