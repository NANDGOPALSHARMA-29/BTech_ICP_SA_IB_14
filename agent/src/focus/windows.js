/**
 * windows.js
 *
 * Windows OS adapter for FocusController.
 * Uses PowerShell + Win32 user32.dll P/Invoke (no native C++ build tools needed)
 * to enumerate visible top-level windows, minimize non-allow-listed foreground
 * applications when focus starts, and restore them to their exact prior state
 * (normal or maximized) when focus ends.
 */

const { execFile } = require('child_process');
const { isAppAllowListed } = require('../allowlist/allowlist');

const PS_ENUM_AND_MINIMIZE = `
Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public class FocusWin32 {
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

  [DllImport("user32.dll")]
  public static extern bool IsWindowVisible(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool IsIconic(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern bool IsZoomed(IntPtr hWnd);

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

  [DllImport("user32.dll")]
  public static extern int GetWindowTextLength(IntPtr hWnd);

  [DllImport("user32.dll")]
  public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

  [DllImport("user32.dll")]
  public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);

  public static List<object> ListVisible() {
    var list = new List<object>();
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd)) return true;
      int len = GetWindowTextLength(hWnd);
      if (len == 0) return true;
      var sb = new StringBuilder(len + 1);
      GetWindowText(hWnd, sb, sb.Capacity);
      string title = sb.ToString();
      if (string.IsNullOrWhiteSpace(title)) return true;
      uint pid = 0;
      GetWindowThreadProcessId(hWnd, out pid);
      list.Add(new {
        hwnd = hWnd.ToInt64(),
        pid = (int)pid,
        title = title,
        minimized = IsIconic(hWnd),
        maximized = IsZoomed(hWnd)
      });
      return true;
    }, IntPtr.Zero);
    return list;
  }
}
"@
`;

function runPowerShellJson(script) {
  return new Promise((resolve, reject) => {
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      { timeout: 10000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) {
          return reject(new Error(stderr || err.message));
        }
        const trimmed = (stdout || '').trim();
        if (!trimmed) return resolve([]);
        try {
          const parsed = JSON.parse(trimmed);
          resolve(Array.isArray(parsed) ? parsed : [parsed]);
        } catch (parseErr) {
          reject(new Error(`Failed to parse PowerShell JSON: ${parseErr.message}`));
        }
      }
    );
  });
}

/**
 * List all visible, titled top-level windows with their process names.
 */
async function listVisibleWindows() {
  const script = `
    ${PS_ENUM_AND_MINIMIZE}
    $procs = @{}
    Get-Process | ForEach-Object { $procs[$_.Id] = $_.ProcessName }
    $wins = [FocusWin32]::ListVisible() | ForEach-Object {
      $pname = $procs[$_.pid]
      [PSCustomObject]@{
        hwnd = $_.hwnd
        pid = $_.pid
        processName = if ($pname) { $pname } else { "" }
        title = $_.title
        minimized = $_.minimized
        maximized = $_.maximized
      }
    }
    $wins | ConvertTo-Json -Compress
  `;
  return runPowerShellJson(script);
}

/**
 * Minimize all visible non-allow-listed windows and return metadata
 * needed to restore them later.
 */
async function applyFocus(mergedAllowList) {
  const windows = await listVisibleWindows();
  const targets = windows.filter(
    (w) => !w.minimized && !isAppAllowListed(w.processName, w.title, mergedAllowList)
  );

  if (targets.length === 0) {
    return [];
  }

  const hwndList = targets.map((t) => Number(t.hwnd)).filter(Number.isFinite);
  const script = `
    ${PS_ENUM_AND_MINIMIZE}
    $hwnds = @(${hwndList.join(',')})
    foreach ($h in $hwnds) {
      [void][FocusWin32]::ShowWindowAsync([IntPtr]$h, 6) # SW_MINIMIZE = 6
    }
    "[]"
  `;
  await runPowerShellJson(script);

  return targets.map((t) => ({
    hwnd: t.hwnd,
    pid: t.pid,
    processName: t.processName,
    title: t.title,
    wasMaximized: Boolean(t.maximized),
  }));
}

/**
 * Restore windows that were minimized by applyFocus().
 * SW_SHOWMAXIMIZED = 3, SW_RESTORE = 9.
 */
async function restoreFocus(minimizedWindows = []) {
  if (!Array.isArray(minimizedWindows) || minimizedWindows.length === 0) {
    return { restoredCount: 0 };
  }

  const pairs = minimizedWindows
    .filter((w) => Number.isFinite(Number(w.hwnd)))
    .map((w) => `{ h = ${Number(w.hwnd)}; cmd = ${w.wasMaximized ? 3 : 9} }`);

  if (pairs.length === 0) return { restoredCount: 0 };

  const script = `
    ${PS_ENUM_AND_MINIMIZE}
    $items = @(${pairs.join(', ')})
    foreach ($it in $items) {
      [void][FocusWin32]::ShowWindowAsync([IntPtr]$it.h, $it.cmd)
    }
    "[]"
  `;
  await runPowerShellJson(script);
  return { restoredCount: pairs.length };
}

module.exports = {
  listVisibleWindows,
  applyFocus,
  restoreFocus,
};
