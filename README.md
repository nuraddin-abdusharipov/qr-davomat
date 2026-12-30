# QR Davomat, Jarima, Ish Haqi va Analitika Tizimi

React (Vite) + React Router DOM + Firebase (Authentication & Cloud Firestore) asosida yaratilgan zamonaviy, mobile-first (PWA) davomat va ish haqi nazorat tizimi.

## O‘rnatish va ishga tushirish

```bash
npm install
npm run dev
```

Build qilish:

```bash
npm run build
```

## Firebase sozlash

1. [Firebase Console](https://console.firebase.google.com/) da loyiha yarating.
2. **Authentication → Sign-in method** bo‘limida **Google** providerni yoqing.
3. **Cloud Firestore** ma’lumotlar bazasini yarating.
4. `.env.example` faylini `.env` nomi bilan nusxalab, o‘zingizning Firebase konfiguratsiya qiymatlaringizni kiriting.
5. `firestore.rules` faylini Firebase Console → Firestore → Rules bo‘limiga nusxalab **Publish** qiling.

## Birinchi Adminni tayinlash

1. Saytga Google (Gmail) orqali kiring — siz avtomatik `users/{uid}` kolleksiyasiga `role: "worker"` bo‘lib saqlanasiz.
2. Firebase Console → Firestore → `users` → o‘zingizning hujjatingizni oching va `role` qiymatini `"admin"` ga o‘zgartiring.
3. Saytni yangilang — siz avtomatik `/admin` paneliga yo‘naltirilasiz.
