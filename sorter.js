chrome.action.onClicked.addListener(async () => {
  const tabs = await chrome.tabs.query({ currentWindow: true });

  tabs.sort((a, b) => (a.title || "").localeCompare(b.title || ""));

  let i = 0;
  for (const t of tabs) {
    try {
      await chrome.tabs.move(t.id, { index: i });
      i++;
    } catch (err) {
      console.warn("Could not move:", t.title, err);
    }
  }

  console.log("Tabs sorted by title!");
});
