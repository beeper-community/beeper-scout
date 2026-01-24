# Beeper Developer Community Scout Report

> **Scouted:** January 24, 2026
> **Method:** Complete Pagination (sortKey-based cursor traversal)
> **Room:** `!VRvJRVNZDbRuKAsKvK:beeper.com`
> **Room Created:** August 31, 2025 at 20:28 UTC

## Statistics

| Metric | Value |
|--------|-------|
| Participants | 463 |
| Messages (estimated) | ~9,000 |
| Room Age | ~5 months |
| Topics Discovered | 10 major, 40+ subtopics |
| GitHub Projects | 9 community + 4 official |
| Bounty Opportunities | 2 active |
| Key People Identified | 14+ |

## Room Origin Story

**August 31, 2025** - batuhan created the Beeper Developer Community room and launched the MCP public beta. Cam was the first community member to join, greeting with "oh hello" at 20:28 UTC. Within hours, the first MCP configurations were being shared and debugged.

## Top Topics by Heat

| Topic | Heat Level | Status |
|-------|------------|--------|
| Webhooks | Critical | Planned (#1 request) |
| MCP Integrations | Very High | Active development |
| Headless Mode | High | Requested, not short-term |
| Desktop API | High | Active (attachments shipped!) |
| Bridge Development | High | Bounties available |
| Automation | Medium | Community-driven |
| Export Tools | Medium | beepex active |

## Top Contributors

| Rank | Name | Role/Contributions |
|------|------|-------------------|
| 1 | batuhan | Beeper team, community liaison, main responder |
| 2 | Cam (cameronaaron) | First community member, early adopter |
| 3 | David (mackid1993) | Windows tester, voice transcription advocate |
| 4 | devalias | Deep links docs, reverse engineering |
| 5 | John Burnett | beepex creator, API bug reports |
| 6 | keith | matrix-hostex-bridge, Poke user |
| 7 | tulir | Bridge developer (maunium.net) |
| 8 | Adrien | Poke automations expert |
| 9 | jasonryer | n8n integration expert |
| 10 | Rishi | Polling daemon creator |
| 11 | rob | update-beeper, beeper-pulse |
| 12 | Eric Migicovsky | Beeper founder |

## GitHub Projects Discovered

### Official Beeper
| Project | Description |
|---------|-------------|
| [beeper/groupme](https://github.com/beeper/groupme) | GroupMe bridge (bounty for update) |
| [beeper/mcp-android](https://github.com/beeper/mcp-android) | Android MCP implementation |
| [TextsHQ/platform-bumble](https://github.com/TextsHQ/platform-bumble) | Open-sourced Bumble code |
| [mautrix/go](https://github.com/mautrix/go) | Matrix client library |

### Community
| Project | Author | Description |
|---------|--------|-------------|
| [update-beeper](https://github.com/beeper-community/update-beeper) | rob | Arch Linux updater |
| [beeper-pulse](https://github.com/beeper-community/beeper-pulse) | rob | Status monitoring |
| [beepex](https://github.com/johnburnett/beepex) | John Burnett | Chat export |
| [beepcli](https://github.com/blqke/beepcli) | jlibert | CLI with SKILL.md |
| [matrix-hostex-bridge](https://github.com/keithah/matrix-hostex-bridge) | keith | Hostex bridge |
| [beeper-automations](https://github.com/ErdemGKSL/beeper-automations) | erdemdev | Automations |
| [beeper-teams-bridge](https://github.com/martinp0/beeper-teams-bridge) | martinp0 | Teams bridge |
| [gomuks](https://github.com/gomuks/gomuks) | tulir | Terminal client |
| [emaildawg](https://github.com/iFixRobots/emaildawg) | iFixRobots | Email read-only |

### Gists & Resources
| Resource | Author | Description |
|----------|--------|-------------|
| [Beeper Deep Links](https://gist.github.com/0xdevalias/3d2f5a861335cc1277b21a29d1285cfe) | devalias | Comprehensive deep link docs |
| [Polling Daemon](https://gist.github.com/notnotrishi/0f2c92f48f55c19c7feb6b81f767b634) | Rishi | Lightweight C daemon (<1MB) |
| [WhatsApp Theme](https://hdobmacko.notion.site/Beeper-Whatsapp-theme-2f13401cb0fd801e838bf7584c39309f) | harry | WhatsApp-style theme |

## Bounty Opportunities

| Target | Difficulty | Notes |
|--------|------------|-------|
| Dating Apps (Tinder, Bumble, Hinge) | Hard | RE required, Bumble code available |
| GroupMe Bridge | Medium | bridgev2 rewrite, sponsorship offered |

## Key Insights

1. **Room launched Aug 31, 2025** - MCP public beta same day
2. **Claude Code for Bridges** - Beeper team uses "vibe coding" to write bridges
3. **Webhooks #1 Priority** - Currently using polling workarounds
4. **iMessage Mac Only** - No way around this limitation
5. **Headless In Progress** - Working on hostable version with decryption
6. **Attachments Just Shipped** - Now in Nightly builds (Jan 23, 2026)

## Key Milestones Timeline

| Date | Event |
|------|-------|
| Aug 31, 2025 | Room created, MCP public beta, Android MCP announced |
| Sep 1, 2025 | MCP docs formalized, Claude Desktop integration |
| Sep 7, 2025 | rob joins the community |
| Sep 15, 2025 | nginx reverse proxy solution for n8n |
| Sep 20, 2025 | LLM reply bot (!b command) demo |
| Sep 22, 2025 | devalias deep links documentation |
| Sep 25, 2025 | Vibe coding bridges with Claude Code |
| Oct 1, 2025 | memory.store MCP shared |
| Nov 17, 2025 | beepex chat export tool announced |
| Jan 14, 2026 | beepcli with SKILL.md launched |
| Jan 16, 2026 | update-beeper shared |
| Jan 22, 2026 | beeper-pulse announced |
| Jan 23, 2026 | Attachments + editing shipped |
| Jan 24, 2026 | CLI beta offered, comprehensive scout completed |

---

*Generated by [beeper-scout](https://github.com/beeper-community/beeper-scout) via complete pagination*

See also:
- [COMPREHENSIVE-SCOUT-REPORT.md](./COMPREHENSIVE-SCOUT-REPORT.md) - Full detailed analysis
- [scout-report.json](./scout-report.json) - Structured data with all discoveries
- [topic-hierarchy.json](./topic-hierarchy.json) - Topic structure
- [github-discoveries.json](./github-discoveries.json) - All GitHub projects
