# Beeper Scout - Automated Scouting System Design

> **Created:** January 24, 2026
> **Status:** Approved
> **Author:** rob + Claude

---

## Overview

Beeper Scout is an automated scouting system that collects findings from multiple sources (Matrix rooms, GitHub, Reddit), stores them in an organized structure, generates reports, and provides discovery/analysis tools.

## Architecture

### Multi-Mode Operation

The system supports three operational modes to serve different use cases:

```
┌─────────────────────────────────────────────────────────────────┐
│                     BEEPER SCOUT MODES                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐ │
│  │   DIRECT API    │  │  CLAUDE CODE    │  │   BACKGROUND    │ │
│  │      MODE       │  │     SKILL       │  │     DAEMON      │ │
│  ├─────────────────┤  ├─────────────────┤  ├─────────────────┤ │
│  │ • CLI commands  │  │ • /scout slash  │  │ • systemd svc   │ │
│  │ • Manual runs   │  │ • Conversational│  │ • Scheduled     │ │
│  │ • Scripts       │  │ • Interactive   │  │ • Continuous    │ │
│  │ • CI/CD         │  │ • Context-aware │  │ • Unattended    │ │
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘ │
│           │                    │                    │          │
│           └────────────────────┼────────────────────┘          │
│                                ▼                               │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                   CORE SCOUT ENGINE                      │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐ │   │
│  │  │ Source   │  │ Analysis │  │ Storage  │  │ Report   │ │   │
│  │  │ Adapters │→ │ Engine   │→ │ Layer    │→ │Generator │ │   │
│  │  └──────────┘  └──────────┘  └──────────┘  └──────────┘ │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Source Adapters

Each source has a dedicated adapter implementing a common interface:

```typescript
interface SourceAdapter {
  name: SourceType;
  priority: number;

  // Check if source is available/configured
  isAvailable(): Promise<boolean>;

  // Collect findings with progress streaming
  collect(options: CollectOptions): AsyncGenerator<Finding>;

  // Get source-specific metadata
  getMetadata(): SourceMetadata;
}
```

#### Priority Order

1. **Beeper MCP** (Priority 1) - Primary source via Desktop API
2. **GitHub** (Priority 2) - Repos, issues, discussions
3. **Reddit** (Priority 3) - r/beeper and related subreddits
4. **Additional Beeper Rooms** (Priority 4) - Self-Hosted Bridges, Beeper SDK

### Analysis Engine

Processes raw findings through multiple stages:

```
Raw Finding → Deduplication → Classification → AI Enhancement → Enrichment
                   │                │               │              │
                   ▼                ▼               ▼              ▼
              Hash-based      Rule-based      Claude API     Cross-ref
              similarity      patterns        summaries      linking
```

### Storage Layer

Hybrid structure combining source-based archives with aggregated views:

```
data/
├── sources/                          # Source-based archives
│   ├── beeper-dev-community/         # Matrix room
│   │   ├── messages/
│   │   │   ├── 2026-01.jsonl        # Monthly message archives
│   │   │   └── 2025-12.jsonl
│   │   ├── findings/
│   │   │   ├── discoveries.json      # Extracted discoveries
│   │   │   └── contributors.json     # People & contributions
│   │   ├── SUMMARY.md               # Quick reference
│   │   └── scout-report.json        # Full structured data
│   │
│   ├── github/
│   │   ├── repos.json               # Tracked repositories
│   │   ├── issues.json              # Issue tracking
│   │   └── releases.json            # Release monitoring
│   │
│   └── reddit/
│       └── posts.json               # Reddit findings
│
├── aggregated/                       # Cross-source views
│   ├── topics/
│   │   ├── webhooks.md              # Topic-specific aggregation
│   │   ├── headless-mode.md
│   │   └── bridge-development.md
│   │
│   ├── people/
│   │   └── contributors.json        # Cross-source contributor data
│   │
│   ├── projects/
│   │   └── ecosystem.json           # All projects unified
│   │
│   └── timeline/
│       └── events.json              # Chronological events
│
└── reports/                          # Generated reports
    ├── weekly/
    │   └── 2026-W04.md
    └── monthly/
        └── 2026-01.md
```

### Report Generator

Produces multiple report formats:

| Format | Purpose | Trigger |
|--------|---------|---------|
| Markdown | Human-readable summaries | On-demand, weekly |
| JSON | Machine-readable data | Every collection |
| JSONL | Streaming/archival | Continuous |
| RSS | Feed for updates | Daily |

## CLI Interface

```bash
# Scout Operations
beeper-scout scout                    # Run all sources
beeper-scout scout --source matrix    # Single source
beeper-scout scout --room <id>        # Specific room
beeper-scout scout --deep             # Full historical scan

# Analysis
beeper-scout analyze                  # Run analysis on collected data
beeper-scout analyze --topic <name>   # Topic-specific analysis
beeper-scout trends                   # Show trending topics

# Reports
beeper-scout report                   # Generate all reports
beeper-scout report weekly            # Weekly summary
beeper-scout report --format json     # Specific format

# Data Management
beeper-scout status                   # Show collection status
beeper-scout sources                  # List configured sources
beeper-scout export --format csv      # Export data

# Publishing
beeper-scout publish                  # Push to GitHub
beeper-scout publish --pr             # Create PR instead of direct push
```

## Claude Code Skill

The `/scout` skill enables conversational scouting within Claude Code:

```markdown
# skills/scout/SKILL.md

name: scout
description: Scout Beeper ecosystem for discoveries, trends, and insights

triggers:
  - /scout
  - "scout the"
  - "what's new in"
  - "check beeper"

actions:
  - Scout specific rooms or all sources
  - Generate reports on demand
  - Answer questions about findings
  - Identify trends and patterns

examples:
  - "/scout beeper-dev-community"
  - "/scout --deep for new projects"
  - "What's trending in the Beeper community?"
  - "Scout for webhook discussions"
```

## Background Daemon

For continuous monitoring:

```ini
# /etc/systemd/system/beeper-scout.service
[Unit]
Description=Beeper Scout Daemon
After=network.target

[Service]
Type=simple
User=scout
WorkingDirectory=/opt/beeper-scout
ExecStart=/usr/bin/node dist/daemon.js
Restart=always
RestartSec=60

[Install]
WantedBy=multi-user.target
```

Schedule configuration:

```json
{
  "schedules": {
    "beeper-mcp": {
      "interval": "1h",
      "deepScan": "weekly"
    },
    "github": {
      "interval": "6h",
      "watchReleases": true
    },
    "reddit": {
      "interval": "12h"
    }
  },
  "reports": {
    "weekly": "sunday 00:00",
    "daily-digest": "08:00"
  }
}
```

## Configuration

### Main Configuration (`config/default.json`)

```json
{
  "sources": {
    "beeper-mcp": {
      "enabled": true,
      "baseUrl": "http://localhost:23373",
      "priority": 1
    },
    "github": {
      "enabled": true,
      "token": "${GITHUB_TOKEN}",
      "priority": 2,
      "repos": [
        "beeper/*",
        "beeper-community/*",
        "TextsHQ/platform-*"
      ]
    },
    "reddit": {
      "enabled": true,
      "subreddits": ["beeper"],
      "priority": 3
    }
  },
  "rooms": {
    "beeper-dev-community": {
      "id": "!VRvJRVNZDbRuKAsKvK:beeper.com",
      "name": "Beeper Developer Community",
      "priority": 1
    },
    "beeper-self-hosted": {
      "id": "!...",
      "name": "Beeper Self-Hosted Bridges",
      "priority": 4
    }
  },
  "analysis": {
    "aiEnabled": true,
    "model": "claude-sonnet-4-20250514",
    "deduplication": true,
    "enrichment": true
  },
  "storage": {
    "dataDir": "./data",
    "archiveFormat": "jsonl",
    "compression": false
  },
  "reports": {
    "outputDir": "./data/reports",
    "formats": ["markdown", "json"]
  }
}
```

### Room Configuration (`config/rooms.json`)

```json
{
  "rooms": [
    {
      "id": "!VRvJRVNZDbRuKAsKvK:beeper.com",
      "name": "Beeper Developer Community",
      "type": "matrix",
      "priority": 1,
      "topics": ["api", "mcp", "bridges", "automation"],
      "scoutConfig": {
        "fullHistory": true,
        "incrementalAfter": "2026-01-24"
      }
    },
    {
      "id": "!self-hosted-room-id:beeper.com",
      "name": "Beeper Self-Hosted Bridges",
      "type": "matrix",
      "priority": 4,
      "topics": ["bridges", "self-hosting", "docker"]
    }
  ]
}
```

## Implementation Phases

### Phase 1: Core Refactor (Week 1)
- [ ] Restructure project directory layout
- [ ] Implement SourceAdapter interface
- [ ] Create Beeper MCP adapter (refactor existing)
- [ ] Set up configuration system
- [ ] Basic CLI with scout command

### Phase 2: Additional Sources (Week 1-2)
- [ ] GitHub adapter (repos, issues, releases)
- [ ] Reddit adapter (posts, comments)
- [ ] Unified Finding type across sources

### Phase 3: Analysis Engine (Week 2)
- [ ] Deduplication system
- [ ] Rule-based classification
- [ ] AI enhancement integration
- [ ] Cross-reference linking

### Phase 4: Storage & Reports (Week 2-3)
- [ ] Hybrid storage implementation
- [ ] JSONL archival system
- [ ] Report generators (MD, JSON)
- [ ] Aggregated views

### Phase 5: Claude Code Skill (Week 3)
- [ ] SKILL.md definition
- [ ] Conversational interface
- [ ] Context-aware responses
- [ ] Integration testing

### Phase 6: Daemon Mode (Week 3-4)
- [ ] Background service
- [ ] Scheduling system
- [ ] Health monitoring
- [ ] Notification system

## Tech Stack

| Component | Technology |
|-----------|------------|
| Runtime | Node.js 20+ |
| Language | TypeScript 5.x |
| CLI | Commander.js |
| HTTP | Native fetch |
| Storage | File-based (JSONL, JSON, MD) |
| AI | Claude API (Anthropic SDK) |
| Daemon | Node.js + systemd |
| Testing | Vitest |

## Dependencies

```json
{
  "dependencies": {
    "@anthropic-ai/sdk": "^0.30.0",
    "commander": "^12.0.0",
    "glob": "^10.0.0",
    "date-fns": "^3.0.0"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "vitest": "^2.0.0",
    "@types/node": "^20.0.0",
    "tsx": "^4.0.0"
  }
}
```

## Success Metrics

1. **Coverage**: Scout all priority sources within configured intervals
2. **Freshness**: Findings updated within 1 hour for priority 1 sources
3. **Accuracy**: <5% duplicate findings after deduplication
4. **Reliability**: 99% uptime for daemon mode
5. **Usability**: All three modes functional and documented

---

*This design will evolve as implementation proceeds. Updates will be committed to this document.*
