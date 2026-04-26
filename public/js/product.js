// Absi stor - صفحة تفاصيل المنتج

let currentProduct = null;
let cart = JSON.parse(localStorage.getItem('cart')) || [];

document.addEventListener('DOMContentLoaded', () => {
    loadProduct();
    updateCartUI();
    setupEventListeners();
});

async function loadProduct() {
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('id');

    if (!productId) {
        window.location.href = '/shop.html';
        return;
    }

    try {
        const response = await fetch(`/api/products/${productId}`);
        if (!response.ok) throw new Error('منتج غير موجود');

        currentProduct = await response.json();
        displayProduct();
    } catch (error) {
        console.error('خطأ في تحميل المنتج:', error);
        const productDetail = document.getElementById('productDetail');
        if (productDetail) {
            productDetail.innerHTML = `
                <div style="text-align: center; grid-column: 1/-1; color: red;">
                    ❌ خطأ في تحميل المنتج<br>
                    <a href="/shop.html">العودة للمتجر</a>
                </div>
            `;
        }
    }
}

function displayProduct() {
    if (!currentProduct) return;

    const productDetail = document.getElementById('productDetail');
    if (!productDetail) return;

    productDetail.innerHTML = `
        <img src="${currentProduct.image}" alt="${currentProduct.name}" class="product-detail-image"
             onerror="this.src='https://via.placeholder.com/500x500?text=No+Image'">
        <div>
            <h1 class="product-detail-title">${escapeHtml(currentProduct.name)}</h1>
            <div class="product-detail-price">${parseFloat(currentProduct.price).toFixed(2)} د.ل</div>
            <div class="product-stock ${currentProduct.stock <= 5 ? 'stock-low' : ''}" style="margin-bottom: 15px;">
                📦 المخزون: ${currentProduct.stock} قطعة
                ${currentProduct.stock <= 5 ? '⚠️ متبقي كمية محدودة!' : ''}
            </div>
            <div class="product-detail-description">
                <strong>📝 الوصف:</strong><br>
                ${escapeHtml(currentProduct.description || 'لا يوجد وصف لهذا المنتج')}
            </div>
            <div style="margin-top: 20px;">
                <strong>📂 الفئة:</strong> ${escapeHtml(currentProduct.category || 'عام')}
            </div>
            <button class="add-to-cart" id="addToCartBtn" style="margin-top: 30px; padding: 15px; font-size: 18px;"
                    ${currentProduct.stock === 0 ? 'disabled' : ''}>
                ${currentProduct.stock === 0 ? '😔 نفد من المخزون' : '➕ أضف إلى السلة'}
            </button>
        </div>
    `;

    const addToCartBtn = document.getElementById('addToCartBtn');
    if (addToCartBtn) {
        addToCartBtn.addEventListener('click', addToCart);
    }
}

function addToCart() {
    if (!currentProduct || currentProduct.stock === 0) {
        showToast('⚠️ هذا المنتج غير متوفر حالياً');
        return;
    }

    const existingItem = cart.find(item => item.id === currentProduct.id);

    if (existingItem) {
        if (existingItem.quantity >= currentProduct.stock) {
            showToast(`⚠️ لا يوجد مخزون كافٍ من ${currentProduct.name}`);
            return;
        }
        existingItem.quantity++;
    } else {
        cart.push({
            id: currentProduct.id,
            name: currentProduct.name,
            price: currentProduct.price,
            image: currentProduct.image,
            quantity: 1,
            maxStock: currentProduct.stock
        });
    }

    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartUI();
    showToast(`✅ تم إضافة ${currentProduct.name} إلى السلة`);
}

function updateCartUI() {
    const cartCountSpan = document.getElementById('cartCount');
    const cartItemsDiv = document.getElementById('cartItems');
    const cartTotalSpan = document.getElementById('cartTotal');

    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    if (cartCountSpan) {
        cartCountSpan.textContent = totalItems;
    }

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
                        <button onclick="window.updateQuantity(${item.id}, -1)">-</button>
                        <span>${item.quantity}</span>
                        <button onclick="window.updateQuantity(${item.id}, 1)">+</button>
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

function updateQuantity(productId, change) {
    const item = cart.find(item => item.id === productId);
    if (item) {
        const newQuantity = item.quantity + change;
        if (newQuantity < 1) {
            cart = cart.filter(i => i.id !== productId);
            showToast('🗑️ تم إزالة المنتج من السلة');
        } else if (currentProduct && newQuantity <= currentProduct.stock) {
            item.quantity = newQuantity;
        } else {
            const maxStock = currentProduct ? currentProduct.stock : 0;
            showToast(`⚠️ الكمية المتوفرة: ${maxStock}`);
            return;
        }
        localStorage.setItem('cart', JSON.stringify(cart));
        updateCartUI();
    }
}

function setupEventListeners() {
    const cartIcon = document.getElementById('cartIcon');
    const cartDrawer = document.getElementById('cartDrawer');
    const cartOverlay = document.getElementById('cartOverlay');
    const closeCart = document.getElementById('closeCart');
    const checkoutBtn = document.getElementById('checkoutBtn');

    if (cartIcon && cartDrawer && cartOverlay) {
        cartIcon.addEventListener('click', () => {
            cartDrawer.classList.add('open');
            cartOverlay.classList.add('open');
        });
    }

    if (closeCart && cartDrawer && cartOverlay) {
        closeCart.addEventListener('click', () => {
            cartDrawer.classList.remove('open');
            cartOverlay.classList.remove('open');
        });
    }

    if (cartOverlay && cartDrawer) {
        cartOverlay.addEventListener('click', () => {
            cartDrawer.classList.remove('open');
            cartOverlay.classList.remove('open');
        });
    }

    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', () => {
            if (cart.length === 0) {
                showToast('🛒 السلة فارغة، أضف منتجات أولاً');
                return;
            }
            window.location.href = '/shop.html';
        });
    }
}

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

// جعل الدوال عامة للوصول إليها من HTML
window.updateQuantity = updateQuantity;
window.addToCart = addToCart;