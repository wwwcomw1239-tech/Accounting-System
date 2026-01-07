// Service Worker - نظام المحاسبة المتكامل
const CACHE_NAME = 'accounting-app-v1.0.0';
const APP_VERSION = '1.0.0';

// الملفات المطلوب تخزينها
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  'https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4',
  'https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700&display=swap',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'https://cdn.jsdelivr.net/npm/big.js@6.2.1/big.min.js'
];

// التثبيت
self.addEventListener('install', (event) => {
  console.log('[SW] Installing Service Worker v' + APP_VERSION);
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// التفعيل
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating Service Worker v' + APP_VERSION);
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// استراتيجية الشبكة أولاً مع التراجع للكاش
self.addEventListener('fetch', (event) => {
  // تجاهل الطلبات غير GET
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // تخزين النسخة الجديدة
        if (response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(() => {
        // في حالة عدم وجود إنترنت، استخدم الكاش
        return caches.match(event.request).then((response) => {
          if (response) {
            return response;
          }
          // إذا لم يكن موجوداً في الكاش، أعد صفحة offline
          if (event.request.mode === 'navigate') {
            return caches.match('/index.html');
          }
        });
      })
  );
});

// الاستماع لرسائل التحديث
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CHECK_UPDATE') {
    // إرسال رقم الإصدار الحالي
    event.ports[0].postMessage({ version: APP_VERSION });
  }
});

// إشعار بالتحديث
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'UPDATE_CACHE') {
    caches.delete(CACHE_NAME).then(() => {
      caches.open(CACHE_NAME).then((cache) => {
        cache.addAll(STATIC_ASSETS);
      });
    });
  }
});
