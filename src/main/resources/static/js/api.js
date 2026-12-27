window.Stockify = window.Stockify || {};

Stockify.state = {
    user: null,
    settings: {
        businessName: 'Stockify Retail',
        currencySymbol: '₹'
    },
    currentRoute: 'dashboard',
    unreadNotifications: 0,
    charts: {}
};

Stockify.api = {
    _cache: new Map(),
    _redirectingToLogin: false,
    invalidateCache() {
        this._cache.clear();
    },
    async getCached(url, ttlMs = 30000) {
        const hit = this._cache.get(url);
        if (hit && (Date.now() - hit.ts) < ttlMs) {
            return hit.data;
        }
        const data = await this.get(url);
        this._cache.set(url, { data, ts: Date.now() });
        return data;
    },
    async request(url, options = {}) {
        const method = (options.method || 'GET').toUpperCase();
        if (method !== 'GET') {
            this.invalidateCache();
        }
        const config = {
            credentials: 'same-origin',
            headers: { ...(options.headers || {}) },
            ...options
        };
        if (!(config.body instanceof FormData) && !config.headers['Content-Type']) {
            config.headers['Content-Type'] = 'application/json';
        }
        const res = await fetch(url, config);
        if (res.status === 401) {
            if (!this._redirectingToLogin) {
                this._redirectingToLogin = true;
                window.location.replace('/login.html');
            }
            const err = new Error('Session expired. Redirecting to login...');
            err.status = 401;
            throw err;
        }
        let data = null;
        const text = await res.text();
        if (text) {
            try { data = JSON.parse(text); } catch { data = null; }
        }
        if (!res.ok) {
            const fallbackMsg = res.status >= 500
                ? `Server error (${res.status}): Backend service is unavailable. Please try again shortly.`
                : `Request failed (${res.status})`;
            const msg = (data && data.message) ? data.message : fallbackMsg;
            const err = new Error(msg);
            err.status = res.status;
            throw err;
        }
        return data !== null ? data : text;
    },
    get(url) { return this.request(url, { method: 'GET' }); },
    post(url, body) {
        return this.request(url, {
            method: 'POST',
            body: body instanceof FormData ? body : JSON.stringify(body)
        });
    },
    put(url, body) {
        return this.request(url, {
            method: 'PUT',
            body: JSON.stringify(body)
        });
    },
    patch(url, body) {
        return this.request(url, {
            method: 'PATCH',
            body: body !== undefined ? JSON.stringify(body) : undefined
        });
    },
    delete(url) { return this.request(url, { method: 'DELETE' }); }
};

Stockify.ui = {
    escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    },

    formatCurrency(val) {
        const sym = Stockify.state.settings?.currencySymbol || '₹';
        const num = Number(val || 0);
        return sym + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    },

    formatDateTime(iso) {
        if (!iso) return '—';
        const d = new Date(iso);
        if (isNaN(d.getTime())) return iso;
        return d.toLocaleString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    },

    formatDate(iso) {
        if (!iso) return '—';
        const d = new Date(iso);
        if (isNaN(d.getTime())) return iso;
        return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    },

    isAdmin() {
        return Stockify.state.user && Stockify.state.user.role === 'ADMIN';
    },

    refreshIcons() {
        if (window.lucide) lucide.createIcons();
    },

    animateCounters(root = document) {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        root.querySelectorAll('[data-count-to]').forEach(el => {
            const target = Number(el.dataset.countTo || 0);
            const isCurrency = el.dataset.countFormat === 'currency';
            if (reduced || target === 0) {
                el.textContent = isCurrency ? this.formatCurrency(target) : Math.round(target).toLocaleString('en-IN');
                return;
            }
            const duration = 520;
            const start = performance.now();
            const step = (now) => {
                const progress = Math.min((now - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                const current = target * eased;
                el.textContent = isCurrency
                    ? this.formatCurrency(current)
                    : Math.round(current).toLocaleString('en-IN');
                if (progress < 1) requestAnimationFrame(step);
                else el.textContent = isCurrency ? this.formatCurrency(target) : Math.round(target).toLocaleString('en-IN');
            };
            requestAnimationFrame(step);
        });
    },

    productThumb(product) {
        if (product.imageUrl) {
            return `<img src="${this.escapeHtml(product.imageUrl)}" class="product-thumb" alt="">`;
        }
        const palettes = [
            { bg: '#E5F1FF', fg: '#2864DC' },
            { bg: '#E6F7FE', fg: '#0284C7' },
            { bg: '#EBF3FA', fg: '#172C55' },
            { bg: '#ECFDF5', fg: '#059669' },
            { bg: '#FFFBEB', fg: '#D97706' }
        ];
        const idx = Math.abs((product.id || 0) + (product.name ? product.name.charCodeAt(0) : 0)) % palettes.length;
        const p = palettes[idx];
        const initials = (product.name || 'P').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
        return `<div class="product-thumb" style="background:${p.bg};color:${p.fg};border-color:${p.bg};">${this.escapeHtml(initials)}</div>`;
    },

    stockProgress(status, qty, minLevel = 5) {
        const min = Math.max(Number(minLevel || 5), 1);
        const target = Math.max(min * 3, 10);
        const pct = qty <= 0 ? 0 : Math.min(100, Math.max(8, Math.round((qty / target) * 100)));
        const cls = (status === 'OUT_OF_STOCK' || qty <= 0) ? 'out-stock' : (status === 'LOW_STOCK' ? 'low-stock' : 'in-stock');
        return `
            <div class="stock-meter">
                ${this.stockBadge(status, qty)}
                <div class="stock-bar-track" title="${qty} in stock (min: ${minLevel})">
                    <div class="stock-bar-fill ${cls}" data-stock-pct="${pct}"></div>
                </div>
            </div>
        `;
    },

    animateStockBars(root = document) {
        requestAnimationFrame(() => {
            root.querySelectorAll('.stock-bar-fill[data-stock-pct]').forEach(bar => {
                bar.style.width = `${bar.dataset.stockPct}%`;
            });
        });
    },

    toast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;
        const iconName = type === 'success' ? 'check-circle-2' : type === 'error' ? 'x-circle' : 'alert-triangle';
        const color = type === 'success' ? '#10B981' : type === 'error' ? '#F43F5E' : '#F59E0B';
        el.innerHTML = `
            <i data-lucide="${iconName}" class="icon-sm" style="color:${color};flex-shrink:0;"></i>
            <span style="flex:1;">${this.escapeHtml(message)}</span>
        `;
        container.appendChild(el);
        this.refreshIcons();
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transform = 'translateX(20px)';
            el.style.transition = 'all 0.22s ease';
            setTimeout(() => el.remove(), 230);
        }, 3600);
    },

    showModal({ title, bodyHtml, footerHtml = '', size = '' }) {
        const root = document.getElementById('modal-root');
        root.innerHTML = `
            <div class="modal-backdrop" id="modal-backdrop">
                <div class="modal-box ${size}" role="dialog" aria-modal="true">
                    <div class="modal-header">
                        <h3 class="modal-title">${this.escapeHtml(title)}</h3>
                        <button class="btn btn-ghost btn-sm" id="modal-close-x" aria-label="Close">
                            <i data-lucide="x" class="icon-md"></i>
                        </button>
                    </div>
                    <div class="modal-body">${bodyHtml}</div>
                    ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
                </div>
            </div>
        `;
        this.refreshIcons();
        document.getElementById('modal-close-x').onclick = () => this.closeModal();
        document.getElementById('modal-backdrop').onclick = (e) => {
            if (e.target.id === 'modal-backdrop') this.closeModal();
        };
    },

    closeModal() {
        const root = document.getElementById('modal-root');
        const backdrop = root.querySelector('.modal-backdrop');
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!backdrop || reduced) {
            root.innerHTML = '';
            return;
        }
        backdrop.classList.add('closing');
        setTimeout(() => {
            if (backdrop.parentNode === root) root.innerHTML = '';
        }, 175);
    },

    confirm({ title = 'Confirm Action', message, confirmText = 'Confirm', danger = true }) {
        return new Promise((resolve) => {
            this.showModal({
                title,
                size: 'modal-sm',
                bodyHtml: `<p style="color:var(--text-secondary);font-size:0.92rem;line-height:1.6;">${this.escapeHtml(message)}</p>`,
                footerHtml: `
                    <button class="btn btn-outline" id="confirm-cancel">Cancel</button>
                    <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="confirm-ok">${this.escapeHtml(confirmText)}</button>
                `
            });
            document.getElementById('confirm-cancel').onclick = () => { this.closeModal(); resolve(false); };
            document.getElementById('confirm-ok').onclick = () => { this.closeModal(); resolve(true); };
        });
    },

    renderSkeleton(cards = 4) {
        return `
            <div class="kpi-grid">
                ${Array(cards).fill('<div class="skeleton" style="height:112px;"></div>').join('')}
            </div>
            <div class="skeleton" style="height:310px;"></div>
        `;
    },

    stockBadge(status, qty) {
        if (status === 'OUT_OF_STOCK' || qty <= 0) {
            return `<span class="badge badge-danger"><span style="width:6px;height:6px;border-radius:50%;background:currentColor;"></span>Out of Stock (${qty})</span>`;
        }
        if (status === 'LOW_STOCK') {
            return `<span class="badge badge-warning"><span style="width:6px;height:6px;border-radius:50%;background:currentColor;"></span>Low Stock (${qty})</span>`;
        }
        return `<span class="badge badge-success"><span style="width:6px;height:6px;border-radius:50%;background:currentColor;"></span>In Stock (${qty})</span>`;
    }
};

// Lightweight button ripple effect (respects prefers-reduced-motion)
document.addEventListener('pointerdown', (e) => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const btn = e.target.closest('.btn');
    if (!btn || btn.disabled) return;
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement('span');
    ripple.className = 'btn-ripple';
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    btn.appendChild(ripple);
    setTimeout(() => ripple.remove(), 580);
});
