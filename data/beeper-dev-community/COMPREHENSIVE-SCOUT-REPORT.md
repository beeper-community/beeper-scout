# 🔍 Beeper Developer Community - Comprehensive Scout Report

> **Scouted:** January 24, 2026
> **Room:** Beeper Developer Community (`!VRvJRVNZDbRuKAsKvK:beeper.com`)
> **Participants:** 463 members
> **Messages:** ~9,000 (estimated from message ID range 77447-86500)
> **Room Created:** August 31, 2025 at 20:28 UTC by batuhan
> **Method:** Complete sortKey-based cursor pagination from newest to oldest

---

## 📊 Executive Summary

The Beeper Developer Community is a highly active Matrix room where developers, power users, and the Beeper team discuss building integrations with Beeper's Desktop API and MCP. Key themes include:

1. **Desktop API maturation** - Attachment support just shipped, CLI in beta
2. **Webhooks** - #1 most requested feature, currently planned
3. **Bridge development** - Dating app bridges have bounties, Claude Code enables "vibe coding"
4. **AI integrations** - Poke.com and Claude Desktop widely used with MCP
5. **Headless mode** - Highly requested for server/Docker deployments

---

## 🔥 Topic Hierarchy

### 1. Desktop API & SDK

The local REST API that powers all developer integrations.

#### 1.1 CLI Beta Testing
- **Status:** Beta
- **Contact:** batuhan (DM for access)
- **Note:** CLI is for Desktop API, NOT headless mode (different products)

#### 1.2 Headless Mode
- **Status:** Highly Requested (not short-term roadmap)
- **Use Cases:**
  - Docker containers
  - Homelab deployments
  - Server-side automations
  - Multi-tenant SaaS
- **Key Quote:** *"we are working on a headless/hostable version of Beeper Desktop API that handles the decryption/webhooks bits but we won't host it for you"*

#### 1.3 Attachments API
- **Status:** ✅ Just Shipped (Nightly)
- **Includes:** File uploads + message editing

#### 1.4 Open Feature Requests
- Mark as read via API
- Chat labels support
- `linked_message_id` for reply threading

---

### 2. MCP (Model Context Protocol)

Beeper's MCP server enables AI/LLM integrations.

#### 2.1 n8n Integration
**Challenges:**
- Docker networking (container can't reach localhost)
- Beeper API hardcoded to localhost

**Solutions:**
- nginx reverse proxy (community solution by Robert)
- Run n8n natively on same machine
- MCP client node works with proper networking

**Community Experts:** Robert, lohokur, jasonryer, anastasiabelenkii

#### 2.2 Claude Desktop
- Install via `.dxt` file → "Open with" Claude app
- Works only with Claude Desktop (not web/mobile)
- Exposing to wider internet not recommended

#### 2.3 Poke.com Integration
**What it does:** AI assistant that uses Beeper MCP
**Use cases:**
- Splitwise transaction categorization
- Calendar events from group chats
- Proactive alerts and reminders
**User:** *"I use poke a little like I used IFTTT or Zapier in the past"*

#### 2.4 Codemode Consideration
- Beeper considering MCP with just `docs` + `code runner` tools
- Enables more complex one-shot operations
- Status: Under consideration

---

### 3. Webhooks

**Status:** #1 Most Requested Feature - Planned

> *"#1 request by far, not everyone calls it webhooks but everyone needs a way to be notified when something happens"* - batuhan

#### Current Workarounds

| Solution | Author | Description |
|----------|--------|-------------|
| [C Polling Daemon](https://gist.github.com/notnotrishi/0f2c92f48f55c19c7feb6b81f767b634) | Rishi | Lightweight <1MB memory |
| Poke 15m Interval | Adrien | Poke reads messages every 15 minutes |

---

### 4. Bridge Development

#### 4.1 Dating App Bridges (Bounty Available!)

| Platform | Status | Resources |
|----------|--------|-----------|
| Bumble | Bounty Available | [platform-bumble](https://github.com/TextsHQ/platform-bumble) (open-sourced!) |
| Tinder | Bounty Available | Hard - requires reverse engineering |
| Hinge | Bounty Available | Hard - requires reverse engineering |

> *"dating apps are highly requested but they are hard. we reverse engineered bumble 2 years ago for Texts.com"* - batuhan

#### 4.2 GroupMe Bridge (Bounty Available!)
- Repo: [beeper/groupme](https://github.com/beeper/groupme)
- Status: Needs bridgev2 rewrite
- Interested: ringofowl
- Offer: *"fork away! if you get it to work properly, link me the repo link and we can sponsor via GitHub"*

#### 4.3 Claude Code for Bridges 🌟

**This is huge!** Both Beeper team and community members are "vibe coding" bridges.

> *"claude code is really, really good. if you can write even pseudo code in any language, it can convert that to go. also give it access to a bridge like whatsapp so it sees how bridgev2 works - you would be surprised how easy it is"* - batuhan

> *"I recently wrote a new bridge completely with claude code and it Just Works, mostly"* - batuhan

> *"@batuhan yeah i vibe coded a matrix bridge too, right when claude code came out, and i cant write code at all"* - keith

**Key insight:** The hard part is reverse engineering and testing, not coding!

---

### 5. Community Projects

#### 5.1 GitHub Repositories

| Project | Author | Description | URL |
|---------|--------|-------------|-----|
| **update-beeper** | rob | Arch Linux updater with self-healing | [Link](https://github.com/beeper-community/update-beeper) |
| **beeper-pulse** | rob | Status monitoring & release tracking | [Link](https://github.com/beeper-community/beeper-pulse) |
| **beepex** | John Burnett | Bulk chat export tool | [Link](https://github.com/johnburnett/beepex) |
| **beepcli** | jlibert | CLI with SKILL.md for Claude | [Link](https://github.com/blqke/beepcli) |
| **matrix-hostex-bridge** | keith | Hostex property management bridge | [Link](https://github.com/keithah/matrix-hostex-bridge) |
| **beeper-automations** | erdemdev | Automation scripts | [Link](https://github.com/ErdemGKSL/beeper-automations) |
| **beeper-teams-bridge** | martinp0 | Microsoft Teams bridge | [Link](https://github.com/martinp0/beeper-teams-bridge) |
| **gomuks** | tulir | Terminal Matrix client | [Link](https://github.com/gomuks/gomuks) |

#### 5.2 Documentation & Resources

| Resource | Author | Description |
|----------|--------|-------------|
| [Beeper Deep Links](https://gist.github.com/0xdevalias/3d2f5a861335cc1277b21a29d1285cfe) | devalias | Comprehensive deep link documentation |
| [WhatsApp Theme](https://hdobmacko.notion.site/Beeper-Whatsapp-theme-2f13401cb0fd801e838bf7584c39309f) | harry | WhatsApp-style theme for Beeper |

---

### 6. Platform-Specific Topics

#### 6.1 iMessage
- **Availability:** Mac only
- **Sync:** No sync on Beeper Desktop
- **Headless:** Only via API
- **Self-hosted:** BlueBubbles integration available
- **Limitation:** *"Unfortunately we can't support iMessage on anywhere but our Mac app"*

#### 6.2 WhatsApp
- **Modes:** Cloud bridge vs Local bridge
- **Local Issues:** Brief disconnection on app open (banner shown)
- **Cloud:** More stable for some users
- **Backfill:** Not all history synced

#### 6.3 Instagram
- **Issue:** Search shows display name, not username
- **Status:** Being fixed (*"usernames are important, we'll relay this to the team"*)
- **Self-hosting:** `sh-instagram` bridge available

---

## 👥 Key People

### Beeper Team
| Name | Role |
|------|------|
| **batuhan** | Main community liaison, API development |
| **tulir** | Bridge developer (maunium.net) |
| **Eric Migicovsky** | Beeper founder (Pebble connection!) |

### Power Community Members
| Name | Contributions |
|------|---------------|
| **devalias** | Deep links docs, thread visualization, reverse engineering |
| **John Burnett** | beepex, API bug reports |
| **keith** | matrix-hostex-bridge, Poke power user |
| **Adrien** | Poke automations, community help |
| **jasonryer** | n8n expertise, AI automations |
| **Rishi** | Polling daemon, API testing |

---

## 📈 Emerging Trends

### 1. Vibe Coding Bridges
Using Claude Code to write bridges with minimal coding experience. The barrier to entry for bridge development has dramatically lowered.

### 2. AI Assistants via MCP
Poke.com and Claude Desktop replacing traditional automation tools like IFTTT/Zapier for personal workflows.

### 3. Headless/Server Deployment
Strong ongoing demand across months. Use cases include Docker, homelab, multi-tenancy, and server-side automations.

### 4. Pebble Connection 👀
Eric Migicovsky (Beeper founder, Pebble creator) mentioned Index 01 + Beeper demo. Community interested in smartwatch integrations.

---

## 🎯 Actionable Opportunities

### For beeper-community Organization

1. **Bridge Bounty Tracker** - Create repo tracking available bounties
2. **n8n Templates** - Document working n8n workflows
3. **Bridge Development Guide** - Using Claude Code for vibe coding
4. **Webhook Workarounds** - Collect and document polling solutions
5. **Community Project Directory** - awesome-beeper enhancement

### For Personal Projects

1. **Dating App Bridges** - Bounty available, Bumble code open-sourced
2. **GroupMe Bridge** - Sponsorship offered for working version
3. **Webhook Polling Daemon** - Improve on Rishi's solution
4. **Thread Visualization** - devalias's concept worth exploring

---

## 📅 Recent Timeline

| Date | Event |
|------|-------|
| Jan 24, 2026 | CLI beta offered, headless use cases discussed |
| Jan 23, 2026 | Attachment uploads + message editing shipped |
| Jan 22, 2026 | beeper-pulse announced |
| Jan 16, 2026 | update-beeper shared |
| Jan 14, 2026 | beepcli with SKILL.md shared |
| Jan 11, 2026 | Attachment support confirmed for Nightly |
| Dec 2025 | MCP codemode consideration discussed |
| Sep 2025 | Desktop API first discussed for headless |

---

*Generated by [beeper-scout](https://github.com/beeper-community/beeper-scout) via recursive MCP topic expansion*
