window.Stockify = window.Stockify || {};
Stockify.pages = Stockify.pages || {};

Stockify.routeMeta = {
    dashboard: { title: 'Dashboard', subtitle: 'Real-time retail inventory & sales overview' },
    pos: { title: 'Sales / POS', subtitle: 'Create bills, manage cart & print invoices' },
    products: { title: 'Products', subtitle: 'Manage product catalog, pricing & SKUs' },
    categories: { title: 'Categories', subtitle: 'Organize products into retail categories' },
    stock: { title: 'Stock Management', subtitle: 'Record stock arrivals, removals & movement history' },
    suppliers: { title: 'Suppliers', subtitle: 'Manage vendor contacts & supplied products' },
    staff: { title: 'Staff Management', subtitle: 'Manage staff accounts, roles & activity' },
    reports: { title: 'Reports & Analytics', subtitle: 'Sales, inventory valuation & exportable reports' },
    notifications: { title: 'Notifications', subtitle: 'Low stock alerts, sales & arrival updates' },
    settings: { title: 'Settings', subtitle: 'Configure business details & preferences' },
    profile: { title: 'My Profile', subtitle: 'Update your account details & password' }
};

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const [user, settings] = await Promise.all([
            Stockify.api.get('/api/auth/me'),
            Stockify.api.getCached('/api/settings', 60000).catch(() => null)
        ]);
        Stockify.state.user = user;
        if (settings) Stockify.state.settings = settings;

        initShell();
        refreshNotificationsBadge(); // non-blocking background fetch

        const initialRoute = (window.location.hash || '#dashboard').replace('#', '');
        navigateTo(initialRoute || 'dashboard');
    } catch (err) {
        if (err && err.status === 401) {
            window.location.replace('/login.html');
            return;
        }
        const loader = document.getElementById('app-loader');
        if (loader) {
            loader.innerHTML = `
                <div class="card" style="max-width:420px;text-align:center;">
                    <h3 style="margin-bottom:8px;">Unable to load Stockify</h3>
                    <p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:16px;">${Stockify.ui.escapeHtml(err.message || 'Temporary server error.')}</p>
                    <button class="btn btn-primary" onclick="window.location.reload()">Retry</button>
                </div>
            `;
        }
    }
});

function initShell() {
    const { user, settings } = Stockify.state;
    document.getElementById('app-loader').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    const initial = (user.fullName || 'U').charAt(0).toUpperCase();
    document.getElementById('sidebar-business-name').textContent = settings.businessName || 'Stockify';
    document.getElementById('user-chip-name').textContent = user.fullName;
    document.getElementById('user-chip-role').textContent = user.role;
    document.getElementById('user-avatar').textContent = initial;
    document.getElementById('sidebar-user-name').textContent = user.fullName;
    document.getElementById('sidebar-user-role').textContent = user.role;
    document.getElementById('sidebar-user-avatar').textContent = initial;

    if (Stockify.ui.isAdmin()) {
        document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
    }

    // Restore desktop sidebar collapsed state
    if (localStorage.getItem('stockify_sidebar_collapsed') === '1' && window.innerWidth > 768) {
        document.body.classList.add('sidebar-collapsed');
        updateCollapseIcon();
    }

    document.getElementById('sidebar-collapse-btn').addEventListener('click', () => {
        document.body.classList.toggle('sidebar-collapsed');
        const collapsed = document.body.classList.contains('sidebar-collapsed');
        localStorage.setItem('stockify_sidebar_collapsed', collapsed ? '1' : '0');
        updateCollapseIcon();
        setTimeout(updateNavIndicator, 240);
    });

    // Sidebar navigation
    document.querySelectorAll('.nav-item[data-route]').forEach(btn => {
        btn.addEventListener('click', () => {
            navigateTo(btn.dataset.route);
            closeMobileSidebar();
        });
    });

    document.getElementById('topbar-pos-btn').addEventListener('click', () => navigateTo('pos'));
    document.getElementById('user-chip').addEventListener('click', () => navigateTo('profile'));
    document.getElementById('sidebar-user-card').addEventListener('click', () => {
        navigateTo('profile');
        closeMobileSidebar();
    });

    // Mobile drawer
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
        document.getElementById('sidebar').classList.add('open');
        document.getElementById('sidebar-overlay').classList.add('open');
    });
    document.getElementById('sidebar-close-btn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-overlay').addEventListener('click', closeMobileSidebar);

    // Notifications dropdown
    const bellBtn = document.getElementById('notif-bell-btn');
    const dropdown = document.getElementById('notif-dropdown');
    bellBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('hidden');
        if (!dropdown.classList.contains('hidden')) {
            await loadNotificationDropdown();
        }
    });
    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target) && e.target !== bellBtn) {
            dropdown.classList.add('hidden');
        }
    });
    document.getElementById('dropdown-mark-all').addEventListener('click', async () => {
        await Stockify.api.post('/api/notifications/mark-all-read', {});
        await refreshNotificationsBadge();
        await loadNotificationDropdown();
        Stockify.ui.toast('All notifications marked as read');
    });
    document.getElementById('dropdown-view-all').addEventListener('click', () => {
        dropdown.classList.add('hidden');
        navigateTo('notifications');
    });

    // Logout
    document.getElementById('logout-btn').addEventListener('click', async () => {
        const ok = await Stockify.ui.confirm({
            title: 'Logout',
            message: 'Are you sure you want to sign out of Stockify?',
            confirmText: 'Logout',
            danger: true
        });
        if (!ok) return;
        await Stockify.api.post('/api/auth/logout', {});
        window.location.replace('/login.html');
    });

    window.addEventListener('hashchange', () => {
        const r = (window.location.hash || '#dashboard').replace('#', '');
        if (r && r !== Stockify.state.currentRoute) {
            navigateTo(r, false);
        }
    });

    window.addEventListener('resize', () => updateNavIndicator());
    Stockify.ui.refreshIcons();
}

function updateCollapseIcon() {
    const btn = document.getElementById('sidebar-collapse-btn');
    const collapsed = document.body.classList.contains('sidebar-collapsed');
    btn.title = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    btn.innerHTML = `<i data-lucide="${collapsed ? 'panel-left-open' : 'panel-left-close'}" class="icon-xs"></i>`;
    Stockify.ui.refreshIcons();
}

function updateNavIndicator() {
    const indicator = document.getElementById('nav-active-indicator');
    const activeBtn = document.querySelector('#sidebar-nav .nav-item.active');
    if (!indicator || !activeBtn) return;
    const offsetTop = activeBtn.offsetTop + (activeBtn.offsetHeight - 24) / 2;
    indicator.style.transform = `translateY(${offsetTop}px)`;
    indicator.style.opacity = '1';
}

function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('open');
}

function navigateTo(route, updateHash = true) {
    if (!Stockify.routeMeta[route]) route = 'dashboard';
    if ((route === 'staff' || route === 'settings') && !Stockify.ui.isAdmin()) {
        route = 'dashboard';
        Stockify.ui.toast('Access restricted to Administrators.', 'warning');
    }

    Stockify.state.currentRoute = route;
    if (updateHash) window.location.hash = route;

    document.querySelectorAll('.nav-item[data-route]').forEach(el => {
        el.classList.toggle('active', el.dataset.route === route);
    });
    requestAnimationFrame(updateNavIndicator);

    const meta = Stockify.routeMeta[route];
    document.getElementById('topbar-title').textContent = meta.title;
    document.getElementById('topbar-subtitle').textContent = meta.subtitle;

    const container = document.getElementById('page-content');
    container.innerHTML = Stockify.ui.renderSkeleton(4);

    Object.values(Stockify.state.charts).forEach(c => { try { c.destroy(); } catch {} });
    Stockify.state.charts = {};

    const renderFn = Stockify.pages[route];
    if (typeof renderFn === 'function') {
        renderFn(container);
    }
}
window.navigateTo = navigateTo;

async function refreshNotificationsBadge() {
    try {
        const data = await Stockify.api.get('/api/notifications');
        const count = data.unreadCount || 0;
        Stockify.state.unreadNotifications = count;
        const dot = document.getElementById('topbar-notif-dot');
        const sideBadge = document.getElementById('sidebar-notif-badge');
        if (count > 0) {
            dot.textContent = count > 99 ? '99+' : count;
            dot.classList.remove('hidden');
            sideBadge.textContent = count > 99 ? '99+' : count;
            sideBadge.classList.remove('hidden');
        } else {
            dot.classList.add('hidden');
            sideBadge.classList.add('hidden');
        }
    } catch {}
}
window.refreshNotificationsBadge = refreshNotificationsBadge;

async function loadNotificationDropdown() {
    const list = document.getElementById('notif-dropdown-list');
    list.innerHTML = '<div style="padding:20px;text-align:center;color:var(--text-secondary);">Loading...</div>';
    try {
        const data = await Stockify.api.get('/api/notifications');
        const items = (data.notifications || []).slice(0, 8);
        if (items.length === 0) {
            list.innerHTML = '<div style="padding:28px;text-align:center;color:var(--text-secondary);font-size:0.86rem;">You are all caught up!</div>';
            return;
        }
        list.innerHTML = items.map(n => {
            const iconMap = {
                OUT_OF_STOCK: { icon: 'alert-octagon', cls: 'bg-red-soft' },
                LOW_STOCK: { icon: 'alert-triangle', cls: 'bg-amber-soft' },
                SALE: { icon: 'shopping-bag', cls: 'bg-green-soft' },
                STOCK_IN: { icon: 'package-plus', cls: 'bg-indigo-soft' }
            };
            const meta = iconMap[n.type] || { icon: 'bell', cls: 'bg-indigo-soft' };
            return `
                <div class="notif-item ${n.read ? '' : 'unread'}" data-notif-id="${n.id}">
                    <div class="notif-icon ${meta.cls}"><i data-lucide="${meta.icon}" class="icon-sm"></i></div>
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:0.84rem;font-weight:700;color:var(--text-main);">${Stockify.ui.escapeHtml(n.title)}</div>
                        <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:2px;">${Stockify.ui.escapeHtml(n.message)}</div>
                        <div style="font-size:0.7rem;color:var(--text-muted);margin-top:4px;">${Stockify.ui.formatDateTime(n.createdAt)}</div>
                    </div>
                </div>
            `;
        }).join('');
        Stockify.ui.refreshIcons();
        list.querySelectorAll('.notif-item').forEach(el => {
            el.addEventListener('click', async () => {
                await Stockify.api.patch(`/api/notifications/${el.dataset.notifId}/read`);
                el.classList.remove('unread');
                refreshNotificationsBadge();
            });
        });
    } catch (err) {
        list.innerHTML = `<div style="padding:16px;color:var(--danger);font-size:0.85rem;">${Stockify.ui.escapeHtml(err.message)}</div>`;
    }
}

function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
}

// ==================== DASHBOARD ====================
Stockify.pages.dashboard = async function (container) {
    try {
        const [d, categories] = await Promise.all([
            Stockify.api.get('/api/dashboard'),
            Stockify.api.getCached('/api/categories', 30000).catch(() => [])
        ]);
        const isAdmin = Stockify.ui.isAdmin();
        const user = Stockify.state.user || { fullName: 'Admin' };
        const todayLabel = new Date().toLocaleDateString('en-IN', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });

        container.innerHTML = `
            <div class="animate-fade-up">
                <div class="dashboard-hero">
                    <div>
                        <h2 class="hero-greeting">${getGreeting()}, ${Stockify.ui.escapeHtml(user.fullName)}</h2>
                        <div class="hero-date">
                            <i data-lucide="calendar" class="icon-xs"></i>
                            <span>${todayLabel}</span>
                        </div>
                    </div>
                    <div class="quick-actions">
                        <button class="btn btn-primary" onclick="navigateTo('pos')">
                            <i data-lucide="shopping-cart" class="icon-sm"></i> New Sale / POS
                        </button>
                        <button class="btn btn-outline" onclick="navigateTo('stock')">
                            <i data-lucide="package-plus" class="icon-sm"></i> Stock In
                        </button>
                        ${isAdmin ? `
                            <button class="btn btn-outline" onclick="navigateTo('products')">
                                <i data-lucide="plus-circle" class="icon-sm"></i> Products
                            </button>
                        ` : ''}
                        <button class="btn btn-outline" onclick="navigateTo('reports')">
                            <i data-lucide="file-bar-chart" class="icon-sm"></i> Reports
                        </button>
                    </div>
                </div>

                <div class="kpi-grid">
                    <div class="kpi-card stagger-card" style="--stagger:0;">
                        <div>
                            <div class="kpi-label">Total Products</div>
                            <div class="kpi-value" data-count-to="${d.totalProducts}">0</div>
                            <div class="kpi-sub">Active catalog items</div>
                        </div>
                        <div class="kpi-icon bg-indigo-soft"><i data-lucide="package" class="icon-md"></i></div>
                    </div>
                    <div class="kpi-card stagger-card" style="--stagger:1;">
                        <div>
                            <div class="kpi-label">Total Stock Quantity</div>
                            <div class="kpi-value" data-count-to="${d.totalStockQuantity}">0</div>
                            <div class="kpi-sub">Units across all shelves</div>
                        </div>
                        <div class="kpi-icon bg-teal-soft"><i data-lucide="layers" class="icon-md"></i></div>
                    </div>
                    <div class="kpi-card stagger-card" style="--stagger:2;">
                        <div>
                            <div class="kpi-label">Total Inventory Value</div>
                            <div class="kpi-value" data-count-to="${d.totalInventoryValue}" data-count-format="currency">0</div>
                            <div class="kpi-sub">Valued at purchase cost</div>
                        </div>
                        <div class="kpi-icon bg-indigo-soft"><i data-lucide="wallet" class="icon-md"></i></div>
                    </div>
                    <div class="kpi-card stagger-card" style="--stagger:3;">
                        <div>
                            <div class="kpi-label">Today's Sales</div>
                            <div class="kpi-value" data-count-to="${d.todaysSales}" data-count-format="currency">0</div>
                            <div class="kpi-sub">${d.todaysSalesCount} order(s) completed today</div>
                        </div>
                        <div class="kpi-icon bg-green-soft"><i data-lucide="trending-up" class="icon-md"></i></div>
                    </div>
                    <div class="kpi-card stagger-card" style="--stagger:4;">
                        <div>
                            <div class="kpi-label">Low Stock Products</div>
                            <div class="kpi-value" style="color:var(--warning);" data-count-to="${d.lowStockProducts}">0</div>
                            <div class="kpi-sub">At or below minimum level</div>
                        </div>
                        <div class="kpi-icon bg-amber-soft"><i data-lucide="alert-triangle" class="icon-md"></i></div>
                    </div>
                    <div class="kpi-card stagger-card" style="--stagger:5;">
                        <div>
                            <div class="kpi-label">Out of Stock</div>
                            <div class="kpi-value" style="color:var(--danger);" data-count-to="${d.outOfStockProducts}">0</div>
                            <div class="kpi-sub">Needs immediate restock</div>
                        </div>
                        <div class="kpi-icon bg-red-soft"><i data-lucide="package-x" class="icon-md"></i></div>
                    </div>
                </div>

                <div class="grid-2">
                    <div class="card stagger-card" style="--stagger:6;">
                        <div class="card-header">
                            <div>
                                <h3 class="card-title">Sales Overview</h3>
                                <p style="font-size:0.78rem;color:var(--text-secondary);">Daily revenue for the last 7 days</p>
                            </div>
                            <span class="badge badge-indigo">7 Days</span>
                        </div>
                        <div class="chart-container">
                            <canvas id="salesOverviewChart"></canvas>
                        </div>
                    </div>
                    <div class="card stagger-card" style="--stagger:7;">
                        <div class="card-header">
                            <div>
                                <h3 class="card-title">Stock Distribution</h3>
                                <p style="font-size:0.78rem;color:var(--text-secondary);">Products across retail categories</p>
                            </div>
                            <span class="badge badge-teal">${categories.length} Categories</span>
                        </div>
                        <div class="chart-container">
                            <canvas id="salesCategoryChart"></canvas>
                        </div>
                    </div>
                </div>

                <div class="grid-2">
                    <div class="card stagger-card" style="--stagger:8;">
                        <div class="card-header">
                            <h3 class="card-title">Low Stock &amp; Out of Stock</h3>
                            <button class="btn btn-ghost btn-sm" onclick="navigateTo('stock')">Restock Now</button>
                        </div>
                        ${renderLowStockTable(d.lowStockAlerts)}
                    </div>

                    <div class="card stagger-card" style="--stagger:9;">
                        <div class="card-header">
                            <h3 class="card-title">Recent Transactions</h3>
                            <button class="btn btn-ghost btn-sm" onclick="navigateTo('pos')">Open POS</button>
                        </div>
                        ${renderRecentSalesTable(d.recentTransactions)}
                    </div>
                </div>

                <div class="card stagger-card" style="--stagger:10;">
                    <div class="card-header">
                        <h3 class="card-title">Recently Added Products</h3>
                        <button class="btn btn-ghost btn-sm" onclick="navigateTo('products')">View All Products</button>
                    </div>
                    ${renderRecentProductsTable(d.recentlyAddedProducts)}
                </div>
            </div>
        `;

        Stockify.ui.refreshIcons();
        Stockify.ui.animateCounters(container);
        Stockify.ui.animateStockBars(container);
        renderDashboardCharts(d, categories);
    } catch (err) {
        container.innerHTML = `<div class="alert alert-danger">${Stockify.ui.escapeHtml(err.message)}</div>`;
    }
};

function renderLowStockTable(items) {
    if (!items || items.length === 0) {
        return `<div class="empty-state" style="padding:28px;"><div class="empty-state-icon"><i data-lucide="check-circle-2" class="icon-md"></i></div><p>All products are well stocked!</p></div>`;
    }
    return `
        <div class="table-wrap">
            <table class="table">
                <thead><tr><th>Product</th><th>SKU</th><th>Stock Level</th><th>Min</th></tr></thead>
                <tbody>
                    ${items.map(p => `
                        <tr>
                            <td><strong>${Stockify.ui.escapeHtml(p.name)}</strong></td>
                            <td><code>${Stockify.ui.escapeHtml(p.sku)}</code></td>
                            <td>${Stockify.ui.stockProgress(p.stockStatus, p.availableQuantity, p.minStockLevel)}</td>
                            <td>${p.minStockLevel}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderRecentSalesTable(sales) {
    if (!sales || sales.length === 0) {
        return `<div class="empty-state" style="padding:28px;"><div class="empty-state-icon"><i data-lucide="receipt" class="icon-md"></i></div><p>No sales recorded yet.</p></div>`;
    }
    return `
        <div class="table-wrap">
            <table class="table">
                <thead><tr><th>Invoice</th><th>Payment</th><th>Total</th><th>Date</th></tr></thead>
                <tbody>
                    ${sales.map(s => `
                        <tr>
                            <td><strong>${Stockify.ui.escapeHtml(s.invoiceNumber)}</strong></td>
                            <td><span class="badge badge-indigo">${Stockify.ui.escapeHtml(s.paymentMethod)}</span></td>
                            <td><strong>${Stockify.ui.formatCurrency(s.totalAmount)}</strong></td>
                            <td style="font-size:0.8rem;color:var(--text-secondary);">${Stockify.ui.formatDateTime(s.saleDate)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderRecentProductsTable(products) {
    if (!products || products.length === 0) {
        return `<div class="empty-state" style="padding:28px;"><p>No products added yet.</p></div>`;
    }
    return `
        <div class="table-wrap">
            <table class="table">
                <thead><tr><th>Product</th><th>Category</th><th>Selling Price</th><th>Stock</th><th>Added</th></tr></thead>
                <tbody>
                    ${products.map(p => `
                        <tr>
                            <td>
                                <div style="display:flex;align-items:center;gap:11px;">
                                    ${Stockify.ui.productThumb(p)}
                                    <div>
                                        <div style="font-weight:700;">${Stockify.ui.escapeHtml(p.name)}</div>
                                        <div style="font-size:0.75rem;color:var(--text-secondary);">${Stockify.ui.escapeHtml(p.productCode || '#' + p.id)}</div>
                                    </div>
                                </div>
                            </td>
                            <td><span class="badge badge-neutral">${Stockify.ui.escapeHtml(p.categoryName || '—')}</span></td>
                            <td><strong>${Stockify.ui.formatCurrency(p.sellingPrice)}</strong></td>
                            <td>${Stockify.ui.stockBadge(p.stockStatus, p.availableQuantity)}</td>
                            <td style="font-size:0.8rem;color:var(--text-secondary);">${Stockify.ui.formatDate(p.dateAdded)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function renderDashboardCharts(d, categories = []) {
    const ctx1 = document.getElementById('salesOverviewChart');
    if (ctx1 && window.Chart) {
        const g = ctx1.getContext('2d').createLinearGradient(0, 0, 0, 260);
        g.addColorStop(0, 'rgba(101, 201, 245, 0.36)');
        g.addColorStop(0.6, 'rgba(40, 100, 220, 0.12)');
        g.addColorStop(1, 'rgba(40, 100, 220, 0.01)');

        Stockify.state.charts.salesOverview = new Chart(ctx1, {
            type: 'line',
            data: {
                labels: (d.salesOverview || []).map(p => p.label),
                datasets: [{
                    label: 'Sales Revenue',
                    data: (d.salesOverview || []).map(p => Number(p.value || 0)),
                    borderColor: '#2864DC',
                    backgroundColor: g,
                    borderWidth: 3,
                    tension: 0.38,
                    fill: true,
                    pointBackgroundColor: '#FFFFFF',
                    pointBorderColor: '#2864DC',
                    pointBorderWidth: 2.5,
                    pointRadius: 4.5,
                    pointHoverRadius: 6.5,
                    pointHoverBackgroundColor: '#65C9F5'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: { duration: 680, easing: 'easeOutQuart' },
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, grid: { color: '#ECF4FD' }, ticks: { color: '#71839B' } },
                    x: { grid: { display: false }, ticks: { color: '#71839B' } }
                }
            }
        });
    }

    const ctx2 = document.getElementById('salesCategoryChart');
    if (ctx2 && window.Chart) {
        const activeCats = (categories || []).filter(c => Number(c.productCount || 0) > 0);
        const hasCatData = activeCats.length > 0;
        const labels = hasCatData ? activeCats.map(c => c.name) : ['No Categories Yet'];
        const values = hasCatData ? activeCats.map(c => Number(c.productCount || 0)) : [1];

        Stockify.state.charts.salesCategory = new Chart(ctx2, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    label: 'Products',
                    data: values,
                    backgroundColor: hasCatData
                        ? ['#2864DC', '#65C9F5', '#172C55', '#10B981', '#0EA5E9', '#F59E0B']
                        : ['#DCEBFA'],
                    borderWidth: 2,
                    borderColor: '#FFFFFF',
                    hoverOffset: 7
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '66%',
                animation: { duration: 720, easing: 'easeOutQuart' },
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: { boxWidth: 11, padding: 16, color: '#172C55', font: { weight: '600' } }
                    }
                }
            }
        });
    }
}
