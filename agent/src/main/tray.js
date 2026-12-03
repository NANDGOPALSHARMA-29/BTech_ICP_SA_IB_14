/**
 * tray.js
 *
 * System tray / menu-bar presence (AGENT-1).
 * Builds a crisp, dependency-free 16x16 PNG tray icon dynamically for each state:
 *   - IDLE:     Slate (#64748B)
 *   - PAIRED:   Calm Blue (#4F46E5)
 *   - FOCUSING: Focus Teal (#0D9488)
 *
 * Always provides a one-click "End Focus Now" escape hatch when focusing,
 * plus "Show Companion Window" and "Quit Agent".
 */

const zlib = require('zlib');
const { Tray, Menu, nativeImage } = require('electron');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Generate a 16x16 RGBA PNG icon with a solid rounded dot + white inner ring.
 */
function createStateIcon(r, g, b) {
  const size = 16;
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = 7.5;
  const cy = 7.5;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const px = rowStart + 1 + x * 4;

      if (dist <= 6.8) {
        // Inner white ring for clarity
        if (dist >= 2.6 && dist <= 4.1) {
          raw[px] = 255;
          raw[px + 1] = 255;
          raw[px + 2] = 255;
          raw[px + 3] = 255;
        } else {
          raw[px] = r;
          raw[px + 1] = g;
          raw[px + 2] = b;
          raw[px + 3] = 255;
        }
      } else {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);

  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);

  return nativeImage.createFromBuffer(png);
}

const STATE_COLORS = {
  IDLE: [100, 116, 139],    // #64748B
  PAIRED: [79, 70, 229],    // #4F46E5
  FOCUSING: [13, 148, 136], // #0D9488
};

class AgentTray {
  constructor({ onShowWindow, onEndFocus, onUnpair, onQuit }) {
    this._onShowWindow = onShowWindow;
    this._onEndFocus = onEndFocus;
    this._onUnpair = onUnpair;
    this._onQuit = onQuit;
    this._tray = null;
    this._icons = {};
  }

  init(initialSnapshot, pairingCode) {
    this._icons = {
      IDLE: createStateIcon(...STATE_COLORS.IDLE),
      PAIRED: createStateIcon(...STATE_COLORS.PAIRED),
      FOCUSING: createStateIcon(...STATE_COLORS.FOCUSING),
    };

    this._tray = new Tray(this._icons.IDLE);
    this._tray.setToolTip('Focus Mode Agent');
    this._tray.on('click', () => this._onShowWindow());
    this.update(initialSnapshot, pairingCode);
  }

  update(snapshot, pairingCode) {
    if (!this._tray) return;
    const mode = snapshot.mode || 'IDLE';
    this._tray.setImage(this._icons[mode] || this._icons.IDLE);

    const statusLabel =
      mode === 'FOCUSING'
        ? 'Status: Focus Mode ON'
        : mode === 'PAIRED'
          ? 'Status: Connected (Paired)'
          : `Status: Unpaired (Code: ${pairingCode || '------'})`;

    this._tray.setToolTip(`Focus Mode Agent — ${statusLabel}`);

    const menuTemplate = [
      { label: statusLabel, enabled: false },
      { type: 'separator' },
      {
        label: 'Open Companion Window',
        click: () => this._onShowWindow(),
      },
      {
        label: 'End Focus Now',
        enabled: mode === 'FOCUSING',
        click: () => this._onEndFocus(),
      },
      {
        label: 'Unpair Device',
        enabled: Boolean(snapshot.paired),
        click: () => this._onUnpair(),
      },
      { type: 'separator' },
      {
        label: 'Quit Focus Mode Agent',
        click: () => this._onQuit(),
      },
    ];

    this._tray.setContextMenu(Menu.buildFromTemplate(menuTemplate));
  }

  destroy() {
    if (this._tray) {
      this._tray.destroy();
      this._tray = null;
    }
  }
}

module.exports = { AgentTray };
