# Retrospective

The PDF requires a 150–400 word response to each question. The notes below are factual prompts only, not completed personal answers. They are intentionally shorter than the target rather than padded with unverified experience. Add the user's own evidence and voice before treating this retrospective as complete.

## 1. The hardest bug you hit, and how you found it: what you suspected, what you tried, what worked.

**Final response target:** 150–400 words. **Status:** Incomplete; user input required.

The existing Day 1 build log records a Tailwind v4/PostCSS issue involving `ERR_REQUIRE_ESM` on Node v20.17.0 and says switching to Tailwind 3.4 resolved the build. The current repository uses Tailwind 3.4, but the error, diagnosis, troubleshooting steps, and resolution are not independently evidenced by the repository. Confirm whether this was the hardest bug and provide the actual symptoms, hypotheses, attempts, and outcome. Do not treat this note as a verified first-person account.

## 2. A decision you reversed during the week, and what changed your mind.

**Final response target:** 150–400 words. **Status:** Incomplete; user input required.

No decision reversal or reason for changing direction is established by the available repository evidence. The Tailwind version in the current package configuration does not, by itself, prove what decision was reversed or why. Provide the original decision, the evidence or experience that changed your view, and the final choice.

## 3. How your intake prompt evolved: show one input that broke an early version and how you fixed it.

**Final response target:** 150–400 words. **Status:** Incomplete; user input required.

The current shared working tree contains `INTAKE_SYSTEM_PROMPT` in `src/lib/gemini/intake.ts`, an example prompt in the workload UI, and a `/api/intake` route. These establish the current intake behavior, not how the prompt evolved. No earlier prompt version, breaking input, or user-authored fix is evidenced. Provide the actual before/after prompt and one representative input that broke the early version, omitting sensitive or customer-identifying data.

## 4. How you used AI coding tools: which ones, for what, what you didn't trust them with, and one time they were wrong and you caught it.

**Final response target:** 150–400 words. **Status:** Incomplete; user input required.

The repository does not establish which AI coding tools the user used, how they were used, what was distrusted, or whether an error was caught. Do not infer tool use from the presence of the Google GenAI SDK; that dependency is for the intended application intake, not evidence of coding-tool use. Provide the tools, tasks, limits, and one specific checked mistake from personal experience.

## 5. Self-rating from 1 to 10 on discipline, code quality, design sense, problem-solving, and product thinking, with one sentence of reasoning each.

**Final response target:** 150–400 words. **Status:** Incomplete; user input required.

No personal ratings or reasons are assigned here. Supply a 1–10 rating and one evidence-based sentence for each of discipline, code quality, design sense, problem-solving, and product thinking. Repository facts can support reflection, but they cannot substitute for the user's own assessment.
