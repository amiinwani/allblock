// Background script for FocusGuard extension

class FocusGuardBackground {
    constructor() {
        this.init();
    }

    init() {
        // Handle extension installation
        chrome.runtime.onInstalled.addListener(this.handleInstallation.bind(this));
        
        // Handle tab updates
        chrome.tabs.onUpdated.addListener(this.handleTabUpdate.bind(this));
        
        // Handle tab activation
        chrome.tabs.onActivated.addListener(this.handleTabActivation.bind(this));
        
        // Handle messages from content scripts and popup
        chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
    }

    async handleInstallation(details) {
        if (details.reason === 'install') {
            // Initialize default settings
            await chrome.storage.local.set({
                isActive: false,
                allowedSite: '',
                currentTask: '',
                firstRun: true
            });
            
            // Open the popup to guide user through setup
            chrome.tabs.create({
                url: chrome.runtime.getURL('popup.html')
            });
        }
    }

    async handleTabUpdate(tabId, changeInfo, tab) {
        // Only process when the page is completely loaded
        if (changeInfo.status !== 'complete' || !tab.url) return;
        
        // Skip chrome:// and extension pages
        if (tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
            return;
        }
        
        try {
            // Get current settings
            const data = await chrome.storage.local.get(['isActive', 'allowedSite', 'currentTask']);
            
            // Inject content script and send current state
            await chrome.tabs.sendMessage(tabId, {
                action: 'updateState',
                isActive: data.isActive,
                allowedSite: data.allowedSite,
                currentTask: data.currentTask
            });
        } catch (error) {
            // Tab might not be ready for messages, ignore
            console.log('Could not send message to tab:', error.message);
        }
    }

    async handleTabActivation(activeInfo) {
        try {
            const tab = await chrome.tabs.get(activeInfo.tabId);
            
            // Skip special pages
            if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
                return;
            }
            
            // Get current settings and send to the activated tab
            const data = await chrome.storage.local.get(['isActive', 'allowedSite', 'currentTask']);
            
            await chrome.tabs.sendMessage(activeInfo.tabId, {
                action: 'updateState',
                isActive: data.isActive,
                allowedSite: data.allowedSite,
                currentTask: data.currentTask
            });
        } catch (error) {
            // Tab might not be ready for messages, ignore
            console.log('Could not send message to activated tab:', error.message);
        }
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'getState':
                    const data = await chrome.storage.local.get(['isActive', 'allowedSite', 'currentTask']);
                    sendResponse(data);
                    break;
                
                case 'setState':
                    await chrome.storage.local.set(message.data);
                    // Notify all tabs about state change
                    this.notifyAllTabs(message.data);
                    sendResponse({ success: true });
                    break;
                
                case 'notifyTabs':
                    // Broadcast message to all tabs
                    this.notifyAllTabs(message.data);
                    sendResponse({ success: true });
                    break;
            }
        } catch (error) {
            console.error('Error handling message:', error);
            sendResponse({ error: error.message });
        }
        
        // Keep the message channel open for async response
        return true;
    }

    async notifyAllTabs(data) {
        try {
            const tabs = await chrome.tabs.query({});
            
            for (const tab of tabs) {
                // Skip special pages
                if (!tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('chrome-extension://')) {
                    continue;
                }
                
                try {
                    await chrome.tabs.sendMessage(tab.id, {
                        action: 'updateState',
                        ...data
                    });
                } catch (error) {
                    // Tab might not be ready for messages, ignore
                    console.log(`Could not send message to tab ${tab.id}:`, error.message);
                }
            }
        } catch (error) {
            console.error('Error notifying tabs:', error);
        }
    }

    // Utility method to get domain from URL
    getDomainFromUrl(url) {
        try {
            return new URL(url).hostname;
        } catch (error) {
            return '';
        }
    }
}

// Initialize the background script
new FocusGuardBackground();
