# Bevásárlólista – közös app (Firebase)

Telepíthető webes app (PWA) kettőtöknek: közös, élőben frissülő lista, fényképes beolvasás
(beépített kamera vagy galéria), korábbi vásárlások mentése, értesítés, ha a párod ír a listára.
Külön Firebase-projekt, semmi köze a villanyszerelős apphoz.

## Egyszeri beállítás (kb. 15 perc)

1. **Új Firebase-projekt** – https://console.firebase.google.com → *Projekt hozzáadása* →
   név: `bevasarlolista` (a Google Analytics kikapcsolható). Ez új projekt, ne a villanyszerelőset válaszd.
2. **Webalkalmazás hozzáadása** – a projekt főoldalán a `</>` ikon → becenév: *Bevásárlólista*.
   A megjelenő `firebaseConfig` értékeit másold be a `public/config.js` fájlba.
3. **Bejelentkezés** – *Build → Authentication → Get started → Sign-in method → Google → Enable*.
4. **Adatbázis** – *Build → Firestore Database → Create database* → hely: `europe-west3 (Frankfurt)`
   → *Start in production mode*.
5. **Fényképes beolvasás** – *Build → AI Logic → Get started* → válaszd a **Gemini Developer API**-t
   (ingyenes keret, nem kell bankkártya).
6. **Ki férhet hozzá** – a `firestore.rules` fájlban írd át a két e-mail-címet a tiétekre (Gmail-címek, kisbetűvel).
7. **Projekt-azonosító** – a `.firebaserc` fájlban a `PROJEKT-ID` helyére írd a projekt azonosítóját
   (Projektbeállítások → Általános → *Projektazonosító*, pl. `bevasarlolista-1a2b3`).

## Feltöltés a szerverre

Számítógépen, ahol van Node.js (https://nodejs.org), ebben a mappában:

```
npx firebase-tools login
npx firebase-tools deploy
```

A végén kiírja a címet: `https://PROJEKT-ID.web.app`. Az app kódja (`public/app.js`) már le van fordítva,
csak akkor kell `npm install` és `npm run build`, ha a `src/main.js`-t módosítod.

## Telepítés a telefonra

Nyisd meg a **`https://PROJEKT-ID.firebaseapp.com`** címet (ezen megy a legmegbízhatóbban a Google-belépés):

- **Android (Chrome):** ⋮ menü → *Alkalmazás telepítése* (vagy *Hozzáadás a kezdőképernyőhöz*).
- **iPhone (Safari):** Megosztás gomb → *Főképernyőhöz adás*.

Utána saját ikonról indul, teljes képernyőn, mint egy rendes app. A párodnak ugyanez a link kell,
és a saját Google-fiókjával lép be (azzal, amit a 6. lépésben beírtál).

## Tudnivalók

- **Értesítés:** ha a párod új tételt ír, az app felugró üzenetet mutat, és ha engeded
  („Értesítések bekapcsolása”), telefonos értesítést is küld – de csak amíg az app fut
  (előtérben vagy a háttérben nyitva van). Teljesen bezárt appra küldött push-értesítéshez
  Cloud Function kell, ami a Firebase fizetős (Blaze) csomagját igényli – ez a következő lépés lehet.
- **Offline:** a boltban gyenge netnél is működik; a változások szinkronizálódnak, amint lesz net.
- **Fénykép:** a kép a Firebase AI Logicon keresztül megy a Gemini modellhez. Ha egyszer a modell
  neve megszűnik, a `public/config.js` `aiModels` listájában írhatsz újat.
- **Korábbi vásárlások:** a „Kész a bevásárlás” gomb elmenti a kipipált tételeket dátummal,
  és onnan egy gombbal visszarakhatod őket a listára.

## Helyi tesztelés (fejlesztőknek)

Firebase emulátorral: a `public/config.js`-be tegyél `useEmulators: true`-t és egy `demo-…` projekt-azonosítót,
majd `npx firebase-tools --project demo-lista emulators:start --only auth,firestore`.
Ilyenkor a böngészőkonzolban `__testSignIn('email', 'Név')` beléptet, és `mockAI` megadásával a
fényképolvasás kiváltható.
