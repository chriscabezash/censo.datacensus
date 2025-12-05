// =========================
// SUBIR ARCHIVO CSV
// =========================
document.getElementById("uploadBtn").addEventListener("click", function() {
  const fileInput = document.getElementById("csvFile");
  const status = document.getElementById("fileStatus");

  console.log("📂 Botón 'Cargar Archivo' presionado.");

  if (!fileInput.files.length) {
    console.warn("⚠️ No se seleccionó ningún archivo.");
    status.textContent = "⚠️ Por favor selecciona un archivo CSV.";
    status.style.color = "orange";
    return;
  }

  const file = fileInput.files[0];
  console.log(`🗂 Archivo detectado: ${file.name}, tamaño: ${file.size} bytes`);

  if (file.name.endsWith(".csv")) {
    status.textContent = `✅ Archivo "${file.name}" cargado correctamente.`;
    status.style.color = "lime";

    // Leer el contenido del CSV
    const reader = new FileReader();
    reader.onload = function(e) {
      console.log("📊 Lectura del archivo completada.");
      const contenido = e.target.result;
      console.log("Contenido del archivo CSV:\n", contenido.substring(0, 200), "...");
      // Aquí podrías procesar el contenido si lo deseas
    };
    reader.onerror = function(err) {
      console.error("❌ Error al leer el archivo:", err);
    };
    reader.readAsText(file);

  } else {
    console.error("❌ El archivo no tiene formato .csv");
    status.textContent = "❌ El archivo debe tener formato .csv";
    status.style.color = "red";
  }
});

// =========================
// CONECTAR BASE DE DATOS ONLINE
// =========================
document.getElementById("connectBtn").addEventListener("click", function() {
  const dbLink = document.getElementById("dbLink").value;
  const status = document.getElementById("connectionStatus");

  console.log("🌐 Intentando conectar a base de datos con URL:", dbLink);

  if (!dbLink) {
    console.warn("⚠️ No se ingresó un enlace válido.");
    status.textContent = "⚠️ Ingresa un enlace válido.";
    status.style.color = "orange";
    return;
  }

  // Simulación de conexión con retraso
  status.textContent = "⏳ Conectando...";
  status.style.color = "#f1c40f";

  setTimeout(() => {
    // Aquí podrías hacer una petición real con fetch(dbLink)
    console.log("✅ Conexión simulada exitosa a:", dbLink);
    status.textContent = "✅ Conexión establecida exitosamente.";
    status.style.color = "lime";
  }, 1500);
});
