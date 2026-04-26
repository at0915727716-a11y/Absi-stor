// Absi stor - لوحة تحكم المدير

let currentTab = 'orders';

// ==================== التحقق من المصادقة ====================
async function checkAuth() {
    try {
        const response = await fetch('/api/check-auth');
        const data = await response.json();
        if (!data.isAdmin) {
            window.location.href = '/login.html';
        }
    } catch (error) {
        window.location.href = '/login.html';
    }
}

// ==================== تسجيل الخروج ====================
async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login.html';
}

// ==================== التبويبات ====================
function setupTabs() {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            document.querySelectorAll('.tab-pane').forEach(pane => {
                pane.classList.remove('active');
            });

            const tabId = tab.dataset.tab;
            currentTab = tabId;
            const tabPane = document.getElementById(`${tabId}Tab`);
            if (tabPane) {
                tabPane.classList.add('active');
            }

            // تحميل البيانات حسب التبويب
            switch (tabId) {
                case 'orders':
                    loadOrders();
                    break;
                case 'products':
                    loadProducts();
                    break;
                case 'coupons':
                    loadCoupons();
                    break;
                case 'alerts':
                    loadAlerts();
                    break;
                case 'settings':
                    loadSettings();
                    break;
            }
        });
    });
}

// ==================== تحميل الطلبات ====================
async function loadOrders() {
    const tbody = document.getElementById('ordersList');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="7"><div class="loader"></div> جاري التحميل...<\/td><\/tr>';

    try {
        const response = await fetch('/api/admin/orders');
        const orders = await response.json();

        if (orders.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7">لا توجد طلبات بعد<\/td><\/tr>';
            return;
        }

        tbody.innerHTML = orders.map(order => `
            <tr>
                <td>${order.id}<\/td>
                <td>${escapeHtml(order.customerName)}<\/td>
                <td>${order.customerPhone}<\/td>
                <td>${order.total} د.ل<\/td>
                <td>
                    <select onchange="updateOrderStatus(${order.id}, this.value)" class="status-select">
                        <option value="جديد" ${order.status === 'جديد' ? 'selected' : ''}>جديد</option>
                        <option value="قيد المعالجة" ${order.status === 'قيد المعالجة' ? 'selected' : ''}>قيد المعالجة</option>
                        <option value="تم التأكيد" ${order.status === 'تم التأكيد' ? 'selected' : ''}>تم التأكيد</option>
                        <option value="تم التوصيل" ${order.status === 'تم التوصيل' ? 'selected' : ''}>تم التوصيل</option>
                        <option value="ملغي" ${order.status === 'ملغي' ? 'selected' : ''}>ملغي</option>
                    </select>
                <\/td>
                <td>${new Date(order.createdAt).toLocaleString('ar-LY')}<\/td>
                <td>
                    <button class="btn btn-primary" onclick="viewOrderDetails(${order.id})">📋 عرض</button>
                <\/td>
            <\/tr>
        `).join('');

    } catch (error) {
        console.error('خطأ في تحميل الطلبات:', error);
        tbody.innerHTML = '<tr><td colspan="7" style="color: red;">خطأ في تحميل الطلبات<\/td><\/tr>';
    }
}

async function updateOrderStatus(orderId, status) {
    try {
        const response = await fetch(`/api/admin/orders/${orderId}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });

        if (response.ok) {
            showToast('✅ تم تحديث حالة الطلب');
            loadOrders();
        } else {
            showToast('❌ حدث خطأ في تحديث الحالة');
        }
    } catch (error) {
        showToast('❌ خطأ في الاتصال');
    }
}

function viewOrderDetails(orderId) {
    window.open(`/success.html?orderId=${orderId}`, '_blank');
}

// تصدير CSV
const exportBtn = document.getElementById('exportOrdersBtn');
if (exportBtn) {
    exportBtn.addEventListener('click', async() => {
        try {
            const response = await fetch('/api/admin/export-orders');
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'orders.csv';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            showToast('📥 تم تصدير الطلبات بنجاح');
        } catch (error) {
            showToast('❌ خطأ في تصدير الطلبات');
        }
    });
}

// ==================== تحميل المنتجات ====================
async function loadProducts() {
    const tbody = document.getElementById('productsList');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6"><div class="loader"></div> جاري التحميل...<\/td><\/tr>';

    try {
        const response = await fetch('/api/products');
        const products = await response.json();

        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6">لا توجد منتجات<\/td><\/tr>';
            return;
        }

        tbody.innerHTML = products.map(product => `
            <tr>
                <td><img src="${product.image}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 8px;" onerror="this.src='https://via.placeholder.com/50'"><\/td>
                <td>${escapeHtml(product.name)}<\/td>
                <td>${product.price} د.ل<\/td>
                <td class="${product.stock <= 5 ? 'stock-low' : ''}">${product.stock}<\/td>
                <td>${escapeHtml(product.category || 'عام')}<\/td>
                <td>
                    <button class="btn btn-primary" onclick="editProduct(${product.id})">✏️ تعديل</button>
                    <button class="btn btn-danger" onclick="deleteProduct(${product.id})">🗑️ حذف</button>
                <\/td>
            <\/tr>
        `).join('');

    } catch (error) {
        console.error('خطأ في تحميل المنتجات:', error);
        tbody.innerHTML = '<tr><td colspan="6" style="color: red;">خطأ في تحميل المنتجات<\/td><\/tr>';
    }
}

let currentImageUrl = null;

function openProductModal(product = null) {
    const modal = document.getElementById('productModal');
    const title = document.getElementById('productModalTitle');

    if (!modal || !title) return;

    if (product) {
        title.textContent = 'تعديل المنتج';
        const productId = document.getElementById('productId');
        const productName = document.getElementById('productName');
        const productPrice = document.getElementById('productPrice');
        const productStock = document.getElementById('productStock');
        const productCategory = document.getElementById('productCategory');
        const productDescription = document.getElementById('productDescription');

        if (productId) productId.value = product.id;
        if (productName) productName.value = product.name;
        if (productPrice) productPrice.value = product.price;
        if (productStock) productStock.value = product.stock;
        if (productCategory) productCategory.value = product.category || '';
        if (productDescription) productDescription.value = product.description || '';
        currentImageUrl = product.image;

        const preview = document.getElementById('currentImagePreview');
        if (preview) {
            preview.innerHTML = `
                <img src="${product.image}" style="width: 100px; height: 100px; object-fit: cover; border-radius: 8px;">
                <p>الصورة الحالية</p>
            `;
        }
    } else {
        title.textContent = 'إضافة منتج جديد';
        const productForm = document.getElementById('productForm');
        if (productForm) productForm.reset();
        const productId = document.getElementById('productId');
        if (productId) productId.value = '';
        currentImageUrl = null;
        const preview = document.getElementById('currentImagePreview');
        if (preview) preview.innerHTML = '';
    }

    modal.classList.add('open');
}

function closeProductModal() {
    const modal = document.getElementById('productModal');
    if (modal) {
        modal.classList.remove('open');
    }
}

async function uploadProductImage(file) {
    const formData = new FormData();
    formData.append('image', file);

    try {
        const response = await fetch('/api/admin/products/upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();
        if (result.success) {
            return result.imageUrl;
        } else {
            showToast('❌ فشل رفع الصورة');
            return null;
        }
    } catch (error) {
        showToast('❌ خطأ في رفع الصورة');
        return null;
    }
}

const productForm = document.getElementById('productForm');
if (productForm) {
    productForm.addEventListener('submit', async(e) => {
        e.preventDefault();

        const productId = document.getElementById('productId');
        const nameInput = document.getElementById('productName');
        const priceInput = document.getElementById('productPrice');
        const stockInput = document.getElementById('productStock');
        const categoryInput = document.getElementById('productCategory');
        const descriptionInput = document.getElementById('productDescription');
        const imageFileInput = document.getElementById('productImage');

        const productIdValue = productId ? productId.value : '';
        const name = nameInput ? nameInput.value : '';
        const price = priceInput ? priceInput.value : '';
        const stock = stockInput ? stockInput.value : '';
        const category = categoryInput ? categoryInput.value : '';
        const description = descriptionInput ? descriptionInput.value : '';
        const imageFile = imageFileInput ? imageFileInput.files[0] : null;

        let imageUrl = currentImageUrl;

        if (imageFile) {
            const uploadedUrl = await uploadProductImage(imageFile);
            if (uploadedUrl) imageUrl = uploadedUrl;
        }

        const productData = {
            name: name,
            price: price,
            stock: stock,
            category: category,
            description: description,
            image: imageUrl || 'https://via.placeholder.com/300x300?text=No+Image'
        };

        const submitBtn = document.querySelector('#productForm .submit-order');
        let originalText = '';
        if (submitBtn) {
            originalText = submitBtn.textContent;
            submitBtn.textContent = '⏳ جاري الحفظ...';
            submitBtn.disabled = true;
        }

        try {
            let response;
            if (productIdValue) {
                response = await fetch(`/api/admin/products/${productIdValue}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(productData)
                });
            } else {
                response = await fetch('/api/admin/products', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(productData)
                });
            }

            const result = await response.json();

            if (result.success) {
                showToast(productIdValue ? '✅ تم تعديل المنتج' : '✅ تم إضافة المنتج');
                closeProductModal();
                loadProducts();
            } else {
                showToast('❌ ' + (result.error || 'حدث خطأ'));
            }
        } catch (error) {
            showToast('❌ خطأ في حفظ المنتج');
        } finally {
            if (submitBtn) {
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            }
        }
    });
}

async function editProduct(id) {
    try {
        const response = await fetch(`/api/products/${id}`);
        const product = await response.json();
        openProductModal(product);
    } catch (error) {
        showToast('❌ خطأ في تحميل بيانات المنتج');
    }
}

async function deleteProduct(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;

    try {
        const response = await fetch(`/api/admin/products/${id}`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            showToast('🗑️ تم حذف المنتج');
            loadProducts();
        } else {
            showToast('❌ خطأ في حذف المنتج');
        }
    } catch (error) {
        showToast('❌ خطأ في حذف المنتج');
    }
}

const addProductBtn = document.getElementById('addProductBtn');
if (addProductBtn) {
    addProductBtn.addEventListener('click', () => {
        openProductModal(null);
    });
}

// ==================== تحميل الكوبونات ====================
async function loadCoupons() {
    const tbody = document.getElementById('couponsList');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="5"><div class="loader"></div> جاري التحميل...<\/td><\/tr>';

    try {
        const response = await fetch('/api/admin/coupons');
        const coupons = await response.json();

        if (coupons.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5">لا توجد كوبونات<\/td><\/tr>';
            return;
        }

        tbody.innerHTML = coupons.map(coupon => `
            <tr>
                <td><strong>${coupon.code}</strong><\/td>
                <td>${coupon.discount}${coupon.type === 'percentage' ? '%' : ' د.ل'}<\/td>
                <td>${coupon.type === 'percentage' ? 'نسبة مئوية' : 'قيمة ثابتة'}<\/td>
                <td>${coupon.isActive ? '✅ مفعل' : '❌ غير مفعل'}<\/td>
                <td>
                    <button class="btn btn-danger" onclick="deleteCoupon(${coupon.id})">🗑️ حذف</button>
                <\/td>
            <\/tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="5" style="color: red;">خطأ في تحميل الكوبونات<\/td><\/tr>';
    }
}

function openCouponModal() {
    const modal = document.getElementById('couponModal');
    if (modal) {
        modal.classList.add('open');
    }
}

function closeCouponModal() {
    const modal = document.getElementById('couponModal');
    if (modal) {
        modal.classList.remove('open');
    }
    const couponForm = document.getElementById('couponForm');
    if (couponForm) {
        couponForm.reset();
    }
}

const couponForm = document.getElementById('couponForm');
if (couponForm) {
    couponForm.addEventListener('submit', async(e) => {
        e.preventDefault();

        const codeInput = document.getElementById('couponCode');
        const discountInput = document.getElementById('couponDiscount');
        const typeSelect = document.getElementById('couponType');

        const code = codeInput ? codeInput.value : '';
        const discount = discountInput ? discountInput.value : '';
        const type = typeSelect ? typeSelect.value : 'percentage';

        try {
            const response = await fetch('/api/admin/coupons', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, discount, type })
            });

            const result = await response.json();

            if (result.success) {
                showToast('✅ تم إضافة الكوبون');
                closeCouponModal();
                loadCoupons();
            } else {
                showToast('❌ ' + (result.error || 'حدث خطأ'));
            }
        } catch (error) {
            showToast('❌ خطأ في إضافة الكوبون');
        }
    });
}

async function deleteCoupon(id) {
    if (!confirm('هل أنت متأكد من حذف هذا الكوبون؟')) return;

    try {
        const response = await fetch(`/api/admin/coupons/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast('🗑️ تم حذف الكوبون');
            loadCoupons();
        } else {
            showToast('❌ خطأ في حذف الكوبون');
        }
    } catch (error) {
        showToast('❌ خطأ في حذف الكوبون');
    }
}

const addCouponBtn = document.getElementById('addCouponBtn');
if (addCouponBtn) {
    addCouponBtn.addEventListener('click', openCouponModal);
}

// ==================== تحميل التنبيهات ====================
async function loadAlerts() {
    const tbody = document.getElementById('alertsList');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="5"><div class="loader"></div> جاري التحميل...<\/td><\/tr>';

    try {
        const response = await fetch('/api/admin/alerts');
        const alerts = await response.json();
        const unresolvedAlerts = alerts.filter(a => !a.resolved);

        if (unresolvedAlerts.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5">✅ لا توجد تنبيهات جديدة<\/td><\/tr>';
            return;
        }

        tbody.innerHTML = unresolvedAlerts.map(alert => `
            <tr>
                <td>${escapeHtml(alert.productName)}<\/td>
                <td class="stock-low">⚠️ ${alert.stock} قطعة فقط<\/td>
                <td>${new Date(alert.createdAt).toLocaleString('ar-LY')}<\/td>
                <td>${alert.resolved ? 'تم الحل' : 'قيد المعالجة'}<\/td>
                <td>
                    <button class="btn btn-success" onclick="resolveAlert(${alert.id})">✅ تم الحل</button>
                    <button class="btn btn-primary" onclick="sendWhatsAppAlert(${alert.id}, '${escapeHtml(alert.productName)}', ${alert.stock})">📱 إرسال واتساب</button>
                <\/td>
            <\/tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="5" style="color: red;">خطأ في تحميل التنبيهات<\/td><\/tr>';
    }
}

async function resolveAlert(id) {
    try {
        const response = await fetch(`/api/admin/alerts/${id}/resolve`, {
            method: 'POST'
        });

        if (response.ok) {
            showToast('✅ تم حل التنبيه');
            loadAlerts();
            loadProducts();
        } else {
            showToast('❌ خطأ في حل التنبيه');
        }
    } catch (error) {
        showToast('❌ خطأ في حل التنبيه');
    }
}

function sendWhatsAppAlert(id, productName, stock) {
    const message = encodeURIComponent(
        `⚠️ تنبيه: نقص في المخزون!\n\n` +
        `المنتج: ${productName}\n` +
        `المتبقي: ${stock} قطعة فقط\n` +
        `يرجى إعادة تزويد المخزون في أقرب وقت.`
    );
    const whatsappUrl = `https://wa.me/218915727716?text=${message}`;
    window.open(whatsappUrl, '_blank');
}

// ==================== إعدادات الصيانة ====================
async function loadSettings() {
    try {
        const response = await fetch('/api/admin/settings');
        const settings = await response.json();

        const toggle = document.getElementById('maintenanceToggle');
        const statusSpan = document.getElementById('maintenanceStatus');
        const msgGroup = document.getElementById('maintenanceMsgGroup');
        const msgTextarea = document.getElementById('maintenanceMessage');

        if (toggle) {
            toggle.checked = settings.maintenance === true;
            if (statusSpan) {
                statusSpan.textContent = settings.maintenance ? '🟡 مفعل' : '🟢 غير مفعل';
                statusSpan.style.color = settings.maintenance ? 'var(--secondary)' : 'var(--success)';
            }
            if (msgGroup) {
                msgGroup.style.display = settings.maintenance ? 'block' : 'none';
            }
        }

        if (msgTextarea) {
            msgTextarea.value = settings.maintenanceMessage || '';
        }

    } catch (error) {
        console.error('خطأ في تحميل الإعدادات:', error);
    }
}

const maintenanceToggle = document.getElementById('maintenanceToggle');
if (maintenanceToggle) {
    maintenanceToggle.addEventListener('change', async(e) => {
        const maintenance = e.target.checked;
        const msgGroup = document.getElementById('maintenanceMsgGroup');
        const statusSpan = document.getElementById('maintenanceStatus');

        if (msgGroup) {
            msgGroup.style.display = maintenance ? 'block' : 'none';
        }
        if (statusSpan) {
            statusSpan.textContent = maintenance ? '🟡 مفعل' : '🟢 غير مفعل';
            statusSpan.style.color = maintenance ? 'var(--secondary)' : 'var(--success)';
        }

        await saveSettings();
    });
}

const saveSettingsBtn = document.getElementById('saveSettingsBtn');
if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener('click', saveSettings);
}

async function saveSettings() {
    const maintenanceToggle = document.getElementById('maintenanceToggle');
    const maintenanceMessageInput = document.getElementById('maintenanceMessage');

    const maintenance = maintenanceToggle ? maintenanceToggle.checked : false;
    const maintenanceMessage = maintenanceMessageInput ? maintenanceMessageInput.value : '';

    try {
        const response = await fetch('/api/admin/settings', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ maintenance, maintenanceMessage })
        });

        const result = await response.json();

        if (result.success) {
            showToast('✅ تم حفظ الإعدادات');
        } else {
            showToast('❌ خطأ في حفظ الإعدادات');
        }
    } catch (error) {
        showToast('❌ خطأ في حفظ الإعدادات');
    }
}

// ==================== دوال مساعدة ====================
function showToast(message) {
    const existingToast = document.querySelector('.toast');
    if (existingToast) {
        existingToast.remove();
    }

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        if (toast && toast.remove) {
            toast.remove();
        }
    }, 3000);
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ==================== التهيئة ====================
document.addEventListener('DOMContentLoaded', async() => {
    await checkAuth();

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    setupTabs();

    // تحميل التبويب النشط
    await loadOrders();
});

// جعل الدوال عامة للوصول إليها من HTML
window.updateOrderStatus = updateOrderStatus;
window.viewOrderDetails = viewOrderDetails;
window.editProduct = editProduct;
window.deleteProduct = deleteProduct;
window.openProductModal = openProductModal;
window.closeProductModal = closeProductModal;
window.deleteCoupon = deleteCoupon;
window.openCouponModal = openCouponModal;
window.closeCouponModal = closeCouponModal;
window.resolveAlert = resolveAlert;
window.sendWhatsAppAlert = sendWhatsAppAlert;