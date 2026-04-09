# Product Requirements Document

## Product name

**Morris**

## Product thesis

Crafters do not just need “inventory.” They need a system that helps them remember what they own, find the right thing quickly, and decide what they can make without rebuying supplies.

The initial product focus is **card making** because:
- inventory is highly visual and category-specific
- sentiments and coordinating products create strong search needs
- duplicate buying is common
- project planning is practical and frequent
- current workarounds still include binders, spreadsheets, labeled bins, and photo folders

## Problem statement

Today's options are fragmented:
- some tools are good at cataloging but weak at search while crafting
- some are community-heavy but not utility-first
- many require too much manual setup
- mixed-craft and project-reservation workflows are under-served
- sentiment text inside stamp sets is often not first-class searchable data

As a result, users still ask:
- “Do I already own this?”
- “Which stamp set has that exact sentiment?”
- “Where did I store the matching dies?”
- “What can I make with what I already have?”
- “What is already committed to another project?”

## Target user

Primary target:
- hobbyist and enthusiast **card makers**

Secondary targets:
- paper crafters / scrapbookers
- mixed-media crafters
- later: broader crafters after the data model proves itself

## Product goals

### User goals
- find any owned item quickly
- organize stash without excessive friction
- link stash to real projects
- avoid duplicate purchases
- understand available vs reserved vs missing materials
- keep data private and portable

### Business / project goals
- launch a lovable open-source MVP
- create a strong wedge around card-making search and planning
- keep the architecture extensible for other crafts later
- avoid overbuilding community and commerce features too early

## Non-goals

- seller inventory or POS
- social feed
- marketplace / commerce platform
- pattern marketplace
- deep AI features beyond practical metadata assistance
- enterprise collaboration
- omnichannel integrations as a launch blocker

## Core promise

**Find the exact item you already own, fast — then use it in a project plan.**

## Key differentiators

1. **Card-maker-native model**
   - stamp sets, dies, sentiments, color lines, paper formats, and coordinating products are first-class.

2. **Sentiment search**
   - users can search actual phrase text and see which product contains it.

3. **Available / Reserved / Missing**
   - stash supports project planning, not just cataloging.

4. **Relationship-aware**
   - matching stamps, dies, stencils, and companion products are connected.

5. **Import-friendly and export-friendly**
   - users can get started quickly and leave without lock-in.

## MVP success criteria

A v0.1 is successful if a new user can:

1. create an account or local user
2. add at least 25 stash items without frustration
3. search for a specific sentiment or item and find it quickly
4. create one project using stash items
5. understand what is available, reserved, and missing
6. check a candidate purchase in shopping mode and avoid a duplicate
7. export their data

## Product principles

- utility over social
- speed over completeness
- structured metadata where it clearly helps search
- private by default
- open-source-friendly and self-hostable
- mobile-friendly even if desktop is the main authoring surface

## Risks

- setup burden is too high
- overly generic modeling weakens the card-making wedge
- search feels unreliable
- inventory becomes stale if project reservation is awkward
- too much schema complexity slows delivery

## Mitigations

- ship quick-add and import early
- make sentiment and coordinating-product support explicit
- show match reasons in search results
- keep quantity semantics simple but real
- phase advanced features after the MVP
