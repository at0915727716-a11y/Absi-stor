// Absi stor - منطق المتجر والسلة

let products = [];
let cart = JSON.parse(localStorage.getItem('cart')) || [];

// ==================== تهيئة الصفحة ====================
document.addEventListener('DOMContentLoaded', () => {
    loadProducts();
    updateCartUI();
    setupEventListeners();
    setupSearchAndFilters();
});

// ==================== تحميل المنتجات ====================
async function loadProducts() {
    try {
        const response = await fetch('/api/products');
        products = await response.json();
        populateCategories();
        displayProducts(products);
    } catch (error) {
        console.error('خطأ في تحميل المنتجات:', error);
        const grid = document.getElementById('productsGrid');
        if (grid) {
            grid.innerHTML = '<div style="text-align: center; grid-column: 1/-1; color: red;">حدث خطأ في تحميل المنتجات</div>';
        }
    }
}

function populateCategories() {
    const categories = ['عام', ...new Set(products.map(p => p.category).filter(c => c && c !== 'عام'))];
    const filterSelect = document.getElementById('categoryFilter');
    if (!filterSelect) return;

    // مسح الخيارات الموجودة
    filterSelect.innerHTML = '<option value="">جميع الفئات</option>';

    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        filterSelect.appendChild(option);
    });
}

function displayProducts(productsToShow) {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;

    if (productsToShow.length === 0) {
        grid.innerHTML = '<div style="text-align: center; grid-column: 1/-1;">لا توجد منتجات</div>';
        return;
    }

    grid.innerHTML = productsToShow.map(product => `
        <div class="product-card" onclick="goToProduct(${product.id})">
            <img src="${product.image}" alt="${product.name}" class="product-image" 
                 onerror="this.src='https://via.placeholder.com/300x300?text=No+Image'">
            <div class="product-info">
                <h3 class="product-title">${escapeHtml(product.name)}</h3>
                <div class="product-price">${parseFloat(product.price).toFixed(2)} د.ل</div>
                <div class="product-stock ${product.stock <= 5 ? 'stock-low' : ''}">
                    المخزون: ${product.stock} قطعة
                </div>
                <button class="add-to-cart" onclick="event.stopPropagation(); addToCart(${product.id})" 
                        ${product.stock === 0 ? 'disabled' : ''}>
                    ${product.stock === 0 ? '😔 نفد من المخزون' : '➕ أضف للسلة'}
                </button>
            </div>
        </div>
    `).join('');
}

// ==================== البحث والفلاتر ====================
function setupSearchAndFilters() {
    const searchInput = document.getElementById('searchInput');
    const categoryFilter = document.getElementById('categoryFilter');

    if (searchInput) {
        searchInput.addEventListener('input', filterProducts);
    }

    if (categoryFilter) {
        categoryFilter.addEventListener('change', filterProducts);
    }
}

function filterProducts() {
    const searchInput = document.getElementById('searchInput');
    const categoryFilter = document.getElementById('categoryFilter');

    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    const category = categoryFilter ? categoryFilter.value : '';

    const filtered = products.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(searchTerm);
        const matchesCategory = !category || category === '' || product.category === category;
        return matchesSearch && matchesCategory;
    });

    displayProducts(filtered);
}

// ==================== السلة ====================
function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product || product.stock === 0) {
        showToast('⚠️ هذا المنتج غير متوفر حالياً');
        return;
    }

    const existingItem = cart.find(item => item.id === productId);

    if (existingItem) {
        if (existingItem.quantity >= product.stock) {
            showToast(`⚠️ لا يوجد مخزون كافٍ من ${product.name}`);
            return;
        }
        existingItem.quantity++;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            image: product.image,
            quantity: 1,
            maxStock: product.stock
        });
    }

    saveCart();
    updateCartUI();
    showToast(`✅ تم إضافة ${product.name} إلى السلة`);
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    updateCartUI();
    showToast('🗑️ تم إزالة المنتج من السلة');
}

function updateQuantity(productId, change) {
    const item = cart.find(item => item.id === productId);
    if (item) {
        const newQuantity = item.quantity + change;
        const product = products.find(p => p.id === productId);

        if (newQuantity < 1) {
            removeFromCart(productId);
        } else if (product && newQuantity <= product.stock) {
            item.quantity = newQuantity;
            saveCart();
            updateCartUI();
        } else {
            showToast(`⚠️ الكمية المتوفرة: ${product?.stock || 0}`);
        }
    }
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartCount();
}

function updateCartCount() {
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const cartCountSpan = document.getElementById('cartCount');
    if (cartCountSpan) {
        cartCountSpan.textContent = totalItems;
    }
}

function updateCartUI() {
    updateCartCount();

    const cartItemsDiv = document.getElementById('cartItems');
    const cartTotalSpan = document.getElementById('cartTotal');

    if (!cartItemsDiv) return;

    if (cart.length === 0) {
        cartItemsDiv.innerHTML = '<p style="text-align: center; color: gray;">🛒 سلة فارغة</p>';
        if (cartTotalSpan) {
            cartTotalSpan.textContent = '0';
        }
        return;
    }

    let total = 0;
    cartItemsDiv.innerHTML = cart.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        return `
            <div class="cart-item">
                <img src="${item.image}" alt="${item.name}" class="cart-item-image" 
                     onerror="this.src='https://via.placeholder.com/60x60?text=No+Image'">
                <div class="cart-item-details">
                    <div class="cart-item-title">${escapeHtml(item.name)}</div>
                    <div class="cart-item-price">${parseFloat(item.price).toFixed(2)} د.ل</div>
                    <div class="cart-item-quantity">
                        <button onclick="updateQuantity(${item.id}, -1)">-</button>
                        <span>${item.quantity}</span>
                        <button onclick="updateQuantity(${item.id}, 1)">+</button>
                    </div>
                </div>
                <div style="font-weight: bold;">${itemTotal.toFixed(2)} د.ل</div>
            </div>
        `;
    }).join('');

    if (cartTotalSpan) {
        cartTotalSpan.textContent = total.toFixed(2);
    }
}

// ==================== مودال الشراء ====================
function showCheckoutModal() {
    if (cart.length === 0) {
        showToast('🛒 السلة فارغة، أضف منتجات أولاً');
        return;
    }

    const modal = document.getElementById('checkoutModal');
    if (modal) {
        modal.classList.add('open');
    }
}

function closeCheckoutModal() {
    const modal = document.getElementById('checkoutModal');
    if (modal) {
        modal.classList.remove('open');
    }
}

async function submitOrder(event) {
    event.preventDefault();

    const customerName = document.getElementById('customerName');
    const customerPhone = document.getElementById('customerPhone');
    const customerAddress = document.getElementById('customerAddress');

    const nameValue = customerName ? customerName.value.trim() : '';
    const phoneValue = customerPhone ? customerPhone.value.trim() : '';
    const addressValue = customerAddress ? customerAddress.value.trim() : '';

    // التحقق من صحة المدخلات
    if (!nameValue || !phoneValue || !addressValue) {
        showToast('⚠️ يرجى تعبئة جميع الحقول');
        return;
    }

    const phoneRegex = /^[0-9]{9,15}$/;
    if (!phoneRegex.test(phoneValue.replace(/[^0-9]/g, ''))) {
        showToast('⚠️ رقم الهاتف غير صالح (يجب أن يكون 9-15 رقم)');
        return;
    }

    // حساب الإجمالي
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    // إعداد الطلب
    const orderItems = cart.map(item => ({
        id: item.id,
        name: item.name,
        price: item.price,
        quantity: item.quantity
    }));

    // إظهار مؤشر التحميل
    const submitBtn = document.querySelector('.submit-order');
    let originalText = '';
    if (submitBtn) {
        originalText = submitBtn.textContent;
        submitBtn.textContent = '⏳ جاري المعالجة...';
        submitBtn.disabled = true;
    }

    try {
        const response = await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                customerName: nameValue,
                customerPhone: phoneValue,
                customerAddress: addressValue,
                items: orderItems,
                total: total.toFixed(2)
            })
        });

        const result = await response.json();

        if (result.success) {
            // تفريغ السلة
            cart = [];
            saveCart();
            updateCartUI();

            // إغلاق المودال
            closeCheckoutModal();

            // التوجيه لصفحة النجاح
            window.location.href = `/success.html?orderId=${result.orderId}`;
        } else {
            showToast(`❌ خطأ: ${result.error}`);
        }
    } catch (error) {
        console.error('خطأ في إرسال الطلب:', error);
        showToast('❌ حدث خطأ في إرسال الطلب');
    } finally {
        if (submitBtn) {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    }
}

// ==================== أحداث السلة والمودال ====================
function setupEventListeners() {
    const cartIcon = document.getElementById('cartIcon');
    const cartDrawer = document.getElementById('cartDrawer');
    const cartOverlay = document.getElementById('cartOverlay');
    const closeCart = document.getElementById('closeCart');
    const checkoutBtn = document.getElementById('checkoutBtn');
    const checkoutForm = document.getElementById('checkoutForm');
    const modalClose = document.querySelector('#checkoutModal .close-cart');
    const modalOverlay = document.getElementById('checkoutModal');

    if (cartIcon) {
        cartIcon.addEventListener('click', () => {
            if (cartDrawer) cartDrawer.classList.add('open');
            if (cartOverlay) cartOverlay.classList.add('open');
        });
    }

    if (closeCart) {
        closeCart.addEventListener('click', () => {
            if (cartDrawer) cartDrawer.classList.remove('open');
            if (cartOverlay) cartOverlay.classList.remove('open');
        });
    }

    if (cartOverlay) {
        cartOverlay.addEventListener('click', () => {
            if (cartDrawer) cartDrawer.classList.remove('open');
            if (cartOverlay) cartOverlay.classList.remove('open');
        });
    }

    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', showCheckoutModal);
    }

    if (checkoutForm) {
        checkoutForm.addEventListener('submit', submitOrder);
    }

    // إغلاق مودال الشراء عند الضغط على خلفية المودال
    if (modalOverlay) {
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) {
                closeCheckoutModal();
            }
        });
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

function goToProduct(productId) {
    window.location.href = `/product.html?id=${productId}`;
}

// جعل الدوال عامة للوصول إليها من HTML
window.addToCart = addToCart;
window.updateQuantity = updateQuantity;
window.removeFromCart = removeFromCart;
window.goToProduct = goToProduct;
window.showCheckoutModal = showCheckoutModal;
window.closeCheckoutModal = closeCheckoutModal;