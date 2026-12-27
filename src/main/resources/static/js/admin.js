window.Stockify = window.Stockify || {};
Stockify.pages = Stockify.pages || {};

// ==================== STAFF MANAGEMENT (ADMIN) ====================
Stockify.pages.staff = async function (container) {
    container.innerHTML = `
        <div class="animate-fade-up">
            <div class="toolbar">
                <div style="color:var(--text-secondary);font-size:0.9rem;">
                    Manage retail staff accounts, access status, and activity logs.
                </div>
                <button class="btn btn-primary" id="add-staff-btn">
                    <i data-lucide="user-plus" class="icon-sm"></i> Add Staff Account
                </button>
            </div>
            <div class="card" style="padding:0;overflow:hidden;" id="staff-table-area"></div>
        </div>
    `;
    Stockify.ui.refreshIcons();

    async function loadStaff() {
        const area = document.getElementById('staff-table-area');
        try {
            const list = await Stockify.api.get('/api/staff');
            if (list.length === 0) {
                area.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="users" class="icon-md"></i></div><h4>No staff accounts yet</h4><p style="font-size:0.85rem;">Create a staff account to allow cashiers to record sales and stock arrivals.</p></div>`;
                Stockify.ui.refreshIcons();
                return;
            }
            area.innerHTML = `
                <div class="table-wrap" style="border:none;">
                    <table class="table">
                        <thead>
                            <tr><th>Staff Member</th><th>Username</th><th>Email</th><th>Phone</th><th>Status</th><th>Last Login</th><th style="text-align:right;">Actions</th></tr>
                        </thead>
                        <tbody>
                            ${list.map(s => `
                                <tr>
                                    <td><strong>${Stockify.ui.escapeHtml(s.fullName)}</strong></td>
                                    <td><code>${Stockify.ui.escapeHtml(s.username)}</code></td>
                                    <td>${Stockify.ui.escapeHtml(s.email)}</td>
                                    <td>${Stockify.ui.escapeHtml(s.phone || '—')}</td>
                                    <td><span class="badge ${s.active ? 'badge-success' : 'badge-danger'}">${s.active ? 'Active' : 'Inactive'}</span></td>
                                    <td style="font-size:0.8rem;color:var(--text-secondary);">${Stockify.ui.formatDateTime(s.lastLoginAt)}</td>
                                    <td style="text-align:right;white-space:nowrap;">
                                        <button class="btn btn-ghost btn-sm staff-activity-btn" data-id="${s.id}" title="View Activity">
                                            <i data-lucide="activity" class="icon-xs"></i> Activity
                                        </button>
                                        <button class="btn btn-ghost btn-sm staff-edit-btn" data-id="${s.id}" title="Edit">
                                            <i data-lucide="pencil" class="icon-xs"></i>
                                        </button>
                                        <button class="btn btn-ghost btn-sm staff-toggle-btn" data-id="${s.id}" data-active="${s.active}" title="${s.active ? 'Deactivate' : 'Activate'}">
                                            <i data-lucide="${s.active ? 'user-x' : 'user-check'}" class="icon-xs"></i>
                                        </button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            Stockify.ui.refreshIcons();

            area.querySelectorAll('.staff-edit-btn').forEach(btn => {
                btn.onclick = () => {
                    const staff = list.find(x => x.id === Number(btn.dataset.id));
                    openStaffModal(staff);
                };
            });

            area.querySelectorAll('.staff-toggle-btn').forEach(btn => {
                btn.onclick = async () => {
                    const isAct = btn.dataset.active === 'true';
                    const ok = await Stockify.ui.confirm({
                        title: isAct ? 'Deactivate Staff' : 'Activate Staff',
                        message: `Are you sure you want to ${isAct ? 'deactivate' : 'activate'} this staff account?`,
                        confirmText: isAct ? 'Deactivate' : 'Activate',
                        danger: isAct
                    });
                    if (!ok) return;
                    try {
                        await Stockify.api.patch(`/api/staff/${btn.dataset.id}/toggle-status`);
                        Stockify.ui.toast('Staff status updated');
                        loadStaff();
                    } catch (err) { Stockify.ui.toast(err.message, 'error'); }
                };
            });

            area.querySelectorAll('.staff-activity-btn').forEach(btn => {
                btn.onclick = async () => {
                    try {
                        const act = await Stockify.api.get(`/api/staff/${btn.dataset.id}/activity`);
                        Stockify.ui.showModal({
                            title: `Activity: ${act.staff.fullName}`,
                            size: 'modal-lg',
                            bodyHtml: `
                                <h4 style="margin-bottom:8px;font-size:0.95rem;">Recent Sales (${act.recentSales.length})</h4>
                                ${act.recentSales.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;margin-bottom:16px;">No sales recorded.</p>' : `
                                    <div class="table-wrap" style="margin-bottom:18px;">
                                        <table class="table"><thead><tr><th>Invoice</th><th>Total</th><th>Method</th><th>Date</th></tr></thead><tbody>
                                            ${act.recentSales.map(s => `<tr><td><strong>${Stockify.ui.escapeHtml(s.invoiceNumber)}</strong></td><td>${Stockify.ui.formatCurrency(s.totalAmount)}</td><td>${s.paymentMethod}</td><td>${Stockify.ui.formatDateTime(s.saleDate)}</td></tr>`).join('')}
                                        </tbody></table>
                                    </div>
                                `}
                                <h4 style="margin-bottom:8px;font-size:0.95rem;">Recent Stock Movements (${act.recentStockMovements.length})</h4>
                                ${act.recentStockMovements.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;">No stock movements recorded.</p>' : `
                                    <div class="table-wrap">
                                        <table class="table"><thead><tr><th>Product</th><th>Type</th><th>Qty</th><th>Reason</th><th>Date</th></tr></thead><tbody>
                                            ${act.recentStockMovements.map(m => `<tr><td>${Stockify.ui.escapeHtml(m.productName)}</td><td><span class="badge ${m.movementType === 'IN' ? 'badge-success' : 'badge-danger'}">${m.movementType}</span></td><td>${m.quantity}</td><td>${Stockify.ui.escapeHtml(m.reason || '—')}</td><td>${Stockify.ui.formatDateTime(m.createdAt)}</td></tr>`).join('')}
                                        </tbody></table>
                                    </div>
                                `}
                            `,
                            footerHtml: `<button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Close</button>`
                        });
                    } catch (err) { Stockify.ui.toast(err.message, 'error'); }
                };
            });
        } catch (err) {
            area.innerHTML = `<div class="alert alert-danger" style="margin:16px;">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }

    function openStaffModal(staff = null) {
        const isEdit = !!staff;
        Stockify.ui.showModal({
            title: isEdit ? 'Edit Staff Account' : 'Create Staff Account',
            bodyHtml: `
                <div class="form-grid">
                    ${!isEdit ? `
                        <div class="form-group">
                            <label class="form-label">Username *</label>
                            <input type="text" id="st-user" class="form-control" required>
                        </div>
                    ` : ''}
                    <div class="form-group">
                        <label class="form-label">Full Name *</label>
                        <input type="text" id="st-name" class="form-control" value="${Stockify.ui.escapeHtml(staff?.fullName || '')}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Email *</label>
                        <input type="email" id="st-email" class="form-control" value="${Stockify.ui.escapeHtml(staff?.email || '')}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Phone</label>
                        <input type="text" id="st-phone" class="form-control" value="${Stockify.ui.escapeHtml(staff?.phone || '')}">
                    </div>
                    <div class="form-group">
                        <label class="form-label">${isEdit ? 'New Password (leave blank to keep)' : 'Password * (min 6 chars)'}</label>
                        <input type="password" id="st-pwd" class="form-control">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Account Status</label>
                        <select id="st-active" class="form-control">
                            <option value="true" ${staff?.active !== false ? 'selected' : ''}>Active</option>
                            <option value="false" ${staff?.active === false ? 'selected' : ''}>Inactive</option>
                        </select>
                    </div>
                </div>
            `,
            footerHtml: `
                <button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Cancel</button>
                <button class="btn btn-primary" id="st-save">${isEdit ? 'Save Changes' : 'Create Account'}</button>
            `
        });

        document.getElementById('st-save').onclick = async () => {
            try {
                if (isEdit) {
                    await Stockify.api.put(`/api/staff/${staff.id}`, {
                        fullName: document.getElementById('st-name').value.trim(),
                        email: document.getElementById('st-email').value.trim(),
                        phone: document.getElementById('st-phone').value.trim() || null,
                        newPassword: document.getElementById('st-pwd').value || null,
                        active: document.getElementById('st-active').value === 'true'
                    });
                    Stockify.ui.toast('Staff account updated');
                } else {
                    await Stockify.api.post('/api/staff', {
                        username: document.getElementById('st-user').value.trim(),
                        fullName: document.getElementById('st-name').value.trim(),
                        email: document.getElementById('st-email').value.trim(),
                        phone: document.getElementById('st-phone').value.trim() || null,
                        password: document.getElementById('st-pwd').value,
                        active: document.getElementById('st-active').value === 'true'
                    });
                    Stockify.ui.toast('Staff account created');
                }
                Stockify.ui.closeModal();
                loadStaff();
            } catch (err) { Stockify.ui.toast(err.message, 'error'); }
        };
    }

    document.getElementById('add-staff-btn').onclick = () => openStaffModal();
    loadStaff();
};

// ==================== REPORTS & ANALYTICS ====================
Stockify.pages.reports = async function (container) {
    const today = new Date().toISOString().split('T')[0];
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    let activeTab = 'sales';
    let lastSalesReport = null;
    let lastInventoryReport = null;

    container.innerHTML = `
        <div class="animate-fade-up">
            <div class="toolbar no-print">
                <div class="toolbar-group">
                    <button class="btn btn-outline btn-sm preset-btn" data-days="0">Daily (Today)</button>
                    <button class="btn btn-outline btn-sm preset-btn" data-days="7">Weekly</button>
                    <button class="btn btn-outline btn-sm preset-btn" data-days="30">Monthly</button>
                    <input type="date" id="rep-start" class="form-control" style="width:auto;" value="${thirtyDaysAgo}">
                    <span style="color:var(--text-secondary);">to</span>
                    <input type="date" id="rep-end" class="form-control" style="width:auto;" value="${today}">
                    <button class="btn btn-primary btn-sm" id="rep-apply-btn">Apply</button>
                </div>
                <div class="toolbar-group">
                    <button class="btn btn-outline btn-sm" id="rep-csv-btn">
                        <i data-lucide="download" class="icon-xs"></i> Export CSV
                    </button>
                    <button class="btn btn-outline btn-sm" onclick="window.print()">
                        <i data-lucide="printer" class="icon-xs"></i> Print / PDF
                    </button>
                </div>
            </div>

            <div class="tabs no-print">
                <button class="tab-btn active" data-tab="sales">Sales &amp; Best Sellers</button>
                <button class="tab-btn" data-tab="inventory">Stock &amp; Valuation</button>
                <button class="tab-btn" data-tab="alerts">Low &amp; Out of Stock</button>
            </div>

            <div id="print-area">
                <div id="rep-content"></div>
            </div>
        </div>
    `;
    Stockify.ui.refreshIcons();

    async function loadReports() {
        const start = document.getElementById('rep-start').value;
        const end = document.getElementById('rep-end').value;
        const content = document.getElementById('rep-content');
        content.innerHTML = `<div class="skeleton" style="height:260px;"></div>`;
        try {
            const [salesRep, invRep] = await Promise.all([
                Stockify.api.get(`/api/reports/sales?startDate=${start}&endDate=${end}`),
                Stockify.api.get('/api/reports/inventory')
            ]);
            lastSalesReport = salesRep;
            lastInventoryReport = invRep;
            renderReportTab();
        } catch (err) {
            content.innerHTML = `<div class="alert alert-danger">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }

    function renderReportTab() {
        const content = document.getElementById('rep-content');
        if (activeTab === 'sales' && lastSalesReport) {
            const r = lastSalesReport;
            content.innerHTML = `
                <div class="kpi-grid">
                    <div class="kpi-card"><div><div class="kpi-label">Total Orders</div><div class="kpi-value">${r.totalOrders}</div></div><div class="kpi-icon bg-indigo-soft"><i data-lucide="shopping-bag" class="icon-md"></i></div></div>
                    <div class="kpi-card"><div><div class="kpi-label">Total Revenue</div><div class="kpi-value">${Stockify.ui.formatCurrency(r.totalRevenue)}</div></div><div class="kpi-icon bg-green-soft"><i data-lucide="indian-rupee" class="icon-md"></i></div></div>
                    <div class="kpi-card"><div><div class="kpi-label">Total Discounts</div><div class="kpi-value">${Stockify.ui.formatCurrency(r.totalDiscount)}</div></div><div class="kpi-icon bg-amber-soft"><i data-lucide="percent" class="icon-md"></i></div></div>
                </div>
                <div class="grid-2">
                    <div class="card">
                        <h3 class="card-title" style="margin-bottom:12px;">Best-Selling Products</h3>
                        ${r.bestSellers.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;">No sales in selected period.</p>' : `
                            <div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th>SKU</th><th>Units Sold</th><th>Revenue</th></tr></thead><tbody>
                                ${r.bestSellers.map(b => `<tr><td><strong>${Stockify.ui.escapeHtml(b.productName)}</strong></td><td><code>${Stockify.ui.escapeHtml(b.sku)}</code></td><td>${b.quantitySold}</td><td><strong>${Stockify.ui.formatCurrency(b.revenue)}</strong></td></tr>`).join('')}
                            </tbody></table></div>
                        `}
                    </div>
                    <div class="card">
                        <h3 class="card-title" style="margin-bottom:12px;">Category-Wise Sales</h3>
                        ${r.categorySales.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;">No category sales in selected period.</p>' : `
                            <div class="table-wrap"><table class="table"><thead><tr><th>Category</th><th>Units Sold</th><th>Revenue</th></tr></thead><tbody>
                                ${r.categorySales.map(c => `<tr><td><strong>${Stockify.ui.escapeHtml(c.categoryName)}</strong></td><td>${c.quantitySold}</td><td><strong>${Stockify.ui.formatCurrency(c.revenue)}</strong></td></tr>`).join('')}
                            </tbody></table></div>
                        `}
                    </div>
                </div>
                <div class="card">
                    <h3 class="card-title" style="margin-bottom:12px;">Sales Transactions (${r.startDate} to ${r.endDate})</h3>
                    ${r.transactions.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;">No transactions in this date range.</p>' : `
                        <div class="table-wrap"><table class="table"><thead><tr><th>Invoice #</th><th>Customer</th><th>Payment</th><th>Total</th><th>Sold By</th><th>Date</th></tr></thead><tbody>
                            ${r.transactions.map(t => `<tr><td><strong>${Stockify.ui.escapeHtml(t.invoiceNumber)}</strong></td><td>${Stockify.ui.escapeHtml(t.customerName)}</td><td>${t.paymentMethod}</td><td><strong>${Stockify.ui.formatCurrency(t.totalAmount)}</strong></td><td>${Stockify.ui.escapeHtml(t.soldByName)}</td><td>${Stockify.ui.formatDateTime(t.saleDate)}</td></tr>`).join('')}
                        </tbody></table></div>
                    `}
                </div>
            `;
        } else if (activeTab === 'inventory' && lastInventoryReport) {
            const inv = lastInventoryReport;
            content.innerHTML = `
                <div class="kpi-grid">
                    <div class="kpi-card"><div><div class="kpi-label">Total Products</div><div class="kpi-value">${inv.totalProducts}</div></div><div class="kpi-icon bg-indigo-soft"><i data-lucide="package" class="icon-md"></i></div></div>
                    <div class="kpi-card"><div><div class="kpi-label">Total Stock Units</div><div class="kpi-value">${inv.totalUnits}</div></div><div class="kpi-icon bg-teal-soft"><i data-lucide="layers" class="icon-md"></i></div></div>
                    <div class="kpi-card"><div><div class="kpi-label">Cost Valuation</div><div class="kpi-value">${Stockify.ui.formatCurrency(inv.totalCostValue)}</div></div><div class="kpi-icon bg-amber-soft"><i data-lucide="wallet" class="icon-md"></i></div></div>
                    <div class="kpi-card"><div><div class="kpi-label">Retail Valuation</div><div class="kpi-value">${Stockify.ui.formatCurrency(inv.totalRetailValue)}</div></div><div class="kpi-icon bg-green-soft"><i data-lucide="trending-up" class="icon-md"></i></div></div>
                </div>
                <div class="card">
                    <h3 class="card-title" style="margin-bottom:12px;">Complete Product Stock Report</h3>
                    <div class="table-wrap"><table class="table"><thead><tr><th>SKU</th><th>Product</th><th>Category</th><th>Qty</th><th>Cost</th><th>Selling</th><th>Stock Value (Cost)</th><th>Status</th></tr></thead><tbody>
                        ${inv.products.map(p => `<tr><td><code>${Stockify.ui.escapeHtml(p.sku)}</code></td><td><strong>${Stockify.ui.escapeHtml(p.name)}</strong></td><td>${Stockify.ui.escapeHtml(p.categoryName)}</td><td>${p.availableQuantity}</td><td>${Stockify.ui.formatCurrency(p.purchasePrice)}</td><td>${Stockify.ui.formatCurrency(p.sellingPrice)}</td><td><strong>${Stockify.ui.formatCurrency(p.availableQuantity * p.purchasePrice)}</strong></td><td>${Stockify.ui.stockProgress(p.stockStatus, p.availableQuantity, p.minStockLevel)}</td></tr>`).join('')}
                    </tbody></table></div>
                </div>
            `;
        } else if (activeTab === 'alerts' && lastInventoryReport) {
            const inv = lastInventoryReport;
            content.innerHTML = `
                <div class="grid-2">
                    <div class="card">
                        <h3 class="card-title" style="margin-bottom:12px;color:var(--danger);">Out of Stock Products (${inv.outOfStockProducts.length})</h3>
                        ${inv.outOfStockProducts.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;">No out-of-stock products.</p>' : `
                            <div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th>SKU</th><th>Min Level</th></tr></thead><tbody>
                                ${inv.outOfStockProducts.map(p => `<tr><td><strong>${Stockify.ui.escapeHtml(p.name)}</strong></td><td><code>${Stockify.ui.escapeHtml(p.sku)}</code></td><td>${p.minStockLevel}</td></tr>`).join('')}
                            </tbody></table></div>
                        `}
                    </div>
                    <div class="card">
                        <h3 class="card-title" style="margin-bottom:12px;color:var(--warning);">Low Stock Products (${inv.lowStockProducts.length})</h3>
                        ${inv.lowStockProducts.length === 0 ? '<p style="color:var(--text-muted);font-size:0.85rem;">No low-stock products.</p>' : `
                            <div class="table-wrap"><table class="table"><thead><tr><th>Product</th><th>SKU</th><th>Available</th><th>Min</th></tr></thead><tbody>
                                ${inv.lowStockProducts.map(p => `<tr><td><strong>${Stockify.ui.escapeHtml(p.name)}</strong></td><td><code>${Stockify.ui.escapeHtml(p.sku)}</code></td><td><strong style="color:var(--warning);">${p.availableQuantity}</strong></td><td>${p.minStockLevel}</td></tr>`).join('')}
                            </tbody></table></div>
                        `}
                    </div>
                </div>
            `;
        }
        Stockify.ui.refreshIcons();
        Stockify.ui.animateStockBars(content);
    }

    container.querySelectorAll('.preset-btn').forEach(btn => {
        btn.onclick = () => {
            const days = Number(btn.dataset.days);
            const endD = new Date();
            const startD = new Date(Date.now() - days * 86400000);
            document.getElementById('rep-end').value = endD.toISOString().split('T')[0];
            document.getElementById('rep-start').value = startD.toISOString().split('T')[0];
            loadReports();
        };
    });

    container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.onclick = () => {
            container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeTab = btn.dataset.tab;
            renderReportTab();
        };
    });

    document.getElementById('rep-apply-btn').onclick = loadReports;

    document.getElementById('rep-csv-btn').onclick = () => {
        let rows = [];
        let filename = 'stockify-report.csv';
        if (activeTab === 'sales' && lastSalesReport) {
            filename = 'stockify-sales-report.csv';
            rows.push(['Invoice', 'Customer', 'Payment', 'Subtotal', 'Discount', 'Total', 'Sold By', 'Date']);
            lastSalesReport.transactions.forEach(t => rows.push([t.invoiceNumber, t.customerName, t.paymentMethod, t.subtotal, t.discount, t.totalAmount, t.soldByName, t.saleDate]));
        } else if (lastInventoryReport) {
            filename = activeTab === 'alerts' ? 'stockify-low-stock-report.csv' : 'stockify-inventory-report.csv';
            const list = activeTab === 'alerts'
                ? [...lastInventoryReport.outOfStockProducts, ...lastInventoryReport.lowStockProducts]
                : lastInventoryReport.products;
            rows.push(['SKU', 'Name', 'Category', 'Quantity', 'Min Stock', 'Purchase Price', 'Selling Price', 'Status']);
            list.forEach(p => rows.push([p.sku, p.name, p.categoryName, p.availableQuantity, p.minStockLevel, p.purchasePrice, p.sellingPrice, p.stockStatus]));
        }
        const csv = rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();
        Stockify.ui.toast('CSV report downloaded');
    };

    loadReports();
};

// ==================== NOTIFICATIONS PAGE ====================
Stockify.pages.notifications = async function (container) {
    async function loadAll() {
        try {
            const data = await Stockify.api.get('/api/notifications');
            const items = data.notifications || [];
            container.innerHTML = `
                <div class="animate-fade-up">
                    <div class="toolbar">
                        <div style="color:var(--text-secondary);font-size:0.9rem;">
                            <strong>${data.unreadCount}</strong> unread notification(s)
                        </div>
                        <button class="btn btn-outline btn-sm" id="page-mark-all-read">
                            <i data-lucide="check-check" class="icon-xs"></i> Mark All as Read
                        </button>
                    </div>
                    <div class="card" style="padding:0;overflow:hidden;">
                        ${items.length === 0 ? '<div class="empty-state"><h4>No notifications</h4><p style="font-size:0.85rem;">System alerts for low stock, sales, and arrivals appear here.</p></div>' : `
                            <div>
                                ${items.map(n => `
                                    <div class="notif-item ${n.read ? '' : 'unread'}" data-id="${n.id}" style="justify-content:space-between;align-items:center;">
                                        <div>
                                            <div style="font-weight:600;font-size:0.92rem;">${Stockify.ui.escapeHtml(n.title)} ${!n.read ? '<span class="badge badge-indigo">New</span>' : ''}</div>
                                            <div style="font-size:0.85rem;color:var(--text-secondary);margin-top:2px;">${Stockify.ui.escapeHtml(n.message)}</div>
                                            <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">${Stockify.ui.formatDateTime(n.createdAt)}</div>
                                        </div>
                                        ${!n.read ? `<button class="btn btn-ghost btn-sm mark-one-btn" data-id="${n.id}">Mark Read</button>` : ''}
                                    </div>
                                `).join('')}
                            </div>
                        `}
                    </div>
                </div>
            `;
            Stockify.ui.refreshIcons();
            document.getElementById('page-mark-all-read').onclick = async () => {
                await Stockify.api.post('/api/notifications/mark-all-read', {});
                await refreshNotificationsBadge();
                loadAll();
            };
            container.querySelectorAll('.mark-one-btn').forEach(btn => {
                btn.onclick = async (e) => {
                    e.stopPropagation();
                    await Stockify.api.patch(`/api/notifications/${btn.dataset.id}/read`);
                    await refreshNotificationsBadge();
                    loadAll();
                };
            });
        } catch (err) {
            container.innerHTML = `<div class="alert alert-danger">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }
    loadAll();
};

// ==================== SETTINGS (ADMIN) ====================
Stockify.pages.settings = async function (container) {
    try {
        const s = await Stockify.api.get('/api/settings');
        container.innerHTML = `
            <div class="animate-fade-up" style="max-width:720px;">
                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Business &amp; Store Settings</h3>
                    </div>
                    <form id="settings-form" class="form-grid">
                        <div class="form-group">
                            <label class="form-label">Business / Shop Name *</label>
                            <input type="text" id="set-name" class="form-control" value="${Stockify.ui.escapeHtml(s.businessName)}" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Currency Symbol *</label>
                            <input type="text" id="set-curr" class="form-control" value="${Stockify.ui.escapeHtml(s.currencySymbol)}" required>
                        </div>
                        <div class="form-group">
                            <label class="form-label">Contact Email</label>
                            <input type="email" id="set-email" class="form-control" value="${Stockify.ui.escapeHtml(s.contactEmail || '')}">
                        </div>
                        <div class="form-group">
                            <label class="form-label">Contact Phone</label>
                            <input type="text" id="set-phone" class="form-control" value="${Stockify.ui.escapeHtml(s.contactPhone || '')}">
                        </div>
                        <div class="form-group full">
                            <label class="form-label">Shop Address</label>
                            <textarea id="set-addr" class="form-control" rows="2">${Stockify.ui.escapeHtml(s.address || '')}</textarea>
                        </div>
                        <div class="form-group full" style="align-items:flex-end;">
                            <button type="submit" class="btn btn-primary">Save Settings</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.getElementById('settings-form').onsubmit = async (e) => {
            e.preventDefault();
            try {
                const updated = await Stockify.api.put('/api/settings', {
                    businessName: document.getElementById('set-name').value.trim(),
                    currencySymbol: document.getElementById('set-curr').value.trim(),
                    contactEmail: document.getElementById('set-email').value.trim() || null,
                    contactPhone: document.getElementById('set-phone').value.trim() || null,
                    address: document.getElementById('set-addr').value.trim() || null
                });
                Stockify.state.settings = updated;
                document.getElementById('sidebar-business-name').textContent = updated.businessName;
                Stockify.ui.toast('Settings saved successfully');
            } catch (err) { Stockify.ui.toast(err.message, 'error'); }
        };
    } catch (err) {
        container.innerHTML = `<div class="alert alert-danger">${Stockify.ui.escapeHtml(err.message)}</div>`;
    }
};

// ==================== MY PROFILE ====================
Stockify.pages.profile = function (container) {
    const u = Stockify.state.user;
    container.innerHTML = `
        <div class="animate-fade-up grid-2" style="max-width:960px;">
            <div class="card">
                <div class="card-header">
                    <h3 class="card-title">Personal Information</h3>
                    <span class="badge badge-indigo">${Stockify.ui.escapeHtml(u.role)}</span>
                </div>
                <form id="profile-form" class="form-grid">
                    <div class="form-group full">
                        <label class="form-label">Username</label>
                        <input type="text" class="form-control" value="${Stockify.ui.escapeHtml(u.username)}" disabled>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Full Name *</label>
                        <input type="text" id="prof-name" class="form-control" value="${Stockify.ui.escapeHtml(u.fullName)}" required>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Email *</label>
                        <input type="email" id="prof-email" class="form-control" value="${Stockify.ui.escapeHtml(u.email)}" required>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Phone</label>
                        <input type="text" id="prof-phone" class="form-control" value="${Stockify.ui.escapeHtml(u.phone || '')}">
                    </div>
                    <div class="form-group full" style="align-items:flex-end;">
                        <button type="submit" class="btn btn-primary">Update Profile</button>
                    </div>
                </form>
            </div>

            <div class="card">
                <div class="card-header">
                    <h3 class="card-title">Change Password</h3>
                </div>
                <form id="password-form" class="form-grid">
                    <div class="form-group full">
                        <label class="form-label">Current Password *</label>
                        <input type="password" id="pwd-curr" class="form-control" required>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">New Password * (min 6 chars)</label>
                        <input type="password" id="pwd-new" class="form-control" minlength="6" required>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Confirm New Password *</label>
                        <input type="password" id="pwd-confirm" class="form-control" minlength="6" required>
                    </div>
                    <div class="form-group full" style="align-items:flex-end;">
                        <button type="submit" class="btn btn-secondary">Change Password</button>
                    </div>
                </form>
            </div>
        </div>
    `;

    document.getElementById('profile-form').onsubmit = async (e) => {
        e.preventDefault();
        try {
            const updated = await Stockify.api.put('/api/profile', {
                fullName: document.getElementById('prof-name').value.trim(),
                email: document.getElementById('prof-email').value.trim(),
                phone: document.getElementById('prof-phone').value.trim() || null
            });
            Stockify.state.user = updated;
            document.getElementById('user-chip-name').textContent = updated.fullName;
            document.getElementById('user-avatar').textContent = updated.fullName.charAt(0).toUpperCase();
            const sideName = document.getElementById('sidebar-user-name');
            const sideAv = document.getElementById('sidebar-user-avatar');
            if (sideName) sideName.textContent = updated.fullName;
            if (sideAv) sideAv.textContent = updated.fullName.charAt(0).toUpperCase();
            Stockify.ui.toast('Profile updated successfully');
        } catch (err) { Stockify.ui.toast(err.message, 'error'); }
    };

    document.getElementById('password-form').onsubmit = async (e) => {
        e.preventDefault();
        const curr = document.getElementById('pwd-curr').value;
        const next = document.getElementById('pwd-new').value;
        const conf = document.getElementById('pwd-confirm').value;
        if (next !== conf) {
            Stockify.ui.toast('New passwords do not match.', 'error');
            return;
        }
        try {
            await Stockify.api.put('/api/profile/password', { currentPassword: curr, newPassword: next });
            document.getElementById('password-form').reset();
            Stockify.ui.toast('Password changed successfully');
        } catch (err) { Stockify.ui.toast(err.message, 'error'); }
    };
};
