#!/usr/bin/env node
/**
 * Beeper Scout CLI
 *
 * Command-line interface for the automated scouting system.
 * Supports three operational modes:
 * 1. Direct CLI commands (this file)
 * 2. Claude Code skill integration
 * 3. Background daemon mode
 */

import { Command } from 'commander';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ScoutConfig, Finding, CollectOptions } from './adapters/types.js';
import {
  initializeAdapters,
  getAdapter,
  getAllAdapters,
  getAvailableAdapters,
} from './adapters/index.js';

const VERSION = '2.0.0';

// Load configuration
function loadConfig(): ScoutConfig {
  const configPath = join(process.cwd(), 'config', 'default.json');
  if (existsSync(configPath)) {
    return JSON.parse(readFileSync(configPath, 'utf-8'));
  }
  throw new Error('Configuration not found. Run from project root or set CONFIG_PATH.');
}

const program = new Command();

program
  .name('beeper-scout')
  .description('Automated scouting system for the Beeper ecosystem')
  .version(VERSION);

// Scout command - main scouting operation
program
  .command('scout')
  .description('Run scouting operation across configured sources')
  .option('-s, --source <type>', 'Scout specific source (beeper-mcp, github, reddit)')
  .option('-r, --room <id>', 'Scout specific Matrix room')
  .option('-d, --deep', 'Full historical scan (slower)')
  .option('--since <date>', 'Only scout since this date (ISO format)')
  .option('--until <date>', 'Only scout until this date (ISO format)')
  .option('-l, --limit <number>', 'Maximum findings to collect', '100')
  .option('-k, --keywords <words>', 'Filter by keywords (comma-separated)')
  .option('-o, --output <path>', 'Output file path (default: data/findings.json)')
  .option('-q, --quiet', 'Minimal output')
  .action(async (options) => {
    console.log('🔍 Starting scout operation...\n');

    const config = loadConfig();

    // Initialize adapters
    await initializeAdapters(config);

    // Get available adapters
    const availableAdapters = await getAvailableAdapters();

    if (availableAdapters.length === 0) {
      console.log('❌ No sources available. Make sure Beeper Desktop is running.');
      process.exit(1);
    }

    // Filter to specific source if requested
    const adaptersToUse = options.source
      ? availableAdapters.filter((a) => a.name === options.source)
      : availableAdapters;

    if (adaptersToUse.length === 0) {
      console.log(`❌ Source "${options.source}" not available.`);
      console.log('   Available sources:', availableAdapters.map((a) => a.name).join(', '));
      process.exit(1);
    }

    // Build collect options
    const collectOptions: CollectOptions = {
      deep: options.deep,
      limit: parseInt(options.limit, 10),
      roomId: options.room,
      since: options.since ? new Date(options.since) : undefined,
      until: options.until ? new Date(options.until) : undefined,
      keywords: options.keywords?.split(',').map((k: string) => k.trim()),
      onProgress: options.quiet
        ? undefined
        : (progress) => {
            process.stdout.write(
              `\r   [${progress.source}] ${progress.phase}: ${progress.current} findings ${progress.message ? `- ${progress.message.slice(0, 40)}` : ''}`
            );
          },
    };

    // Collect findings from all adapters
    const allFindings: Finding[] = [];

    for (const adapter of adaptersToUse) {
      console.log(`\n📡 Scouting ${adapter.name}...`);

      try {
        for await (const finding of adapter.collect(collectOptions)) {
          allFindings.push(finding);
        }
        console.log(`\n   ✓ Found ${allFindings.length} findings from ${adapter.name}`);
      } catch (error) {
        console.error(
          `\n   ❌ Error from ${adapter.name}:`,
          error instanceof Error ? error.message : String(error)
        );
      }
    }

    console.log(`\n📊 Total findings: ${allFindings.length}`);

    // Save findings to file
    if (allFindings.length > 0) {
      const outputPath = options.output || join(process.cwd(), 'data', 'findings.json');
      const outputDir = join(outputPath, '..');

      if (!existsSync(outputDir)) {
        mkdirSync(outputDir, { recursive: true });
      }

      writeFileSync(
        outputPath,
        JSON.stringify(
          {
            scoutedAt: new Date().toISOString(),
            totalFindings: allFindings.length,
            sources: adaptersToUse.map((a) => a.name),
            options: {
              deep: options.deep,
              since: options.since,
              until: options.until,
              keywords: options.keywords,
            },
            findings: allFindings,
          },
          null,
          2
        )
      );

      console.log(`\n💾 Saved to: ${outputPath}`);

      // Show summary by category
      const byCategory: Record<string, number> = {};
      const byType: Record<string, number> = {};

      for (const f of allFindings) {
        byCategory[f.category] = (byCategory[f.category] || 0) + 1;
        byType[f.type] = (byType[f.type] || 0) + 1;
      }

      console.log('\n📈 By Category:');
      for (const [cat, count] of Object.entries(byCategory).sort((a, b) => b[1] - a[1])) {
        console.log(`   ${cat}: ${count}`);
      }

      console.log('\n📝 By Type:');
      for (const [type, count] of Object.entries(byType).sort((a, b) => b[1] - a[1])) {
        console.log(`   ${type}: ${count}`);
      }
    }

    console.log('\n✅ Scout complete!');
  });

// Analyze command - run analysis on collected data
program
  .command('analyze')
  .description('Analyze collected findings')
  .option('-t, --topic <name>', 'Focus on specific topic')
  .option('--dedup', 'Run deduplication')
  .option('--enrich', 'Run AI enrichment')
  .action(async (options) => {
    console.log('📊 Running analysis...');
    console.log('   Options:', options);

    // TODO: Implement analysis engine
    console.log('\n   [Analysis implementation pending - Phase 3]');
  });

// Trends command - show trending topics
program
  .command('trends')
  .description('Show trending topics across sources')
  .option('-n, --count <number>', 'Number of trends to show', '10')
  .option('-p, --period <days>', 'Look back period in days', '7')
  .action(async (options) => {
    console.log('📈 Analyzing trends...');
    console.log(`   Period: last ${options.period} days`);

    // TODO: Implement trend analysis
    console.log('\n   [Trends implementation pending - Phase 3]');
  });

// Report command - generate reports
program
  .command('report [type]')
  .description('Generate reports (weekly, monthly, or default)')
  .option('-f, --format <format>', 'Output format (markdown, json)', 'markdown')
  .option('-o, --output <path>', 'Output path')
  .action(async (type, options) => {
    const reportType = type || 'summary';
    console.log(`📝 Generating ${reportType} report...`);
    console.log('   Format:', options.format);

    // TODO: Implement report generation
    console.log('\n   [Report generation pending - Phase 4]');
  });

// Status command - show collection status
program
  .command('status')
  .description('Show current scouting status and statistics')
  .action(async () => {
    console.log('📊 Beeper Scout Status\n');

    const config = loadConfig();

    // Initialize and check adapters
    await initializeAdapters(config);

    console.log('Sources:');
    const allAdapters = getAllAdapters();
    const availableAdapters = await getAvailableAdapters();

    for (const [name, source] of Object.entries(config.sources)) {
      const adapter = getAdapter(name as any);
      const isAvailable = adapter ? availableAdapters.includes(adapter) : false;
      const enabledStatus = source.enabled ? '✓' : '○';
      const availStatus = isAvailable ? '🟢' : '🔴';
      console.log(`  ${availStatus} ${name}: ${enabledStatus} enabled (priority ${source.priority})`);
    }

    // Check for existing data
    const dataDir = join(process.cwd(), 'data');
    console.log('\nData Status:');

    // Check findings file
    const findingsPath = join(dataDir, 'findings.json');
    if (existsSync(findingsPath)) {
      try {
        const findings = JSON.parse(readFileSync(findingsPath, 'utf-8'));
        console.log(`  ✓ findings.json: ${findings.totalFindings || 0} findings`);
        console.log(`    Last scouted: ${findings.scoutedAt || 'unknown'}`);
      } catch {
        console.log('  ○ findings.json: exists but unreadable');
      }
    } else {
      console.log('  ○ findings.json: not found (run "scout" to create)');
    }

    // Check data directories
    const dirs = ['beeper-dev-community', 'aggregated', 'reports'];
    for (const dir of dirs) {
      const path = join(dataDir, dir);
      console.log(`  ${existsSync(path) ? '✓' : '○'} ${dir}/`);
    }

    console.log('\n💡 Tips:');
    if (!availableAdapters.some((a) => a.name === 'beeper-mcp')) {
      console.log('  • Start Beeper Desktop to enable the beeper-mcp source');
    }
    console.log('  • Run "pnpm scout" to collect findings');
    console.log('  • Run "pnpm scout --deep" for full historical scan');
  });

// Sources command - list configured sources
program
  .command('sources')
  .description('List all configured sources and their status')
  .option('-v, --verbose', 'Show detailed configuration')
  .action(async (options) => {
    console.log('📡 Configured Sources\n');

    const config = loadConfig();

    for (const [name, source] of Object.entries(config.sources)) {
      const status = source.enabled ? '✓' : '○';
      console.log(`${status} ${name}`);
      console.log(`  Priority: ${source.priority}`);

      if (options.verbose) {
        console.log(`  Config: ${JSON.stringify(source, null, 2).split('\n').join('\n  ')}`);
      }
      console.log();
    }
  });

// Publish command - push to GitHub
program
  .command('publish')
  .description('Publish findings and reports to GitHub')
  .option('--pr', 'Create a pull request instead of direct push')
  .option('--dry-run', 'Show what would be published without actually doing it')
  .action(async (options) => {
    console.log('📤 Publishing to GitHub...');

    if (options.dryRun) {
      console.log('   [DRY RUN - no changes will be made]');
    }

    // TODO: Implement GitHub publishing
    console.log('\n   [Publishing implementation pending]');
  });

// Export command - export data
program
  .command('export')
  .description('Export findings data')
  .option('-f, --format <format>', 'Export format (json, csv, jsonl)', 'json')
  .option('-o, --output <path>', 'Output path')
  .option('--source <type>', 'Export specific source only')
  .action(async (options) => {
    console.log(`📦 Exporting data as ${options.format}...`);

    // TODO: Implement export
    console.log('\n   [Export implementation pending]');
  });

// Parse and run
program.parse();
