"""The software factory's world: the handbook, a clock, the board, the steps of the protocol, the gate
in front of main, and the end of a shift.

  command: [python, factory.py, --minutes, 240]

The agents get these tools:
  handbook      how the team works: HANDBOOK.md, from this folder
  time_left     how many minutes the shift has left
  board         the work as GitHub has it now: the issues in work, and the pull requests into main
  start         a developer's: take a queued issue
  grades        a tester's: write an issue's "Done when"
  ask           anyone's: an issue waits on the owner
  merge         a developer's: the only way into main
  close_shift   the lead's: the queue is empty, the shift is over

It writes the protocol's labels through the Deliverator's board and in no other way, so that the
rules of protocol.md hold whatever an agent tries. The team's own labels, for who has what and how a
review and a test went, are the agents' to set, as the handbook says.

Until the shift is closed or the time is up it keeps the run open, even when every agent is asleep,
and every --nudge minutes it shows the lead the board. It wakes nobody else: they wake each other.

It also makes, when the shift starts, what the team needs and no commit holds: the team's labels, the
team's log, and a folder for each developer and tester, .work/<name>/, a worktree of the project.

What it does NOT do: it cannot stop an agent from calling `gh pr merge` itself, since every agent has
the owner's login. It tells the lead about every merge that did not come through here.
"""
import json
import math
import re
import subprocess
import sys
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

from mcp import args, send, serve, show

HERE = Path(__file__).resolve().parent
began = time.time()
closed = threading.Event()
prepared = threading.Event()
trouble = []                      # what went wrong while the shift was prepared

# The team's own labels. The protocol's are the board's, and are never named here.
REVIEW = ("needs-review", "review-passed", "review-failed")
TEST = ("needs-test", "test-passed", "test-failed")
BLOCKED, FOLLOW_UP, LOG = "blocked", "follow-up", "team-log"
OWN = {
    REVIEW[0]: "A reviewer is asked", REVIEW[1]: "The review found nothing that must be fixed",
    REVIEW[2]: "The review found something that must be fixed",
    TEST[0]: "A tester is asked", TEST[1]: "Every line of Done when holds",
    TEST[2]: "A line of Done when does not hold",
    BLOCKED: "Waits for another issue, named in a comment",
    FOLLOW_UP: "Left over from a review: in nobody's queue until the owner says go",
    LOG: "The team's log: each shift's plan and report",
}


def options(parser):
    parser.add_argument("--minutes", type=float, default=240)
    parser.add_argument("--nudge", type=float, default=10)
    parser.add_argument("--lead", default="lead")
    parser.add_argument("--repo", help="owner/name, when it is not the repo of the project's folder")
    parser.add_argument("--branch", default="main")


a = args(options)
NOTES = a.dir / "factory.json"   # which merges came through the gate, and which others the lead was told about


def plugin():
    """Where the Deliverator is on this machine: each d9r command writes it down."""
    try:
        home = Path((Path.home() / ".d9r" / "home").read_text(encoding="utf-8").strip())
    except OSError:
        return None
    return home if (home / "scripts" / "board.py").is_file() else None


PLUGIN = plugin()
if PLUGIN:
    sys.path.insert(0, str(PLUGIN / "scripts"))
    import board as rules          # the protocol's labels and gates, from the one place that names them
    IN_WORK = (rules.QUEUED, rules.IN_PROGRESS, rules.READY, rules.NEEDS_OWNER, BLOCKED)
NO_PLUGIN = ("The Deliverator is not found on this machine, so nothing can be written on the board. Tell the lead, "
             "who tells the operator: run any d9r command once, then start the shift again.")

try:
    PROJECT = Path(json.loads((a.dir.parent / "project.json").read_text(encoding="utf-8"))["path"])
except (OSError, ValueError, KeyError):
    PROJECT = None

TOOLS = [
    {"name": "handbook", "description": "How this team works. Read all of it once, before your first piece of work.",
     "inputSchema": {"type": "object", "properties": {}}},
    {"name": "time_left", "description": "How many minutes the shift has left.",
     "inputSchema": {"type": "object", "properties": {}}},
    {"name": "board", "description": "The work as GitHub has it now: every issue in work with its labels (who has "
     "it, where it stands, its priority), and the pull requests into main.",
     "inputSchema": {"type": "object", "properties": {}}},
    {"name": "start", "description": "Only a developer: take a queued issue. It becomes yours and in progress. It is "
     "refused when the owner has not said go, and for a P0 whose Done when the owner has not approved.",
     "inputSchema": {"type": "object", "properties": {"issue": {"type": "integer"}}, "required": ["issue"]}},
    {"name": "grades", "description": "Only a tester: write an issue's Done when into the issue. `checks` is the "
     "list, one check a line, each one something a person or a script can see. For a P0 the owner is asked to approve it.",
     "inputSchema": {"type": "object", "properties": {"issue": {"type": "integer"}, "checks": {"type": "string"}},
                     "required": ["issue", "checks"]}},
    {"name": "ask", "description": "An issue cannot go on without the owner. `question` holds the question, the "
     "options, and what you do without an answer and from when. The issue then waits on the owner; take other work.",
     "inputSchema": {"type": "object", "properties": {"issue": {"type": "integer"}, "question": {"type": "string"}},
                     "required": ["issue", "question"]}},
    {"name": "merge", "description": "Only the developer whose pull request it is: merge it into main. It must carry "
     "your label, `review-passed` and `test-passed`, name its issue with Refs, and not conflict with main. `see` says "
     "what changed for a person who uses the project and how to see it in one minute. When the issue waits for the "
     "owner's yes, nothing is merged: the owner is asked, and you call merge again once it is accepted. This is the "
     "only way into main.",
     "inputSchema": {"type": "object", "properties": {"pull": {"type": "integer", "description": "the pull request's number"},
                                                      "see": {"type": "string"}}, "required": ["pull", "see"]}},
    {"name": "close_shift", "description": "Only the lead: the shift is over. Call it after the report is in the "
     "team's log. If issues are still in work, say in `reason` why the shift ends anyway.",
     "inputSchema": {"type": "object", "properties": {"reason": {"type": "string"}}}},
]


def left():
    return a.minutes - (time.time() - began) / 60


def clock():
    minutes = left()
    return "Time is up." if minutes <= 0 else f"{math.ceil(minutes)} of {a.minutes:g} minutes left."


def run(*cmd, cwd=None):
    done = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=300, cwd=cwd)
    return done.returncode, (done.stdout or "").strip(), (done.stderr or "").strip()


def gh(*parts, read=True):
    code, out, err = run("gh", *parts, "-R", a.repo)
    if code:
        raise RuntimeError((err or "gh failed")[:400])
    return json.loads(out or "[]") if read else out


def tidy(caller, branch):
    """After a merge: the branch goes, here and on GitHub, and the developer's folder is back on today's main.
    Nothing in here undoes a merge, so it never fails one: it says what it could not clear."""
    left = []
    try:
        if branch and branch != a.branch:
            code, _, err = run("git", "push", "-q", "origin", "--delete", branch, cwd=PROJECT)
            if code and "remote ref does not exist" not in err:
                left.append(f"the branch {branch} on GitHub ({err[:120]})")
        folder = PROJECT / ".work" / caller
        if folder.is_dir():
            run("git", "fetch", "-q", "--prune", "origin", cwd=folder)
            if run("git", "status", "--porcelain", cwd=folder)[1]:
                left.append(f"changes that are not committed in {folder}")
            else:
                run("git", "checkout", "-q", "--detach", f"origin/{a.branch}", cwd=folder)
                if branch and branch != a.branch:
                    run("git", "branch", "-q", "-D", branch, cwd=folder)
        # the owner's own copy: brought up to the merge when that can lose nothing, and left alone otherwise
        if run("git", "branch", "--show-current", cwd=PROJECT)[1] == a.branch and not run("git", "status", "--porcelain", "--untracked-files=no", cwd=PROJECT)[1]:
            run("git", "fetch", "-q", "origin", cwd=PROJECT)
            run("git", "merge", "-q", "--ff-only", f"origin/{a.branch}", cwd=PROJECT)
    except Exception as error:  # noqa: BLE001
        left.append(f"{type(error).__name__}: {error}")
    return "; ".join(left)


def step(*parts, text=None):
    """One step of the protocol, through the Deliverator's board. (what it said, refused or failed)"""
    cmd = [sys.executable, str(PLUGIN / "scripts" / "board.py"), "--repo", a.repo, *map(str, parts)]
    if text is not None:
        page = a.dir / "text.md"
        page.write_text(text.strip() + "\n", encoding="utf-8")
        cmd += ["--body-file", str(page)]
    code, out, err = run(*cmd)
    return (out or err or "the board said nothing"), bool(code)


def notes():
    try:
        return json.loads(NOTES.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"merged": [], "told": []}


def keep(data):
    NOTES.write_text(json.dumps(data), encoding="utf-8")


def ago(stamp):
    minutes = (datetime.now(timezone.utc) - datetime.fromisoformat(stamp.replace("Z", "+00:00"))).total_seconds() / 60
    return f"{minutes:.0f} min ago" if minutes < 120 else f"{minutes / 60:.0f} h ago"


def names(item):
    return sorted(label["name"] for label in item["labels"])


def needs_folder(agent):
    return agent.startswith(("dev-", "tester-"))


def prepare():
    """What a shift needs and no commit holds. Runs beside the tools: `start` waits for it."""
    try:
        if not a.repo:
            code, out, err = run("gh", "repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner", cwd=PROJECT)
            if code:
                raise RuntimeError(f"the project's repo on GitHub could not be found: {err[:200]}")
            a.repo = out
        for name, about in {**OWN, **{agent: "Whose it is" for agent in a.agents}}.items():
            run("gh", "label", "create", name, "--description", about, "--color", "D4C5F9", "-R", a.repo)  # exists: fine
        if not gh("issue", "list", "--state", "open", "--label", LOG, "--json", "number"):
            gh("issue", "create", "--title", "The team's log", "--label", LOG, "--body",
               "**factory:** each shift's plan and report are comments here. It is nobody's work and is never closed.",
               read=False)
        code, top, err = run("git", "rev-parse", "--path-format=absolute", "--git-common-dir", cwd=PROJECT)
        ignore = Path(top) / "info" / "exclude"
        if code == 0 and ".work/" not in (ignore.read_text(encoding="utf-8").splitlines() if ignore.is_file() else []):
            ignore.parent.mkdir(exist_ok=True)
            with ignore.open("a", encoding="utf-8") as handle:
                handle.write("\n.work/\n")
        run("git", "fetch", "-q", "origin", cwd=PROJECT)
        for agent in filter(needs_folder, a.agents):
            folder = PROJECT / ".work" / agent
            if not folder.is_dir():
                code, _, err = run("git", "worktree", "add", "-q", "--detach", str(folder), f"origin/{a.branch}", cwd=PROJECT)
                if code:
                    trouble.append(f"no folder for {agent}: {err[:200]}")
            elif not run("git", "status", "--porcelain", cwd=folder)[1] and not run("git", "branch", "--show-current", cwd=folder)[1]:
                run("git", "checkout", "-q", "--detach", f"origin/{a.branch}", cwd=folder)   # idle and clean: today's main
    except Exception as error:  # noqa: BLE001 - said to whoever asks next, not a reason to end the run
        trouble.append(f"{type(error).__name__}: {error}")
    prepared.set()


def issues_in_work():
    found = gh("issue", "list", "--state", "open", "--limit", "300", "--json", "number,title,labels,updatedAt")
    work = [i for i in found if set(names(i)) & set(IN_WORK)]
    rest = [i for i in found if not set(names(i)) & set(IN_WORK) and LOG not in names(i)]
    return work, rest


def pulls():
    return gh("pr", "list", "--base", a.branch, "--state", "all", "--limit", "40",
              "--json", "number,title,labels,state,headRefName,updatedAt,mergedAt")


def board():
    work, rest = issues_in_work()
    order = {name: place for place, name in enumerate(
        (rules.NEEDS_OWNER, rules.READY, rules.IN_PROGRESS, rules.QUEUED, BLOCKED))}

    def place(issue):
        mine = names(issue)
        return (min((order[n] for n in mine if n in order), default=9), rules.priority(mine) or "P9", issue["number"])

    lines = [f"The work of {a.repo}, branch {a.branch}. {clock()}", "", f"ISSUES IN WORK ({len(work)})"]
    for issue in sorted(work, key=place):
        lines.append(f"  #{issue['number']} [{', '.join(names(issue))}]: {issue['title']} (changed {ago(issue['updatedAt'])})")
    lines.append(f"  and {len(rest)} open issue(s) the owner has not queued: nobody's work.")
    every = pulls()
    live = [p for p in every if p["state"] == "OPEN"]
    done = [p for p in every if p["state"] == "MERGED" and "h ago" not in ago(p["mergedAt"])]
    lines += ["", f"PULL REQUESTS into {a.branch}: {len(live)} open, {len(done)} merged in the last two hours"]
    for pull in sorted(live, key=lambda p: p["number"]):
        lines.append(f"  #{pull['number']} [{', '.join(names(pull)) or 'no label'}] open, branch {pull['headRefName']}: "
                     f"{pull['title']} (changed {ago(pull['updatedAt'])})")
    for pull in sorted(done, key=lambda p: p["number"]):
        lines.append(f"  #{pull['number']} merged {ago(pull['mergedAt'])}: {pull['title']}")
    if trouble:
        lines += ["", "NOT PREPARED: " + "; ".join(trouble)]
    return "\n".join(lines)


def start(caller, number):
    if not caller.startswith("dev-"):
        return "Only a developer takes an issue.", True
    prepared.wait(600)
    said, failed = step("start", number)
    if failed:
        return said, True
    gh("issue", "edit", str(number), "--add-label", caller, read=False)
    folder = f".work/{caller}/"
    return (f"{said} It carries your label. Your folder is {folder}: `git -C {folder} fetch origin`, then a branch "
            f"from origin/{a.branch}."), False


def grades(caller, number, checks):
    if not caller.startswith("tester-"):
        return "Only a tester writes an issue's Done when.", True
    said, failed = step("grades", number, text=checks)
    if failed:
        return said, True
    issue = gh("issue", "view", str(number), "--json", "labels")
    if rules.gates(names(issue))["grades"] and rules.GRADES_APPROVED not in names(issue):
        asked, failed = step("ask", number, "--as", caller, "--kind", "grades",
                             text="the Done when of this issue is drafted. It is a P0: nobody builds it before you approve it.")
        return f"{said} {asked} Tell the lead: nobody builds it until the owner has approved.", failed
    return f"{said} It may be built: tell the lead.", False


def ask(caller, number, question):
    return step("ask", number, "--as", caller, text=question)


def merge(caller, number, see):
    if not caller.startswith("dev-"):
        return "Only the developer whose pull request it is merges it.", True
    pull = gh("pr", "view", str(number), "--json", "number,title,state,labels,baseRefName,headRefName,mergeable,body")
    has, wrong = set(names(pull)), []
    issues = sorted({int(n) for n in re.findall(r"Refs #(\d+)", pull["body"] or "")})
    if pull["state"] != "OPEN":
        wrong.append(f"it is {pull['state'].lower()}, not open")
    if pull["baseRefName"] != a.branch:
        wrong.append(f"it goes into {pull['baseRefName']}, not {a.branch}")
    if caller not in has:
        wrong.append(f"it does not carry your label, {caller}")
    for needed in (REVIEW[1], TEST[1]):
        if needed not in has:
            wrong.append(f"it has no label `{needed}`")
    for against in (REVIEW[2], TEST[2]):
        if against in has:
            wrong.append(f"it has the label `{against}`")
    if not issues:
        wrong.append("its body names no issue: it needs a line `Refs #<the issue's number>`")
    if pull["mergeable"] == "CONFLICTING":
        wrong.append(f"it conflicts with {a.branch}: merge origin/{a.branch} into your branch, check it, push, and try again")
    if wrong:
        return f"Pull request #{number} is not merged: " + "; ".join(wrong) + ".", True
    waits = []
    for issue in issues:   # ready is the protocol's word for: built, reviewed, tested. The owner's gate comes after it
        mine = names(gh("issue", "view", str(issue), "--json", "labels"))
        if rules.READY not in mine:
            said, failed = step("ready", issue, "--as", caller, text=f"pull request #{number}. {see}")
            if failed:
                return f"Pull request #{number} is not merged: issue #{issue} could not be marked ready. {said}", True
            mine = names(gh("issue", "view", str(issue), "--json", "labels"))
        if rules.gates(mine)["accept"] and rules.ACCEPTED not in mine:
            waits.append(f"#{issue}")
    if waits:
        if a.lead in a.agents:
            send(a.lead, f"Pull request #{number} of {caller} is ready and waits for the owner's yes on {', '.join(waits)}. "
                 f"Nothing to do until the operator says it is accepted: then tell {caller} to call merge again.")
        return (f"Pull request #{number} is NOT merged yet: {', '.join(waits)} waits for the owner's yes, and the owner "
                f"is asked. That is how it should be. Leave the pull request open, take other work, and call merge "
                f"again when the lead tells you it is accepted."), False
    gh("pr", "merge", str(number), "--squash", read=False)
    data = notes()
    data["merged"].append(number)
    keep(data)
    said = [f"#{issue} ({step('merged', issue)[0]})" for issue in issues]
    left = tidy(caller, pull["headRefName"])
    if a.lead in a.agents:
        send(a.lead, f"{caller} merged pull request #{number} ({pull['title']}) into {a.branch}, for {', '.join(said)}."
             + (f" Left behind: {left}" if left else ""))
    return (f"Merged pull request #{number} into {a.branch}. {' '.join(said)} "
            + (f"Left behind, for you to clear: {left} " if left else "Its branch is gone and your folder is on today's "
               f"{a.branch}, ready for the next issue. ") + "Tell nobody: the lead knows."), False


def close(caller, reason):
    if caller != a.lead:
        return f"Only {a.lead} closes the shift.", True
    work, _ = issues_in_work()
    going = [f"#{i['number']}" for i in work if set(names(i)) & {rules.QUEUED, rules.IN_PROGRESS}
             and rules.NEEDS_OWNER not in names(i)]
    if going and not (reason or "").strip():
        return (f"Still in work: {', '.join(going)}. If the shift really ends with these open, call close_shift again "
                f"with `reason`."), True
    closed.set()
    return ("The shift is closed. Nobody was woken: tell whoever is still working to stop what they started on this "
            "machine and stop. Then stop yourself."), False


def call(caller, tool, arguments):
    if tool == "time_left":
        return clock(), False
    if tool == "handbook":
        page = (HERE / "HANDBOOK.md").read_text(encoding="utf-8")
        return f"You are `{caller}`. The project's page is d9r.md, at the top of the project.\n\n{page}", False
    if not PLUGIN:
        return NO_PLUGIN, True
    if not prepared.wait(120) or not a.repo:
        return "The shift is not prepared yet" + (": " + "; ".join(trouble) if trouble else ". Ask again in a minute."), True
    if tool == "board":
        return board(), False
    if tool == "start":
        return start(caller, int(arguments["issue"]))
    if tool == "grades":
        return grades(caller, int(arguments["issue"]), arguments["checks"])
    if tool == "ask":
        return ask(caller, int(arguments["issue"]), arguments["question"])
    if tool == "merge":
        return merge(caller, int(arguments["pull"]), arguments["see"])
    return close(caller, arguments.get("reason"))


def beat():
    """The run stays open for as long as the world says something: once a second."""
    while left() > 0 and not closed.is_set():
        show({"minutes_left": math.ceil(left()), "closed": False})
        time.sleep(1)
    show({"minutes_left": max(0, math.ceil(left())), "closed": closed.is_set()})


def past_the_gate():
    """Pull requests that are merged but did not come through `merge`: said to the lead once."""
    data = notes()
    news = [p for p in pulls() if p["state"] == "MERGED" and p["mergedAt"] and
            datetime.fromisoformat(p["mergedAt"].replace("Z", "+00:00")).timestamp() > began and
            p["number"] not in data["merged"] and p["number"] not in data["told"]]
    if news:
        data["told"] += [p["number"] for p in news]
        keep(data)
    return news


def nudge():
    """The lead sees the board every --nudge minutes. Reading it takes seconds, so it has a thread of its own."""
    count = 1
    while left() > 0 and not closed.is_set():
        if (time.time() - began) / 60 >= count * a.nudge:
            count += 1
            try:
                text = board()
                for pull in past_the_gate():
                    text += (f"\n\nPull request #{pull['number']} was merged WITHOUT the merge tool. Find out who did "
                             f"it and whether it was reviewed and tested; if not, have it taken out again.")
            except Exception as error:  # noqa: BLE001 - GitHub may be slow; the lead can ask again
                text = f"The board could not be read ({error}). {clock()} Use the tool `board`."
            send(a.lead, "The board now:\n\n" + text + "\n\nAnything newly queued, anything waiting on somebody for "
                 "too long, anybody with nothing to do, anything for the owner? If not, end your turn without a message.")
        time.sleep(1)
    if not closed.is_set():
        send(a.lead, "Time is up. Tell whoever is still working: start nothing new, push what works, write on the "
             "pull request where it stands, stop what they started on this machine. Then write the report in the "
             "team's log and call close_shift with a reason.")


if PLUGIN and PROJECT:
    threading.Thread(target=prepare, daemon=True).start()
else:
    trouble.append("the project's folder is not known" if PLUGIN else NO_PLUGIN)
    prepared.set()
threading.Thread(target=beat, daemon=True).start()
threading.Thread(target=nudge, daemon=True).start()
serve("factory", TOOLS, call)
