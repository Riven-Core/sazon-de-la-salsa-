
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  doc,
  setDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

/* =====================================
   CONFIGURACIÓN FIREBASE
===================================== */

const firebaseConfig = {
  apiKey: "AIzaSyAr1deTxa4NuE4-jCVK1_Ca81uIhPeHkhQ",
  authDomain: "sazon-de-la-salsa-33af3.firebaseapp.com",
  projectId: "sazon-de-la-salsa-33af3",
  storageBucket: "sazon-de-la-salsa-33af3.firebasestorage.app",
  messagingSenderId: "4215936259",
  appId: "1:4215936259:web:1dea0d8db55219753c8536"
};

const ADMIN_EMAIL = "restrepoayalac@gmail.com";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

console.info("Firebase inicializado correctamente.");

/* =====================================
   UTILIDADES
===================================== */

const $ = selector => document.querySelector(selector);

function listen(selector, event, callback) {
  const element = $(selector);

  if (!element) {
    console.warn(`No se encontró el elemento: ${selector}`);
    return;
  }

  element.addEventListener(event, callback);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function isAdmin(user = currentUser) {
  return user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

function getErrorMessage(error) {
  console.error("Error:", error);

  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "Este correo ya tiene una cuenta.",

    "auth/invalid-email":
      "El correo electrónico no es válido.",

    "auth/weak-password":
      "La contraseña debe tener al menos 6 caracteres.",

    "auth/invalid-credential":
      "Correo o contraseña incorrectos.",

    "auth/user-not-found":
      "No encontramos una cuenta con ese correo.",

    "auth/wrong-password":
      "La contraseña es incorrecta.",

    "auth/too-many-requests":
      "Demasiados intentos. Inténtalo más tarde.",

    "permission-denied":
      "Firebase rechazó la operación por falta de permisos.",

    "firestore/permission-denied":
      "Firebase rechazó la operación por falta de permisos.",

    "unavailable":
      "No hay conexión disponible con Firebase.",

    "failed-precondition":
      "La consulta necesita revisar la configuración de Firestore."
  };

  return messages[code] || error?.message || "Ocurrió un error inesperado.";
}

/* =====================================
   VARIABLES
===================================== */

let currentUser = null;
let selectedRating = 0;
let authMode = "login";
let continueToReview = false;

const restaurantRef = doc(db, "settings", "restaurant");

/* =====================================
   INICIO
===================================== */

const yearElement = $("#year");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

/* =====================================
   AUTENTICACIÓN
===================================== */

function setAuthMode(mode) {
  authMode = mode;

  const registering = mode === "register";

  const title = $("#authTitle");
  const subtitle = $("#authSubtitle");
  const nameField = $("#authNameField");
  const nameInput = $("#authName");
  const passwordInput = $("#authPassword");
  const submitButton = $("#authSubmit");
  const switchText = $("#authSwitchText");
  const switchButton = $("#authSwitch");
  const message = $("#authMessage");

  if (title) {
    title.textContent = registering ? "Crear cuenta" : "Iniciar sesión";
  }

  if (subtitle) {
    subtitle.textContent = registering
      ? "Regístrate para compartir tu experiencia."
      : "Ingresa para compartir tu experiencia.";
  }

  if (nameField) nameField.hidden = !registering;
  if (nameInput) nameInput.required = registering;

  if (passwordInput) {
    passwordInput.autocomplete = registering
      ? "new-password"
      : "current-password";
  }

  if (submitButton) {
    submitButton.textContent = registering
      ? "Crear cuenta"
      : "Iniciar sesión";
  }

  if (switchText) {
    switchText.textContent = registering
      ? "¿Ya tienes cuenta?"
      : "¿No tienes cuenta?";
  }

  if (switchButton) {
    switchButton.textContent = registering
      ? "Iniciar sesión"
      : "Crear cuenta";
  }

  if (message) message.textContent = "";

  $("#authForm")?.reset();
}

function openAuth() {
  const dialog = $("#authDialog");

  if (!dialog) {
    showToast("No se encontró el formulario de acceso.");
    return;
  }

  setAuthMode("login");

  if (!dialog.open) dialog.showModal();
}

listen("#authSwitch", "click", () => {
  setAuthMode(authMode === "login" ? "register" : "login");
});

listen("#authButton", "click", async () => {
  if (currentUser) {
    try {
      await signOut(auth);
      showToast("Sesión cerrada correctamente.");
    } catch (error) {
      showToast(getErrorMessage(error));
    }
  } else {
    openAuth();
  }
});

/* =====================================
   REGISTRO E INICIO DE SESIÓN
===================================== */

listen("#authForm", "submit", async event => {
  event.preventDefault();

  const email = $("#authEmail")?.value.trim() || "";
  const password = $("#authPassword")?.value || "";
  const name = $("#authName")?.value.trim() || "";

  const submitButton = $("#authSubmit");
  const message = $("#authMessage");

  if (message) message.textContent = "";
  if (submitButton) submitButton.disabled = true;

  try {
    if (authMode === "register") {
      if (name.length < 2 || name.length > 35) {
        throw new Error("Escribe un nombre de 2 a 35 caracteres.");
      }

      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(result.user, {
        displayName: name
      });

      showToast("¡Tu cuenta fue creada correctamente!");

    } else {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      showToast("¡Bienvenido a Sazón de la Salsa!");
    }

    $("#authDialog")?.close();

    if (continueToReview) {
      continueToReview = false;
      openReview();
    }

  } catch (error) {
    if (message) {
      message.textContent = error.message.startsWith("Escribe un nombre")
        ? error.message
        : getErrorMessage(error);
    } else {
      showToast(getErrorMessage(error));
    }

  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

/* =====================================
   ESTADO DE SESIÓN
===================================== */

onAuthStateChanged(auth, user => {
  currentUser = user;

  const admin = isAdmin(user);
  const authButton = $("#authButton");
  const adminButton = $("#adminButton");
  const adminPanel = $("#adminPanel");
  const reviewName = $("#reviewName");

  if (authButton) {
    authButton.textContent = user ? "Cerrar sesión" : "Iniciar sesión";
  }

  if (adminButton) adminButton.hidden = !admin;
  if (adminPanel) adminPanel.hidden = !admin;

  if (reviewName) {
    reviewName.value = user?.displayName || "";
  }

  console.info(
    "Sesión actualizada:",
    user ? user.email : "Sin sesión",
    "| Administrador:",
    admin
  );

}, error => {
  console.error("Error de autenticación:", error);
  showToast(getErrorMessage(error));
});

/* =====================================
   PANEL ADMINISTRATIVO
===================================== */

listen("#adminButton", "click", () => {
  if (!isAdmin()) {
    showToast("No tienes autorización.");
    return;
  }

  const panel = $("#adminPanel");

  if (panel) {
    panel.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }
});

/* =====================================
   ESTADO DEL RESTAURANTE
===================================== */

function renderRestaurantStatus(data) {
  const statusElement = $("#restaurantStatus");
  const description = $("#statusDescription");

  if (!statusElement || !description) return;

  const open = data.status === "open";

  statusElement.textContent = open ? "Abierto" : "Cerrado";

  statusElement.classList.toggle("is-open", open);
  statusElement.classList.toggle("is-closed", !open);

  description.textContent = data.note || (
    open
      ? "Todos los días estamos listos para recibirte."
      : "En este momento estamos cerrados."
  );
}

onSnapshot(restaurantRef, snapshot => {
  if (snapshot.exists()) {
    const data = snapshot.data();

    renderRestaurantStatus(data);

    if (isAdmin()) {
      const select = $("#adminStatusSelect");
      const note = $("#adminStatusNote");

      if (select) select.value = data.status || "open";
      if (note) note.value = data.note || "";
    }

  } else {
    renderRestaurantStatus({
      status: "open",
      note: "Todos los días estamos listos para recibirte."
    });
  }

  console.info("Estado del restaurante sincronizado.");

}, error => {
  console.error("Error leyendo estado del restaurante:", error);

  const status = $("#restaurantStatus");
  const description = $("#statusDescription");

  if (status) status.textContent = "No disponible";

  if (description) {
    description.textContent =
      "No pudimos consultar el estado del restaurante.";
  }
});

/* =====================================
   GUARDAR ESTADO
===================================== */

listen("#adminStatusForm", "submit", async event => {
  event.preventDefault();

  if (!isAdmin()) {
    showToast("No tienes permiso para modificar el estado.");
    return;
  }

  const status = $("#adminStatusSelect")?.value;
  const note = $("#adminStatusNote")?.value.trim() || "";
  const saveButton = $("#saveRestaurantStatus");

  if (!["open", "closed"].includes(status)) {
    showToast("Selecciona un estado válido.");
    return;
  }

  if (note.length > 180) {
    showToast("El mensaje no puede superar 180 caracteres.");
    return;
  }

  if (saveButton) saveButton.disabled = true;

  try {
    await setDoc(restaurantRef, {
      status,
      note,
      updatedAt: serverTimestamp()
    });

    showToast("¡Estado del restaurante actualizado!");

  } catch (error) {
    showToast(getErrorMessage(error));

  } finally {
    if (saveButton) saveButton.disabled = false;
  }
});

/* =====================================
   FORMULARIO DE RESEÑAS
===================================== */

function openReview() {
  const dialog = $("#reviewDialog");
  const form = $("#reviewForm");

  if (!dialog || !form) {
    showToast("No se encontró el formulario de reseñas.");
    return;
  }

  if (!currentUser) {
    continueToReview = true;
    openAuth();
    return;
  }

  form.reset();
  selectedRating = 0;

  const name = $("#reviewName");
  const message = $("#reviewMessage");

  if (name) name.value = currentUser.displayName || "";
  if (message) message.textContent = "";

  document.querySelectorAll("#starPicker button").forEach(button => {
    button.classList.remove("active");
  });

  if (!dialog.open) dialog.showModal();
}

listen("#heroWrite", "click", openReview);
listen("#writeReview", "click", openReview);

/* =====================================
   ESTRELLAS
===================================== */

document.querySelectorAll("#starPicker button").forEach(button => {
  button.addEventListener("click", () => {
    selectedRating = Number(button.dataset.rating);

    document.querySelectorAll("#starPicker button").forEach(star => {
      star.classList.toggle(
        "active",
        Number(star.dataset.rating) <= selectedRating
      );
    });
  });
});

/* =====================================
   PUBLICAR RESEÑA
===================================== */

listen("#reviewForm", "submit", async event => {
  event.preventDefault();

  if (!currentUser) {
    $("#reviewDialog")?.close();
    continueToReview = true;
    openAuth();
    return;
  }

  const name = currentUser.displayName || "";
  const comment = $("#reviewText")?.value.trim() || "";

  const message = $("#reviewMessage");
  const submitButton = $("#reviewForm")?.querySelector(
    'button[type="submit"]'
  );

  if (message) message.textContent = "";

  if (name.length < 2 || name.length > 35) {
    if (message) message.textContent = "Tu cuenta necesita un nombre válido.";
    return;
  }

  if (!selectedRating) {
    if (message) {
      message.textContent = "Selecciona una calificación de 1 a 5 estrellas.";
    }
    return;
  }

  if (comment.length < 8 || comment.length > 700) {
    if (message) {
      message.textContent = "Escribe un comentario de 8 a 700 caracteres.";
    }
    return;
  }

  if (submitButton) submitButton.disabled = true;

  try {
    await addDoc(collection(db, "reviews"), {
      authorUid: currentUser.uid,
      authorName: name,
      comment,
      rating: selectedRating,
      createdAt: serverTimestamp()
    });

    $("#reviewDialog")?.close();
    showToast("¡Gracias por compartir tu opinión!");

  } catch (error) {
    if (message) {
      message.textContent = getErrorMessage(error);
    } else {
      showToast(getErrorMessage(error));
    }

  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

/* =====================================
   MOSTRAR RESEÑAS
===================================== */

function renderReviews(reviews) {
  const list = $("#reviewsList");
  const countElement = $("#reviewCount");
  const averageElement = $("#averageRating");
  const starsElement = $("#averageStars");

  if (!list) return;

  const count = reviews.length;

  if (countElement) {
    countElement.textContent = count === 1
      ? "1 reseña pública"
      : `${count} reseñas públicas`;
  }

  if (!count) {
    if (averageElement) averageElement.textContent = "—";
    if (starsElement) starsElement.textContent = "☆☆☆☆☆";

    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">✳</div>
        <h3>Las primeras opiniones están por llegar</h3>
        <p>Comparte tu experiencia y aparecerá aquí.</p>
      </div>
    `;

    return;
  }

  const average = reviews.reduce(
    (sum, review) => sum + Number(review.rating || 0),
    0
  ) / count;

  if (averageElement) averageElement.textContent = average.toFixed(1);

  const rounded = Math.round(average);

  if (starsElement) {
    starsElement.textContent =
      "★".repeat(rounded) + "☆".repeat(5 - rounded);
  }

  list.innerHTML = reviews.map(review => {
    const rating = Math.max(
      0,
      Math.min(5, Number(review.rating) || 0)
    );

    const date = review.createdAt?.toDate
      ? review.createdAt.toDate().toLocaleDateString("es-CO", {
          day: "numeric",
          month: "long",
          year: "numeric"
        })
      : "Fecha no disponible";

    return `
      <article class="review-card">
        <div class="stars">
          ${"★".repeat(rating)}${"☆".repeat(5 - rating)}
        </div>

        <p>${escapeHtml(review.comment)}</p>

        <div class="review-author">
          ${escapeHtml(review.authorName)}
        </div>

        <small>${escapeHtml(date)}</small>
      </article>
    `;
  }).join("");
}

/* =====================================
   CONEXIÓN DE RESEÑAS
===================================== */

const reviewsQuery = query(
  collection(db, "reviews"),
  orderBy("createdAt", "desc")
);

onSnapshot(reviewsQuery, snapshot => {
  const reviews = snapshot.docs.map(document => ({
    id: document.id,
    ...document.data()
  }));

  renderReviews(reviews);

  console.info(
    "Reseñas sincronizadas correctamente:",
    snapshot.size
  );

}, error => {
  console.error("Error cargando reseñas:", error);

  const count = $("#reviewCount");
  const list = $("#reviewsList");

  if (count) {
    count.textContent = "No se pudieron cargar las reseñas";
  }

  if (list) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">!</div>
        <h3>No pudimos cargar las opiniones</h3>
        <p>${escapeHtml(getErrorMessage(error))}</p>
      </div>
    `;
  }
});


/* =====================================
   AVISO DE INSTALACIÓN
===================================== */

let deferredInstallPrompt = null;

const installNotice = $("#installNotice");
const installNowButton = $("#installNowButton");
const closeInstallNotice = $("#closeInstallNotice");

const INSTALL_NOTICE_KEY = "sazon_install_notice_closed_v1";

function isAppInstalled() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
}

function hideInstallNotice(saveChoice = false) {
  if (installNotice) installNotice.hidden = true;

  if (saveChoice) {
    try {
      localStorage.setItem(INSTALL_NOTICE_KEY, "yes");
    } catch (error) {
      console.warn("No se pudo guardar la preferencia.");
    }
  }
}

function showInstallNotice() {
  if (!installNotice || isAppInstalled()) return;

  try {
    if (localStorage.getItem(INSTALL_NOTICE_KEY) === "yes") return;
  } catch (error) {
    console.warn("No se pudo consultar la preferencia.");
  }

  setTimeout(() => {
    if (!isAppInstalled()) {
      installNotice.hidden = false;
    }
  }, 5000);
}

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;

  if (installNowButton) {
    installNowButton.hidden = false;
  }
});

if (installNowButton) {
  installNowButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;

    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;

    await promptEvent.prompt();

    const choice = await promptEvent.userChoice;

    if (choice.outcome === "accepted") {
      hideInstallNotice(true);
    }
  });
}

if (closeInstallNotice) {
  closeInstallNotice.addEventListener("click", () => {
    hideInstallNotice(true);
  });
}

window.addEventListener("appinstalled", () => {
  hideInstallNotice(true);
  deferredInstallPrompt = null;
});

showInstallNotice();


/* =====================================
   SERVICE WORKER
===================================== */

if (
  "serviceWorker" in navigator &&
  location.protocol.startsWith("http")
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(() => {
        console.info("Service Worker registrado.");
      })
      .catch(error => {
        console.warn("Service Worker no disponible:", error);
      });
  });
}

console.info("Aplicación Sazón de la Salsa iniciada.");
      
