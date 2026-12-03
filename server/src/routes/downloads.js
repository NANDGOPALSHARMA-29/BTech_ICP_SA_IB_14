const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const AppError = require('../utils/AppError');
const { success } = require('../utils/response');

const router = express.Router();
const AGENT_DIST_DIR = path.resolve(__dirname, '../../../agent/dist');

const TARGETS = [
  {
    id: 'windows-setup',
    platform: 'Windows',
    label: 'Windows Installer (.exe)',
    envKey: 'AGENT_WIN_SETUP_URL',
    preferredFile: 'FocusModeAgent-Setup-1.0.0.exe',
    matchPrefix: 'FocusModeAgent-Setup-',
    matchExt: '.exe',
  },
  {
    id: 'windows-portable',
    platform: 'Windows',
    label: 'Windows Portable (.exe)',
    envKey: 'AGENT_WIN_PORTABLE_URL',
    preferredFile: 'FocusModeAgent-Portable-1.0.0.exe',
    matchPrefix: 'FocusModeAgent-Portable-',
    matchExt: '.exe',
  },
  {
    id: 'mac',
    platform: 'macOS',
    label: 'macOS Installer (.dmg)',
    envKey: 'AGENT_MAC_URL',
    preferredFile: 'FocusModeAgent-1.0.0-arm64.dmg',
    matchPrefix: 'FocusModeAgent-',
    matchExt: '.dmg',
  },
];

function getExternalUrl(envKey) {
  const raw = (process.env[envKey] || '').trim();
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    return raw;
  }
  return null;
}

function resolveLocalArtifact(target) {
  if (!fs.existsSync(AGENT_DIST_DIR)) return null;

  const preferredPath = path.join(AGENT_DIST_DIR, target.preferredFile);
  if (fs.existsSync(preferredPath)) {
    const stat = fs.statSync(preferredPath);
    if (stat.isFile()) {
      return { filePath: preferredPath, filename: target.preferredFile, sizeBytes: stat.size };
    }
  }

  const entries = fs.readdirSync(AGENT_DIST_DIR, { withFileTypes: true });
  const match = entries.find(
    (entry) =>
      entry.isFile() &&
      entry.name.startsWith(target.matchPrefix) &&
      entry.name.endsWith(target.matchExt),
  );
  if (!match) return null;

  const filePath = path.join(AGENT_DIST_DIR, match.name);
  const stat = fs.statSync(filePath);
  return { filePath, filename: match.name, sizeBytes: stat.size };
}

router.get('/agent', (req, res) => {
  const targets = TARGETS.map((target) => {
    const externalUrl = getExternalUrl(target.envKey);
    const local = resolveLocalArtifact(target);
    const available = Boolean(externalUrl || local);

    return {
      id: target.id,
      platform: target.platform,
      label: target.label,
      filename: local ? local.filename : target.preferredFile,
      sizeBytes: local ? local.sizeBytes : null,
      available,
      downloadPath: `/api/v1/downloads/agent/${target.id}`,
    };
  });

  return success(res, { targets });
});

router.get('/agent/:target', (req, res, next) => {
  const target = TARGETS.find((item) => item.id === req.params.target);
  if (!target) {
    return next(new AppError(404, 'DOWNLOAD_TARGET_NOT_FOUND', 'Requested agent download target does not exist'));
  }

  const externalUrl = getExternalUrl(target.envKey);
  if (externalUrl) {
    return res.redirect(302, externalUrl);
  }

  const local = resolveLocalArtifact(target);
  if (local) {
    return res.download(local.filePath, local.filename);
  }

  return next(
    new AppError(
      404,
      'INSTALLER_NOT_AVAILABLE',
      `${target.label} is not built or configured on this server yet`,
    ),
  );
});

module.exports = router;
