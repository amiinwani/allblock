// Content script to handle website blocking
class FocusGuard {
    constructor() {
        this.isActive = false;
        this.allowedSite = '';
        this.currentTask = '';
        this.blockOverlay = null;
        this.currentDomain = window.location.hostname;
        
        this.init();
    }

    async init() {
        // Load initial state
        await this.loadState();
        
        // Listen for messages from popup
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message);
        });
        
        // Check if current site should be blocked
        this.checkAndBlock();
        
        // Monitor for navigation changes (for SPAs)
        this.observeNavigation();
    }

    async loadState() {
        try {
            const data = await chrome.storage.local.get(['isActive', 'allowedSite', 'currentTask']);
            this.isActive = data.isActive || false;
            this.allowedSite = data.allowedSite || '';
            this.currentTask = data.currentTask || '';
        } catch (error) {
            console.error('Error loading state:', error);
        }
    }

    handleMessage(message) {
        switch (message.action) {
            case 'activate':
                this.isActive = true;
                this.checkAndBlock();
                break;
            case 'deactivate':
                this.isActive = false;
                this.removeBlock();
                break;
            case 'updateAllowedSite':
                this.allowedSite = message.allowedSite;
                this.checkAndBlock();
                break;
            case 'updateTask':
                this.currentTask = message.task;
                this.updateTaskDisplay();
                break;
        }
    }

    checkAndBlock() {
        if (!this.isActive) {
            this.removeBlock();
            return;
        }

        const shouldBlock = this.allowedSite && this.currentDomain !== this.allowedSite;
        
        if (shouldBlock) {
            this.showBlockOverlay();
        } else {
            this.removeBlock();
        }
    }

    showBlockOverlay() {
        // Remove existing overlay
        this.removeBlock();
        
        // Create overlay
        this.blockOverlay = document.createElement('div');
        this.blockOverlay.id = 'focusguard-overlay';
        this.blockOverlay.innerHTML = `
            <div class="focusguard-content">
                <div class="focusguard-icon">🛡️</div>
                <h1 class="focusguard-title">Site Blocked</h1>
                <p class="focusguard-subtitle">Stay focused on your current task</p>
                ${this.currentTask ? `<div class="focusguard-task">${this.escapeHtml(this.currentTask)}</div>` : ''}
                <div class="focusguard-allowed">
                    Allowed site: <span>${this.escapeHtml(this.allowedSite)}</span>
                </div>
            </div>
        `;
        
        // Add to page
        document.documentElement.appendChild(this.blockOverlay);
        
        // Hide the actual page content
        document.body.style.display = 'none';
    }

    removeBlock() {
        if (this.blockOverlay) {
            this.blockOverlay.remove();
            this.blockOverlay = null;
        }
        
        // Restore page content
        if (document.body) {
            document.body.style.display = '';
        }
    }

    updateTaskDisplay() {
        if (this.blockOverlay) {
            const taskElement = this.blockOverlay.querySelector('.focusguard-task');
            if (taskElement && this.currentTask) {
                taskElement.textContent = this.currentTask;
            } else if (this.currentTask) {
                // Add task element if it doesn't exist
                const content = this.blockOverlay.querySelector('.focusguard-content');
                const allowedDiv = content.querySelector('.focusguard-allowed');
                const taskDiv = document.createElement('div');
                taskDiv.className = 'focusguard-task';
                taskDiv.textContent = this.currentTask;
                content.insertBefore(taskDiv, allowedDiv);
            }
        }
    }

    observeNavigation() {
        // For SPAs that change URL without full page reload
        let lastUrl = location.href;
        new MutationObserver(() => {
            const url = location.href;
            if (url !== lastUrl) {
                lastUrl = url;
                this.currentDomain = new URL(url).hostname;
                setTimeout(() => this.checkAndBlock(), 100);
            }
        }).observe(document, { subtree: true, childList: true });
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new FocusGuard();
    });
} else {
    new FocusGuard();
}
