// Absi stor - صفحة نجاح الطلب

let orderData = null;

document.addEventListener('DOMContentLoaded', async() => {
    const urlParams = new URLSearchParams(window.location.search);
    const orderId = urlParams.get('orderId');

    if (!orderId) {
        window.location.href = '/shop.html';
        return;
    }

    await loadOrder(orderId);
});

async function loadOrder(orderId) {
    try {
        const response = await fetch(`/api/orders/${orderId}`);

        if (!response.ok) {
            throw new Error('الطلب غير موجود');
        }

        orderData = await response.json();
        displayOrder();

        // تخزين رابط واتساب مؤقتاً للاستخدام لاحقاً
        await generateWhatsAppLink();

    } catch (error) {
        console.error('خطأ في تحميل الطلب:', error);
        document.getElementById('successContainer').innerHTML = `
            <div style="text-align: center; padding: 50px;">
                <h1 style="color: red;">❌ خطأ</h1>
                <p>الطلب غير موجود أو حدث خطأ في تحميل البيانات</p>
                <a href="/shop.html" class="btn btn-primary">العودة للمتجر</a>
            </div>
        `;
    }
}

function displayOrder() {
    if (!orderData) return;

    // عرض رقم الطلب والتاريخ
    document.getElementById('orderId').textContent = orderData.id;
    const date = new Date(orderData.createdAt);
    document.getElementById('orderDate').textContent = date.toLocaleString('ar-LY');

    // عرض معلومات العميل
    const customerInfo = document.getElementById('customerInfo');
    customerInfo.innerHTML = `
        <div style="background: #f3f4f6; padding: 15px; border-radius: 8px;">
            <h3>👤 معلومات العميل</h3>
            <p><strong>الاسم:</strong> ${escapeHtml(orderData.customerName)}</p>
            <p><strong>الهاتف:</strong> ${escapeHtml(orderData.customerPhone)}</p>
            <p><strong>العنوان:</strong> ${escapeHtml(orderData.customerAddress)}</p>
        </div>
    `;

    // عرض المنتجات
    const invoiceItems = document.getElementById('invoiceItems');
    let total = 0;

    invoiceItems.innerHTML = orderData.items.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        return `
            <tr>
                <td>${escapeHtml(item.name)}</td>
                <td>${item.quantity}</td>
                <td>${item.price.toFixed(2)} د.ل</td>
                <td>${itemTotal.toFixed(2)} د.ل</td>
            </tr>
        `;
    }).join('');

    document.getElementById('totalAmount').textContent = total.toFixed(2);
}

async function generateWhatsAppLink() {
    if (!orderData) return;

    const message = encodeURIComponent(
            `🛍️ طلب جديد من متجر Absi stor\n\n` +
            `📋 رقم الطلب: ${orderData.id}\n` +
            `👤 العميل: ${orderData.customerName}\n` +
            `📞 الهاتف: ${orderData.customerPhone}\n` +
            `📍 العنوان: ${orderData.customerAddress}\n` +
            `📦 المنتجات:\n${orderData.items.map(i => `- ${i.name} x${i.quantity} = ${(i.price * i.quantity).toFixed(2)} د.ل`).join('\n')}\n` +
        `💰 الإجمالي: ${orderData.total} د.ل\n\n` +
        `يرجى التواصل مع العميل لتأكيد الطلب.`
    );
    
    const whatsappUrl = `https://wa.me/218915727716?text=${message}`;
    
    const whatsappBtn = document.getElementById('whatsappBtn');
    if (whatsappBtn) {
        whatsappBtn.onclick = () => {
            window.open(whatsappUrl, '_blank');
        };
    }
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}