// ========== متجر Absi stor - السيرفر الاحترافي الكامل (النسخة النهائية المصححة) ==========
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');

const app = express();
const PORT = process.env.PORT || 3000;

// ========== إعداد مجلدات الملفات ==========
const dataPath = path.join(__dirname, 'data');
const uploadsPath = path.join(__dirname, 'public', 'uploads');
const backupsPath = path.join(__dirname, 'backups');
const logsPath = path.join(__dirname, 'logs');

// إنشاء المجلدات إذا لم تكن موجودة
const ensureDirs = () => {
    const dirs = [dataPath, uploadsPath, backupsPath, logsPath];
    for (const dir of dirs) {
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }
};
ensureDirs();

// ========== إعداد رفع الصور ==========
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsPath),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, `product-${Date.now()}-${Math.random().toString(36).substring(7)}${ext}`);
    }
});
const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
        cb(null, allowed.includes(file.mimetype));
    }
});

// ========== الذاكرة المؤقتة للملفات ==========
let productsCache = [];
let ordersCache = [];
let couponsCache = [];
let alertsCache = [];
let settingsCache = { maintenance: false, maintenanceMessage: 'المتجر في صيانة' };

// ========== دوال مساعدة لقراءة وكتابة JSON ==========
const readJSON = (file) => {
    try {
        const filePath = path.join(dataPath, file);
        if (!fs.existsSync(filePath)) {
            return [];
        }
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`خطأ في قراءة ${file}:`, error);
        return [];
    }
};

const writeJSON = (file, data) => {
    try {
        const filePath = path.join(dataPath, file);
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (error) {
        console.error(`خطأ في كتابة ${file}:`, error);
        return false;
    }
};

// تحميل البيانات إلى الذاكرة المؤقتة
const loadCaches = () => {
    productsCache = readJSON('products.json');
    ordersCache = readJSON('orders.json');
    couponsCache = readJSON('coupons.json');
    alertsCache = readJSON('alerts.json');
    const settings = readJSON('settings.json');
    if (settings && typeof settings === 'object') {
        settingsCache = {...settingsCache, ...settings };
    }
};
loadCaches();

// ========== إنشاء الملفات الأولية (قبل تشغيل السيرفر) ==========
const initDataFiles = () => {
    const files = ['products.json', 'orders.json', 'coupons.json', 'alerts.json'];
    for (const file of files) {
        const filePath = path.join(dataPath, file);
        if (!fs.existsSync(filePath)) {
            writeJSON(file, []);
        }
    }

    const settingsPath = path.join(dataPath, 'settings.json');
    if (!fs.existsSync(settingsPath)) {
        writeJSON('settings.json', { maintenance: false, maintenanceMessage: 'المتجر في صيانة' });
    }

    const adminPath = path.join(dataPath, 'admin.json');
    if (!fs.existsSync(adminPath)) {
        const hash = bcrypt.hashSync('admin123', 10);
        writeJSON('admin.json', { username: 'admin', passwordHash: hash });
    } else {
        const adminData = readJSON('admin.json');
        if (!adminData || !adminData.username || !adminData.passwordHash) {
            const hash = bcrypt.hashSync('admin123', 10);
            writeJSON('admin.json', { username: 'admin', passwordHash: hash });
        }
    }
};
initDataFiles();
loadCaches();

// ========== ميدلوير الأمان ==========
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));
app.use(compression({ level: 6, threshold: 1024 }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d' }));

// تسجيل الطلبات
if (!fs.existsSync(logsPath)) {
    fs.mkdirSync(logsPath, { recursive: true });
}
const accessLogStream = fs.createWriteStream(path.join(logsPath, 'access.log'), { flags: 'a' });
app.use(morgan('combined', { stream: accessLogStream }));

// تحديد معدل الطلبات
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: { error: 'لقد تجاوزت الحد المسموح من الطلبات، حاول لاحقاً' },
    standardHeaders: true,
    legacyHeaders: false
});
app.use('/api/', limiter);

// حماية خاصة لتسجيل الدخول
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { error: 'محاولات دخول كثيرة، حاول بعد 15 دقيقة' }
});
app.use('/api/admin/login', loginLimiter);

// إعداد الجلسات
app.use(session({
    secret: process.env.SESSION_SECRET || 'absi-secret-key-2025',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, secure: false, sameSite: 'lax', maxAge: 3600000 }
}));

// التحقق من وضع الصيانة
const maintenanceCheck = (req, res, next) => {
    if (settingsCache.maintenance && !req.session.isAdmin && !req.path.includes('/login') && !req.path.includes('/admin')) {
        return res.status(503).json({ error: settingsCache.maintenanceMessage });
    }
    next();
};
app.use(maintenanceCheck);

// التحقق من صلاحيات المدير
const isAdmin = (req, res, next) => {
    if (req.session.isAdmin) {
        return next();
    }
    res.status(401).json({ error: 'غير مسموح، يرجى تسجيل الدخول أولاً' });
};

// ========== المسارات العامة ==========

// جلب جميع المنتجات
app.get('/api/products', (req, res) => {
    let products = [...productsCache];
    const { search, category, minPrice, maxPrice } = req.query;

    if (search) {
        products = products.filter(p => p.name && p.name.toLowerCase().includes(search.toLowerCase()));
    }
    if (category) {
        products = products.filter(p => p.category === category);
    }
    if (minPrice) {
        products = products.filter(p => p.price >= parseFloat(minPrice));
    }
    if (maxPrice) {
        products = products.filter(p => p.price <= parseFloat(maxPrice));
    }

    res.json({ success: true, data: products });
});

// جلب منتج محدد
app.get('/api/products/:id', (req, res) => {
    const product = productsCache.find(p => p.id === req.params.id);
    if (product) {
        res.json({ success: true, data: product });
    } else {
        res.status(404).json({ error: 'المنتج غير موجود' });
    }
});

// التحقق من صلاحية الكوبون
app.post('/api/validate-coupon', (req, res) => {
    const { couponCode, cartTotal } = req.body;
    const coupon = couponsCache.find(c =>
        c.code === couponCode &&
        new Date(c.expiryDate) > new Date() &&
        c.usedCount < c.usageLimit &&
        cartTotal >= (c.minCartAmount || 0)
    );

    if (!coupon) {
        return res.json({ valid: false });
    }

    let discount = coupon.type === 'percentage' ? (cartTotal * coupon.value / 100) : coupon.value;
    discount = Math.min(discount, cartTotal);

    res.json({ valid: true, discount, newTotal: cartTotal - discount });
});

// ========== إنشاء طلب جديد (الجزء المصحح) ==========
app.post('/api/orders', (req, res) => {
    const { customerName, customerPhone, customerAddress, cartItems, couponCode } = req.body;

    // التحقق من صحة البيانات
    if (!customerName || !customerPhone || !customerAddress || !cartItems || cartItems.length === 0) {
        return res.status(400).json({ error: 'جميع الحقول مطلوبة' });
    }

    let total = 0;
    const itemsToUpdate = [];

    // حساب المجموع والتحقق من المخزون
    for (let i = 0; i < cartItems.length; i++) {
        const item = cartItems[i];
        const product = productsCache.find(p => p.id === item.productId);
        if (!product) {
            return res.status(400).json({ error: 'المنتج غير موجود' });
        }
        if (product.stock < item.quantity) {
            return res.status(400).json({ error: `المنتج ${product.name} غير متوفر` });
        }
        total = total + (product.price * item.quantity);
        itemsToUpdate.push({ product: product, quantity: item.quantity });
    }

    // تطبيق الخصم
    let discount = 0;
    if (couponCode) {
        const coupon = couponsCache.find(c =>
            c.code === couponCode &&
            new Date(c.expiryDate) > new Date() &&
            c.usedCount < c.usageLimit &&
            total >= (c.minCartAmount || 0)
        );
        if (coupon) {
            discount = coupon.type === 'percentage' ? (total * coupon.value / 100) : coupon.value;
            discount = Math.min(discount, total);
            coupon.usedCount = coupon.usedCount + 1;
            writeJSON('coupons.json', couponsCache);
        }
    }

    const finalTotal = total - discount;
    const orderId = 'ORD-' + Date.now() + '-' + Math.random().toString(36).substring(2, 8);

    // تحديث المخزون وتسجيل التنبيهات
    for (let i = 0; i < itemsToUpdate.length; i++) {
        const item = itemsToUpdate[i];
        item.product.stock = item.product.stock - item.quantity;

        if (item.product.stock <= 5) {
            const existingAlert = alertsCache.find(a => a.productId === item.product.id);
            if (!existingAlert || (Date.now() - new Date(existingAlert.date).getTime() > 86400000)) {
                alertsCache.push({
                    productId: item.product.id,
                    productName: item.product.name,
                    remainingStock: item.product.stock,
                    date: new Date().toISOString()
                });
            }
        }
    }

    writeJSON('products.json', productsCache);
    writeJSON('alerts.json', alertsCache);

    // حفظ الطلب (الجزء المصحح)
    const orderItems = [];
    for (let i = 0; i < cartItems.length; i++) {
        const item = cartItems[i];
        const product = productsCache.find(p => p.id === item.productId);
        orderItems.push({
            productId: item.productId,
            name: product ? product.name : 'غير معروف',
            quantity: item.quantity,
            price: product ? product.price : 0
        });
    }

    const newOrder = {
        orderId: orderId,
        customerName: customerName,
        customerPhone: customerPhone,
        customerAddress: customerAddress,
        items: orderItems,
        total: finalTotal,
        status: 'قيد المراجعة',
        date: new Date().toISOString()
    };

    ordersCache.push(newOrder);
    writeJSON('orders.json', ordersCache);

    // رابط واتساب
    let whatsappText = '🛍️ طلب جديد في Absi stor\n\n';
    whatsappText = whatsappText + '👤 الاسم: ' + customerName + '\n';
    whatsappText = whatsappText + '📞 رقم الجوال: ' + customerPhone + '\n';
    whatsappText = whatsappText + '🏠 العنوان: ' + customerAddress + '\n';
    whatsappText = whatsappText + '🆔 رقم الطلب: ' + orderId + '\n';
    whatsappText = whatsappText + '💰 الإجمالي: ' + finalTotal + ' ريال\n\n';
    whatsappText = whatsappText + '📦 المنتجات:\n';

    for (let i = 0; i < cartItems.length; i++) {
        const item = cartItems[i];
        const product = productsCache.find(p => p.id === item.productId);
        if (product) {
            whatsappText = whatsappText + '- ' + product.name + ' (' + item.quantity + ' × ' + product.price + ') = ' + (product.price * item.quantity) + '\n';
        }
    }

    const whatsappLink = 'https://wa.me/218915727716?text=' + encodeURIComponent(whatsappText);

    res.json({
        success: true,
        orderId: orderId,
        whatsappLink: whatsappLink,
        message: 'تم استلام طلبك بنجاح'
    });
});

// ========== المسارات الإدارية ==========

// تسجيل الدخول
app.post('/api/admin/login', (req, res) => {
    const { username, password } = req.body;
    const adminData = readJSON('admin.json');

    if (!adminData || !adminData.username) {
        const defaultHash = bcrypt.hashSync('admin123', 10);
        writeJSON('admin.json', { username: 'admin', passwordHash: defaultHash });

        if (username === 'admin' && password === 'admin123') {
            req.session.isAdmin = true;
            return res.json({ success: true });
        }
        return res.status(401).json({ error: 'بيانات غير صحيحة' });
    }

    if (adminData.username === username && bcrypt.compareSync(password, adminData.passwordHash)) {
        req.session.isAdmin = true;
        res.json({ success: true });
    } else {
        res.status(401).json({ error: 'بيانات غير صحيحة' });
    }
});

// تسجيل الخروج
app.post('/api/admin/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// جلب جميع الطلبات
app.get('/api/admin/orders', isAdmin, (req, res) => {
    res.json({ success: true, data: ordersCache });
});

// تحديث حالة الطلب
app.put('/api/admin/orders/:id/status', isAdmin, (req, res) => {
    const order = ordersCache.find(o => o.orderId === req.params.id);
    if (order) {
        order.status = req.body.status;
        writeJSON('orders.json', ordersCache);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'الطلب غير موجود' });
    }
});

// جلب التنبيهات
app.get('/api/admin/alerts', isAdmin, (req, res) => {
    res.json({ success: true, data: alertsCache });
});

// حذف تنبيه
app.delete('/api/admin/alerts/:productId', isAdmin, (req, res) => {
    alertsCache = alertsCache.filter(a => a.productId !== req.params.productId);
    writeJSON('alerts.json', alertsCache);
    res.json({ success: true });
});

// تصدير الطلبات إلى CSV
app.get('/api/admin/export-orders', isAdmin, (req, res) => {
    let csv = 'رقم الطلب,الاسم,رقم الجوال,العنوان,الإجمالي,الحالة,التاريخ,المنتجات\n';
    for (let i = 0; i < ordersCache.length; i++) {
        const order = ordersCache[i];
        let products = '';
        for (let j = 0; j < order.items.length; j++) {
            products = products + order.items[j].name + ' x' + order.items[j].quantity;
            if (j < order.items.length - 1) products = products + '; ';
        }
        csv = csv + '"' + order.orderId + '","' + order.customerName + '","' + order.customerPhone + '","' + order.customerAddress + '",' + order.total + ',"' + order.status + '","' + order.date + '","' + products + '"\n';
    }
    res.header('Content-Type', 'text/csv');
    res.attachment('orders.csv');
    res.send(csv);
});

// جلب الإعدادات
app.get('/api/admin/settings', isAdmin, (req, res) => {
    res.json({ success: true, data: settingsCache });
});

// تحديث الإعدادات
app.put('/api/admin/settings', isAdmin, (req, res) => {
    settingsCache = {...settingsCache, ...req.body };
    writeJSON('settings.json', settingsCache);
    res.json({ success: true });
});

// ========== إدارة المنتجات ==========

// إضافة منتج جديد
app.post('/api/admin/products', isAdmin, upload.single('productImage'), (req, res) => {
    const { name, price, stock, description, category, discountPercent } = req.body;

    if (!name || !price || !stock) {
        return res.status(400).json({ error: 'الاسم والسعر والمخزون حقول مطلوبة' });
    }

    const imageUrl = req.file ? '/uploads/' + req.file.filename : null;
    const newProduct = {
        id: uuidv4(),
        name: name,
        price: parseFloat(price),
        stock: parseInt(stock),
        description: description || '',
        category: category || 'عام',
        discountPercent: parseFloat(discountPercent) || 0,
        imageUrl: imageUrl,
        createdAt: new Date().toISOString()
    };

    productsCache.push(newProduct);
    writeJSON('products.json', productsCache);
    res.json({ success: true, data: newProduct });
});

// تعديل منتج
app.put('/api/admin/products/:id', isAdmin, upload.single('productImage'), (req, res) => {
    const index = productsCache.findIndex(p => p.id === req.params.id);
    if (index === -1) {
        return res.status(404).json({ error: 'المنتج غير موجود' });
    }

    const updated = {...productsCache[index] };
    const { name, price, stock, description, category, discountPercent } = req.body;

    if (name) updated.name = name;
    if (price) updated.price = parseFloat(price);
    if (stock) updated.stock = parseInt(stock);
    if (description) updated.description = description;
    if (category) updated.category = category;
    if (discountPercent) updated.discountPercent = parseFloat(discountPercent);

    if (req.file) {
        if (productsCache[index].imageUrl) {
            const oldPath = path.join(uploadsPath, path.basename(productsCache[index].imageUrl));
            if (fs.existsSync(oldPath)) {
                fs.unlinkSync(oldPath);
            }
        }
        updated.imageUrl = '/uploads/' + req.file.filename;
    }

    productsCache[index] = updated;
    writeJSON('products.json', productsCache);
    res.json({ success: true, data: updated });
});

// حذف منتج
app.delete('/api/admin/products/:id', isAdmin, (req, res) => {
    const index = productsCache.findIndex(p => p.id === req.params.id);
    if (index === -1) {
        return res.status(404).json({ error: 'المنتج غير موجود' });
    }

    if (productsCache[index].imageUrl) {
        const imagePath = path.join(uploadsPath, path.basename(productsCache[index].imageUrl));
        if (fs.existsSync(imagePath)) {
            fs.unlinkSync(imagePath);
        }
    }

    productsCache.splice(index, 1);
    writeJSON('products.json', productsCache);
    res.json({ success: true });
});

// ========== إدارة الكوبونات ==========

// جلب جميع الكوبونات
app.get('/api/admin/coupons', isAdmin, (req, res) => {
    res.json({ success: true, data: couponsCache });
});

// إضافة كوبون جديد
app.post('/api/admin/coupons', isAdmin, (req, res) => {
    const { code, type, value, expiryDate, usageLimit, minCartAmount } = req.body;

    if (!code || !type || !value || !expiryDate) {
        return res.status(400).json({ error: 'جميع الحقول مطلوبة' });
    }

    const newCoupon = {
        id: uuidv4(),
        code: code.toUpperCase(),
        type: type,
        value: parseFloat(value),
        expiryDate: expiryDate,
        usageLimit: parseInt(usageLimit) || 1,
        usedCount: 0,
        minCartAmount: parseFloat(minCartAmount) || 0
    };

    couponsCache.push(newCoupon);
    writeJSON('coupons.json', couponsCache);
    res.json({ success: true, data: newCoupon });
});

// حذف كوبون
app.delete('/api/admin/coupons/:id', isAdmin, (req, res) => {
    couponsCache = couponsCache.filter(c => c.id !== req.params.id);
    writeJSON('coupons.json', couponsCache);
    res.json({ success: true });
});

// ========== معالجة الأخطاء غير المتوقعة ==========
process.on('uncaughtException', (err) => {
    console.error('خطأ غير متوقع:', err);
    const logPath = path.join(logsPath, 'crash.log');
    const logEntry = new Date().toISOString() + ' - ' + err.stack + '\n';
    fs.appendFileSync(logPath, logEntry);
});

// ========== تشغيل السيرفر ==========
app.listen(PORT, () => {
    console.log('');
    console.log('╔════════════════════════════════════════════════════════════════╗');
    console.log('║                                                                ║');
    console.log('║           🚀 متجر Absi stor يعمل الآن بنجاح 🚀               ║');
    console.log('║                                                                ║');
    console.log('╠════════════════════════════════════════════════════════════════╣');
    console.log('║                                                                ║');
    console.log('║   📱 المتجر: http://localhost:' + PORT + '/shop.html');
    console.log('║   🔐 لوحة التحكم: http://localhost:' + PORT + '/login.html');
    console.log('║   📞 واتساب المدير: +218915727716                              ║');
    console.log('║                                                                ║');
    console.log('║   🔑 بيانات الدخول للمدير:                                     ║');
    console.log('║      اسم المستخدم: admin                                       ║');
    console.log('║      كلمة المرور: admin123                                     ║');
    console.log('║                                                                ║');
    console.log('╚════════════════════════════════════════════════════════════════╝');
    console.log('');
});