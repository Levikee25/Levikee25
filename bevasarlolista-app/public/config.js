// A Firebase-projekt adatai. A Firebase konzolban: Projektbeállítások → Általános →
// „Saját alkalmazások” → Webalkalmazás → SDK beállítás (Config). Ezeket az értékeket másold ide.
// (Ezek nem titkos adatok: a hozzáférést a firestore.rules fájl védi.)
window.APP_CONFIG = {
  firebase: {
    apiKey: "AIzaSyCuRZb8wyNGlwEgqrjX76WM-qPfFjU_gak",
    authDomain: "bevasarlolista-73fd9.firebaseapp.com",
    projectId: "bevasarlolista-73fd9",
    storageBucket: "bevasarlolista-73fd9.firebasestorage.app",
    messagingSenderId: "479159153339",
    appId: "1:479159153339:web:658611be56c263ccaf6f9e"
  },
  // Melyik Gemini modellel olvassa a fényképet (sorban próbálja, ha valamelyik nem létezik).
  aiModels: ["gemini-3.6-flash", "gemini-3-flash", "gemini-2.5-flash"]
};
