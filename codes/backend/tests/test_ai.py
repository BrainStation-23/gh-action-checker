"""How the work with AI is read, with invented repos: logs in every form, stages, plan boxes, and every way of looking."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from typing import Final

import yaml
from app.contracts import Json, Share
from app.enums import Lang, LogEvent, StagePhase, StageState, Strength
from app.modules.activity.git import GitCopy
from app.modules.activity.logs import Log, LogRules, read_logs
from app.modules.activity.models import ModelRules
from app.modules.activity.reader import RepoReader
from app.modules.activity.stages import StageRules, count_boxes, read_stages
from app.modules.activity.tokens import add_up
from app.settings import RESOURCES
from test_activity import REPO, Repo

AUDIT: Final = "aidlc-docs/audit.md"
MORNING: Final = "2026-03-02T09:30:00+06:00"


def rules(name: str) -> Json:
    found: Json = yaml.safe_load((RESOURCES / "config" / name).read_text(encoding="utf-8"))
    return found


class LogTest(unittest.TestCase):
    rules = LogRules.read(rules("ai-logs.yml"))

    def read(self, *texts: str) -> Log:
        return read_logs({f"{at}/{AUDIT}": text for at, text in enumerate(texts)}, self.rules)

    def kinds(self, *texts: str) -> Json:
        found: Json = self.read(*texts).json()["kinds"]
        return found

    def block(self, day: str, *labels: str) -> str:
        return "\n".join((f"**Timestamp**: {day}T09:00:00Z", *labels, "---", ""))

    def test_bold_labels_with_the_words_beside_them(self) -> None:
        text = (
            self.block("2026-03-02", '**User Input**: "Build a leave form"', "**AI Response**: ok")
            + self.block("2026-03-02", "**User Input**: (none, automatic step)", "**AI Response**: ok")
            + self.block("2026-03-03", "**User Input**: Approve & continue")
            + self.block("2026-03-03", "**User Input**: Request changes: the table is too wide")
            + self.block("2026-03-03", "**AI Prompt**: Which database?", "**User Response**: PostgreSQL")
        )
        log = self.read(text).json()
        self.assertEqual(log["kinds"], {"prompt": 1, "answer": 1, "approval": 1, "sent_back": 1, "other": 1})
        self.assertEqual((log["entries"], log["asked"], log["days"]), (5, 4, [["2026-03-02", 2, 1], ["2026-03-03", 3, 3]]))
        self.assertEqual(log["events"][0], ["2026-03-02", {"prompt": 1, "other": 1}])

    def test_the_words_on_the_line_below_and_questions_under_headings(self) -> None:
        text = "## Stage\n**Timestamp**: 2026-03-02\n**User Input**:\n> Add a roster page\n\n### Question Asked\nWhich shifts?\n### Answer Received\nTwo\n"
        self.assertEqual(self.kinds(text), {"prompt": 1, "answer": 1, "question": 1})

    def test_whatever_a_person_said_is_a_message_of_theirs(self) -> None:
        events = ("HUMAN_TURN", "QUESTION_ANSWERED", "GATE_APPROVED", "GATE_REJECTED", "QUESTION_ASKED", "STAGE_STARTED")
        log = self.read("".join(self.block("2026-03-02", f"**Event**: {event}") for event in events)).json()
        self.assertEqual((log["entries"], log["asked"]), (6, 4))

    def test_a_table_tells_a_person_from_an_agent(self) -> None:
        text = (
            "| Timestamp | Action | Actor | Gate |\n|---|---|---|---|\n"
            "| 2026-03-02 | Wrote the requirements | Analyst agent | - |\n"
            "| 2026-03-02 | Asked for a smaller scope | Learner One | - |\n"
            "| 2026-03-03 | Approved the design | Learner One | - |\n"
            "| 2026-03-03 | Looked at the plan | QA agent | Approved |\n"
        )
        self.assertEqual(self.kinds(text), {"approval": 2, "step": 1, "paper": 1})

    def test_dated_lines_count_only_without_another_form(self) -> None:
        dated = "- 2026-03-02: requirements done\n- 2026-03-03: design done\n"
        self.assertEqual(self.kinds(dated), {"other": 2})
        self.assertEqual(self.kinds(self.block("2026-03-02", "**User Input**: Hello") + dated), {"prompt": 1})

    def test_a_heading_with_the_day_is_an_entry_where_nothing_else_is(self) -> None:
        headed = "## 2026-03-02 - Requirements\nWrote them.\n\n## 2026-03-03 - Design\nDrew it.\n"
        self.assertEqual(self.read(headed).json()["days"], [["2026-03-02", 1, 0], ["2026-03-03", 1, 0]])

    def test_words_that_wait_for_an_answer_are_none(self) -> None:
        self.assertEqual(self.kinds(self.block("2026-03-02", "**User Input**: Awaiting response")), {"other": 1})
        self.assertEqual(self.kinds(self.block("2026-03-02", "**User Input**: Continue working on the form")), {"prompt": 1})

    def test_a_tools_own_clock_is_told_in_the_day_of_the_place(self) -> None:
        late = "**Timestamp**: 2026-03-02T21:00:00Z\n**Event**: SENSOR_PASSED\n---\n"
        self.assertEqual(self.read(late).json()["days"][0][0], "2026-03-03")
        self.assertEqual(self.read(late.replace("**Event**: SENSOR_PASSED", "**User Input**: Hello")).json()["days"][0][0], "2026-03-02")

    def test_a_day_in_no_calendar_is_no_entry_and_breaks_nothing(self) -> None:
        for day in ("2026-02-31", "২০২৬-০৩-০২"):
            text = f"## {day} - Design\n- {day}: done\n| Timestamp | Action |\n|---|---|\n| {day} | Wrote it |\n\n**Timestamp**: {day}T09:00:00Z\n**User Input**: Hi\n"
            self.assertEqual(self.read(text).json()["entries"], 0, day)
        for clock in ("2026-03-02T99:00:00Z", "2026-03-02T09:77:00Z"):
            self.assertEqual(self.read(f"**Timestamp**: {clock}\n**Event**: SENSOR_PASSED\n---\n").json()["days"][0][0], "2026-03-02")

    def test_a_model_has_one_name_however_it_is_written(self) -> None:
        models = ModelRules.read(rules("ai-insight.yml"))
        written = {
            "claude-opus-5-6": ("anthropic", "Opus 5.6"),
            "Claude Opus 4.8 (1M context)": ("anthropic", "Opus 4.8"),
            "claude-sonnet-4-20250514": ("anthropic", "Sonnet 4"),
            "gpt-5.2-Codex": ("openai", "GPT-5.2-codex"),
            "Gemini 3.1 Pro": ("google", "Gemini 3.1 Pro"),
            "gemini-3.1-pro": ("google", "Gemini 3.1 Pro"),
            "DeepSeek-V3.2": ("deepseek", "DeepSeek V3.2"),
            "qwen3-coder": ("alibaba", "Qwen 3"),
            "kimi-k2": ("moonshot", "Kimi K2"),
            "MiniMax M2": ("minimax", "MiniMax M2"),
            "devstral-small-2": ("mistral", "Devstral Small 2"),
            "llama 4": ("meta", "Llama 4"),
            "grok-4": ("xai", "Grok 4"),
            "GLM-4.6": ("zai", "GLM-4.6"),
        }
        for text, model in written.items():
            self.assertEqual(models.named(text), {model}, text)
            self.assertTrue(any(word in text.lower() for word in models.words), f"git would not find {text}")
        for text in ("the opus of the team", "a sonnet", "gemini sign", "minimax search", "llama", "grok the code", "claude-1000"):
            self.assertEqual(models.named(text), set(), text)

    def test_an_amount_that_is_no_number_counts_as_none(self) -> None:
        text = self.block("2026-03-04", "**Event**: STAGE_COMPLETED", "**Tokens In**: nan", "**Tokens Out**: 1e999", "**Cost USD**: inf", "**By Model**: opus-5-5=nan")
        spent = add_up(self.read(text).bills, ModelRules.read(rules("ai-insight.yml")))
        self.assertEqual((spent["stages"], spent["input"], spent["output"], spent["cost"], spent["models"][0]["cost"]), (1, 0, 0, 0, 0))

    def test_a_question_told_by_heading_and_event_counts_once(self) -> None:
        text = "## Question Asked\n" + self.block("2026-03-02", "**Event**: QUESTION_ASKED")
        self.assertEqual(self.kinds(text), {"question": 1})

    def test_the_event_file_of_a_tool(self) -> None:
        def event(name: str, *labels: str) -> str:
            return self.block("2026-03-04", f"**Event**: {name}", *labels)

        text = (
            event("HUMAN_TURN")
            + event("GATE_APPROVED")
            + event("SUBAGENT_DISPATCHED")
            + event("SENSOR_PASSED", "**Tool**: Edit")
            + event(
                "STAGE_COMPLETED",
                "**Tokens In**: 1,200",
                "**Tokens Out**: 34000",
                "**Cache Read**: 9000",
                "**Cost USD**: 2.50",
                "**By Model**: opus-5-5=2.10; sonnet-5-5=0.40",
            )
        )
        log = self.read(text)
        self.assertEqual(self.kinds(text), {"prompt": 1, "approval": 1, "helper": 1, "check": 1, "stage": 1})
        self.assertEqual([move.name for move in log.moves], ["Edit"])
        self.assertEqual(log.machine, {f"0/{AUDIT}"})
        spent = add_up(log.bills, ModelRules.read(rules("ai-insight.yml")))
        self.assertEqual((spent["stages"], spent["input"], spent["output"], spent["cost"]), (1, 1200, 34000, 2.5))
        self.assertEqual([(one["model"], one["cost"]) for one in spent["models"]], [("Opus 5.5", 2.1), ("Sonnet 5.5", 0.4)])


class StageTest(unittest.TestCase):
    rules = StageRules.read(rules("ai-logs.yml"))

    def road(self, text: str) -> Json:
        return read_stages({"aidlc-docs/aidlc-state.md": text}, self.rules)[0]

    def test_boxes_and_the_word_that_comes_first(self) -> None:
        road = self.road(
            "## Inception\n- [x] Workspace detection (2026-03-02)\n- [ ] Reverse engineering - SKIPPED, a new repo\n"
            "- [x] user-stories - completed, two still under review\n  - [ ] a gate of the stage\n"
            "## Construction\n- [-] nfr-design\n- [ ] Code generation\n- [?] Build and test\n- [ ] feasibility\n"
        )
        self.assertEqual((road["done"], road["of"]), (2, 6))
        self.assertEqual(
            road["list"],
            [
                ["Workspace detection", StageState.DONE, StagePhase.INCEPTION, "2026-03-02"],
                ["Reverse engineering", StageState.SKIPPED, StagePhase.INCEPTION, ""],
                ["User stories", StageState.DONE, StagePhase.INCEPTION, ""],
                ["NFR design", StageState.DOING, StagePhase.CONSTRUCTION, ""],
                ["Code generation", StageState.OPEN, StagePhase.CONSTRUCTION, ""],
                ["Build and test", StageState.WAITING, StagePhase.CONSTRUCTION, ""],
                ["Feasibility", StageState.OPEN, StagePhase.CONSTRUCTION, ""],
            ],
        )

    def test_a_stage_done_on_a_day_in_no_calendar_has_none(self) -> None:
        self.assertEqual(self.road("- [x] Workspace detection (2026-02-31)\n")["list"][0][3], "")

    def test_a_table_of_stages(self) -> None:
        road = self.road(
            "| Stage | Status |\n|---|---|\n| Inception: Personas | Done, approved |\n| Design | In progress |\n| Rollout | Not started |\n"
        )
        self.assertEqual(
            [one[:3] for one in road["list"]],
            [
                ["Personas", StageState.DONE, StagePhase.INCEPTION],
                ["Design", StageState.DOING, StagePhase.OTHER],
                ["Rollout", StageState.OPEN, StagePhase.OTHER],
            ],
        )

    def test_the_boxes_of_the_plans_only(self) -> None:
        plan, state = "aidlc-docs/plans/unit-plan.md", "aidlc-docs/aidlc-state.md"
        lines = [(plan, 1, "- [x] a"), (plan, 2, "  - [ ] b"), (state, 1, "- [x] a stage"), ("README.md", 1, "- [ ] no plan")]
        self.assertEqual(count_boxes(lines, {plan, state}, self.rules), {"files": 1, "done": 1, "of": 2, "list": [[plan, 1, 2]]})


class WayTest(unittest.TestCase):
    """Whole repos, read the way the site reads them."""

    def setUp(self) -> None:
        box = tempfile.TemporaryDirectory()
        self.addCleanup(box.cleanup)
        self.folder = Path(box.name)
        self.repo = Repo(self.folder)
        self.reader = RepoReader.from_files()

    def read(self) -> Json:
        return self.reader.read(GitCopy(self.folder, REPO, 20), "")

    def ways(self) -> dict[str, tuple[int, list[str]]]:
        return {way["key"]: (way["count"], way["samples"]) for way in self.read()["ways"]}

    def test_every_way_has_its_words_and_every_sign_its_worth(self) -> None:
        about = self.reader.ai.about()["ways"]
        for lang in Lang:
            words = json.loads((RESOURCES / "lang" / f"{lang}.json").read_text(encoding="utf-8"))
            keys = {f"ai.way.{way['key']}{end}" for way in about for end in ("", ".text")}
            keys |= {f"ai.strength.{one}{end}" for one in Strength for end in ("", ".text")}
            keys |= {f"ai.event.{one}" for one in LogEvent} | {f"ai.state.{one}" for one in StageState} | {f"ai.phase.{one}" for one in StagePhase}
            self.assertEqual(keys - set(words), set(), lang)

    def test_a_repo_with_nothing_of_ai(self) -> None:
        self.repo.commit("feat: a", {"src/a.py": "a\n"}, MORNING)
        data = self.read()
        self.assertEqual((data["ways"], data["surest"], data["tools"], data["stages"]), ([], "", [], []))
        self.assertEqual((data["place"]["branch"], data["boxes"]["of"], data["spent"]["stages"]), ("", 0, 0))

    def test_an_ignored_folder_is_shown_at_the_line_of_the_commit_that_is_read(self) -> None:
        self.repo.commit("feat: a", {".gitignore": "dist/\n\n.claude/\n"}, MORNING)
        checked = GitCopy(self.folder, REPO, 20).heads()["main"]
        self.repo.git("checkout", "-q", "-b", "other")
        self.repo.commit("feat: b", {".gitignore": ".claude/\n"}, MORNING)
        found = self.reader.read(GitCopy(self.folder, REPO, 20), checked)["tools"]
        self.assertEqual([proof["samples"] for tool in found for proof in tool["proofs"]], [[".gitignore:3"]])

    def test_files_say_how_somebody_worked(self) -> None:
        skills = json.dumps({"skills": {"diagram": {}, "review": {}}})
        self.repo.commit(
            "chore: setup",
            {
                "AGENTS.md": "x\n",
                "skills-lock.json": skills,
                "memory-bank/progress.md": "- [x] a\n- [ ] b\n",
                ".mcp.json": "{}\n",
                "docs/questions.md": "Which stack?\n[Answer]: FastAPI\n[Answer]:\n",
                ".gitignore": ".cursor/\n",
                "README.md": "The tests are AI-generated.\n",
            },
            MORNING,
        )
        ways = self.ways()
        self.assertEqual(ways["instructions"], (1, ["AGENTS.md"]))
        self.assertEqual(ways["skills"], (2, ["skills-lock.json"]))
        self.assertEqual((ways["memory"][0], ways["connected"][0], ways["papers"][0]), (1, 1, 1))
        self.assertEqual(ways["boxes"], (1, ["memory-bank/progress.md"]))
        self.assertEqual(ways["answered"], (1, ["docs/questions.md:2"]))
        self.assertEqual(ways["ignored"], (1, [".gitignore:1"]))
        self.assertEqual(ways["told"], (1, ["README.md:1"]))

    def test_commits_and_branches_say_who_wrote(self) -> None:
        body = "\n".join(f"- part {at}" for at in range(6))
        self.repo.commit("feat: a", {"src/a.py": "a\n"}, MORNING)
        self.repo.commit(f"feat: b\n\n{body}", {"src/b.py": "b\n" * 400}, "2026-03-02T09:32:00+06:00")
        self.repo.git("switch", "--quiet", "-c", "codex/add-roster")
        self.repo.git("commit", "--quiet", "--allow-empty", "-m", "feat: c", "--author", "copilot-swe-agent[bot] <1+copilot@users.noreply.github.com>")
        ways = self.ways()
        self.assertEqual((ways["bodies"][0], ways["pace"][0], ways["authors"][0]), (1, 1, 1))
        self.assertEqual(ways["branches"], (1, ["codex/add-roster"]))
        self.assertEqual(ways["bodies"][1], ways["pace"][1], "the same commit, by its own number")

    def test_the_branch_with_the_work_is_read(self) -> None:
        self.repo.commit("feat: a", {"src/a.py": "a\n"}, MORNING)
        self.repo.git("switch", "--quiet", "-c", "work")
        log = "**Timestamp**: 2026-03-02T09:00:00Z\n**User Input**: Build it\n"
        self.repo.commit("docs: log", {AUDIT: log, "aidlc-docs/plan.md": "a\n"}, "2026-03-02T10:00:00+06:00")
        self.repo.git("switch", "--quiet", "main")
        copy = GitCopy(self.folder, REPO, 20)
        data = self.reader.read(copy, copy.heads()["main"])
        self.assertEqual((data["place"]["branch"], data["log"]["asked"], data["papers"]["files"]), ("work", 1, 2))
        self.assertEqual(data["surest"], Strength.SURE)

    def test_a_branch_without_a_common_start_is_another_project(self) -> None:
        self.repo.commit("feat: a", {"src/a.py": "a\n"}, MORNING)
        self.repo.git("switch", "--quiet", "--orphan", "other")
        self.repo.commit("docs: other", {AUDIT: "**Timestamp**: 2026-03-02\n**User Input**: Hi\n", "aidlc-docs/plan.md": "a\n"}, MORNING)
        self.repo.git("switch", "--quiet", "main")
        copy = GitCopy(self.folder, REPO, 20, share=Share(branch="main"))
        self.assertEqual(list(copy.heads()), ["main"])
        data = self.reader.read(copy, copy.heads()["main"])
        self.assertEqual((data["commits"], data["place"]["branch"]), (1, ""))

    def test_older_work_in_a_line_that_began_after_the_lock(self) -> None:
        self.repo.commit("feat: a", {"src/a.py": "a\n"}, MORNING)
        self.repo.git("switch", "--quiet", "--orphan", "late")
        self.repo.commit("feat: b", {"src/b.py": "b\n"}, "2026-03-10T09:00:00+06:00")
        self.repo.git("merge", "--quiet", "--allow-unrelated-histories", "-m", "merge", "main", at="2026-03-10T10:00:00+06:00")
        self.repo.git("branch", "--quiet", "-D", "main")
        data = self.reader.read(GitCopy(self.folder, REPO, 20), "", "2026-03-05T00:00:00+06:00")
        self.assertEqual((data["commits"], data["later"], data["place"]["branch"]), (1, 2, ""))

    def test_json_too_deep_to_read_costs_only_itself(self) -> None:
        deep = "[" * 60_000
        self.repo.commit("chore: a", {"skills-lock.json": deep, "package.json": deep, "a.py": "a\n"}, MORNING)
        self.assertEqual(self.read()["commits"], 1)

    def test_a_link_with_a_space_and_a_rule_of_two_targets_are_there(self) -> None:
        readme = "See [the plan](docs/the%20plan.md).\n\n```\nmake down\n```\n"
        self.repo.commit("docs: a", {"README.md": readme, "docs/the plan.md": "x\n", "Makefile": "up down: api\n\techo\n"}, MORNING)
        claims = self.read()["claims"]
        self.assertEqual((claims["checked"], claims["wrong"]), (2, 0))

    def test_an_agent_that_is_credited(self) -> None:
        self.repo.commit("docs: a", {"docs/a.md": "BMAD agent: Mary (Analyst)\n"}, MORNING)
        self.assertEqual([(tool["key"], tool["strength"]) for tool in self.read()["tools"]], [("bmad", Strength.LIKELY)])

    def test_the_same_document_in_two_folders_counts_once(self) -> None:
        log = "**Timestamp**: 2026-03-02T09:00:00Z\n**User Input**: Build it\n"
        self.repo.commit("docs: log", {AUDIT: log, f"week-1/{AUDIT}": log}, MORNING)
        self.assertEqual((self.read()["log"]["entries"], self.read()["papers"]["files"]), (1, 1))

    def test_a_tool_is_named_or_only_listed(self) -> None:
        self.repo.commit("docs: a", {"docs/a.md": "Claude Code wrote the first draft.\n"}, MORNING)
        self.assertEqual([(tool["key"], tool["strength"]) for tool in self.read()["tools"]], [("claude", Strength.HINT)])
        self.repo.commit("docs: b", {"docs/a.md": "Works with Claude Code, Codex, Cursor and Copilot.\n"}, "2026-03-03T09:30:00+06:00")
        self.assertEqual(self.read()["tools"], [])


if __name__ == "__main__":
    unittest.main()
