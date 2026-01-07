function formatTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const IDLE_THRESHOLD_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CLOSED_TABS = 10;

function createClosedTabItem(session) {
  const tabItem = document.createElement('div');
  tabItem.className = 'closed-tab-item';

  const favicon = document.createElement('img');
  favicon.className = 'tab-favicon';
  favicon.src = session.tab.favIconUrl || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><text y="14" font-size="14">📄</text></svg>';
  favicon.onerror = () => {
    favicon.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><text y="14" font-size="14">📄</text></svg>';
  };

  const title = document.createElement('div');
  title.className = 'tab-title';
  title.textContent = session.tab.title || 'Untitled';
  title.title = session.tab.title;

  const time = document.createElement('div');
  time.className = 'tab-time';
  time.textContent = formatTimeAgo(session.lastModified);

  tabItem.appendChild(favicon);
  tabItem.appendChild(title);
  tabItem.appendChild(time);

  tabItem.addEventListener('click', async () => {
    await chrome.sessions.restore(session.tab.sessionId);
  });

  return tabItem;
}

function createTabItem(tab, isIdle = false) {
  const tabItem = document.createElement('div');
  tabItem.className = 'tab-item';
  tabItem.dataset.tabId = tab.id;
  tabItem.dataset.isIdle = isIdle;
  if (tab.active) tabItem.classList.add('active');

  if (isIdle) {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.dataset.tabId = tab.id;
    checkbox.className = 'idle-tab-checkbox';
    tabItem.appendChild(checkbox);
  }

  const favicon = document.createElement('img');
  favicon.className = 'tab-favicon';
  favicon.src = tab.favIconUrl || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><text y="14" font-size="14">📄</text></svg>';
  favicon.onerror = () => {
    favicon.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><text y="14" font-size="14">📄</text></svg>';
  };

  const title = document.createElement('div');
  title.className = 'tab-title';
  title.textContent = tab.title || 'Untitled';
  title.title = tab.title;

  title.addEventListener('click', async () => {
    await chrome.tabs.update(tab.id, { active: true });
    await chrome.windows.update(tab.windowId, { focused: true });
  });

  const time = document.createElement('div');
  time.className = 'tab-time';
  time.textContent = formatTimeAgo(tab.lastAccessed);

  const closeBtn = document.createElement('button');
  closeBtn.className = 'close-btn';
  closeBtn.textContent = '×';
  closeBtn.title = 'Close tab';

  closeBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    await chrome.tabs.remove(tab.id);
  });

  tabItem.appendChild(favicon);
  tabItem.appendChild(title);
  tabItem.appendChild(time);
  tabItem.appendChild(closeBtn);

  return tabItem;
}

async function renderTabList(preserveState = false) {
  const tabList = document.getElementById('tabList');
  const tabs = await chrome.tabs.query({ currentWindow: true });

  tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));

  const now = Date.now();
  const recentTabs = tabs.filter(tab => (now - tab.lastAccessed) < IDLE_THRESHOLD_MS);
  const idleTabs = tabs.filter(tab => (now - tab.lastAccessed) >= IDLE_THRESHOLD_MS);

  let checkedTabIds = new Set();
  if (preserveState) {
    const checkboxes = document.querySelectorAll('.idle-tab-checkbox:checked');
    checkedTabIds = new Set(Array.from(checkboxes).map(cb => parseInt(cb.dataset.tabId)));
  }

  tabList.innerHTML = '';

  recentTabs.forEach(tab => {
    const item = createTabItem(tab, false);
    item.dataset.lastAccessed = tab.lastAccessed;
    tabList.appendChild(item);
  });

  if (idleTabs.length > 0) {
    const sectionHeader = document.createElement('div');
    sectionHeader.className = 'section-header';

    const selectAllCheckbox = document.createElement('input');
    selectAllCheckbox.type = 'checkbox';
    selectAllCheckbox.id = 'selectAllIdle';

    const label = document.createElement('label');
    label.htmlFor = 'selectAllIdle';
    label.textContent = 'Remove these idle tabs';
    label.style.cursor = 'pointer';

    const closeSelectedBtn = document.createElement('button');
    closeSelectedBtn.textContent = 'Close Selected';
    closeSelectedBtn.id = 'closeSelectedBtn';
    closeSelectedBtn.disabled = true;

    sectionHeader.appendChild(selectAllCheckbox);
    sectionHeader.appendChild(label);
    sectionHeader.appendChild(closeSelectedBtn);

    tabList.appendChild(sectionHeader);

    idleTabs.forEach(tab => {
      const item = createTabItem(tab, true);
      item.dataset.lastAccessed = tab.lastAccessed;
      const checkbox = item.querySelector('.idle-tab-checkbox');
      if (checkbox && checkedTabIds.has(tab.id)) {
        checkbox.checked = true;
      }
      tabList.appendChild(item);
    });

    updateCloseButtonState();

    const allCheckboxes = document.querySelectorAll('.idle-tab-checkbox');
    const allChecked = allCheckboxes.length > 0 && Array.from(allCheckboxes).every(cb => cb.checked);
    selectAllCheckbox.checked = allChecked;

    selectAllCheckbox.addEventListener('change', (e) => {
      const checkboxes = document.querySelectorAll('.idle-tab-checkbox');
      checkboxes.forEach(cb => cb.checked = e.target.checked);
      updateCloseButtonState();
    });

    tabList.addEventListener('change', (e) => {
      if (e.target.classList.contains('idle-tab-checkbox')) {
        updateCloseButtonState();

        const allCheckboxes = document.querySelectorAll('.idle-tab-checkbox');
        const allChecked = Array.from(allCheckboxes).every(cb => cb.checked);
        selectAllCheckbox.checked = allChecked;
      }
    });

    closeSelectedBtn.addEventListener('click', async () => {
      const checkboxes = document.querySelectorAll('.idle-tab-checkbox:checked');
      const tabIds = Array.from(checkboxes).map(cb => parseInt(cb.dataset.tabId));
      if (tabIds.length > 0) {
        await chrome.tabs.remove(tabIds);
      }
    });
  }

  const sessions = await chrome.sessions.getRecentlyClosed({ maxResults: MAX_CLOSED_TABS });
  const closedTabs = sessions.filter(session => session.tab);

  if (closedTabs.length > 0) {
    const closedSectionHeader = document.createElement('div');
    closedSectionHeader.className = 'section-header closed-tabs';

    const closedLabel = document.createElement('div');
    closedLabel.textContent = 'Recently closed tabs';
    closedLabel.style.fontWeight = 'bold';

    closedSectionHeader.appendChild(closedLabel);
    tabList.appendChild(closedSectionHeader);

    closedTabs.forEach(session => {
      const item = createClosedTabItem(session);
      item.dataset.lastModified = session.lastModified;
      tabList.appendChild(item);
    });
  }
}

function updateTimeLabels() {
  const tabItems = document.querySelectorAll('.tab-item');
  tabItems.forEach(item => {
    const lastAccessed = parseInt(item.dataset.lastAccessed);
    if (lastAccessed) {
      const timeElement = item.querySelector('.tab-time');
      if (timeElement) {
        timeElement.textContent = formatTimeAgo(lastAccessed);
      }
    }
  });

  const closedTabItems = document.querySelectorAll('.closed-tab-item');
  closedTabItems.forEach(item => {
    const lastModified = parseInt(item.dataset.lastModified);
    if (lastModified) {
      const timeElement = item.querySelector('.tab-time');
      if (timeElement) {
        timeElement.textContent = formatTimeAgo(lastModified);
      }
    }
  });
}

function updateCloseButtonState() {
  const closeBtn = document.getElementById('closeSelectedBtn');
  const checkedBoxes = document.querySelectorAll('.idle-tab-checkbox:checked');
  if (closeBtn) {
    closeBtn.disabled = checkedBoxes.length === 0;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderTabList();

  setInterval(updateTimeLabels, 10000);

  chrome.tabs.onActivated.addListener(() => renderTabList(true));
  chrome.tabs.onUpdated.addListener(() => renderTabList(true));
  chrome.tabs.onRemoved.addListener(() => renderTabList(false));
  chrome.tabs.onCreated.addListener(() => renderTabList(false));
});
