window.Stockify = window.Stockify || {};
Stockify.pages = Stockify.pages || {};

// ==================== PRODUCTS ====================
Stockify.pages.products = async function (container) {
    const state = {
        search: '',
        categoryId: '',
        sortBy: 'dateAdded',
        sortDir: 'desc',
        page: 0,
        size: 10,
        categories: [],
        suppliers: []
    };

    try {
        const [cats, sups] = await Promise.all([
            Stockify.api.getCached('/api/categories', 30000),
            Stockify.api.getCached('/api/suppliers', 30000)
        ]);
        state.categories = cats;
        state.suppliers = sups;
    } catch {}

    const isAdmin = Stockify.ui.isAdmin();

    container.innerHTML = `
        <div class="animate-fade-up">
            <div class="toolbar">
                <div class="toolbar-group">
                    <div class="input-icon-wrap" style="min-width:240px;">
                        <i data-lucide="search" class="input-icon"></i>
                        <input type="text" id="prod-search" class="form-control with-icon" placeholder="Search name, SKU or ID...">
                    </div>
                    <select id="prod-cat-filter" class="form-control" style="width:auto;min-width:170px;">
                        <option value="">All Categories</option>
                        ${state.categories.map(c => `<option value="${c.id}">${Stockify.ui.escapeHtml(c.name)}</option>`).join('')}
                    </select>
                    <select id="prod-sort" class="form-control" style="width:auto;">
                        <option value="dateAdded:desc">Newest First</option>
                        <option value="name:asc">Name (A-Z)</option>
                        <option value="sellingPrice:asc">Price (Low-High)</option>
                        <option value="sellingPrice:desc">Price (High-Low)</option>
                        <option value="availableQuantity:asc">Stock (Low-High)</option>
                    </select>
                </div>
                ${isAdmin ? `
                    <button class="btn btn-primary" id="add-product-btn">
                        <i data-lucide="plus" class="icon-sm"></i> Add Product
                    </button>
                ` : ''}
            </div>

            <div class="card" style="padding:0;overflow:hidden;">
                <div id="products-table-area"></div>
                <div id="products-pagination" class="pagination" style="padding:14px 18px;border-top:1px solid var(--border-light);"></div>
            </div>
        </div>
    `;
    Stockify.ui.refreshIcons();

    async function loadProducts() {
        const area = document.getElementById('products-table-area');
        area.innerHTML = `<div style="padding:24px;"><div class="skeleton" style="height:220px;"></div></div>`;
        try {
            const params = new URLSearchParams({
                page: state.page,
                size: state.size,
                sortBy: state.sortBy,
                sortDir: state.sortDir
            });
            if (state.search) params.set('search', state.search);
            if (state.categoryId) params.set('categoryId', state.categoryId);

            const data = await Stockify.api.get(`/api/products?${params.toString()}`);
            const items = data.content || [];

            if (items.length === 0) {
                area.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon"><i data-lucide="package-open" class="icon-md"></i></div>
                        <h4>No products found</h4>
                        <p style="font-size:0.85rem;margin-top:4px;">Try adjusting your search or add a new product.</p>
                    </div>
                `;
                document.getElementById('products-pagination').innerHTML = '';
                Stockify.ui.refreshIcons();
                return;
            }

            area.innerHTML = `
                <div class="table-wrap" style="border:none;border-radius:0;">
                    <table class="table">
                        <thead>
                            <tr>
                                <th>Product</th>
                                <th>SKU</th>
                                <th>Category</th>
                                <th>Cost</th>
                                <th>Selling Price</th>
                                <th>Stock Status</th>
                                <th>Supplier</th>
                                <th style="text-align:right;">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map(p => `
                                <tr>
                                    <td>
                                        <div style="display:flex;align-items:center;gap:12px;">
                                            ${Stockify.ui.productThumb(p)}
                                            <div>
                                                <div style="font-weight:700;color:var(--text-main);">${Stockify.ui.escapeHtml(p.name)}</div>
                                                <div style="font-size:0.75rem;color:var(--text-secondary);">${Stockify.ui.escapeHtml(p.productCode || '#' + p.id)}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td><code>${Stockify.ui.escapeHtml(p.sku)}</code></td>
                                    <td><span class="badge badge-neutral">${Stockify.ui.escapeHtml(p.categoryName)}</span></td>
                                    <td>${Stockify.ui.formatCurrency(p.purchasePrice)}</td>
                                    <td><strong>${Stockify.ui.formatCurrency(p.sellingPrice)}</strong></td>
                                    <td>${Stockify.ui.stockProgress(p.stockStatus, p.availableQuantity, p.minStockLevel)}</td>
                                    <td>${Stockify.ui.escapeHtml(p.supplierName || '—')}</td>
                                    <td style="text-align:right;white-space:nowrap;">
                                        <button class="btn btn-ghost btn-sm view-prod-btn" data-id="${p.id}" title="View Details">
                                            <i data-lucide="eye" class="icon-xs"></i>
                                        </button>
                                        ${isAdmin ? `
                                            <button class="btn btn-ghost btn-sm edit-prod-btn" data-id="${p.id}" title="Edit">
                                                <i data-lucide="pencil" class="icon-xs"></i>
                                            </button>
                                            <button class="btn btn-ghost btn-sm delete-prod-btn" data-id="${p.id}" data-name="${Stockify.ui.escapeHtml(p.name)}" title="Delete" style="color:var(--danger);">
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

            const pagEl = document.getElementById('products-pagination');
            pagEl.innerHTML = `
                <span>Showing page <strong>${data.number + 1}</strong> of <strong>${Math.max(data.totalPages, 1)}</strong> (${data.totalElements} total)</span>
                <div class="pagination-btns">
                    <button class="btn btn-outline btn-sm" id="prev-page" ${data.first ? 'disabled' : ''}>Previous</button>
                    <button class="btn btn-outline btn-sm" id="next-page" ${data.last ? 'disabled' : ''}>Next</button>
                </div>
            `;
            document.getElementById('prev-page')?.addEventListener('click', () => { state.page--; loadProducts(); });
            document.getElementById('next-page')?.addEventListener('click', () => { state.page++; loadProducts(); });

            area.querySelectorAll('.view-prod-btn').forEach(btn => {
                btn.onclick = () => openProductDetails(btn.dataset.id);
            });
            area.querySelectorAll('.edit-prod-btn').forEach(btn => {
                btn.onclick = async () => {
                    const prod = await Stockify.api.get(`/api/products/${btn.dataset.id}`);
                    openProductForm(prod);
                };
            });
            area.querySelectorAll('.delete-prod-btn').forEach(btn => {
                btn.onclick = async () => {
                    const ok = await Stockify.ui.confirm({
                        title: 'Delete Product',
                        message: `Are you sure you want to delete "${btn.dataset.name}"? This action cannot be undone.`,
                        confirmText: 'Delete'
                    });
                    if (!ok) return;
                    try {
                        await Stockify.api.delete(`/api/products/${btn.dataset.id}`);
                        Stockify.ui.toast('Product deleted successfully');
                        loadProducts();
                    } catch (err) {
                        Stockify.ui.toast(err.message, 'error');
                    }
                };
            });

            Stockify.ui.refreshIcons();
            Stockify.ui.animateStockBars(area);
        } catch (err) {
            area.innerHTML = `<div class="alert alert-danger" style="margin:16px;">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }

    async function openProductDetails(id) {
        try {
            const p = await Stockify.api.get(`/api/products/${id}`);
            Stockify.ui.showModal({
                title: 'Product Details',
                bodyHtml: `
                    <div style="display:flex;gap:16px;align-items:center;margin-bottom:18px;">
                        ${p.imageUrl
                            ? `<img src="${Stockify.ui.escapeHtml(p.imageUrl)}" style="width:72px;height:72px;border-radius:12px;object-fit:cover;border:1px solid var(--border);">`
                            : `<div style="width:72px;height:72px;border-radius:12px;background:var(--border-light);display:flex;align-items:center;justify-content:center;color:var(--text-muted);"><i data-lucide="package" class="icon-lg"></i></div>`
                        }
                        <div>
                            <h4 style="font-size:1.1rem;">${Stockify.ui.escapeHtml(p.name)}</h4>
                            <div style="color:var(--text-secondary);font-size:0.85rem;">Code: ${Stockify.ui.escapeHtml(p.productCode)} &bull; SKU: <code>${Stockify.ui.escapeHtml(p.sku)}</code></div>
                            <div style="margin-top:6px;">${Stockify.ui.stockBadge(p.stockStatus, p.availableQuantity)}</div>
                        </div>
                    </div>
                    <div class="form-grid" style="font-size:0.88rem;">
                        <div><span style="color:var(--text-secondary);">Category:</span> <strong>${Stockify.ui.escapeHtml(p.categoryName)}</strong></div>
                        <div><span style="color:var(--text-secondary);">Supplier:</span> <strong>${Stockify.ui.escapeHtml(p.supplierName || '—')}</strong></div>
                        <div><span style="color:var(--text-secondary);">Purchase Price:</span> <strong>${Stockify.ui.formatCurrency(p.purchasePrice)}</strong></div>
                        <div><span style="color:var(--text-secondary);">Selling Price:</span> <strong>${Stockify.ui.formatCurrency(p.sellingPrice)}</strong></div>
                        <div><span style="color:var(--text-secondary);">Min Stock Level:</span> <strong>${p.minStockLevel}</strong></div>
                        <div><span style="color:var(--text-secondary);">Date Added:</span> <strong>${Stockify.ui.formatDateTime(p.dateAdded)}</strong></div>
                        <div class="form-group full"><span style="color:var(--text-secondary);">Description:</span><p>${Stockify.ui.escapeHtml(p.description || 'No description provided.')}</p></div>
                    </div>
                `,
                footerHtml: `<button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Close</button>`
            });
        } catch (err) {
            Stockify.ui.toast(err.message, 'error');
        }
    }

    function openProductForm(product = null) {
        if (state.categories.length === 0) {
            Stockify.ui.toast('Please create at least one category before adding products.', 'warning');
            navigateTo('categories');
            return;
        }
        const isEdit = !!product;
        Stockify.ui.showModal({
            title: isEdit ? 'Edit Product' : 'Add New Product',
            size: 'modal-lg',
            bodyHtml: `
                <form id="product-form" class="form-grid">
                    <div class="form-group">
                        <label class="form-label">Product Name *</label>
                        <input type="text" id="pf-name" class="form-control" value="${Stockify.ui.escapeHtml(product?.name || '')}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">SKU / Barcode *</label>
                        <input type="text" id="pf-sku" class="form-control" value="${Stockify.ui.escapeHtml(product?.sku || '')}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Category *</label>
                        <select id="pf-category" class="form-control" required>
                            ${state.categories.map(c => `<option value="${c.id}" ${product?.categoryId === c.id ? 'selected' : ''}>${Stockify.ui.escapeHtml(c.name)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Supplier</label>
                        <select id="pf-supplier" class="form-control">
                            <option value="">— None —</option>
                            ${state.suppliers.map(s => `<option value="${s.id}" ${product?.supplierId === s.id ? 'selected' : ''}>${Stockify.ui.escapeHtml(s.supplierName)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Purchase Price *</label>
                        <input type="number" step="0.01" min="0" id="pf-purchase" class="form-control" value="${product?.purchasePrice ?? ''}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Selling Price *</label>
                        <input type="number" step="0.01" min="0" id="pf-selling" class="form-control" value="${product?.sellingPrice ?? ''}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Available Quantity *</label>
                        <input type="number" min="0" id="pf-qty" class="form-control" value="${product?.availableQuantity ?? 0}" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Minimum Stock Level *</label>
                        <input type="number" min="0" id="pf-min" class="form-control" value="${product?.minStockLevel ?? 5}" required>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Product Image (URL or Upload)</label>
                        <div style="display:flex;gap:8px;">
                            <input type="text" id="pf-img" class="form-control" placeholder="https://... or upload an image" value="${Stockify.ui.escapeHtml(product?.imageUrl || '')}">
                            <input type="file" id="pf-img-file" accept="image/*" style="display:none;">
                            <button type="button" class="btn btn-outline" id="pf-upload-btn" style="white-space:nowrap;">Upload</button>
                        </div>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Description</label>
                        <textarea id="pf-desc" class="form-control" rows="3">${Stockify.ui.escapeHtml(product?.description || '')}</textarea>
                    </div>
                </form>
            `,
            footerHtml: `
                <button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Cancel</button>
                <button class="btn btn-primary" id="pf-save-btn">${isEdit ? 'Save Changes' : 'Create Product'}</button>
            `
        });

        document.getElementById('pf-upload-btn').onclick = () => document.getElementById('pf-img-file').click();
        document.getElementById('pf-img-file').onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const fd = new FormData();
            fd.append('file', file);
            try {
                const res = await Stockify.api.post('/api/products/upload-image', fd);
                document.getElementById('pf-img').value = res.imageUrl;
                Stockify.ui.toast('Image uploaded');
            } catch (err) {
                Stockify.ui.toast(err.message, 'error');
            }
        };

        document.getElementById('pf-save-btn').onclick = async () => {
            const payload = {
                name: document.getElementById('pf-name').value.trim(),
                sku: document.getElementById('pf-sku').value.trim(),
                categoryId: Number(document.getElementById('pf-category').value),
                supplierId: document.getElementById('pf-supplier').value ? Number(document.getElementById('pf-supplier').value) : null,
                purchasePrice: Number(document.getElementById('pf-purchase').value),
                sellingPrice: Number(document.getElementById('pf-selling').value),
                availableQuantity: Number(document.getElementById('pf-qty').value),
                minStockLevel: Number(document.getElementById('pf-min').value),
                imageUrl: document.getElementById('pf-img').value.trim() || null,
                description: document.getElementById('pf-desc').value.trim() || null
            };
            if (!payload.name || !payload.sku) {
                Stockify.ui.toast('Product name and SKU are required.', 'error');
                return;
            }
            try {
                if (isEdit) {
                    await Stockify.api.put(`/api/products/${product.id}`, payload);
                    Stockify.ui.toast('Product updated successfully');
                } else {
                    await Stockify.api.post('/api/products', payload);
                    Stockify.ui.toast('Product created successfully');
                }
                Stockify.ui.closeModal();
                refreshNotificationsBadge();
                loadProducts();
            } catch (err) {
                Stockify.ui.toast(err.message, 'error');
            }
        };
    }

    let searchTimer;
    document.getElementById('prod-search').addEventListener('input', (e) => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
            state.search = e.target.value.trim();
            state.page = 0;
            loadProducts();
        }, 260);
    });
    document.getElementById('prod-cat-filter').addEventListener('change', (e) => {
        state.categoryId = e.target.value;
        state.page = 0;
        loadProducts();
    });
    document.getElementById('prod-sort').addEventListener('change', (e) => {
        const [sb, sd] = e.target.value.split(':');
        state.sortBy = sb;
        state.sortDir = sd;
        state.page = 0;
        loadProducts();
    });
    document.getElementById('add-product-btn')?.addEventListener('click', () => openProductForm());

    loadProducts();
};

// ==================== CATEGORIES ====================
Stockify.pages.categories = async function (container) {
    const isAdmin = Stockify.ui.isAdmin();
    let search = '';

    container.innerHTML = `
        <div class="animate-fade-up">
            <div class="toolbar">
                <div class="input-icon-wrap" style="min-width:250px;">
                    <i data-lucide="search" class="input-icon"></i>
                    <input type="text" id="cat-search" class="form-control with-icon" placeholder="Search categories...">
                </div>
                ${isAdmin ? `
                    <button class="btn btn-primary" id="add-cat-btn">
                        <i data-lucide="plus" class="icon-sm"></i> Add Category
                    </button>
                ` : ''}
            </div>
            <div class="card" style="padding:0;overflow:hidden;" id="cat-table-area"></div>
        </div>
    `;
    Stockify.ui.refreshIcons();

    async function loadCategories() {
        const area = document.getElementById('cat-table-area');
        try {
            const cats = await Stockify.api.get(`/api/categories${search ? '?search=' + encodeURIComponent(search) : ''}`);
            if (cats.length === 0) {
                area.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon"><i data-lucide="tags" class="icon-md"></i></div>
                        <h4>No categories found</h4>
                        <p style="font-size:0.85rem;margin-top:4px;">Create categories like Electronics, Stationery, Groceries, etc.</p>
                    </div>
                `;
                Stockify.ui.refreshIcons();
                return;
            }
            area.innerHTML = `
                <div class="table-wrap" style="border:none;">
                    <table class="table">
                        <thead>
                            <tr><th>Name</th><th>Description</th><th>Products</th><th>Created</th><th style="text-align:right;">Actions</th></tr>
                        </thead>
                        <tbody>
                            ${cats.map(c => `
                                <tr>
                                    <td><strong>${Stockify.ui.escapeHtml(c.name)}</strong></td>
                                    <td style="color:var(--text-secondary);">${Stockify.ui.escapeHtml(c.description || '—')}</td>
                                    <td><span class="badge badge-indigo">${c.productCount} product(s)</span></td>
                                    <td style="font-size:0.8rem;color:var(--text-secondary);">${Stockify.ui.formatDate(c.createdAt)}</td>
                                    <td style="text-align:right;white-space:nowrap;">
                                        <button class="btn btn-ghost btn-sm view-cat-prods" data-id="${c.id}" data-name="${Stockify.ui.escapeHtml(c.name)}">
                                            <i data-lucide="package" class="icon-xs"></i> View Products
                                        </button>
                                        ${isAdmin ? `
                                            <button class="btn btn-ghost btn-sm edit-cat-btn" data-id="${c.id}" data-name="${Stockify.ui.escapeHtml(c.name)}" data-desc="${Stockify.ui.escapeHtml(c.description || '')}">
                                                <i data-lucide="pencil" class="icon-xs"></i>
                                            </button>
                                            <button class="btn btn-ghost btn-sm del-cat-btn" data-id="${c.id}" data-name="${Stockify.ui.escapeHtml(c.name)}" data-count="${c.productCount}" style="color:var(--danger);">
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

            area.querySelectorAll('.view-cat-prods').forEach(btn => {
                btn.onclick = async () => {
                    const prods = await Stockify.api.get(`/api/categories/${btn.dataset.id}/products`);
                    Stockify.ui.showModal({
                        title: `Products in ${btn.dataset.name}`,
                        size: 'modal-lg',
                        bodyHtml: prods.length === 0
                            ? '<p style="color:var(--text-secondary);">No products in this category yet.</p>'
                            : `<div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>SKU</th><th>Price</th><th>Stock</th></tr></thead><tbody>
                                ${prods.map(p => `<tr><td><strong>${Stockify.ui.escapeHtml(p.name)}</strong></td><td><code>${Stockify.ui.escapeHtml(p.sku)}</code></td><td>${Stockify.ui.formatCurrency(p.sellingPrice)}</td><td>${Stockify.ui.stockBadge(p.stockStatus, p.availableQuantity)}</td></tr>`).join('')}
                               </tbody></table></div>`,
                        footerHtml: `<button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Close</button>`
                    });
                };
            });

            area.querySelectorAll('.edit-cat-btn').forEach(btn => {
                btn.onclick = () => openCategoryForm({
                    id: btn.dataset.id, name: btn.dataset.name, description: btn.dataset.desc
                });
            });

            area.querySelectorAll('.del-cat-btn').forEach(btn => {
                btn.onclick = async () => {
                    const count = Number(btn.dataset.count);
                    const id = Number(btn.dataset.id);
                    if (count > 0) {
                        const others = cats.filter(c => c.id !== id);
                        if (others.length === 0) {
                            Stockify.ui.toast('Cannot delete the only category while products are assigned to it.', 'error');
                            return;
                        }
                        Stockify.ui.showModal({
                            title: 'Reassign & Delete Category',
                            size: 'modal-sm',
                            bodyHtml: `
                                <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:14px;">
                                    <strong>${Stockify.ui.escapeHtml(btn.dataset.name)}</strong> has ${count} product(s). Choose a category to reassign them to before deleting:
                                </p>
                                <div class="form-group">
                                    <label class="form-label">Target Category</label>
                                    <select id="reassign-cat-id" class="form-control">
                                        ${others.map(o => `<option value="${o.id}">${Stockify.ui.escapeHtml(o.name)}</option>`).join('')}
                                    </select>
                                </div>
                            `,
                            footerHtml: `
                                <button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Cancel</button>
                                <button class="btn btn-danger" id="confirm-reassign-del">Reassign &amp; Delete</button>
                            `
                        });
                        document.getElementById('confirm-reassign-del').onclick = async () => {
                            try {
                                const targetId = document.getElementById('reassign-cat-id').value;
                                await Stockify.api.delete(`/api/categories/${id}?reassignToCategoryId=${targetId}`);
                                Stockify.ui.closeModal();
                                Stockify.ui.toast('Category deleted and products reassigned');
                                loadCategories();
                            } catch (err) { Stockify.ui.toast(err.message, 'error'); }
                        };
                    } else {
                        const ok = await Stockify.ui.confirm({
                            title: 'Delete Category',
                            message: `Delete category "${btn.dataset.name}"?`,
                            confirmText: 'Delete'
                        });
                        if (!ok) return;
                        try {
                            await Stockify.api.delete(`/api/categories/${id}`);
                            Stockify.ui.toast('Category deleted');
                            loadCategories();
                        } catch (err) { Stockify.ui.toast(err.message, 'error'); }
                    }
                };
            });
        } catch (err) {
            area.innerHTML = `<div class="alert alert-danger" style="margin:16px;">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }

    function openCategoryForm(cat = null) {
        const isEdit = !!cat;
        Stockify.ui.showModal({
            title: isEdit ? 'Edit Category' : 'Add Category',
            size: 'modal-sm',
            bodyHtml: `
                <div class="form-group" style="margin-bottom:14px;">
                    <label class="form-label">Category Name *</label>
                    <input type="text" id="cf-name" class="form-control" value="${Stockify.ui.escapeHtml(cat?.name || '')}" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Description</label>
                    <textarea id="cf-desc" class="form-control" rows="3">${Stockify.ui.escapeHtml(cat?.description || '')}</textarea>
                </div>
            `,
            footerHtml: `
                <button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Cancel</button>
                <button class="btn btn-primary" id="cf-save">${isEdit ? 'Save' : 'Create'}</button>
            `
        });
        document.getElementById('cf-save').onclick = async () => {
            const payload = {
                name: document.getElementById('cf-name').value.trim(),
                description: document.getElementById('cf-desc').value.trim() || null
            };
            if (!payload.name) { Stockify.ui.toast('Category name is required', 'error'); return; }
            try {
                if (isEdit) await Stockify.api.put(`/api/categories/${cat.id}`, payload);
                else await Stockify.api.post('/api/categories', payload);
                Stockify.ui.closeModal();
                Stockify.ui.toast(`Category ${isEdit ? 'updated' : 'created'}`);
                loadCategories();
            } catch (err) { Stockify.ui.toast(err.message, 'error'); }
        };
    }

    let timer;
    document.getElementById('cat-search').addEventListener('input', (e) => {
        clearTimeout(timer);
        timer = setTimeout(() => { search = e.target.value.trim(); loadCategories(); }, 250);
    });
    document.getElementById('add-cat-btn')?.addEventListener('click', () => openCategoryForm());

    loadCategories();
};

// ==================== STOCK MANAGEMENT ====================
Stockify.pages.stock = async function (container) {
    const isAdmin = Stockify.ui.isAdmin();
    let products = [], suppliers = [];
    try {
        [products, suppliers] = await Promise.all([
            Stockify.api.getCached('/api/products/all', 15000),
            Stockify.api.getCached('/api/suppliers', 30000)
        ]);
    } catch {}

    container.innerHTML = `
        <div class="animate-fade-up">
            <div class="toolbar">
                <div class="toolbar-group">
                    <select id="stock-type-filter" class="form-control" style="width:auto;">
                        <option value="">All Movements</option>
                        <option value="IN">Stock In Only</option>
                        <option value="OUT">Stock Out Only</option>
                    </select>
                    <select id="stock-prod-filter" class="form-control" style="width:auto;min-width:200px;">
                        <option value="">All Products</option>
                        ${products.map(p => `<option value="${p.id}">${Stockify.ui.escapeHtml(p.name)} (${p.availableQuantity})</option>`).join('')}
                    </select>
                </div>
                <div class="toolbar-group">
                    <button class="btn btn-success" id="stock-in-btn">
                        <i data-lucide="arrow-down-left" class="icon-sm"></i> Stock In
                    </button>
                    ${isAdmin ? `
                        <button class="btn btn-danger" id="stock-out-btn">
                            <i data-lucide="arrow-up-right" class="icon-sm"></i> Stock Out
                        </button>
                    ` : ''}
                </div>
            </div>

            <div class="card" style="padding:0;overflow:hidden;" id="stock-history-area"></div>
        </div>
    `;
    Stockify.ui.refreshIcons();

    async function loadMovements() {
        const type = document.getElementById('stock-type-filter').value;
        const productId = document.getElementById('stock-prod-filter').value;
        const params = new URLSearchParams();
        if (type) params.set('type', type);
        if (productId) params.set('productId', productId);

        const area = document.getElementById('stock-history-area');
        try {
            const list = await Stockify.api.get(`/api/stock/movements?${params.toString()}`);
            if (list.length === 0) {
                area.innerHTML = `<div class="empty-state"><div class="empty-state-icon"><i data-lucide="arrow-left-right" class="icon-md"></i></div><h4>No stock movements recorded</h4></div>`;
                Stockify.ui.refreshIcons();
                return;
            }
            area.innerHTML = `
                <div class="table-wrap" style="border:none;">
                    <table class="table">
                        <thead>
                            <tr><th>Date</th><th>Product</th><th>Type</th><th>Qty</th><th>Before → After</th><th>Reason / Supplier</th><th>By</th><th>Notes</th></tr>
                        </thead>
                        <tbody>
                            ${list.map(m => `
                                <tr>
                                    <td style="font-size:0.8rem;color:var(--text-secondary);white-space:nowrap;">${Stockify.ui.formatDateTime(m.createdAt)}</td>
                                    <td><strong>${Stockify.ui.escapeHtml(m.productName)}</strong><br><code style="font-size:0.75rem;">${Stockify.ui.escapeHtml(m.sku)}</code></td>
                                    <td><span class="badge ${m.movementType === 'IN' ? 'badge-success' : 'badge-danger'}">${m.movementType}</span></td>
                                    <td><strong>${m.movementType === 'IN' ? '+' : '-'}${m.quantity}</strong></td>
                                    <td>${m.previousQuantity} → <strong>${m.newQuantity}</strong></td>
                                    <td>${Stockify.ui.escapeHtml(m.supplierName || m.reason || '—')}</td>
                                    <td>${Stockify.ui.escapeHtml(m.performedByName)}</td>
                                    <td style="color:var(--text-secondary);font-size:0.82rem;">${Stockify.ui.escapeHtml(m.notes || '—')}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } catch (err) {
            area.innerHTML = `<div class="alert alert-danger" style="margin:16px;">${Stockify.ui.escapeHtml(err.message)}</div>`;
        }
    }

    document.getElementById('stock-in-btn').onclick = () => {
        if (products.length === 0) { Stockify.ui.toast('Add products first.', 'warning'); return; }
        const today = new Date().toISOString().split('T')[0];
        Stockify.ui.showModal({
            title: 'Record Stock In (Arrival)',
            bodyHtml: `
                <div class="form-grid">
                    <div class="form-group full">
                        <label class="form-label">Product *</label>
                        <select id="si-prod" class="form-control">
                            ${products.map(p => `<option value="${p.id}">${Stockify.ui.escapeHtml(p.name)} (Current: ${p.availableQuantity})</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Quantity Received *</label>
                        <input type="number" min="1" id="si-qty" class="form-control" value="1" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Purchase Date</label>
                        <input type="date" id="si-date" class="form-control" value="${today}">
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Supplier</label>
                        <select id="si-sup" class="form-control">
                            <option value="">— Default / None —</option>
                            ${suppliers.map(s => `<option value="${s.id}">${Stockify.ui.escapeHtml(s.supplierName)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Notes</label>
                        <textarea id="si-notes" class="form-control" rows="2" placeholder="Invoice ref, batch details..."></textarea>
                    </div>
                </div>
            `,
            footerHtml: `
                <button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Cancel</button>
                <button class="btn btn-success" id="si-submit">Confirm Stock In</button>
            `
        });
        document.getElementById('si-submit').onclick = async () => {
            try {
                await Stockify.api.post('/api/stock/in', {
                    productId: Number(document.getElementById('si-prod').value),
                    quantity: Number(document.getElementById('si-qty').value),
                    supplierId: document.getElementById('si-sup').value ? Number(document.getElementById('si-sup').value) : null,
                    purchaseDate: document.getElementById('si-date').value || null,
                    notes: document.getElementById('si-notes').value.trim() || null
                });
                Stockify.ui.closeModal();
                Stockify.ui.toast('Stock increased successfully');
                refreshNotificationsBadge();
                Stockify.pages.stock(container);
            } catch (err) { Stockify.ui.toast(err.message, 'error'); }
        };
    };

    document.getElementById('stock-out-btn')?.addEventListener('click', () => {
        if (products.length === 0) { Stockify.ui.toast('No products available.', 'warning'); return; }
        Stockify.ui.showModal({
            title: 'Record Stock Out (Removal)',
            bodyHtml: `
                <div class="form-grid">
                    <div class="form-group full">
                        <label class="form-label">Product *</label>
                        <select id="so-prod" class="form-control">
                            ${products.map(p => `<option value="${p.id}">${Stockify.ui.escapeHtml(p.name)} (Available: ${p.availableQuantity})</option>`).join('')}
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Quantity *</label>
                        <input type="number" min="1" id="so-qty" class="form-control" value="1" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">Reason *</label>
                        <select id="so-reason" class="form-control">
                            <option value="Damaged / Expired">Damaged / Expired</option>
                            <option value="Returned to Supplier">Returned to Supplier</option>
                            <option value="Internal Use">Internal Use</option>
                            <option value="Inventory Adjustment">Inventory Adjustment</option>
                        </select>
                    </div>
                    <div class="form-group full">
                        <label class="form-label">Notes</label>
                        <textarea id="so-notes" class="form-control" rows="2"></textarea>
                    </div>
                </div>
            `,
            footerHtml: `
                <button class="btn btn-outline" onclick="Stockify.ui.closeModal()">Cancel</button>
                <button class="btn btn-danger" id="so-submit">Confirm Stock Out</button>
            `
        });
        document.getElementById('so-submit').onclick = async () => {
            try {
                await Stockify.api.post('/api/stock/out', {
                    productId: Number(document.getElementById('so-prod').value),
                    quantity: Number(document.getElementById('so-qty').value),
                    reason: document.getElementById('so-reason').value,
                    notes: document.getElementById('so-notes').value.trim() || null
                });
                Stockify.ui.closeModal();
                Stockify.ui.toast('Stock updated successfully');
                refreshNotificationsBadge();
                Stockify.pages.stock(container);
            } catch (err) { Stockify.ui.toast(err.message, 'error'); }
        };
    });

    document.getElementById('stock-type-filter').addEventListener('change', loadMovements);
    document.getElementById('stock-prod-filter').addEventListener('change', loadMovements);
    loadMovements();
};
