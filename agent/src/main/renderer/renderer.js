const statusBadge = document.getElementById('statusBadge');
const brandDot = document.getElementById('brandDot');
const wsAddress = document.getElementById('wsAddress');
const focusCard = document.getElementById('focusCard');
const countdownDisplay = document.getElementById('countdownDisplay');
const focusMeta = document.getElementById('focusMeta');
const endFocusBtn = document.getElementById('endFocusBtn');
const pairingCard = document.getElementById('pairingCard');
const pairingCodeDisplay = document.getElementById('pairingCodeDisplay');
const copyCodeBtn = document.getElementById('copyCodeBtn');
const regenCodeBtn = document.getElementById('regenCodeBtn');
const pairedCard = document.getElementById('pairedCard');
const deviceMeta = document.getElementById('deviceMeta');
const unpairBtn = document.getElementById('unpairBtn');
const protectedList = document.getElementById('protectedList');
const userList = document.getElementById('userList');
const quitBtn = document.getElementById('quitBtn');

function formatRemaining(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderChips(container, items, locked) {
  container.innerHTML = '';
  if (!items || items.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'chip empty';
    empty.textContent = 'None added yet';
    container.appendChild(empty);
    return;
  }

  for (const name of items) {
    const chip = document.createElement('span');
    chip.className = locked ? 'chip locked' : 'chip';
    chip.textContent = locked ? `🔒 ${name}` : name;
    container.appendChild(chip);
  }
}

function renderState(data) {
  if (!data) return;

  wsAddress.textContent = `Local bridge: ws://127.0.0.1:${data.port || 4545}`;

  const mode = data.mode || 'IDLE';
  statusBadge.className = 'status-badge';
  brandDot.className = 'brand-dot';

  if (mode === 'FOCUSING') {
    statusBadge.textContent = 'Focusing';
    statusBadge.classList.add('focusing');
    brandDot.classList.add('focusing');
  } else if (mode === 'PAIRED') {
    statusBadge.textContent = 'Paired';
    statusBadge.classList.add('paired');
    brandDot.classList.add('paired');
  } else {
    statusBadge.textContent = 'Idle';
  }

  // Toggle cards
  if (mode === 'FOCUSING' && data.activeSession) {
    focusCard.classList.remove('hidden');
    countdownDisplay.textContent = formatRemaining(data.activeSession.endsAt - Date.now());
    const minCount = (data.activeSession.minimizedWindows || []).length;
    focusMeta.textContent = `${minCount} distracting window(s) stepped aside. Browser & allow-list stay open.`;
  } else {
    focusCard.classList.add('hidden');
  }

  if (data.paired) {
    pairingCard.classList.add('hidden');
    pairedCard.classList.remove('hidden');
    const dev = data.device || {};
    deviceMeta.textContent = `${dev.name || 'This PC'} (${dev.os || 'OS'}) · ${dev.userName || 'Linked'}`;
  } else {
    pairingCard.classList.remove('hidden');
    pairedCard.classList.add('hidden');
    pairingCodeDisplay.textContent = data.pairingCode || '------';
  }

  // Show high-level protected categories + user apps
  renderChips(protectedList, ['Browser (All)', 'Focus Agent', 'OS Critical'], true);
  renderChips(userList, (data.allowList && data.allowList.user) || [], false);
}

copyCodeBtn.addEventListener('click', async () => {
  const code = pairingCodeDisplay.textContent;
  if (code && code !== '------') {
    await navigator.clipboard.writeText(code);
    copyCodeBtn.textContent = 'Copied!';
    setTimeout(() => (copyCodeBtn.textContent = 'Copy'), 1500);
  }
});

regenCodeBtn.addEventListener('click', async () => {
  const next = await window.agentBridge.regenerateCode();
  renderState(next);
});

endFocusBtn.addEventListener('click', async () => {
  const next = await window.agentBridge.endFocus();
  renderState(next);
});

unpairBtn.addEventListener('click', async () => {
  const next = await window.agentBridge.unpair();
  renderState(next);
});

quitBtn.addEventListener('click', () => {
  window.agentBridge.quitApp();
});

window.agentBridge.onStateUpdate(renderState);
window.agentBridge.onTick((tick) => {
  if (tick && typeof tick.remainingMs === 'number') {
    countdownDisplay.textContent = formatRemaining(tick.remainingMs);
  }
});

window.agentBridge.getState().then(renderState);
