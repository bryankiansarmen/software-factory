# Software Factory

A reusable way for one person, helped by AI agents, to turn ideas into released software.

## Language

### Structure

**Factory**:
The shared workflow, standards, templates and CI used by every project. It contains no product code.
_Avoid_: Platform, framework

**Project**:
One product with its own repository, created from or connected to the factory.
_Avoid_: App, workspace

**Template**:
Starting files copied into a project once. The project owns its copy from then on.
_Avoid_: Boilerplate, scaffold

### People and agents

**Owner**:
The person who sets direction and alone passes the gates.
_Avoid_: User, admin

**Planner**:
The agent role that turns a chosen idea into a spec and tickets.
_Avoid_: Architect, product agent

**Builder**:
The agent role that completes one ticket and opens a pull request.
_Avoid_: Coder, developer agent

**Reviewer**:
The agent role that compares a change with its spec and standards, without having seen it being built.
_Avoid_: QA agent

### Work

**Idea**:
A possible project that has not been chosen yet.
_Avoid_: Proposal, opportunity

**Spec**:
The agreed description of what to build and the main technical decisions behind it.
_Avoid_: PRD, requirements document

**Ticket**:
One slice of a spec that delivers visible behaviour and fits in a single agent session.
_Avoid_: Task, story

**Milestone**:
A group of tickets that together give users something worth releasing.
_Avoid_: Sprint, phase

### Control

**Gate**:
A point where work stops until the owner approves. There are four: idea, spec, merge and release.
_Avoid_: Check, approval step

**Check**:
An automated test of a change that passes or fails without the owner.
_Avoid_: Gate

**Eval**:
A repeatable measurement of how well an AI feature performs on fixed cases.
_Avoid_: AI test, benchmark

**Baseline**:
The recorded eval result that a change must not fall below.
_Avoid_: Target, threshold

**Retro**:
A short look back after a milestone that produces at most three factory changes.
_Avoid_: Post-mortem
