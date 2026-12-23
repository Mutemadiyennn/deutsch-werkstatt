/* K-89: stil ve uygulama yüklenmeden önce son tema. */
try {
  const t = localStorage.getItem("dw:tema");
  if (t === "light" || t === "dark") {
    document.documentElement.setAttribute("data-theme", t);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => {
      m.content = t === "dark" ? "#0B1424" : "#F1F6FB";
    });
  }
} catch (e) {}
