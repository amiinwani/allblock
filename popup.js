document.addEventListener('DOMContentLoaded', function() {
    const toggleButton = document.getElementById('toggleButton');
    const allowSiteButton = document.getElementById('allowSiteButton');
    const currentTaskInput = document.getElementById('currentTask');
    const statusIndicator = document.getElementById('statusIndicator');
    const statusText = document.getElementById('statusText');
    const allowedSiteText = document.getElementById('allowedSite');

    // Load current state
    loadCurrentState();

    // Event listeners
    toggleButton.addEventListener('click', toggleFocusMode);
    allowSiteButton.addEventListener('click', allowCurrentSite);
    currentTaskInput.addEventListener('input', saveCurrentTask);

    async function loadCurrentState() {
        try {
            const data = await chrome.storage.local.get(['isActive', 'currentTask', 'allowedSite']);
            
            if (data.isActive) {
                statusIndicator.classList.add('active');
                statusText.textContent = 'Active';
                toggleButton.textContent = 'Stop Focus Mode';
                toggleButton.classList.add('active');
            }
            
            if (data.currentTask) {
                currentTaskInput.value = data.currentTask;
            }
            
            if (data.allowedSite) {
                allowedSiteText.textContent = `Allowed: ${data.allowedSite}`;
            }
            
            // Get current tab to show "Allow Current Site" option
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0]) {
                const url = new URL(tabs[0].url);
                const domain = url.hostname;
                allowSiteButton.textContent = `Allow ${domain}`;
            }
        } catch (error) {
            console.error('Error loading state:', error);
        }
    }

    async function toggleFocusMode() {
        try {
            const data = await chrome.storage.local.get(['isActive']);
            const newState = !data.isActive;
            
            await chrome.storage.local.set({ isActive: newState });
            
            if (newState) {
                statusIndicator.classList.add('active');
                statusText.textContent = 'Active';
                toggleButton.textContent = 'Stop Focus Mode';
                toggleButton.classList.add('active');
                
                // Send message to content scripts
                const tabs = await chrome.tabs.query({});
                tabs.forEach(tab => {
                    chrome.tabs.sendMessage(tab.id, { action: 'activate' }).catch(() => {
                        // Ignore errors for tabs that can't receive messages
                    });
                });
            } else {
                statusIndicator.classList.remove('active');
                statusText.textContent = 'Inactive';
                toggleButton.textContent = 'Start Focus Mode';
                toggleButton.classList.remove('active');
                
                // Send message to content scripts
                const tabs = await chrome.tabs.query({});
                tabs.forEach(tab => {
                    chrome.tabs.sendMessage(tab.id, { action: 'deactivate' }).catch(() => {
                        // Ignore errors for tabs that can't receive messages
                    });
                });
            }
        } catch (error) {
            console.error('Error toggling focus mode:', error);
        }
    }

    async function allowCurrentSite() {
        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0]) {
                const url = new URL(tabs[0].url);
                const domain = url.hostname;
                
                await chrome.storage.local.set({ allowedSite: domain });
                allowedSiteText.textContent = `Allowed: ${domain}`;
                
                // Notify content scripts about the new allowed site
                const allTabs = await chrome.tabs.query({});
                allTabs.forEach(tab => {
                    chrome.tabs.sendMessage(tab.id, { 
                        action: 'updateAllowedSite', 
                        allowedSite: domain 
                    }).catch(() => {
                        // Ignore errors for tabs that can't receive messages
                    });
                });
            }
        } catch (error) {
            console.error('Error allowing current site:', error);
        }
    }

    async function saveCurrentTask() {
        try {
            await chrome.storage.local.set({ currentTask: currentTaskInput.value });
            
            // Notify content scripts about task update
            const tabs = await chrome.tabs.query({});
            tabs.forEach(tab => {
                chrome.tabs.sendMessage(tab.id, { 
                    action: 'updateTask', 
                    task: currentTaskInput.value 
                }).catch(() => {
                    // Ignore errors for tabs that can't receive messages
                });
            });
        } catch (error) {
            console.error('Error saving current task:', error);
        }
    }
});
