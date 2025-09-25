const tl = require('azure-pipelines-task-lib/task');
const { b64, parseMultilineRegex, matchAny, adoJson } = require('./utils');

const ZEROS40 = '0000000000000000000000000000000000000000';

async function run() {
  try {
    const orgUrl = tl.getInput('organizationUrl', true);
    const project = tl.getInput('project', true);
    const repository = tl.getInput('repository', true);
    const monthsThreshold = parseInt(tl.getInput('monthsThreshold', true), 10);
    const includePatterns = parseMultilineRegex(tl.getInput('includePatterns', false));
    const excludePatterns = parseMultilineRegex(tl.getInput('excludePatterns', false));
    const protectBranches = parseMultilineRegex(tl.getInput('protectBranches', false));
    const dryRun = tl.getBoolInput('dryRun', true);
    const skipPR = tl.getBoolInput('skipBranchesWithOpenPR', true);
    const authType = tl.getInput('authType', true);
    const pat = tl.getInput('pat', false);

    const token = authType === 'PAT'
      ? pat
      : tl.getVariable('System.AccessToken');

    if (!token) throw new Error('Token ausente. Habilite "Allow scripts to access the OAuth token" no job ou informe PAT.');

    const headers = {
      'Authorization': b64(token),
      'Content-Type': 'application/json'
    };

    // 1) Repositório
    const repos = await adoJson(`${orgUrl}/${project}/_apis/git/repositories?api-version=7.1`, headers);
    const repo = repos.value.find(r => r.name === repository || r.id === repository);
    if (!repo) throw new Error('Repositório não encontrado');

    // 2) Listar branches (refs)
    const refs = await adoJson(`${orgUrl}/${project}/_apis/git/repositories/${repo.id}/refs?filter=heads/&api-version=7.1-preview`, headers);

    const now = new Date();
    const cutoff = new Date(now);
    cutoff.setMonth(now.getMonth() - monthsThreshold);

    const candidates = [];
    for (const ref of refs.value) {
      const full = ref.name;                // refs/heads/feature/x
      const short = full.replace('refs/heads/', '');

      // Proteção/filtros
      if (matchAny(protectBranches, short)) continue;
      if (excludePatterns.length && matchAny(excludePatterns, short)) continue;
      if (includePatterns.length && !matchAny(includePatterns, short)) continue;

      // Último commit (pela ref.objectId)
      const commit = await adoJson(`${orgUrl}/${project}/_apis/git/repositories/${repo.id}/commits/${ref.objectId}?api-version=7.1`, headers);
      const d = new Date(commit.committer?.date || commit.author?.date);
      if (d > cutoff) continue;

      // PR aberto?
      if (skipPR) {
        const prq = await adoJson(
          `${orgUrl}/${project}/_apis/git/pullrequests?searchCriteria.status=active&searchCriteria.repositoryId=${repo.id}&searchCriteria.sourceRefName=${encodeURIComponent(full)}&api-version=7.1`,
          headers
        );
        if (prq.count > 0) {
          tl.debug(`Ignorando ${short}: PR aberto`);
          continue;
        }
      }

      candidates.push({ name: full, short, oldObjectId: ref.objectId, lastDate: d });
    }

    if (!candidates.length) {
      console.log('Nada para apagar.');
      return tl.setResult(tl.TaskResult.Succeeded, 'Sem branches elegíveis.');
    }

    // DRY-RUN
    console.log('Candidatas:');
    candidates.forEach(c => console.log(`${c.short}  lastCommit=${c.lastDate.toISOString()}`));
    if (dryRun) {
      return tl.setResult(tl.TaskResult.Succeeded, `DRY-RUN: ${candidates.length} branches candidatas.`);
    }

    // 3) Deletar via updateRefs (newObjectId = zeros)
    const body = candidates.map(c => ({
      name: c.name,
      oldObjectId: c.oldObjectId,
      newObjectId: ZEROS40
    }));

    await adoJson(`${orgUrl}/${project}/_apis/git/repositories/${repo.id}/refs?api-version=7.1`, headers, 'POST', body);

    console.log(`Removidas ${candidates.length} branches.`);
    tl.setResult(tl.TaskResult.Succeeded, `Removidas ${candidates.length} branches.`);
  } catch (err) {
    tl.setResult(tl.TaskResult.Failed, err.message || String(err));
  }
}

run();
