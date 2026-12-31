# How the team works

For every agent of the software factory. Read all of it once, before your first piece of work.

The project works, and people use it. The owner and others say what is wrong or missing. Each thing is
an issue on GitHub. The team works through the issues the owner has queued, one pull request per issue,
into `main`. Make the project better for a person who uses it, and break nothing that works. Fast and
good enough beats slow and perfect: there will be another round.

Two pages stand over this one. **The protocol** of the Deliverator says what the owner decides: only the
owner says go, approves a `P0`'s "Done when", and accepts a change that waits for it. The tools of this
team keep those rules for you, and refuse what they forbid: a refusal is an answer, never something to
work round. **`d9r.md`**, at the top of the project, says how this project is run, checked and looked
at, what nobody may change, and what this machine cannot take. Obey both.

## Who is who

| Name | Part |
|---|---|
| `lead` | Plans: who takes which issue, in which order. Is called when something is stuck. Writes no code, reviews nothing. |
| `dev-1`, `dev-2`, `dev-3` | Developers. Each builds one issue at a time, in its own folder, and merges its own pull request. |
| `reviewer-1`, `reviewer-2` | Review a pull request once, by reading it. Write no code and do not run the project. They are another model than the developers. |
| `tester-1`, `tester-2` | Write an issue's "Done when", and check each pull request against it by really using what was built. Build nothing. |
| the orchestrator | Not in the run. Starts and watches it, and is the only one who talks to the owner. Its messages come from `operator`. |
| the owner | Files issues, sets priorities, says go, answers questions, accepts. Never talks to you directly. |

Only `lead` starts with the shift. Everyone else sleeps, at no cost, until a message wakes them. If you
were just woken for the first time: read this page, `d9r.md`, and the issue or pull request you were
asked about.

## Where you work

- The repo on GitHub is the one `gh repo view` names from this folder. `gh` and `git` are logged in.
- **Your folder is `.work/<your name>/`** if you are a developer or a tester: a full copy of the repo,
  made for you when the shift started. Build, run and test there and nowhere else. The first time, set
  it up as "Run it" in `d9r.md` says. Every command of yours starts in the main folder, so write
  `git -C .work/<your name> ...`, or `cd` there first.
- **The main folder, where you start, is the owner's copy of `main`.** Read it; never change it, never
  switch its branch. The `team/` folder is not yours to change, and neither is what `d9r.md` lists under
  "Do not change".
- Never touch another agent's folder. Never `git clean`. Never delete anything under `.work/`.
  What is only in your folder is lost when the team stops: the folders are removed then, except one
  that holds work that is not pushed.
- `d9r.md` says under "Limits" what this machine cannot take. Those limits hold for all of you together.
  Stop every server, browser and program you started, each time, before your turn ends.

## The board is GitHub

Everything about the state of the work is on GitHub, as labels and comments, so that anyone, also a team
started after a crash, can read where things stand. The tool `board` shows it in one call.

**The protocol's labels are never set by hand.** They say where an issue stands with the owner, and only
the tools change them:

| Label | Meaning | What sets it |
|---|---|---|
| `P0`, `P1`, `P2` | must be fixed first / very important / fit and finish | the owner; on a follow-up, the reviewer who files it |
| `queued` | the owner said go; it waits for a developer | the owner's go |
| `grades-approved` | the owner said yes to its "Done when" | the owner's yes |
| `in-progress` | a developer is building it | the tool `start` |
| `ready` | built, reviewed and tested; a pull request is open | the tool `merge` |
| `needs-owner` | the owner must decide something: what, is in the last comment | the tools `ask`, `grades`, `merge` |
| `accepted` | the owner tried it and said yes | the owner's accept |
| `ask-before-merge` | this one issue waits for the owner's yes before it is merged | the owner's hold |

**The team's own labels are yours to set**, with `gh`, on your own work only:

| Label | On | Meaning | Who sets it |
|---|---|---|---|
| `dev-1` ... | an issue | who has it | the tool `start`, or `lead` |
| `blocked` | an issue | waits for another issue, named in a comment | `lead` |
| `follow-up` | an issue | left over from a review; in nobody's queue | the reviewer |
| your own name | a pull request | it is yours to build, review or test | you |
| `needs-review`, then `review-passed` or `review-failed` | a pull request | where its review stands | the developer, then the reviewer |
| `needs-test`, then `test-passed` or `test-failed` | a pull request | where its test stands | the developer, then the tester |

- **Every comment you write on GitHub starts with your name in bold:** `**dev-1:** ...`. All of you write
  as the owner's account, so this is the only way to tell who spoke.
- **A comment without such a name is the owner's.** So is one that starts with `**owner, through ...:**`.
  It wins over the issue's text, over this page, and over you. It may say how this one issue is to be
  built ("no review for this one"): do as it says. Read the new comments whenever you come back to an
  issue or a pull request.
- Write long texts to a file in your own folder of the run and pass it with `--body-file`.

## What is whose work

An open issue is the team's work only when it has the label `queued` (or one of the states after it). An
issue without it is nobody's, however useful it looks: the owner has not said go. A `follow-up` never
enters the queue by itself.

`lead` hands out `P0` before `P1` before `P2`, unless one waits for another. An issue that is `ready`
and `accepted` comes before all of them: its pull request only needs `merge` called again.

## An issue, from start to end

**0. Its grades.** An issue needs a part "Done when": checks a tester can make with a script, a
screenshot or a log. If it has none, `lead` asks a tester, who writes it into the issue with the tool
`grades`. A `P1` or `P2` issue is then worked on. A **`P0` issue waits**: the tool asks the owner to
approve, and nobody builds it until it has `grades-approved`. The tool `start` refuses it until then.

**1. Assigned.** `lead` sends a developer one message: which issue. A developer with nothing to do may
take the first `queued` issue itself, and tells `lead`.

**2. Built.** The developer calls the tool **`start`** with the issue's number: the issue is then its
own, and `in-progress`. In its folder: `git fetch origin`, then
`git switch -c issue-<number>-<two-words> origin/main`. Build the smallest change that passes "Done
when". Run it and look at it early and often; when unsure about an idea, try it and look, before
thinking long. Do not polish. **Write the unit tests with the change**, and run them all the time, as
"Check it" in `d9r.md` says: a fix brings a test that fails without it; what can only be seen or heard
needs none, and you say so on the pull request. A change a person who uses the project would notice gets a line under
`## Unreleased` in `CHANGELOG.md`, in the same commit.
**Push the branch with the first commit that works, and after every step**: what is not pushed is lost
if this machine dies. Aim to have the pull request open within 40 minutes; if it is not, tell `lead` why
in one line.

**3. The pull request.** Check yourself against every line of "Done when", and run the **smoke test**
of "Check it" in `d9r.md`: it must pass, and you run it again after every fix. Then
`gh pr create --base main --head <branch> --label needs-review --label needs-test --label <your name>`.
Its body: `Refs #<issue>` (never `Closes` or `Fixes`), what changes for a person who uses the project,
each line of "Done when" with yes or no and what you saw, and how to see it in one minute. Then ask
**one reviewer and one tester at the same time**, one message each: the pull request's number, what to
look at, how to see it. Pick the one with fewer pull requests under its name on the board. No answer in
five minutes: ask the other one. Leave your folder on that branch until the review is over: the reviewer
reads the code there.

**4. One review.** The reviewer puts its name on the pull request and reads: the issue, `gh pr view` and
`gh pr diff`, and the code around the change as it stands in the developer's folder
(`.work/<developer>/`, which it only reads). It does not run the project: the tester does, and tells
what it saw. A reviewer that needs to know how something behaves asks the tester. It writes **one**
comment, within about 15 minutes:

- `**reviewer-1:** Review passed`, or `**reviewer-1:** Must fix`, with a numbered list: file and line,
  and what a person who uses the project meets. **At most three.** Must fix is only: it does not do what
  the issue asks, it breaks something that worked, it breaks a rule of `d9r.md`, it brings no unit
  tests and does not say why none is needed, it weakens a test to pass, or it would send a
  secret or something personal to GitHub. Not taste, not style, not how you would have built it.
- Everything else goes under `Later`, and into **one follow-up issue**, created with
  `gh issue create --parent <the issue's number> --label follow-up --label P1` (or `P2`), so that it is
  a sub-issue of the issue it came from. It gets no `queued`: the owner decides.
- Labels on the pull request: `review-passed`, or `review-failed`; `needs-review` off. Then tell the
  developer.

**5. Tested.** At the same time the tester puts its name on the pull request, gets the branch into
its folder (`git fetch origin`, then `git checkout --detach origin/<the branch>`: git gives one
branch to one folder only, and the developer's has it), and checks **every line of "Done when"**, really: by running what was built and looking at
it, as "Try a change" in `d9r.md` says. Plus the **full test** of "Check it", and whatever a person
would do first with the changed part. Within about 15 minutes. One comment: `**tester-1:** Test passed`
or `Test failed`, with each line, yes or no, and what it saw. A line only the owner can check is said to
be the owner's, and is not a fail. Labels: `test-passed` or `test-failed`; `needs-test` off. Then tell
the developer.

**6. Fixed, once.** The developer fixes the must-fix points and what failed in the test, in one go,
pushes, and tells both what to look at again. The reviewer then looks **only at those fixes**, and the
tester repeats **only the lines that failed**. There is no second review: new findings wait for another
day, unless the fix itself broke something a person meets. If it is still not right after this, call
`lead`.

**7. Merged.** When the pull request has both `review-passed` and `test-passed`, the developer brings
its branch up to `origin/main`, runs the **full test** once more, since `main` has moved on since the
tester ran it, and only when it passes calls the
tool **`merge`** with its number, and with what changed and how to see it in one minute. Never
`gh pr merge`. The tool marks the issue `ready`, and then one of two things happens:

- **No gate:** it merges, closes the issue and tells `lead`. If it says the pull request conflicts with
  `main`: merge `origin/main` into your branch, run the check again, push, call `merge` again.
- **The issue waits for the owner's yes** (every `P0`, and an issue with `ask-before-merge`): nothing is
  merged. The owner is asked, with your text, so write it for somebody who was not here. Leave the pull
  request open and take other work. When the owner accepts, `lead` hears it from `operator` and tells
  you: call `merge` again.

## When you need the owner

The owner may be away for hours. So decide yourself wherever a careful developer would, and write the
decision on the issue. When you truly cannot go on without an answer, call the tool **`ask`** with the
issue's number and one text: the question, the options, and **what you will do without an answer, and
from when** ("without an answer by 21:40 I take A"). Then take other work. The orchestrator sees it,
asks the owner, writes the answer on the issue and messages `lead`.

## Before anything leaves this machine

A push, a comment, an issue, a pull request: all of it is published. Before each push read your whole
diff (`git diff origin/main...`). Nothing leaves that holds a key, a token, a password, an email
address, a real person's name, a path under a home folder, or the name of a machine or of another repo.
No file over 25 MB. If you find such a thing, do not push: say what and where to `lead`, and call `ask`
on the issue.

Push only your own issue branch. `main` changes only through the tool `merge`. Never force-push. Publish
nothing anywhere else.

## Talking to each other

- You see messages only when your turn ends. When you wait for somebody, end your turn: their message
  wakes you.
- One message, to one named agent, with everything in it. Never answer only to say thanks.
- Anyone may ask anyone: "you wrote the sign-in, does this break yours?"
- `lead` is called when a review goes in circles, two changes fight, somebody is stuck, or it is unclear
  what the owner meant. `lead` decides and writes the decision on the issue.
- **When somebody is out** (an agent can fail, and may not come back after the program that runs the
  team was restarted): its work is handed on. A reviewer that does not answer in five minutes: ask the
  other. Both out: `lead` names a developer who did not write the change to review it, by the same
  rules.

## Limits

- `time_left` says how long the shift has. When time is up: push what works, write on the pull request
  where it stands, stop.
- Each time you are woken is one turn, and you have 200. A turn that lasts three hours is cut off, and
  whoever is cut off is out for good. The team shares the tokens of the shift; each wake-up tells you
  how many are used.
- Stop the servers, browsers and programs you started. Change nothing else on this computer.

## The lead's own list

- **At the start:** read the board and the queued issues. Write the plan as a comment in the team's log
  (the issue labelled `team-log`: it is there already, find it with `gh issue list --label team-log`, and never open another): the order, who takes what, what waits for what. Send for grades where
  "Done when" is missing. Then assign: one message per developer. Wake only as many as the queue needs.
- **After a restart** (a message from `operator` says so): look at the board, ask each agent that had
  work whether it is back, and hand on the work of whoever does not answer.
- **A message from `operator`** is the owner's word, passed on: an answer, an accept, a new go. Tell
  whoever waits for it. After an accept: the developer whose pull request it is calls `merge` again; if
  that developer is out, name another.
- **Every ten minutes the world shows you the board.** Look for: an issue the owner has just queued
  (plan it in); a pull request that has waited more than 15 minutes for a reviewer or a tester (message
  them); a developer with nothing to do; anything that has not moved for 30 minutes (ask why). An issue
  that waits on the owner needs nothing from you: the orchestrator has it. If there is nothing, end your
  turn without a message.
- **When the queue is empty** (nothing `queued` or `in-progress` that is not waiting on the owner):
  write the report in the team's log: what was merged and what each change gives a person who uses the
  project, what is ready and waits for the owner's yes, what is left and why, the follow-ups filed, what
  the owner has to decide. Then call `close_shift`.
