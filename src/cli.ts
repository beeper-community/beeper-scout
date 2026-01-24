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
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { ScoutConfig } from './adapters/types.js';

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
  .option('-q, --quiet', 'Minimal output')
  .action(async (options) => {
    console.log('🔍 Starting scout operation...');
    console.log('   Options:', options);

    // TODO: Implement scouting with adapters
    console.log('\n   [Scout implementation pending - Phase 1]');
    console.log('   Sources configured:');

    const config = loadConfig();
    for (const [name, source] of Object.entries(config.sources)) {
      const status = source.enabled ? '✓' : '○';
      console.log(`   ${status} ${name} (priority ${source.priority})`);
    }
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
    console.log('Sources:');
    for (const [name, source] of Object.entries(config.sources)) {
      const status = source.enabled ? '✓ enabled' : '○ disabled';
      console.log(`  ${name}: ${status} (priority ${source.priority})`);
    }

    // Check for existing data
    const dataDir = join(process.cwd(), 'data');
    if (existsSync(dataDir)) {
      console.log('\nData directories:');
      const dirs = ['sources', 'aggregated', 'reports'];
      for (const dir of dirs) {
        const path = join(dataDir, dir);
        console.log(`  ${dir}/: ${existsSync(path) ? '✓' : '○'}`);
      }
    }

    console.log('\nLast collection: (not yet implemented)');
    console.log('Findings count: (not yet implemented)');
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
