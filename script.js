/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║                    نظام المحاسبة المتكامل - ملف JavaScript                   ║
 * ║                    American Journal Accounting System                         ║
 * ║                                                                              ║
 * ║  هذا الملف يحتوي على جميع المنطق البرمجي للتطبيق                             ║
 * ║  مُنظم حسب الأقسام لسهولة الصيانة والتطوير                                   ║
 * ║                                                                              ║
 * ║  ⚠️ جميع البيانات تُخزن محلياً باستخدام LocalStorage                         ║
 * ║  لا يتم إرسال أي بيانات إلى خوادم خارجية                                     ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 */

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 1: الإعدادات والمتغيرات الأساسية (Configuration & Variables)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * إصدار التطبيق - يُستخدم للتحديثات
 */
const APP_VERSION = '2.0.0';

/**
 * كلمة مرور لوحة تحكم المطور
 * ⚠️ غيّرها إلى كلمة مرور قوية خاصة بك
 */
const ADMIN_PASSWORD = 'admin2024';

/**
 * إعدادات نظام الترخيص المشفرة
 */
const LICENSE_CONFIG = {
    TRIAL_DURATION: 72 * 60 * 60 * 1000, // 72 ساعة بالميلي ثانية
    STORAGE_PREFIX: 'acc_', // بادئة مفاتيح التخزين
    SECRET_KEY: 'ACCSYS2024PRO', // مفتاح التشفير السري
    XOR_KEY: 'ACC2024SEC' // مفتاح XOR للتشفير
};

/**
 * إعدادات Big.js للدقة الحسابية
 */
Big.DP = 2; // عدد الخانات العشرية
Big.RM = Big.roundHalfUp; // طريقة التقريب

/**
 * متغيرات التطبيق الرئيسية
 */
let accounts = []; // قائمة الحسابات
let journalEntries = []; // قيود اليومية
let sidebarOpen = false; // حالة القائمة الجانبية
let logoClickCount = 0; // عداد النقرات على الشعار
let accountsChart = null; // مخطط الحسابات
let revenueExpenseChart = null; // مخطط الإيرادات والمصروفات

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 2: دوال التشفير والحماية (Encryption & Security)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * تشفير XOR بسيط وفعال
 * @param {string} data - البيانات المراد تشفيرها
 * @param {string} key - مفتاح التشفير
 * @returns {string} - البيانات المشفرة
 */
function xorEncrypt(data, key) {
    let result = '';
    for (let i = 0; i < data.length; i++) {
        result += String.fromCharCode(
            data.charCodeAt(i) ^ key.charCodeAt(i % key.length)
        );
    }
    return result;
}

/**
 * تشفير البيانات للتخزين
 * @param {string} data - البيانات المراد تشفيرها
 * @returns {string} - البيانات المشفرة بصيغة Base64
 */
function encrypt(data) {
    try {
        const encrypted = xorEncrypt(String(data), LICENSE_CONFIG.XOR_KEY);
        return btoa(unescape(encodeURIComponent(encrypted)));
    } catch (e) {
        console.error('Encryption error:', e);
        return null;
    }
}

/**
 * فك تشفير البيانات المخزنة
 * @param {string} data - البيانات المشفرة
 * @returns {string|null} - البيانات الأصلية أو null في حالة الخطأ
 */
function decrypt(data) {
    try {
        const decoded = decodeURIComponent(escape(atob(data)));
        return xorEncrypt(decoded, LICENSE_CONFIG.XOR_KEY);
    } catch (e) {
        console.error('Decryption error:', e);
        return null;
    }
}

/**
 * توليد معرف فريد للجهاز (HWID)
 * يعتمد على خصائص المتصفح والجهاز
 * @returns {string} - معرف الجهاز الفريد
 */
function generateHWID() {
    // التحقق من وجود معرف مخزن مسبقاً
    const storedHWID = localStorage.getItem(LICENSE_CONFIG.STORAGE_PREFIX + 'hwid');
    if (storedHWID) return storedHWID;
    
    // جمع بصمة الجهاز
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.font = '14px Arial';
    ctx.fillText('HWID-Generator', 2, 2);
    
    // بناء سلسلة البصمة
    const fingerprint = [
        navigator.userAgent,
        navigator.language,
        screen.width + 'x' + screen.height,
        screen.colorDepth,
        new Date().getTimezoneOffset(),
        navigator.hardwareConcurrency || 'unknown',
        canvas.toDataURL().slice(-50)
    ].join('|');
    
    // حساب الهاش
    let hash = 0;
    for (let i = 0; i < fingerprint.length; i++) {
        const char = fingerprint.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // تحويل إلى 32-bit integer
    }
    
    // تنسيق المعرف
    const hwid = 'AC' + Math.abs(hash).toString(16).toUpperCase().padStart(8, '0');
    
    // تخزين المعرف
    localStorage.setItem(LICENSE_CONFIG.STORAGE_PREFIX + 'hwid', hwid);
    
    return hwid;
}

/**
 * توليد مفتاح ترخيص من معرف الجهاز
 * @param {string} hwid - معرف الجهاز
 * @returns {string} - مفتاح الترخيص بصيغة XXXX-XXXX-XXXX-XXXX
 */
function generateLicenseKey(hwid) {
    const combined = hwid + LICENSE_CONFIG.SECRET_KEY;
    
    let hash = 0;
    for (let i = 0; i < combined.length; i++) {
        const char = combined.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    
    // تحويل إلى Hex وتنسيقه
    const hex = Math.abs(hash).toString(16).toUpperCase().padStart(16, '0');
    return hex.match(/.{1,4}/g).join('-');
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 3: نظام الترخيص والفترة التجريبية (Licensing System)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * التحقق من صلاحية الفترة التجريبية
 * @returns {boolean} - هل الفترة التجريبية سارية؟
 */
function isTrialValid() {
    const encryptedStart = localStorage.getItem(LICENSE_CONFIG.STORAGE_PREFIX + 'trial_start');
    
    // إذا لم تبدأ الفترة التجريبية بعد، ابدأها الآن
    if (!encryptedStart) {
        const startTime = Date.now();
        localStorage.setItem(
            LICENSE_CONFIG.STORAGE_PREFIX + 'trial_start',
            encrypt(startTime.toString())
        );
        return true;
    }
    
    // فك تشفير وقت البداية
    const startTime = parseInt(decrypt(encryptedStart));
    
    // التحقق من صحة البيانات
    if (isNaN(startTime) || startTime > Date.now()) {
        return false; // تلاعب محتمل
    }
    
    // حساب الوقت المنقضي
    const elapsed = Date.now() - startTime;
    return elapsed < LICENSE_CONFIG.TRIAL_DURATION;
}

/**
 * الحصول على الوقت المتبقي من الفترة التجريبية
 * @returns {number} - الوقت المتبقي بالميلي ثانية
 */
function getTrialRemaining() {
    const encryptedStart = localStorage.getItem(LICENSE_CONFIG.STORAGE_PREFIX + 'trial_start');
    
    if (!encryptedStart) {
        return LICENSE_CONFIG.TRIAL_DURATION;
    }
    
    const startTime = parseInt(decrypt(encryptedStart));
    if (isNaN(startTime)) return 0;
    
    const elapsed = Date.now() - startTime;
    return Math.max(0, LICENSE_CONFIG.TRIAL_DURATION - elapsed);
}

/**
 * تنسيق الوقت المتبقي للعرض
 * @param {number} ms - الوقت بالميلي ثانية
 * @returns {string} - الوقت منسق بالعربية
 */
function formatTimeRemaining(ms) {
    const hours = Math.floor(ms / (60 * 60 * 1000));
    const minutes = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));
    
    if (hours >= 24) {
        const days = Math.floor(hours / 24);
        const remainingHours = hours % 24;
        return `${days} يوم و ${remainingHours} ساعة`;
    }
    
    return `${hours} ساعة و ${minutes} دقيقة`;
}

/**
 * التحقق من تفعيل النظام
 * @returns {boolean} - هل النظام مفعّل؟
 */
function isActivated() {
    const encryptedKey = localStorage.getItem(LICENSE_CONFIG.STORAGE_PREFIX + 'license_key');
    
    if (!encryptedKey) return false;
    
    const storedKey = decrypt(encryptedKey);
    const validKey = generateLicenseKey(generateHWID());
    
    return storedKey === validKey;
}

/**
 * تفعيل الترخيص
 */
function activateLicense() {
    const input = document.getElementById('license-key').value.toUpperCase().trim();
    const validKey = generateLicenseKey(generateHWID());
    const errorEl = document.getElementById('license-error');
    
    if (input === validKey) {
        // حفظ المفتاح المشفر
        localStorage.setItem(
            LICENSE_CONFIG.STORAGE_PREFIX + 'license_key',
            encrypt(input)
        );
        
        errorEl.classList.add('hidden');
        showToast('تم تفعيل النظام بنجاح! 🎉', 'success');
        
        // إعادة تحميل الصفحة
        setTimeout(() => location.reload(), 1500);
    } else {
        errorEl.textContent = 'مفتاح التفعيل غير صحيح';
        errorEl.classList.remove('hidden');
    }
}

/**
 * تنسيق إدخال مفتاح الترخيص
 * @param {HTMLInputElement} input - حقل الإدخال
 */
function formatLicenseInput(input) {
    let value = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const formatted = value.match(/.{1,4}/g)?.join('-').substring(0, 19) || value;
    input.value = formatted;
}

/**
 * نسخ معرف الجهاز
 */
function copyHWID() {
    const hwid = document.getElementById('hwid-display').value;
    navigator.clipboard.writeText(hwid).then(() => {
        showToast('تم نسخ معرف الجهاز');
    });
}

/**
 * عرض صفحة التفعيل
 */
function showLicensePage() {
    const page = document.getElementById('license-page');
    page.classList.remove('hidden');
    
    // عرض معرف الجهاز
    document.getElementById('hwid-display').value = generateHWID();
    
    // إظهار/إخفاء زر العودة
    const backBtn = document.getElementById('back-to-app');
    if (isTrialValid() && !isActivated()) {
        backBtn.classList.remove('hidden');
        document.getElementById('license-status-msg').textContent = 'فعّل النظام للاستمرار بدون قيود';
    } else {
        backBtn.classList.add('hidden');
        document.getElementById('license-status-msg').textContent = 'انتهت الفترة التجريبية - يرجى التفعيل';
    }
}

/**
 * إغلاق صفحة التفعيل
 */
function closeLicensePage() {
    if (isTrialValid()) {
        document.getElementById('license-page').classList.add('hidden');
    }
}

/**
 * تحديث شريط الفترة التجريبية
 */
function updateTrialBanner() {
    const banner = document.getElementById('trial-banner');
    const badge = document.getElementById('license-badge');
    
    if (isActivated()) {
        banner.classList.add('hidden');
        badge.textContent = 'مُفعّل ✓';
        badge.className = 'license-badge activated';
        return;
    }
    
    if (isTrialValid()) {
        const remaining = getTrialRemaining();
        document.getElementById('trial-remaining').textContent = formatTimeRemaining(remaining);
        banner.classList.remove('hidden');
        badge.textContent = 'تجريبي';
        badge.className = 'license-badge trial';
    } else {
        showLicensePage();
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 4: لوحة تحكم المطور (Admin Panel)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * مراقبة ضغطات لوحة المفاتيح للوصول للوحة الإدارة
 */
let pressedKeys = new Set();

document.addEventListener('keydown', (e) => {
    pressedKeys.add(e.code);
    
    // Ctrl + Shift + A
    if ((pressedKeys.has('ControlLeft') || pressedKeys.has('ControlRight')) &&
        pressedKeys.has('ShiftLeft') &&
        pressedKeys.has('KeyA')) {
        e.preventDefault();
        showAdminLogin();
    }
});

document.addEventListener('keyup', (e) => {
    pressedKeys.delete(e.code);
});

/**
 * معالجة النقر على الشعار (5 نقرات = لوحة الإدارة)
 */
function handleLogoClick() {
    logoClickCount++;
    
    if (logoClickCount >= 5) {
        logoClickCount = 0;
        showAdminLogin();
    }
    
    // إعادة تعيين العداد بعد ثانيتين
    setTimeout(() => {
        logoClickCount = 0;
    }, 2000);
}

/**
 * عرض نافذة تسجيل دخول المطور
 */
function showAdminLogin() {
    document.getElementById('admin-login').classList.remove('hidden');
    document.getElementById('admin-pass').value = '';
    document.getElementById('admin-pass').focus();
    document.getElementById('admin-error').classList.add('hidden');
}

/**
 * إغلاق نافذة تسجيل الدخول
 */
function closeAdminLogin() {
    document.getElementById('admin-login').classList.add('hidden');
}

/**
 * التحقق من كلمة مرور المطور
 */
function verifyAdmin() {
    const password = document.getElementById('admin-pass').value;
    
    if (password === ADMIN_PASSWORD) {
        closeAdminLogin();
        openAdminPanel();
    } else {
        document.getElementById('admin-error').classList.remove('hidden');
    }
}

/**
 * فتح لوحة تحكم المطور
 */
function openAdminPanel() {
    document.getElementById('admin-panel').classList.remove('hidden');
    document.getElementById('admin-hwid').value = '';
    document.getElementById('generated-key-section').classList.add('hidden');
}

/**
 * إغلاق لوحة تحكم المطور
 */
function closeAdminPanel() {
    document.getElementById('admin-panel').classList.add('hidden');
}

/**
 * توليد مفتاح تفعيل من لوحة الإدارة
 */
function generateKeyAdmin() {
    const hwid = document.getElementById('admin-hwid').value.trim().toUpperCase();
    
    if (!hwid || hwid.length < 4) {
        showToast('أدخل كود جهاز صحيح', 'error');
        return;
    }
    
    const key = generateLicenseKey(hwid);
    document.getElementById('generated-key').value = key;
    document.getElementById('generated-key-section').classList.remove('hidden');
    
    showToast('تم توليد المفتاح بنجاح');
}

/**
 * نسخ المفتاح المُولَّد
 */
function copyGeneratedKey() {
    const key = document.getElementById('generated-key').value;
    navigator.clipboard.writeText(key).then(() => {
        showToast('تم نسخ المفتاح');
    });
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 5: القائمة الجانبية والتنقل (Sidebar & Navigation)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * تبديل حالة القائمة الجانبية
 */
function toggleSidebar() {
    sidebarOpen = !sidebarOpen;
    updateSidebarState();
}

/**
 * إغلاق القائمة الجانبية
 */
function closeSidebar() {
    sidebarOpen = false;
    updateSidebarState();
}

/**
 * تحديث حالة القائمة الجانبية
 */
function updateSidebarState() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const menuBtn = document.getElementById('menu-toggle');
    
    if (sidebarOpen) {
        sidebar.classList.remove('closed');
        overlay.classList.remove('hidden');
        menuBtn.classList.add('active');
    } else {
        sidebar.classList.add('closed');
        overlay.classList.add('hidden');
        menuBtn.classList.remove('active');
    }
}

/**
 * معالجة تغيير حجم النافذة
 */
function handleResize() {
    const isLargeScreen = window.innerWidth >= 1024;
    const sidebar = document.getElementById('sidebar');
    
    if (isLargeScreen) {
        sidebar.classList.remove('closed');
        document.getElementById('sidebar-overlay').classList.add('hidden');
        sidebarOpen = true;
    } else if (!sidebarOpen) {
        sidebar.classList.add('closed');
    }
}

window.addEventListener('resize', handleResize);

/**
 * عناوين الصفحات
 */
const PAGE_TITLES = {
    'dashboard': 'لوحة التحكم',
    'accounts': 'شجرة الحسابات',
    'journal': 'دفتر اليومية',
    'ledger': 'دفتر الأستاذ',
    'trial-balance': 'ميزان المراجعة',
    'income': 'قائمة الدخل',
    'balance-sheet': 'الميزانية العمومية'
};

/**
 * عرض صفحة معينة
 * @param {string} pageName - اسم الصفحة
 */
function showPage(pageName) {
    // التحقق من الترخيص
    if (!isActivated() && !isTrialValid()) {
        showLicensePage();
        return;
    }
    
    // إخفاء جميع الصفحات
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // إظهار الصفحة المطلوبة
    const targetPage = document.getElementById(`page-${pageName}`);
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    // تحديث القائمة الجانبية
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.page === pageName) {
            item.classList.add('active');
        }
    });
    
    // تحديث عنوان الصفحة
    document.getElementById('current-page-name').textContent = PAGE_TITLES[pageName] || pageName;
    
    // إغلاق القائمة على الشاشات الصغيرة
    if (window.innerWidth < 1024) {
        closeSidebar();
    }
    
    // تحديث محتوى الصفحة
    switch (pageName) {
        case 'dashboard':
            renderDashboard();
            break;
        case 'accounts':
            renderAccounts();
            break;
        case 'journal':
            renderJournal();
            break;
        case 'ledger':
            populateLedgerSelect();
            break;
        case 'trial-balance':
            renderTrialBalance();
            break;
        case 'income':
            renderIncomeStatement();
            break;
        case 'balance-sheet':
            renderBalanceSheet();
            break;
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 6: إدارة البيانات (Data Management)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * الحسابات الافتراضية
 */
const DEFAULT_ACCOUNTS = [
    { code: '1001', name: 'الصندوق', type: 'assets' },
    { code: '1002', name: 'البنك', type: 'assets' },
    { code: '1003', name: 'العملاء (المدينون)', type: 'assets' },
    { code: '1004', name: 'المخزون', type: 'assets' },
    { code: '2001', name: 'الموردون (الدائنون)', type: 'liabilities' },
    { code: '2002', name: 'قروض قصيرة الأجل', type: 'liabilities' },
    { code: '3001', name: 'رأس المال', type: 'equity' },
    { code: '3002', name: 'الأرباح المحتجزة', type: 'equity' },
    { code: '4001', name: 'إيرادات المبيعات', type: 'revenue' },
    { code: '4002', name: 'إيرادات الخدمات', type: 'revenue' },
    { code: '5001', name: 'مصروفات الرواتب', type: 'expenses' },
    { code: '5002', name: 'مصروفات الإيجار', type: 'expenses' },
    { code: '5003', name: 'مصروفات الكهرباء', type: 'expenses' },
    { code: '5004', name: 'مصروفات متنوعة', type: 'expenses' }
];

/**
 * تحميل البيانات من التخزين المحلي
 */
function loadData() {
    try {
        const savedAccounts = localStorage.getItem('accounts');
        const savedEntries = localStorage.getItem('journalEntries');
        
        accounts = savedAccounts ? JSON.parse(savedAccounts) : [...DEFAULT_ACCOUNTS];
        journalEntries = savedEntries ? JSON.parse(savedEntries) : [];
    } catch (e) {
        console.error('Error loading data:', e);
        accounts = [...DEFAULT_ACCOUNTS];
        journalEntries = [];
    }
}

/**
 * حفظ البيانات في التخزين المحلي
 */
function saveData() {
    try {
        localStorage.setItem('accounts', JSON.stringify(accounts));
        localStorage.setItem('journalEntries', JSON.stringify(journalEntries));
    } catch (e) {
        console.error('Error saving data:', e);
        showToast('خطأ في حفظ البيانات', 'error');
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 7: العمليات الحسابية الدقيقة (Precise Calculations)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * إنشاء كائن Big للحسابات الدقيقة
 * @param {number|string} value - القيمة
 * @returns {Big} - كائن Big
 */
function money(value) {
    try {
        return new Big(value || 0);
    } catch (e) {
        return new Big(0);
    }
}

/**
 * تنسيق المبلغ للعرض
 * @param {number|string|Big} value - المبلغ
 * @returns {string} - المبلغ المنسق
 */
function formatMoney(value) {
    const num = money(value);
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * حساب أرصدة جميع الحسابات
 * @returns {Object} - كائن يحتوي على أرصدة الحسابات
 */
function calculateAccountBalances() {
    const balances = {};
    
    journalEntries.forEach(entry => {
        entry.lines.forEach(line => {
            const accountCode = line.accountCode;
            const account = accounts.find(a => a.code === accountCode);
            
            if (!account) return;
            
            if (!balances[accountCode]) {
                balances[accountCode] = money(0);
            }
            
            const debit = money(line.debit || 0);
            const credit = money(line.credit || 0);
            
            // الأصول والمصروفات: المدين يزيد، الدائن ينقص
            // الخصوم وحقوق الملكية والإيرادات: الدائن يزيد، المدين ينقص
            if (['assets', 'expenses'].includes(account.type)) {
                balances[accountCode] = money(balances[accountCode]).plus(debit).minus(credit);
            } else {
                balances[accountCode] = money(balances[accountCode]).plus(credit).minus(debit);
            }
        });
    });
    
    return balances;
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 8: لوحة التحكم (Dashboard)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * عرض لوحة التحكم
 */
function renderDashboard() {
    const balances = calculateAccountBalances();
    
    // حساب الإجماليات
    let totalAssets = money(0);
    let totalLiabilities = money(0);
    let totalEquity = money(0);
    let totalRevenue = money(0);
    let totalExpenses = money(0);
    
    for (const [code, balance] of Object.entries(balances)) {
        const account = accounts.find(a => a.code === code);
        if (!account) continue;
        
        const bal = money(balance);
        
        switch (account.type) {
            case 'assets':
                totalAssets = totalAssets.plus(bal);
                break;
            case 'liabilities':
                totalLiabilities = totalLiabilities.plus(bal.abs());
                break;
            case 'equity':
                totalEquity = totalEquity.plus(bal.abs());
                break;
            case 'revenue':
                totalRevenue = totalRevenue.plus(bal.abs());
                break;
            case 'expenses':
                totalExpenses = totalExpenses.plus(bal);
                break;
        }
    }
    
    // صافي الربح
    const netProfit = totalRevenue.minus(totalExpenses);
    
    // إضافة صافي الربح لحقوق الملكية
    totalEquity = totalEquity.plus(netProfit);
    
    // تحديث البطاقات
    document.getElementById('stat-assets').textContent = formatMoney(totalAssets);
    document.getElementById('stat-liabilities').textContent = formatMoney(totalLiabilities);
    document.getElementById('stat-equity').textContent = formatMoney(totalEquity);
    document.getElementById('stat-profit').textContent = formatMoney(netProfit);
    
    // عرض آخر القيود
    renderRecentEntries();
    
    // عرض الرسوم البيانية
    renderCharts(
        parseFloat(totalAssets),
        parseFloat(totalLiabilities),
        parseFloat(totalEquity),
        parseFloat(totalRevenue),
        parseFloat(totalExpenses)
    );
}

/**
 * عرض آخر القيود في لوحة التحكم
 */
function renderRecentEntries() {
    const tbody = document.getElementById('recent-entries-body');
    const recentEntries = journalEntries.slice(-5).reverse();
    
    if (recentEntries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-msg">لا توجد قيود بعد</td></tr>';
        return;
    }
    
    let html = '';
    recentEntries.forEach(entry => {
        entry.lines.forEach((line, index) => {
            html += `
                <tr>
                    <td>${index === 0 ? entry.date : ''}</td>
                    <td>${index === 0 ? entry.description : ''}</td>
                    <td class="debit">${line.debit ? formatMoney(line.debit) : '-'}</td>
                    <td class="credit">${line.credit ? formatMoney(line.credit) : '-'}</td>
                </tr>
            `;
        });
    });
    
    tbody.innerHTML = html;
}

/**
 * عرض الرسوم البيانية
 */
function renderCharts(assets, liabilities, equity, revenue, expenses) {
    // تدمير المخططات القديمة
    if (accountsChart) accountsChart.destroy();
    if (revenueExpenseChart) revenueExpenseChart.destroy();
    
    // مخطط توزيع الحسابات
    const ctx1 = document.getElementById('accounts-chart').getContext('2d');
    accountsChart = new Chart(ctx1, {
        type: 'doughnut',
        data: {
            labels: ['الأصول', 'الخصوم', 'حقوق الملكية'],
            datasets: [{
                data: [assets, liabilities, equity],
                backgroundColor: ['#10b981', '#ef4444', '#3b82f6'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    rtl: true,
                    labels: {
                        font: { family: 'Cairo' }
                    }
                }
            }
        }
    });
    
    // مخطط الإيرادات والمصروفات
    const ctx2 = document.getElementById('revenue-expense-chart').getContext('2d');
    const netProfit = revenue - expenses;
    
    revenueExpenseChart = new Chart(ctx2, {
        type: 'bar',
        data: {
            labels: ['الإيرادات', 'المصروفات', 'صافي الربح'],
            datasets: [{
                data: [revenue, expenses, netProfit],
                backgroundColor: [
                    '#10b981',
                    '#ef4444',
                    netProfit >= 0 ? '#8b5cf6' : '#f59e0b'
                ],
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        font: { family: 'Cairo' }
                    }
                },
                x: {
                    ticks: {
                        font: { family: 'Cairo' }
                    }
                }
            }
        }
    });
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 9: شجرة الحسابات (Chart of Accounts)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * أسماء وألوان أنواع الحسابات
 */
const ACCOUNT_TYPES = {
    assets: { name: 'الأصول', icon: '💰' },
    liabilities: { name: 'الخصوم', icon: '📋' },
    equity: { name: 'حقوق الملكية', icon: '🏛️' },
    revenue: { name: 'الإيرادات', icon: '📈' },
    expenses: { name: 'المصروفات', icon: '📉' }
};

/**
 * عرض شجرة الحسابات
 */
function renderAccounts() {
    const container = document.getElementById('accounts-container');
    
    // تجميع الحسابات حسب النوع
    const grouped = {};
    accounts.forEach(account => {
        if (!grouped[account.type]) {
            grouped[account.type] = [];
        }
        grouped[account.type].push(account);
    });
    
    let html = '';
    
    for (const [type, typeAccounts] of Object.entries(grouped)) {
        const typeInfo = ACCOUNT_TYPES[type];
        
        html += `
            <div class="account-category">
                <div class="category-header ${type}">
                    <span>${typeInfo.icon}</span>
                    <span>${typeInfo.name}</span>
                </div>
                <div class="category-accounts">
        `;
        
        typeAccounts.forEach(account => {
            html += `
                <div class="account-item">
                    <div class="account-info">
                        <span class="account-code">${account.code}</span>
                        <span class="account-name-text">${account.name}</span>
                    </div>
                    <button onclick="deleteAccount('${account.code}')" class="delete-btn" title="حذف">
                        🗑️
                    </button>
                </div>
            `;
        });
        
        html += `
                </div>
            </div>
        `;
    }
    
    container.innerHTML = html || '<p style="text-align:center;padding:40px;color:#888;">لا توجد حسابات</p>';
}

/**
 * فتح نافذة إضافة حساب
 */
function openAccountModal() {
    document.getElementById('account-modal').classList.remove('hidden');
    document.getElementById('account-code').value = '';
    document.getElementById('account-name').value = '';
    document.getElementById('account-type').value = 'assets';
}

/**
 * إغلاق نافذة إضافة حساب
 */
function closeAccountModal() {
    document.getElementById('account-modal').classList.add('hidden');
}

/**
 * حفظ حساب جديد
 * @param {Event} e - حدث الإرسال
 */
function saveAccount(e) {
    e.preventDefault();
    
    const code = document.getElementById('account-code').value.trim();
    const name = document.getElementById('account-name').value.trim();
    const type = document.getElementById('account-type').value;
    
    // التحقق من عدم تكرار رقم الحساب
    if (accounts.find(a => a.code === code)) {
        showToast('رقم الحساب موجود مسبقاً', 'error');
        return;
    }
    
    // إضافة الحساب
    accounts.push({ code, name, type });
    
    // الترتيب حسب رقم الحساب
    accounts.sort((a, b) => a.code.localeCompare(b.code));
    
    saveData();
    closeAccountModal();
    renderAccounts();
    
    showToast('تم إضافة الحساب بنجاح');
}

/**
 * حذف حساب
 * @param {string} code - رقم الحساب
 */
function deleteAccount(code) {
    // التحقق من عدم وجود قيود على هذا الحساب
    const hasEntries = journalEntries.some(entry =>
        entry.lines.some(line => line.accountCode === code)
    );
    
    if (hasEntries) {
        showToast('لا يمكن حذف حساب له قيود محاسبية', 'error');
        return;
    }
    
    if (!confirm('هل أنت متأكد من حذف هذا الحساب؟')) {
        return;
    }
    
    accounts = accounts.filter(a => a.code !== code);
    saveData();
    renderAccounts();
    
    showToast('تم حذف الحساب');
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 10: دفتر اليومية (Journal)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * عرض دفتر اليومية
 */
function renderJournal() {
    const tbody = document.getElementById('journal-body');
    
    if (journalEntries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-msg">لا توجد قيود بعد</td></tr>';
        return;
    }
    
    let html = '';
    
    journalEntries.forEach((entry, entryIndex) => {
        entry.lines.forEach((line, lineIndex) => {
            const account = accounts.find(a => a.code === line.accountCode);
            const isFirstLine = lineIndex === 0;
            
            html += `
                <tr class="${isFirstLine ? 'entry-first-row' : ''}">
                    <td>${isFirstLine ? entry.id : ''}</td>
                    <td>${isFirstLine ? entry.date : ''}</td>
                    <td>${isFirstLine ? entry.description : ''}</td>
                    <td>${account ? account.name : line.accountCode}</td>
                    <td class="debit">${line.debit ? formatMoney(line.debit) : ''}</td>
                    <td class="credit">${line.credit ? formatMoney(line.credit) : ''}</td>
                    <td>
                        ${isFirstLine ? `
                            <button onclick="deleteEntry(${entryIndex})" class="delete-btn" title="حذف">
                                🗑️
                            </button>
                        ` : ''}
                    </td>
                </tr>
            `;
        });
    });
    
    tbody.innerHTML = html;
}

/**
 * فتح نافذة إضافة قيد
 */
function openJournalModal() {
    document.getElementById('journal-modal').classList.remove('hidden');
    document.getElementById('entry-date').value = new Date().toISOString().split('T')[0];
    document.getElementById('entry-desc').value = '';
    
    // تفريغ سطور القيد وإضافة سطرين افتراضيين
    document.getElementById('entry-lines').innerHTML = '';
    addEntryLine();
    addEntryLine();
    
    updateBalanceIndicator();
}

/**
 * إغلاق نافذة إضافة قيد
 */
function closeJournalModal() {
    document.getElementById('journal-modal').classList.add('hidden');
}

/**
 * إضافة سطر جديد للقيد
 */
function addEntryLine() {
    const container = document.getElementById('entry-lines');
    const lineId = Date.now() + Math.random();
    
    // إنشاء قائمة الحسابات
    const accountOptions = accounts
        .map(a => `<option value="${a.code}">${a.code} - ${a.name}</option>`)
        .join('');
    
    const html = `
        <div class="entry-line" data-line-id="${lineId}">
            <select class="line-account" required onchange="updateBalanceIndicator()">
                <option value="">اختر الحساب...</option>
                ${accountOptions}
            </select>
            <input type="number" class="line-debit" placeholder="مدين" step="0.01" min="0"
                   oninput="handleAmountInput(this, 'debit')">
            <input type="number" class="line-credit" placeholder="دائن" step="0.01" min="0"
                   oninput="handleAmountInput(this, 'credit')">
            <button type="button" onclick="removeEntryLine('${lineId}')" class="remove-line-btn">✕</button>
        </div>
    `;
    
    container.insertAdjacentHTML('beforeend', html);
}

/**
 * حذف سطر من القيد
 * @param {string} lineId - معرف السطر
 */
function removeEntryLine(lineId) {
    const line = document.querySelector(`[data-line-id="${lineId}"]`);
    if (line) {
        line.remove();
        updateBalanceIndicator();
    }
}

/**
 * معالجة إدخال المبلغ (مدين أو دائن)
 * @param {HTMLInputElement} input - حقل الإدخال
 * @param {string} type - نوع المبلغ (debit أو credit)
 */
function handleAmountInput(input, type) {
    const line = input.closest('.entry-line');
    const otherInput = line.querySelector(type === 'debit' ? '.line-credit' : '.line-debit');
    
    // إذا أدخل مبلغ في أحد الحقلين، فرّغ الآخر
    if (parseFloat(input.value) > 0) {
        otherInput.value = '';
    }
    
    updateBalanceIndicator();
}

/**
 * تحديث مؤشر توازن القيد
 */
function updateBalanceIndicator() {
    let totalDebit = money(0);
    let totalCredit = money(0);
    
    document.querySelectorAll('.entry-line').forEach(line => {
        const debit = line.querySelector('.line-debit').value;
        const credit = line.querySelector('.line-credit').value;
        
        totalDebit = totalDebit.plus(money(debit || 0));
        totalCredit = totalCredit.plus(money(credit || 0));
    });
    
    const indicator = document.getElementById('balance-indicator');
    const saveBtn = document.getElementById('save-entry-btn');
    const diff = totalDebit.minus(totalCredit).abs();
    
    if (totalDebit.eq(0) && totalCredit.eq(0)) {
        indicator.className = 'balance-indicator';
        indicator.textContent = 'أدخل المبالغ للتحقق من التوازن';
        saveBtn.disabled = true;
    } else if (diff.eq(0)) {
        indicator.className = 'balance-indicator balanced';
        indicator.textContent = `✓ القيد متوازن | مدين: ${formatMoney(totalDebit)} = دائن: ${formatMoney(totalCredit)}`;
        saveBtn.disabled = false;
    } else {
        indicator.className = 'balance-indicator unbalanced';
        indicator.textContent = `✗ القيد غير متوازن | الفرق: ${formatMoney(diff)}`;
        saveBtn.disabled = true;
    }
}

/**
 * حفظ قيد جديد
 * @param {Event} e - حدث الإرسال
 */
function saveJournalEntry(e) {
    e.preventDefault();
    
    const date = document.getElementById('entry-date').value;
    const description = document.getElementById('entry-desc').value;
    const lines = [];
    
    // جمع سطور القيد
    document.querySelectorAll('.entry-line').forEach(line => {
        const accountCode = line.querySelector('.line-account').value;
        const debit = parseFloat(line.querySelector('.line-debit').value) || 0;
        const credit = parseFloat(line.querySelector('.line-credit').value) || 0;
        
        if (accountCode && (debit > 0 || credit > 0)) {
            lines.push({ accountCode, debit, credit });
        }
    });
    
    // التحقق من وجود سطرين على الأقل
    if (lines.length < 2) {
        showToast('يجب إدخال سطرين على الأقل', 'error');
        return;
    }
    
    // التحقق من التوازن
    const totalDebit = lines.reduce((sum, l) => money(sum).plus(l.debit), money(0));
    const totalCredit = lines.reduce((sum, l) => money(sum).plus(l.credit), money(0));
    
    if (!totalDebit.eq(totalCredit)) {
        showToast('القيد غير متوازن - لا يمكن الحفظ', 'error');
        return;
    }
    
    // إضافة القيد
    const entry = {
        id: journalEntries.length + 1,
        date,
        description,
        lines,
        createdAt: new Date().toISOString()
    };
    
    journalEntries.push(entry);
    saveData();
    
    closeJournalModal();
    renderJournal();
    
    showToast('تم حفظ القيد وترحيله تلقائياً ✓');
}

/**
 * حذف قيد
 * @param {number} index - فهرس القيد
 */
function deleteEntry(index) {
    if (!confirm('هل أنت متأكد من حذف هذا القيد؟')) {
        return;
    }
    
    journalEntries.splice(index, 1);
    
    // إعادة ترقيم القيود
    journalEntries.forEach((entry, i) => {
        entry.id = i + 1;
    });
    
    saveData();
    renderJournal();
    
    showToast('تم حذف القيد');
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 11: دفتر الأستاذ (Ledger)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * ملء قائمة الحسابات في دفتر الأستاذ
 */
function populateLedgerSelect() {
    const select = document.getElementById('ledger-account-select');
    
    let html = '<option value="">-- اختر حساباً --</option>';
    
    accounts.forEach(account => {
        html += `<option value="${account.code}">${account.code} - ${account.name}</option>`;
    });
    
    select.innerHTML = html;
}

/**
 * عرض دفتر الأستاذ لحساب معين
 */
function renderLedger() {
    const code = document.getElementById('ledger-account-select').value;
    const tbody = document.getElementById('ledger-body');
    const header = document.getElementById('ledger-header');
    
    if (!code) {
        header.classList.add('hidden');
        tbody.innerHTML = '<tr><td colspan="5" class="empty-msg">اختر حساباً لعرض حركاته</td></tr>';
        return;
    }
    
    const account = accounts.find(a => a.code === code);
    if (!account) return;
    
    // عرض رأس الحساب
    header.classList.remove('hidden');
    document.getElementById('ledger-account-name').textContent = `${account.code} - ${account.name}`;
    document.getElementById('ledger-account-type').textContent = ACCOUNT_TYPES[account.type].name;
    
    // جمع حركات الحساب
    const isDebitNormal = ['assets', 'expenses'].includes(account.type);
    let balance = money(0);
    const entries = [];
    
    journalEntries.forEach(entry => {
        entry.lines
            .filter(line => line.accountCode === code)
            .forEach(line => {
                const debit = money(line.debit || 0);
                const credit = money(line.credit || 0);
                
                if (isDebitNormal) {
                    balance = balance.plus(debit).minus(credit);
                } else {
                    balance = balance.plus(credit).minus(debit);
                }
                
                entries.push({
                    date: entry.date,
                    description: entry.description,
                    debit: parseFloat(line.debit) || 0,
                    credit: parseFloat(line.credit) || 0,
                    balance: parseFloat(balance)
                });
            });
    });
    
    // عرض الحركات
    if (entries.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-msg">لا توجد حركات على هذا الحساب</td></tr>';
        return;
    }
    
    let html = '';
    entries.forEach(e => {
        const balanceClass = e.balance >= 0 ? 'debit' : 'credit';
        html += `
            <tr>
                <td>${e.date}</td>
                <td>${e.description}</td>
                <td class="debit">${e.debit ? formatMoney(e.debit) : '-'}</td>
                <td class="credit">${e.credit ? formatMoney(e.credit) : '-'}</td>
                <td class="${balanceClass}">${formatMoney(Math.abs(e.balance))}</td>
            </tr>
        `;
    });
    
    tbody.innerHTML = html;
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 12: ميزان المراجعة (Trial Balance)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * عرض ميزان المراجعة
 */
function renderTrialBalance() {
    const tbody = document.getElementById('trial-balance-body');
    const balances = calculateAccountBalances();
    
    let totalDebit = money(0);
    let totalCredit = money(0);
    const rows = [];
    
    accounts.forEach(account => {
        const balance = money(balances[account.code] || 0);
        
        if (!balance.eq(0)) {
            const isDebitNormal = ['assets', 'expenses'].includes(account.type);
            
            let debit = money(0);
            let credit = money(0);
            
            if ((isDebitNormal && balance.gt(0)) || (!isDebitNormal && balance.lt(0))) {
                debit = balance.abs();
            } else {
                credit = balance.abs();
            }
            
            totalDebit = totalDebit.plus(debit);
            totalCredit = totalCredit.plus(credit);
            
            rows.push({
                code: account.code,
                name: account.name,
                debit: parseFloat(debit),
                credit: parseFloat(credit)
            });
        }
    });
    
    // عرض الصفوف
    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="empty-msg">لا توجد أرصدة بعد</td></tr>';
    } else {
        let html = '';
        rows.forEach(row => {
            html += `
                <tr>
                    <td>${row.code}</td>
                    <td>${row.name}</td>
                    <td class="debit">${row.debit ? formatMoney(row.debit) : '-'}</td>
                    <td class="credit">${row.credit ? formatMoney(row.credit) : '-'}</td>
                </tr>
            `;
        });
        tbody.innerHTML = html;
    }
    
    // تحديث الإجماليات
    document.getElementById('tb-total-debit').textContent = formatMoney(totalDebit);
    document.getElementById('tb-total-credit').textContent = formatMoney(totalCredit);
    
    // حالة التوازن
    const status = document.getElementById('balance-status');
    if (totalDebit.eq(totalCredit) && (totalDebit.gt(0) || totalCredit.gt(0))) {
        status.className = 'balance-status balanced';
        status.textContent = '✓ ميزان المراجعة متوازن';
    } else if (totalDebit.eq(0) && totalCredit.eq(0)) {
        status.className = 'balance-status';
        status.textContent = 'لا توجد قيود بعد';
    } else {
        status.className = 'balance-status unbalanced';
        status.textContent = `✗ غير متوازن | الفرق: ${formatMoney(totalDebit.minus(totalCredit).abs())}`;
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 13: قائمة الدخل (Income Statement)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * عرض قائمة الدخل
 */
function renderIncomeStatement() {
    // التاريخ
    document.getElementById('income-date').textContent = new Date().toLocaleDateString('ar-SA');
    
    const balances = calculateAccountBalances();
    
    let totalRevenues = money(0);
    let totalExpenses = money(0);
    const revenues = [];
    const expenses = [];
    
    accounts.forEach(account => {
        const balance = money(balances[account.code] || 0).abs();
        
        if (balance.gt(0)) {
            if (account.type === 'revenue') {
                revenues.push({ name: account.name, amount: parseFloat(balance) });
                totalRevenues = totalRevenues.plus(balance);
            } else if (account.type === 'expenses') {
                expenses.push({ name: account.name, amount: parseFloat(balance) });
                totalExpenses = totalExpenses.plus(balance);
            }
        }
    });
    
    // عرض الإيرادات
    const revenuesContainer = document.getElementById('income-revenues');
    if (revenues.length === 0) {
        revenuesContainer.innerHTML = '<p style="color:#888;text-align:center;">لا توجد إيرادات</p>';
    } else {
        revenuesContainer.innerHTML = revenues.map(r => `
            <div class="report-item">
                <span>${r.name}</span>
                <span>${formatMoney(r.amount)}</span>
            </div>
        `).join('');
    }
    
    // عرض المصروفات
    const expensesContainer = document.getElementById('income-expenses');
    if (expenses.length === 0) {
        expensesContainer.innerHTML = '<p style="color:#888;text-align:center;">لا توجد مصروفات</p>';
    } else {
        expensesContainer.innerHTML = expenses.map(e => `
            <div class="report-item">
                <span>${e.name}</span>
                <span>${formatMoney(e.amount)}</span>
            </div>
        `).join('');
    }
    
    // الإجماليات
    document.getElementById('total-revenues').textContent = formatMoney(totalRevenues);
    document.getElementById('total-expenses').textContent = formatMoney(totalExpenses);
    
    // صافي الربح
    const netProfit = totalRevenues.minus(totalExpenses);
    const netProfitEl = document.getElementById('net-profit');
    netProfitEl.textContent = formatMoney(netProfit) + (netProfit.lt(0) ? ' (خسارة)' : '');
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 14: الميزانية العمومية (Balance Sheet)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * عرض الميزانية العمومية
 */
function renderBalanceSheet() {
    // التاريخ
    document.getElementById('balance-sheet-date').textContent = new Date().toLocaleDateString('ar-SA');
    
    const balances = calculateAccountBalances();
    
    let totalAssets = money(0);
    let totalLiabilities = money(0);
    let totalEquity = money(0);
    
    const assets = [];
    const liabilities = [];
    const equity = [];
    
    // حساب صافي الربح لإضافته لحقوق الملكية
    let totalRevenue = money(0);
    let totalExpenses = money(0);
    
    accounts.forEach(account => {
        const balance = money(balances[account.code] || 0);
        
        if (account.type === 'revenue') {
            totalRevenue = totalRevenue.plus(balance.abs());
        } else if (account.type === 'expenses') {
            totalExpenses = totalExpenses.plus(balance.abs());
        }
    });
    
    const netIncome = totalRevenue.minus(totalExpenses);
    
    // تصنيف الحسابات
    accounts.forEach(account => {
        const balance = money(balances[account.code] || 0);
        
        if (!balance.eq(0)) {
            switch (account.type) {
                case 'assets':
                    assets.push({ name: account.name, amount: parseFloat(balance) });
                    totalAssets = totalAssets.plus(balance);
                    break;
                case 'liabilities':
                    liabilities.push({ name: account.name, amount: parseFloat(balance.abs()) });
                    totalLiabilities = totalLiabilities.plus(balance.abs());
                    break;
                case 'equity':
                    equity.push({ name: account.name, amount: parseFloat(balance.abs()) });
                    totalEquity = totalEquity.plus(balance.abs());
                    break;
            }
        }
    });
    
    // إضافة صافي الربح لحقوق الملكية
    if (!netIncome.eq(0)) {
        equity.push({ 
            name: netIncome.gte(0) ? 'صافي الربح' : 'صافي الخسارة', 
            amount: parseFloat(netIncome) 
        });
        totalEquity = totalEquity.plus(netIncome);
    }
    
    // عرض الأصول
    const assetsContainer = document.getElementById('bs-assets');
    if (assets.length === 0) {
        assetsContainer.innerHTML = '<p style="color:#888;text-align:center;">لا توجد أصول</p>';
    } else {
        assetsContainer.innerHTML = assets.map(a => `
            <div class="report-item">
                <span>${a.name}</span>
                <span>${formatMoney(a.amount)}</span>
            </div>
        `).join('');
    }
    
    // عرض الخصوم
    const liabilitiesContainer = document.getElementById('bs-liabilities');
    if (liabilities.length === 0) {
        liabilitiesContainer.innerHTML = '<p style="color:#888;text-align:center;">لا توجد خصوم</p>';
    } else {
        liabilitiesContainer.innerHTML = liabilities.map(l => `
            <div class="report-item">
                <span>${l.name}</span>
                <span>${formatMoney(l.amount)}</span>
            </div>
        `).join('');
    }
    
    // عرض حقوق الملكية
    const equityContainer = document.getElementById('bs-equity');
    if (equity.length === 0) {
        equityContainer.innerHTML = '<p style="color:#888;text-align:center;">لا توجد حقوق ملكية</p>';
    } else {
        equityContainer.innerHTML = equity.map(e => `
            <div class="report-item">
                <span>${e.name}</span>
                <span class="${e.amount < 0 ? 'credit' : ''}">${formatMoney(e.amount)}</span>
            </div>
        `).join('');
    }
    
    // الإجماليات
    document.getElementById('bs-total-assets').textContent = formatMoney(totalAssets);
    document.getElementById('bs-total-liabilities').textContent = formatMoney(totalLiabilities);
    document.getElementById('bs-total-equity').textContent = formatMoney(totalEquity);
    
    const totalLE = totalLiabilities.plus(totalEquity);
    document.getElementById('bs-total-le').textContent = formatMoney(totalLE);
    
    // حالة التوازن
    const status = document.getElementById('bs-balance-check');
    if (totalAssets.eq(totalLE)) {
        status.className = 'balance-status balanced';
        status.textContent = '✓ الميزانية متوازنة (الأصول = الخصوم + حقوق الملكية)';
    } else if (totalAssets.eq(0) && totalLE.eq(0)) {
        status.className = 'balance-status';
        status.textContent = 'لا توجد بيانات بعد';
    } else {
        status.className = 'balance-status unbalanced';
        status.textContent = `✗ الميزانية غير متوازنة | الفرق: ${formatMoney(totalAssets.minus(totalLE).abs())}`;
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 15: النسخ الاحتياطي والتصدير (Backup & Export)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * فتح نافذة النسخ الاحتياطي
 */
function showBackupModal() {
    document.getElementById('backup-modal').classList.remove('hidden');
}

/**
 * إغلاق نافذة النسخ الاحتياطي
 */
function closeBackupModal() {
    document.getElementById('backup-modal').classList.add('hidden');
}

/**
 * تصدير البيانات كنسخة احتياطية مشفرة
 */
function exportBackup() {
    const data = {
        version: APP_VERSION,
        exportDate: new Date().toISOString(),
        accounts: accounts,
        journalEntries: journalEntries
    };
    
    // تشفير البيانات
    const encrypted = encrypt(JSON.stringify(data));
    
    // إنشاء الملف وتحميله
    const blob = new Blob([encrypted], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `accounting_backup_${new Date().toISOString().split('T')[0]}.acbk`;
    a.click();
    URL.revokeObjectURL(url);
    
    closeBackupModal();
    showToast('تم تصدير النسخة الاحتياطية بنجاح');
}

/**
 * استيراد نسخة احتياطية
 * @param {Event} event - حدث تغيير الملف
 */
function importBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            // محاولة فك التشفير
            const decrypted = decrypt(e.target.result);
            const data = JSON.parse(decrypted);
            
            if (data.accounts && data.journalEntries) {
                if (confirm('سيتم استبدال جميع البيانات الحالية. هل أنت متأكد؟')) {
                    accounts = data.accounts;
                    journalEntries = data.journalEntries;
                    saveData();
                    
                    closeBackupModal();
                    showToast('تم استيراد البيانات بنجاح');
                    
                    // إعادة تحميل الصفحة الحالية
                    setTimeout(() => location.reload(), 1000);
                }
            } else {
                throw new Error('Invalid backup file');
            }
        } catch (err) {
            console.error('Import error:', err);
            showToast('ملف النسخة الاحتياطية غير صالح', 'error');
        }
    };
    reader.readAsText(file);
    
    // إعادة تعيين حقل الملف
    event.target.value = '';
}

/**
 * تصدير جميع البيانات إلى Excel
 */
function exportAllToExcel() {
    const wb = XLSX.utils.book_new();
    
    // شجرة الحسابات
    const accountsData = accounts.map(a => ({
        'رقم الحساب': a.code,
        'اسم الحساب': a.name,
        'النوع': ACCOUNT_TYPES[a.type].name
    }));
    const accountsSheet = XLSX.utils.json_to_sheet(accountsData);
    XLSX.utils.book_append_sheet(wb, accountsSheet, 'شجرة الحسابات');
    
    // دفتر اليومية
    const journalData = [];
    journalEntries.forEach(entry => {
        entry.lines.forEach((line, i) => {
            const account = accounts.find(a => a.code === line.accountCode);
            journalData.push({
                'رقم القيد': i === 0 ? entry.id : '',
                'التاريخ': i === 0 ? entry.date : '',
                'البيان': i === 0 ? entry.description : '',
                'الحساب': account ? account.name : line.accountCode,
                'مدين': line.debit || '',
                'دائن': line.credit || ''
            });
        });
    });
    const journalSheet = XLSX.utils.json_to_sheet(journalData);
    XLSX.utils.book_append_sheet(wb, journalSheet, 'دفتر اليومية');
    
    // ميزان المراجعة
    const balances = calculateAccountBalances();
    const trialData = [];
    accounts.forEach(account => {
        const balance = money(balances[account.code] || 0);
        if (!balance.eq(0)) {
            const isDebitNormal = ['assets', 'expenses'].includes(account.type);
            let debit = 0, credit = 0;
            
            if ((isDebitNormal && balance.gt(0)) || (!isDebitNormal && balance.lt(0))) {
                debit = parseFloat(balance.abs());
            } else {
                credit = parseFloat(balance.abs());
            }
            
            trialData.push({
                'رقم الحساب': account.code,
                'اسم الحساب': account.name,
                'مدين': debit || '',
                'دائن': credit || ''
            });
        }
    });
    const trialSheet = XLSX.utils.json_to_sheet(trialData);
    XLSX.utils.book_append_sheet(wb, trialSheet, 'ميزان المراجعة');
    
    // تحميل الملف
    XLSX.writeFile(wb, `accounting_export_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    showToast('تم تصدير البيانات إلى Excel');
}

/**
 * تصدير ميزان المراجعة إلى Excel
 */
function exportTrialBalanceExcel() {
    const balances = calculateAccountBalances();
    const data = [];
    
    accounts.forEach(account => {
        const balance = money(balances[account.code] || 0);
        if (!balance.eq(0)) {
            const isDebitNormal = ['assets', 'expenses'].includes(account.type);
            let debit = 0, credit = 0;
            
            if ((isDebitNormal && balance.gt(0)) || (!isDebitNormal && balance.lt(0))) {
                debit = parseFloat(balance.abs());
            } else {
                credit = parseFloat(balance.abs());
            }
            
            data.push({
                'رقم الحساب': account.code,
                'اسم الحساب': account.name,
                'مدين': debit || '',
                'دائن': credit || ''
            });
        }
    });
    
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'ميزان المراجعة');
    XLSX.writeFile(wb, `trial_balance_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    showToast('تم تصدير ميزان المراجعة');
}

/**
 * تصدير قائمة الدخل إلى Excel
 */
function exportIncomeStatementExcel() {
    const balances = calculateAccountBalances();
    const data = [];
    
    // الإيرادات
    data.push({ 'البند': '=== الإيرادات ===' });
    accounts.filter(a => a.type === 'revenue').forEach(account => {
        const balance = money(balances[account.code] || 0).abs();
        if (balance.gt(0)) {
            data.push({
                'البند': account.name,
                'المبلغ': parseFloat(balance)
            });
        }
    });
    
    // المصروفات
    data.push({ 'البند': '' });
    data.push({ 'البند': '=== المصروفات ===' });
    accounts.filter(a => a.type === 'expenses').forEach(account => {
        const balance = money(balances[account.code] || 0).abs();
        if (balance.gt(0)) {
            data.push({
                'البند': account.name,
                'المبلغ': parseFloat(balance)
            });
        }
    });
    
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'قائمة الدخل');
    XLSX.writeFile(wb, `income_statement_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    showToast('تم تصدير قائمة الدخل');
}

/**
 * تصدير الميزانية العمومية إلى Excel
 */
function exportBalanceSheetExcel() {
    const balances = calculateAccountBalances();
    const data = [];
    
    // الأصول
    data.push({ 'البند': '=== الأصول ===' });
    accounts.filter(a => a.type === 'assets').forEach(account => {
        const balance = money(balances[account.code] || 0);
        if (!balance.eq(0)) {
            data.push({
                'البند': account.name,
                'المبلغ': parseFloat(balance)
            });
        }
    });
    
    // الخصوم
    data.push({ 'البند': '' });
    data.push({ 'البند': '=== الخصوم ===' });
    accounts.filter(a => a.type === 'liabilities').forEach(account => {
        const balance = money(balances[account.code] || 0).abs();
        if (balance.gt(0)) {
            data.push({
                'البند': account.name,
                'المبلغ': parseFloat(balance)
            });
        }
    });
    
    // حقوق الملكية
    data.push({ 'البند': '' });
    data.push({ 'البند': '=== حقوق الملكية ===' });
    accounts.filter(a => a.type === 'equity').forEach(account => {
        const balance = money(balances[account.code] || 0).abs();
        if (balance.gt(0)) {
            data.push({
                'البند': account.name,
                'المبلغ': parseFloat(balance)
            });
        }
    });
    
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'الميزانية العمومية');
    XLSX.writeFile(wb, `balance_sheet_${new Date().toISOString().split('T')[0]}.xlsx`);
    
    showToast('تم تصدير الميزانية العمومية');
}

/**
 * طباعة تقرير
 * @param {string} reportType - نوع التقرير
 */
function printReport(reportType) {
    window.print();
}

/**
 * تأكيد إعادة تعيين البيانات
 */
function confirmReset() {
    if (confirm('⚠️ سيتم حذف جميع البيانات نهائياً!\n\nهل أنت متأكد؟')) {
        if (confirm('هذا الإجراء لا يمكن التراجع عنه.\n\nاضغط موافق للتأكيد.')) {
            localStorage.removeItem('accounts');
            localStorage.removeItem('journalEntries');
            location.reload();
        }
    }
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 16: التنبيهات والإشعارات (Toasts & Notifications)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * عرض رسالة تنبيه
 * @param {string} message - نص الرسالة
 * @param {string} type - نوع الرسالة (success, error)
 */
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const messageEl = document.getElementById('toast-message');
    
    messageEl.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.remove('hidden');
    
    // إخفاء بعد 3 ثواني
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 17: حالة الاتصال (Connection Status)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * تحديث حالة الاتصال
 */
function updateConnectionStatus() {
    const statusBadge = document.getElementById('connection-status');
    const offlineIndicator = document.getElementById('offline-indicator');
    
    if (navigator.onLine) {
        statusBadge.className = 'status-badge online';
        statusBadge.innerHTML = '<span class="status-dot"></span> متصل';
        offlineIndicator.classList.add('hidden');
    } else {
        statusBadge.className = 'status-badge offline';
        statusBadge.innerHTML = '<span class="status-dot"></span> غير متصل';
        offlineIndicator.classList.remove('hidden');
    }
}

window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);

// ═══════════════════════════════════════════════════════════════════════════════
// القسم 18: تهيئة التطبيق (Application Initialization)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * تهيئة التطبيق عند التحميل
 */
async function initApp() {
    const loadingStatus = document.getElementById('loading-status');
    
    try {
        // الخطوة 1: تحميل البيانات
        loadingStatus.textContent = 'جاري تحميل البيانات...';
        loadData();
        await sleep(300);
        
        // الخطوة 2: التحقق من الترخيص
        loadingStatus.textContent = 'جاري التحقق من الترخيص...';
        generateHWID();
        await sleep(300);
        
        // الخطوة 3: إعداد الواجهة
        loadingStatus.textContent = 'جاري إعداد الواجهة...';
        await sleep(300);
        
        // إخفاء شاشة التحميل
        document.getElementById('loading-screen').classList.add('hidden');
        
        // التحقق من الترخيص أو الفترة التجريبية
        if (isActivated() || isTrialValid()) {
            document.getElementById('main-app').classList.remove('hidden');
            handleResize();
            updateTrialBanner();
            updateConnectionStatus();
            showPage('dashboard');
            
            // تحديث شريط التجربة كل دقيقة
            setInterval(updateTrialBanner, 60000);
        } else {
            showLicensePage();
        }
        
    } catch (error) {
        console.error('Initialization error:', error);
        loadingStatus.textContent = 'حدث خطأ أثناء التحميل';
    }
}

/**
 * دالة التأخير
 * @param {number} ms - المدة بالميلي ثانية
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// بدء التطبيق عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', initApp);

// ═══════════════════════════════════════════════════════════════════════════════
// نهاية الملف - جميع الحقوق محفوظة © 2024
// ═══════════════════════════════════════════════════════════════════════════════
