# Azure DevOps Branch Cleaner

[![Azure DevOps](https://img.shields.io/badge/Azure%20DevOps-Extension-blue)](https://marketplace.visualstudio.com/)

## Overview
**Azure DevOps Branch Cleaner** is a custom pipeline task that helps teams automatically delete old or unused Git branches in their repositories.  
It allows you to configure rules such as branch age, include/exclude patterns, protected branches, and active pull requests, ensuring that only safe branches are removed.

This extension improves repository hygiene and reduces clutter caused by long-lived feature or bugfix branches.

---

## Features
- ✅ Automatically delete branches older than a specified number of months  
- ✅ Protect important branches (e.g., `main`, `master`, `release/*`, `hotfix/*`)  
- ✅ Support for include/exclude regex patterns  
- ✅ Skip deletion if an active pull request exists  
- ✅ Dry-run mode to preview branches before deletion  
- ✅ Easy integration with scheduled pipelines  

---

## Installation
1. Install the extension from the [Visual Studio Marketplace](https://marketplace.visualstudio.com/).  
2. Ensure your Azure DevOps project has the extension enabled.  
3. Grant the build service account **Contribute** permission on your repositories.  

---

## Usage

### Add to a pipeline
Example YAML pipeline scheduled monthly:

```yaml
schedules:
- cron: "0 3 1 * *"   # Run at 03:00 on the first day of each month
  always: true
  branches: { include: [ main ] }

pool: { vmImage: 'ubuntu-latest' }

steps:
- checkout: none
- task: BranchCleaner@1
  inputs:
    organizationUrl: 'https://dev.azure.com/YOUR-ORG'
    project: 'YOUR-PROJECT'
    repository: 'YOUR-REPO'
    monthsThreshold: '6'
    includePatterns: |
      feature/.*
      bugfix/.*
    protectBranches: |
      main
      master
      release/.+
      hotfix/.+
    skipBranchesWithOpenPR: true
    dryRun: true
    authType: SystemAccessToken
