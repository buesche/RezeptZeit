/**
 * RezeptZeit Service Worker (Manifest V3).
 * - Opens the side panel directly when the user clicks the extension icon.
 * - Manages scheduled baking reminders via chrome.alarms + chrome.notifications.
 * - Stores NO mutable state in global variables; persists reminder metadata in chrome.storage.local.
 */

const REMINDERS_KEY = "rezeptzeit_reminders";

async function initPanelBehavior() {
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
  } catch (err) {
    console.error("Failed to set side panel behavior:", err);
  }
}

initPanelBehavior();

chrome.runtime.onInstalled.addListener(async () => {
  await initPanelBehavior();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm?.name?.startsWith("rz:")) return;
  try {
    const data = await chrome.storage.local.get(REMINDERS_KEY);
    const reminders = data[REMINDERS_KEY] || {};
    const info = reminders[alarm.name];
    if (!info) return;

    await chrome.notifications.create(alarm.name, {
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title: `RezeptZeit: ${info.title}`,
      message: info.message || "Zeit für den nächsten Back-Schritt!",
      priority: 2
    });

    delete reminders[alarm.name];
    await chrome.storage.local.set({ [REMINDERS_KEY]: reminders });
  } catch (err) {
    console.error("Alarm handler error:", err);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "OPEN_SIDE_PANEL") {
    // Call sidePanel.open() synchronously without awaiting first to preserve user gesture.
    // Prefer windowId because default_path is registered globally for the window.
    const windowId = sender?.tab?.windowId;
    const tabId = sender?.tab?.id;
    let openPromise = null;

    try {
      if (typeof windowId === "number") {
        openPromise = chrome.sidePanel.open({ windowId });
      } else if (typeof tabId === "number") {
        openPromise = chrome.sidePanel.open({ tabId });
      }
    } catch (err) {
      console.error("sidePanel.open() threw synchronously:", err);
      sendResponse({ ok: false, error: err?.message || String(err) });
      return false;
    }

    if (!openPromise) {
      sendResponse({ ok: false, error: "Kein aktiver Tab gefunden." });
      return false;
    }

    openPromise
      .then(() => sendResponse({ ok: true }))
      .catch((err) => {
        console.error("sidePanel.open() rejected:", err);
        sendResponse({ ok: false, error: err?.message || String(err) });
      });
    return true;
  }

  if (message?.type === "SCHEDULE_REMINDERS") {
    (async () => {
      try {
        const items = Array.isArray(message.items) ? message.items : [];
        // Clear previous RezeptZeit alarms
        const existing = await chrome.alarms.getAll();
        for (const a of existing) {
          if (a.name.startsWith("rz:")) {
            await chrome.alarms.clear(a.name);
          }
        }

        const now = Date.now();
        const reminders = {};
        let scheduled = 0;
        for (const item of items) {
          const when = Number(item.when);
          if (!Number.isFinite(when) || when <= now + 5000) continue;
          const name = `rz:${item.id}`;
          await chrome.alarms.create(name, { when });
          reminders[name] = {
            title: item.title,
            message: item.message,
            when
          };
          scheduled++;
        }

        await chrome.storage.local.set({ [REMINDERS_KEY]: reminders });
        sendResponse({ ok: true, scheduled });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    })();
    return true;
  }

  if (message?.type === "CLEAR_REMINDERS") {
    (async () => {
      try {
        const existing = await chrome.alarms.getAll();
        for (const a of existing) {
          if (a.name.startsWith("rz:")) {
            await chrome.alarms.clear(a.name);
          }
        }
        await chrome.storage.local.remove(REMINDERS_KEY);
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    })();
    return true;
  }

  return false;
});
