/* K-89: açılış perdesi kayıtlı temaya uysun. Satır içi betik yasak (CSP script-src 'self'); bu dosya perde stilinden önce yüklenir. */
try { var t = localStorage.getItem("dw:tema"); if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); } catch (e) {}
