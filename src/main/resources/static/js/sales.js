window.Stockify = window.Stockify || {};
Stockify.pages = Stockify.pages || {};

// ==================== SALES / POS ====================
Stockify.pages.pos = async function (container) {
    let products = [];
    let categories = [];
    let cart = []; // { product, quantity }
    let activeTab = 'pos';
    let selectedCategory = '';
    let selectedPayment = 'CASH';

    try {
        [products, categories] = await Promise.all([
            Stockify.api.getCached('/api/products/all', 15000),
            Stockify.api.getCached('/api/categories', 30000)
        ]);
    } catch {}

    container.innerHTML = `
        <div class="animate-fade-up">
            <div class="tabs">
                <button class="tab-btn active" data-tab="pos">Point of Sale (POS)</button>
                <button class="tab-btn" data-tab="history">Transaction History</button>
            </div>
            <div id="pos-tab-content"></div>
        </div>
    `;

    container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeTab = btn.dataset.tab;
            renderTab();
        });
    });

    function renderTab() {
        const content = document.getElementById('pos-tab-content');
        if (activeTab === 'pos') renderPos(content);
        else renderSalesHistory(content);
    }

    function renderPos(el) {
        el.innerHTML = `
            <div class="pos-layout">
                <div class="card">
                    <div class="card-header">
                        <div>
                            <h3 class="card-title">Product Catalog</h3>
                            <p style="font-size:0.78rem;color:var(--text-secondary);">Click any product to add it to the bill</p>
                        </div>
                        <div class="input-icon-wrap" style="width:240px;">
                            <i data-lucide="search" class="input-icon"></i>
                            <input type="text" id="pos-search" class="form-control with-icon" placeholder="Search name or SKU...">
                        </div>
                    </div>
                    <div class="category-pills" id="pos-cat-pills">
                        <button class="cat-pill ${selectedCategory === '' ? 'active' : ''}" data-cat="">All</button>
                        ${categories.map(c => `
                            <button class="cat-pill ${String(selectedCategory) === String(c.id) ? 'active' : ''}" data-cat="${c.id}">
                                ${Stockify.ui.escapeHtml(c.name)}
                            </button>
                        `).join('')}
                    </div>
                    <div id="pos-grid" class="pos-product-grid"></div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <h3 class="card-title">Current Bill</h3>
                        <button class="btn btn-ghost btn-sm" id="clear-cart-btn">Clear Cart</button>
                    </div>

                    <div class="form-group" style="margin-bottom:10px;">
                        <label class="form-label">Customer Name (Optional)</label>
                        <input type="text" id="pos-customer" class="form-control" placeholder="Walk-in Customer">
                    </div>

                    <div id="pos-cart-list" class="cart-list"></div>

                    <div class="pos-summary-box">
                        <div style="display:flex;justify-content:space-between;font-size:0.9rem;">
                            <span style="color:var(--text-secondary);">Subtotal</span>
                            <strong id="pos-subtotal">${Stockify.ui.formatCurrency(0)}</strong>
                        </div>
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:0.9rem;">
                            <span style="color:var(--text-secondary);">Discount</span>
                            <input type="number" min="0" step="0.01" id="pos-discount" class="form-control" style="width:120px;text-align:right;padding:7px 10px;" value="0">
                        </div>
                        <div style="display:flex;justify-content:space-between;font-size:1.2rem;padding-top:10px;border-top:1px dashed var(--border);">
                            <strong>Final Total</strong>
                            <strong style="color:var(--primary);" id="pos-total">${Stockify.ui.formatCurrency(0)}</strong>
                        </div>
                        <div class="form-group" style="margin-top:4px;">
                            <label class="form-label">Payment Method</label>
                            <div class="payment-pills" id="pos-payment-pills">
                                <button type="button" class="payment-pill ${selectedPayment === 'CASH' ? 'active' : ''}" data-method="CASH">
                                    <i data-lucide="banknote" class="icon-xs"></i> Cash
                                </button>
                                <button type="button" class="payment-pill ${selectedPayment === 'UPI' ? 'active' : ''}" data-method="UPI">
                                    <i data-lucide="smartphone" class="icon-xs"></i> UPI
                                </button>
                                <button type="button" class="payment-pill ${selectedPayment === 'CARD' ? 'active' : ''}" data-method="CARD">
                                    <i data-lucide="credit-card" class="icon-xs"></i> Card
                                </button>
                            </div>
                        </div>
                        <button class="btn btn-primary btn-lg btn-block" id="pos-checkout-btn" style="margin-top:4px;">
                            <i data-lucide="check-circle" class="icon-sm"></i> Complete Sale &amp; Generate Bill
                        </button>
                    </div>
                </div>
            </div>
        `;
        Stockify.ui.refreshIcons();

        function drawGrid(filter = '') {
            const grid = document.getElementById('pos-grid');
            const q = filter.toLowerCase();
            const filtered = products.filter(p => {
                const matchSearch = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
                const matchCat = !selectedCategory || String(p.categoryId) === String(selectedCategory);
                return matchSearch && matchCat;
            });
            if (filtered.length === 0) {
                grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>No matching products.</p></div>`;
                return;
            }
            grid.innerHTML = filtered.map(p => {
                const out = p.availableQuantity <= 0;
                return `
                    <div class="pos-product-card ${out ? 'disabled' : ''}" data-id="${p.id}">
                        <div style="display:flex;align-items:center;gap:10px;">
                            ${Stockify.ui.productThumb(p)}
                            <div style="min-width:0;flex:1;">
                                <strong style="font-size:0.88rem;line-height:1.25;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${Stockify.ui.escapeHtml(p.name)}</strong>
                                <div style="font-size:0.73rem;color:var(--text-secondary);">${Stockify.ui.escapeHtml(p.categoryName || '')}</div>
                            </div>
                        </div>
                        <div style="font-size:0.72rem;color:var(--text-muted);">SKU: ${Stockify.ui.escapeHtml(p.sku)}</div>
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:6px;">
                            <strong style="color:var(--primary);font-size:0.96rem;">${Stockify.ui.formatCurrency(p.sellingPrice)}</strong>
                            <span class="badge ${out ? 'badge-danger' : p.availableQuantity <= p.minStockLevel ? 'badge-warning' : 'badge-success'}">
                                ${out ? 'Out' : p.availableQuantity + ' left'}
                            </span>
                        </div>
                    </div>
                `;
            }).join('');

            grid.querySelectorAll('.pos-product-card:not(.disabled)').forEach(card => {
                card.onclick = () => addToCart(Number(card.dataset.id));
            });
        }

        document.getElementById('pos-cat-pills').querySelectorAll('.cat-pill').forEach(pill => {
            pill.onclick = () => {
                selectedCategory = pill.dataset.cat;
                document.getElementById('pos-cat-pills').querySelectorAll('.cat-pill').forEach(b => b.classList.remove('active'));
                pill.classList.add('active');
                drawGrid(document.getElementById('pos-search').value.trim());
            };
        });

        document.getElementById('pos-payment-pills').querySelectorAll('.payment-pill').forEach(pill => {
            pill.onclick = () => {
                selectedPayment = pill.dataset.method;
                document.getElementById('pos-payment-pills').querySelectorAll('.payment-pill').forEach(b => b.classList.remove('active'));
                pill.classList.add('active');
            };
        });

        function addToCart(productId) {
            const prod = products.find(p => p.id === productId);
            if (!prod || prod.availableQuantity <= 0) return;
            const existing = cart.find(c => c.product.id === productId);
            if (existing) {
                if (existing.quantity >= prod.availableQuantity) {
                    Stockify.ui.toast(`Only ${prod.availableQuantity} unit(s) available in stock.`, 'warning');
                    return;
                }
                existing.quantity++;
            } else {
                cart.push({ product: prod, quantity: 1 });
            }
            drawCart();
        }

        function drawCart() {
            const list = document.getElementById('pos-cart-list');
            if (cart.length === 0) {
                list.innerHTML = `<div class="empty-state" style="padding:24px;"><p style="font-size:0.85rem;">Cart is empty. Click a product to add.</p></div>`;
            } else {
                list.innerHTML = cart.map((item, idx) => `
                    <div class="cart-item">
                        <div style="flex:1;min-width:0;">
                            <div style="font-size:0.86rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${Stockify.ui.escapeHtml(item.product.name)}</div>
                            <div style="font-size:0.76rem;color:var(--text-secondary);">${Stockify.ui.formatCurrency(item.product.sellingPrice)} each</div>
                        </div>
                        <div class="qty-control">
                            <button class="qty-btn" data-idx="${idx}" data-delta="-1">-</button>
                            <span style="min-width:22px;text-align:center;font-size:0.85rem;font-weight:600;">${item.quantity}</span>
                            <button class="qty-btn" data-idx="${idx}" data-delta="1">+</button>
                        </div>
                        <strong style="min-width:68px;text-align:right;font-size:0.86rem;">
                            ${Stockify.ui.formatCurrency(item.product.sellingPrice * item.quantity)}
                        </strong>
                        <button class="btn btn-ghost btn-sm remove-cart-btn" data-idx="${idx}" style="color:var(--danger);padding:4px;">
                            <i data-lucide="x" class="icon-xs"></i>
                        </button>
                    </div>
                `).join('');
                Stockify.ui.refreshIcons();

                list.querySelectorAll('.qty-btn').forEach(btn => {
                    btn.onclick = () => {
                        const idx = Number(btn.dataset.idx);
                        const delta = Number(btn.dataset.delta);
                        const item = cart[idx];
                        const nextQty = item.quantity + delta;
                        if (nextQty <= 0) {
                            cart.splice(idx, 1);
                        } else if (nextQty > item.product.availableQuantity) {
                            Stockify.ui.toast(`Maximum available stock is ${item.product.availableQuantity}.`, 'warning');
                            return;
                        } else {
                            item.quantity = nextQty;
                        }
                        drawCart();
                    };
                });

                list.querySelectorAll('.remove-cart-btn').forEach(btn => {
                    btn.onclick = () => {
                        cart.splice(Number(btn.dataset.idx), 1);
                        drawCart();
                    };
                });
            }
            updateTotals();
        }

        function updateTotals() {
            const subtotal = cart.reduce((sum, item) => sum + (Number(item.product.sellingPrice) * item.quantity), 0);
            const discount = Math.max(0, Number(document.getElementById('pos-discount').value || 0));
            const total = Math.max(0, subtotal - discount);
            document.getElementById('pos-subtotal').textContent = Stockify.ui.formatCurrency(subtotal);
            document.getElementById('pos-total').textContent = Stockify.ui.formatCurrency(total);
        }

        document.getElementById('pos-search').addEventListener('input', (e) => drawGrid(e.target.value.trim()));
        document.getElementById('pos-discount').addEventListener('input', updateTotals);
        document.getElementById('clear-cart-btn').onclick = () => { cart = []; drawCart(); };

        document.getElementById('pos-checkout-btn').onclick = async () => {
            if (cart.length === 0) {
                Stockify.ui.toast('Please add at least one product to the cart.', 'warning');
                return;
            }
            const discount = Math.max(0, Number(document.getElementById('pos-discount').value || 0));
            const subtotal = cart.reduce((sum, i) => sum + Number(i.product.sellingPrice) * i.quantity, 0);
            if (discount > subtotal) {
                Stockify.ui.toast('Discount cannot exceed subtotal.', 'error');
                return;
            }

            const btn = document.getElementById('pos-checkout-btn');
            btn.disabled = true;
            try {
                const sale = await Stockify.api.post('/api/sales', {
                    items: cart.map(i => ({ productId: i.product.id, quantity: i.quantity })),
                    discount,
                    paymentMethod: selectedPayment,
                    customerName: document.getElementById('pos-customer').value.trim() || null
                });
                Stockify.ui.toast(`Sale ${sale.invoiceNumber} completed!`);
                cart = [];
                products = await Stockify.api.get('/api/products/all');
                drawGrid(document.getElementById('pos-search').value.trim());
                drawCart();
                refreshNotificationsBadge();
                openInvoiceModal(sale);
            } catch (err) {
                Stockify.ui.toast(err.message, 'error');
            } finally {
                btn.disabled = false;
            }
        };

        drawGrid();
        drawCart();
    }

    async function renderSalesHistory(el) {
        el.innerHTML = `<div class="skeleton" style="height:260px;"></div>`;
        try {
            const sales = await Stockify.api.get('/api/sales');
            if (sales.length === 0) {
                el.innerHTML = `<div class="card empty-state"><h4>No transactions yet</h4><p style="font-size:0.85rem;">Completed POS sales will appear here.</p></div>`;
                return;
            }
            el.innerHTML = `
                <div class="card" style="padding:0;overflow:hidden;">
                    <div class="table-wrap" style="border:none;">
                        <table class="table">
                            <thead>
                                <tr><th>Invoice #</th><th>Customer</th><th>Payment</th><th>Subtotal</th><th>Discount</th><th>Total</th><th>Sold By</th><th>Date</th><th style="text-align:right;">Invoice</th></tr>
                            </thead>
                            <tbody>
                                ${sales.map(s => `
                                    <tr>
                                        <td><strong>${Stockify.ui.escapeHtml(s.invoiceNumber)}</strong></td>
                                        <td>${Stockify.ui.escapeHtml(s.customerName || 'Walk-in')}</td>
                                        <td><span class="badge badge-indigo">${Stockify.ui.escapeHtml(s.paymentMethod)}</span></td>
                                        <td>${Stockify.ui.formatCurrency(s.subtotal)}</td>
                                        <td>${Stockify.ui.formatCurrency(s.discount)}</td>
                                        <td><strong>${Stockify.ui.formatCurrency(s.totalAmount)}</strong></td>
                                        <td>${Stockify.ui.escapeHtml(s.soldByName)}</td>
                                        <td style="font-size:0.8rem;color:var(--text-secondary);">${Stockify.ui.formatDateTime(s.saleDate)}</td>
                                        <td style="text-align:right;">
                                            <button class="btn btn-outline btn-sm view-inv-btn" data-id="${s.id}">
                                                <i data-lucide="printer" class="icon-xs"></i> View / Print
                                            </button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
            Stockify.ui.refreshIcons();
            el.querySelectorAll('.view-inv-btn').forEach(btn => {
                btn.onclick = async () => {
                    const fullSale = await Stockify.api.get(`/api/sales/${btn.dataset.id}`);
                    openInvoiceModal(fullSale);
                };
            });
        } catch (err) {
            el.innerHTML = `<div class="alert alert-danger">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }

    renderTab();
};

function openInvoiceModal(sale) {
    const settings = Stockify.state.settings || {};
    Stockify.ui.showModal({
        title: `Invoice ${sale.invoiceNumber}`,
        size: 'modal-lg',
        bodyHtml: `
            <div id="print-area" class="invoice-box">
                <div style="display:flex;justify-content:space-between;align-items:start;border-bottom:2px solid var(--border);padding-bottom:16px;margin-bottom:16px;">
                    <div>
                        <h2 style="font-size:1.35rem;color:var(--primary);">${Stockify.ui.escapeHtml(settings.businessName || 'Stockify Retail')}</h2>
                        <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:4px;">
                            ${settings.address ? Stockify.ui.escapeHtml(settings.address) + '<br>' : ''}
                            ${settings.contactPhone ? 'Phone: ' + Stockify.ui.escapeHtml(settings.contactPhone) + ' ' : ''}
                            ${settings.contactEmail ? '| ' + Stockify.ui.escapeHtml(settings.contactEmail) : ''}
                        </div>
                    </div>
                    <div style="text-align:right;">
                        <div style="font-size:0.75rem;text-transform:uppercase;color:var(--text-muted);font-weight:600;">Tax Invoice</div>
                        <div style="font-size:1rem;font-weight:700;">${Stockify.ui.escapeHtml(sale.invoiceNumber)}</div>
                        <div style="font-size:0.8rem;color:var(--text-secondary);">${Stockify.ui.formatDateTime(sale.saleDate)}</div>
                    </div>
                </div>

                <div style="display:flex;justify-content:space-between;margin-bottom:16px;font-size:0.86rem;">
                    <div><strong>Customer:</strong> ${Stockify.ui.escapeHtml(sale.customerName || 'Walk-in Customer')}</div>
                    <div><strong>Payment:</strong> ${Stockify.ui.escapeHtml(sale.paymentMethod)} &bull; <strong>Cashier:</strong> ${Stockify.ui.escapeHtml(sale.soldByName)}</div>
                </div>

                <table class="table" style="border:1px solid var(--border);margin-bottom:16px;">
                    <thead>
                        <tr><th>#</th><th>Item</th><th>SKU</th><th>Qty</th><th>Unit Price</th><th style="text-align:right;">Total</th></tr>
                    </thead>
                    <tbody>
                        ${(sale.items || []).map((item, idx) => `
                            <tr>
                                <td>${idx + 1}</td>
                                <td><strong>${Stockify.ui.escapeHtml(item.productName)}</strong></td>
                                <td><code>${Stockify.ui.escapeHtml(item.sku)}</code></td>
                                <td>${item.quantity}</td>
                                <td>${Stockify.ui.formatCurrency(item.unitPrice)}</td>
                                <td style="text-align:right;"><strong>${Stockify.ui.formatCurrency(item.lineTotal)}</strong></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div style="display:flex;justify-content:flex-end;">
                    <div style="width:260px;display:flex;flex-direction:column;gap:6px;font-size:0.9rem;">
                        <div style="display:flex;justify-content:space-between;"><span>Subtotal:</span><span>${Stockify.ui.formatCurrency(sale.subtotal)}</span></div>
                        <div style="display:flex;justify-content:space-between;"><span>Discount:</span><span>-${Stockify.ui.formatCurrency(sale.discount)}</span></div>
                        <div style="display:flex;justify-content:space-between;font-size:1.1rem;font-weight:700;border-top:1px solid var(--border);padding-top:8px;">
                            <span>Grand Total:</span><span style="color:var(--primary);">${Stockify.ui.formatCurrency(sale.totalAmount)}</span>
                        </div>
                    </div>
                </div>
                <div style="margin-top:24px;text-align:center;font-size:0.8rem;color:var(--text-muted);border-top:1px dashed var(--border);padding-top:12px;">
                    Thank you for your business!
                </div>
            </div>
        `,
        footerHtml: `
            <button class="btn btn-outline no-print" onclick="Stockify.ui.closeModal()">Close</button>
            <button class="btn btn-primary no-print" onclick="window.print()">
                <i data-lucide="printer" class="icon-sm"></i> Print Invoice
            </button>
        `
    });
}

// ==================== SUPPLIERS ====================
Stockify.pages.suppliers = async function (container) {
    const isAdmin = Stockify.ui.isAdmin();
    let search = '';

    container.innerHTML = `
        <div class="animate-fade-up">
            <div class="toolbar">
                <div class="input-icon-wrap" style="min-width:260px;">
                    <i data-lucide="search" class="input-icon"></i>
                    <input type="text" id="sup-search" class="form-control with-icon" placeholder="Search suppliers...">
                </div>
                ${isAdmin ? `
                    <button class="btn btn-primary" id="add-sup-btn">
                        <i data-lucide="plus" class="icon-sm"></i> Add Supplier
                    </button>
                ` : ''}
            </div>
            <div class="card" style="padding:0;overflow:hidden;" id="sup-table-area"></div>
        </div>
    `;
    Stockify.ui.refreshIcons();

    async function loadSuppliers() {
        const area = document.getElementById('sup-table-area');
        try {
            const list = await Stockify.api.get(`/api/suppliers${search ? '?search=' + encodeURIComponent(search) : ''}`);
            if (list.length === 0) {
                area.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="truck" class="icon-md"></i></div><h4>No suppliers found</h4></div>`;
                Stockify.ui.refreshIcons();
                return;
            }
            area.innerHTML = `
                <div class="table-wrap" style="border:none;">
                    <table class="table">
                        <thead>
                            <tr><th>Code</th><th>Supplier</th><th>Company</th><th>Contact</th><th>Email</th><th>Products</th><th style="text-align:right;">Actions</th></tr>
                        </thead>
                        <tbody>
                            ${list.map(s => `
                                <tr>
                                    <td><code>${Stockify.ui.escapeHtml(s.supplierCode || '#' + s.id)}</code></td>
                                    <td><strong>${Stockify.ui.escapeHtml(s.supplierName)}</strong></td>
                                    <td>${Stockify.ui.escapeHtml(s.companyName || '—')}</td>
                                    <td>${Stockify.ui.escapeHtml(s.contactNumber)}</td>
                                    <td>${Stockify.ui.escapeHtml(s.email || '—')}</td>
                                    <td><span class="badge badge-teal">${s.productCount} item(s)</span></td>
                                    <td style="text-align:right;white-space:nowrap;">
                                        <button class="btn btn-ghost btn-sm view-sup-prods" data-id="${s.id}" data-name="${Stockify.ui.escapeHtml(s.supplierName)}">
                                            <i data-lucide="package" class="icon-xs"></i> Products
                                        </button>
                                        ${isAdmin ? `
                                            <button class="btn btn-ghost btn-sm edit-sup-btn" data-id="${s.id}">
                                                <i data-lucide="pencil" class="icon-xs"></i>
                                            </button>
                                            <button class="btn btn-ghost btn-sm del-sup-btn" data-id="${s.id}" data-name="${Stockify.ui.escapeHtml(s.supplierName)}" style="color:var(--danger);">
                                                <i data-lucide="trash-2" class="icon-xs"></i>
                                            </button>
                                        ` : ''}
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
            Stockify.ui.refreshIcons();

            area.querySelectorAll('.view-sup-prods').forEach(btn => {
                btn.onclick = async () => {
                    const prods = await Stockify.api.get(`/api/suppliers/${btn.dataset.id}/products`);
                    Stockify.ui.showModal({
                        title: `Products from ${btn.dataset.name}`,
                        size: 'modal-lg',
                        bodyHtml: prods.length === 0
                            ? '<p style="color:var(--text-secondary);">No products linked to this supplier.</p>'
                            : `<div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>SKU</th><th>Purchase Price</th><th>Stock</th></tr></thead><tbody>
                                ${prods.map(p => `<tr><td><strong>${Stockify.ui.escapeHtml(p.name)}</strong></td><td><code>${Stockify.ui.escapeHtml(p.sku)}</code></td><td>${Stockify.ui.formatCurrency(p.purchasePrice)}</td><td>${Stockify.ui.stockBadge(p.stockStatus, p.availableQuantity)}</td></tr>`).join('')}
                               </tbody></table></div>`,
                        footerHtml: `<button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Close</button>`
                    });
                };
            });

            area.querySelectorAll('.edit-sup-btn').forEach(btn => {
                btn.onclick = async () => {
                    const sup = await Stockify.api.get(`/api/suppliers/${btn.dataset.id}`);
                    openSupplierForm(sup);
                };
            });

            area.querySelectorAll('.del-sup-btn').forEach(btn => {
                btn.onclick = async () => {
                    const ok = await Stockify.ui.confirm({
                        title: 'Delete Supplier',
                        message: `Delete supplier "${btn.dataset.name}"? Linked products will remain without a supplier.`,
                        confirmText: 'Delete'
                    });
                    if (!ok) return;
                    try {
                        await Stockify.api.delete(`/api/suppliers/${btn.dataset.id}`);
                        Stockify.ui.toast('Supplier deleted');
                        loadSuppliers();
                    } catch (err) { Stockify.ui.toast(err.message, 'error'); }
                };
            });
        } catch (err) {
            area.innerHTML = `<div class="alert alert-danger" style="margin:16px;">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }

    function openSupplierForm(sup = null) {
        const isEdit = !!sup;
        Stockify.ui.showModal({
            title: isEdit ? 'Edit Supplier' : 'Add Supplier',
            bodyHtml: `
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">Supplier Name *</label>
                        <input type="text" id="sf-name" class="form-control" value="${Stockify.ui.escapeHtml(sup?.supplierName || '')}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Contact Number *</label>
                        <input type="text" id="sf-phone" class="form-control" value="${Stockify.ui.escapeHtml(sup?.contactNumber || '')}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Company Name</label>
                        <input type="text" id="sf-company" class="form-control" value="${Stockify.ui.escapeHtml(sup?.companyName || '')}">
                    </div>
                    <div class="form-group">
                        <label class="form-label">Email</label>
                        <input type="email" id="sf-email" class="form-control" value="${Stockify.ui.escapeHtml(sup?.email || '')}">
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Address</label>
                        <input type="text" id="sf-address" class="form-control" value="${Stockify.ui.escapeHtml(sup?.address || '')}">
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Notes</label>
                        <textarea id="sf-notes" class="form-control" rows="2">${Stockify.ui.escapeHtml(sup?.notes || '')}</textarea>
                    </div>
                </div>
            `,
            footerHtml: `
                <button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Cancel</button>
                <button class="btn btn-primary" id="sf-save">${isEdit ? 'Save Changes' : 'Add Supplier'}</button>
            `
        });
        document.getElementById('sf-save').onclick = async () => {
            const payload = {
                supplierName: document.getElementById('sf-name').value.trim(),
                contactNumber: document.getElementById('sf-phone').value.trim(),
                companyName: document.getElementById('sf-company').value.trim() || null,
                email: document.getElementById('sf-email').value.trim() || null,
                address: document.getElementById('sf-address').value.trim() || null,
                notes: document.getElementById('sf-notes').value.trim() || null
            };
            if (!payload.supplierName || !payload.contactNumber) {
                Stockify.ui.toast('Supplier name and contact number are required.', 'error');
                return;
            }
            try {
                if (isEdit) await Stockify.api.put(`/api/suppliers/${sup.id}`, payload);
                else await Stockify.api.post('/api/suppliers', payload);
                Stockify.ui.closeModal();
                Stockify.ui.toast(`Supplier ${isEdit ? 'updated' : 'added'}`);
                loadSuppliers();
            } catch (err) { Stockify.ui.toast(err.message, 'error'); }
        };
    }

    let timer;
    document.getElementById('sup-search').addEventListener('input', (e) => {
        clearTimeout(timer);
        timer = setTimeout(() => { search = e.target.value.trim(); loadSuppliers(); }, 250);
    });
    document.getElementById('add-sup-btn')?.addEventListener('click', () => openSupplierForm());
    loadSuppliers();
};
