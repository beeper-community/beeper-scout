```
╔══════════════════════════════════════════════════════════════════╗
║                                                                  ║
║    ██████╗ ███████╗███████╗██████╗ ███████╗██████╗               ║
║    ██╔══██╗██╔════╝██╔════╝██╔══██╗██╔════╝██╔══██╗              ║
║    ██████╔╝█████╗  █████╗  ██████╔╝█████╗  ██████╔╝              ║
║    ██╔══██╗██╔══╝  ██╔══╝  ██╔═══╝ ██╔══╝  ██╔══██╗              ║
║    ██████╔╝███████╗███████╗██║     ███████╗██║  ██║              ║
║    ╚═════╝ ╚══════╝╚══════╝╚═╝     ╚══════╝╚═╝  ╚═╝              ║
║                                                                  ║
║    ███████╗ ██████╗ ██████╗ ██╗   ██╗████████╗                   ║
║    ██╔════╝██╔════╝██╔═══██╗██║   ██║╚══██╔══╝                   ║
║    ███████╗██║     ██║   ██║██║   ██║   ██║                      ║
║    ╚════██║██║     ██║   ██║██║   ██║   ██║                      ║
║    ███████║╚██████╗╚██████╔╝╚██████╔╝   ██║                      ║
║    ╚══════╝ ╚═════╝ ╚═════╝  ╚═════╝    ╚═╝                      ║
║                                                                  ║
║    Discover, analyze, and curate the Beeper ecosystem            ║
║                                                                  ║
╚══════════════════════════════════════════════════════════════════╝
```

[![Daily Scout](https://github.com/beeper-community/beeper-scout/actions/workflows/daily-scout.yml/badge.svg)](https://github.com/beeper-community/beeper-scout/actions/workflows/daily-scout.yml)

## Overview

Beeper Scout automatically discovers new projects, tools, bridges, and resources related to Beeper across multiple sources. It analyzes discoveries using a rules-based engine and AI, then publishes curated items to the awesome-beeper repository.

## Features

- **Multi-Source Discovery** - Scans GitHub, Matrix rooms, Reddit, and more for Beeper-related content
- **AI-Powered Analysis** - Uses Hugging Face inference to categorize and assess discoveries
- **Rules Engine** - Fast pattern matching filters content before AI processing
- **Auto-Publishing** - Creates pull requests to awesome-beeper with new discoveries

## Beeper Ecosystem

| Repository | Description |
|------------|-------------|
| [beeper-pulse](https://github.com/beeper-community/beeper-pulse) | Real-time ecosystem metrics and health monitoring |
| [beeper-scout](https://github.com/beeper-community/beeper-scout) | Discovery and curation automation (this repo) |
| [awesome-beeper](https://github.com/beeper-community/awesome-beeper) | Curated list of Beeper resources |

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        BEEPER SCOUT                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐        │
│  │  GitHub  │  │  Matrix  │  │  Reddit  │  │   RSS    │        │
│  │  Scanner │  │  Scanner │  │  Scanner │  │  Scanner │        │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘        │
│       │             │             │             │               │
│       └─────────────┴─────────────┴─────────────┘               │
│                           │                                     │
│                           ▼                                     │
│              ┌────────────────────────┐                         │
│              │    Discovery Queue     │                         │
│              └───────────┬────────────┘                         │
│                          │                                      │
│                          ▼                                      │
│              ┌────────────────────────┐                         │
│              │     Rules Engine       │  ← Fast pattern match   │
│              │   (include/exclude)    │                         │
│              └───────────┬────────────┘                         │
│                          │                                      │
│                          ▼                                      │
│              ┌────────────────────────┐                         │
│              │     AI Analyzer        │  ← HuggingFace API      │
│              │  (categorize/score)    │                         │
│              └───────────┬────────────┘                         │
│                          │                                      │
│                          ▼                                      │
│              ┌────────────────────────┐                         │
│              │      Publishers        │                         │
│              │  (awesome-beeper PR)   │                         │
│              └────────────────────────┘                         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Usage

### Run Full Scout

```bash
pnpm scout
```

### Run Individual Scanners

```bash
# GitHub repositories
pnpm scout:github

# Matrix rooms
pnpm scout:matrix

# Reddit posts
pnpm scout:reddit
```

### Analyze Discoveries

```bash
pnpm analyze
```

### Publish to awesome-beeper

```bash
pnpm publish
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GITHUB_TOKEN` | GitHub personal access token for API access | Yes |
| `HF_TOKEN` | Hugging Face API token for AI analysis | Yes |
| `MATRIX_HOMESERVER` | Matrix homeserver URL | For Matrix scanning |
| `MATRIX_ACCESS_TOKEN` | Matrix access token | For Matrix scanning |
| `REDDIT_CLIENT_ID` | Reddit API client ID | For Reddit scanning |
| `REDDIT_CLIENT_SECRET` | Reddit API client secret | For Reddit scanning |

## Analysis Pipeline

The analysis pipeline processes discoveries in two stages:

### 1. Rules Engine (Fast)

Pattern-based filtering that runs first:

- **Include patterns**: Keywords that indicate relevance (e.g., "beeper", "mautrix", "bridge")
- **Exclude patterns**: Keywords that indicate irrelevance (e.g., "unrelated", "spam")
- **Repository patterns**: GitHub org/repo patterns to watch

### 2. AI Analysis (Deep)

For items passing the rules engine:

- **Categorization**: Assigns discovery to appropriate category
- **Relevance scoring**: 0-100 score for Beeper ecosystem relevance
- **Description generation**: Creates concise description for awesome-beeper
- **Duplicate detection**: Identifies similar existing entries

## Discovery Types

| Type | Source | Description |
|------|--------|-------------|
| `repository` | GitHub | New repositories related to Beeper |
| `release` | GitHub | New releases of tracked projects |
| `discussion` | Matrix/Reddit | Community discussions and announcements |
| `article` | RSS/Web | Blog posts and articles about Beeper |
| `tool` | Various | Utilities and scripts for Beeper users |

## Categories

Discoveries are categorized for awesome-beeper:

| Category | Description |
|----------|-------------|
| `bridges` | Protocol bridges (Matrix, Signal, WhatsApp, etc.) |
| `clients` | Beeper clients and frontends |
| `tools` | Development tools and utilities |
| `libraries` | SDKs and libraries for Beeper development |
| `bots` | Automation bots and integrations |
| `documentation` | Guides, tutorials, and documentation |
| `community` | Community resources and discussions |

## Development

### Prerequisites

- Node.js 20+
- pnpm 8+

### Setup

```bash
# Install dependencies
pnpm install

# Run type checking
pnpm typecheck

# Build
pnpm build
```

### Project Structure

```
beeper-scout/
├── src/
│   ├── index.ts           # Entry point
│   ├── scanners/          # Source scanners
│   │   ├── github.ts
│   │   ├── matrix.ts
│   │   └── reddit.ts
│   ├── analyzers/         # Analysis engines
│   │   ├── rules.ts
│   │   └── ai.ts
│   ├── publishers/        # Output publishers
│   │   └── awesome-beeper.ts
│   └── types/             # TypeScript types
│       └── index.ts
├── data/
│   ├── discoveries.json   # Discovered items
│   └── processed.json     # Processed items
└── config/
    └── rules.json         # Rules engine config
```

## License

MIT
