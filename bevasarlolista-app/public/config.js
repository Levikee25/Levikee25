// A Firebase-projekt adatai. A Firebase konzolban: Projektbeállítások → Általános →
// „Saját alkalmazások” → Webalkalmazás → SDK beállítás (Config). Ezeket az értékeket másold ide.
// (Ezek nem titkos adatok: a hozzáférést a firestore.rules fájl védi.)
window.APP_CONFIG = {
  firebase: {
    apiKey: "IDE_AZ_API_KEY",
    authDomain: "PROJEKT-ID.firebaseapp.com",
    projectId: "PROJEKT-ID",
    storageBucket: "PROJEKT-ID.firebasestorage.app",
    messagingSenderId: "000000000000",
    appId: "1:000000000000:web:0000000000000000"
  },
  // Melyik Gemini modellel olvassa a fényképet (sorban próbálja, ha valamelyik nem létezik).
  aiModels: ["gemini-3.6-flash", "gemini-3-flash", "gemini-2.5-flash"]
};
