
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
   CONFIGURACIÓN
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

/* =====================================
   ELEMENTOS
===================================== */

const $ = selector => document.querySelector(selector);

const authDialog = $("#authDialog");
const authForm = $("#authForm");

const reviewDialog = $("#reviewDialog");
const reviewForm = $("#reviewForm");

const authButton = $("#authButton");
const adminButton = $("#adminButton");
const adminPanel = $("#adminPanel");
const adminStatusForm = $("#adminStatusForm");

let currentUser = null;
let selectedRating = 0;
let authMode = "login";
let continueToReview = false;

/* =====================================
   INICIO
===================================== */

$("#year").textContent = new Date().getFullYear();

/* =====================================
   UTILIDADES
===================================== */

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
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
  console.error("Firebase:", error);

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

    "unavailable":
      "No hay conexión con Firebase.",

    "failed-precondition":
      "Firebase necesita revisar la configuración de esta consulta."
  };

  return messages[error.code] ||
    error.message ||
    "Ocurrió un error inesperado.";
}

/* =====================================
   AUTENTICACIÓN
===================================== */

function setAuthMode(mode) {
  authMode = mode;

  const registering = mode === "register";

  $("#authTitle").textContent = registering
    ? "Crear cuenta"
    : "Iniciar sesión";

  $("#authSubtitle").textContent = registering
    ? "Regístrate para compartir tu experiencia."
    : "Ingresa para compartir tu experiencia.";

  $("#authNameField").hidden = !registering;
  $("#authName").required = registering;

  $("#authPassword").autocomplete = registering
    ? "new-password"
    : "current-password";

  $("#authSubmit").textContent = registering
    ? "Crear cuenta"
    : "Iniciar sesión";

  $("#authSwitchText").textContent = registering
    ? "¿Ya tienes cuenta?"
    : "¿No tienes cuenta?";

  $("#authSwitch").textContent = registering
    ? "Iniciar sesión"
    : "Crear cuenta";

  $("#authMessage").textContent = "";

  authForm.reset();
}

function openAuth() {
  setAuthMode("login");

  if (!authDialog.open) {
    authDialog.showModal();
  }
}

$("#authSwitch").addEventListener("click", () => {
  setAuthMode(authMode === "login" ? "register" : "login");
});

authButton.addEventListener("click", async () => {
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

authForm.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("#authEmail").value.trim();
  const password = $("#authPassword").value;
  const name = $("#authName").value.trim();

  const submitButton = $("#authSubmit");
  const message = $("#authMessage");

  message.textContent = "";
  submitButton.disabled = true;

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

    authDialog.close();

    if (continueToReview) {
      continueToReview = false;
      openReview();
    }

  } catch (error) {
    message.textContent = error.message.startsWith("Escribe un nombre")
      ? error.message
      : getErrorMessage(error);

  } finally {
    submitButton.disabled = false;
  }
});

/* =====================================
   ESTADO DE SESIÓN Y ADMINISTRADOR
===================================== */

onAuthStateChanged(auth, user => {
  currentUser = user;

  const admin = isAdmin(user);

  authButton.textContent = user
    ? "Cerrar sesión"
    : "Iniciar sesión";

  // El panel y el botón solo aparecen para el administrador.
  adminButton.hidden = !admin;
  adminPanel.hidden = !admin;

  if (user) {
    $("#reviewName").value = user.displayName || "";
  } else {
    $("#reviewName").value = "";
  }
});

/* =====================================
   ABRIR PANEL ADMINISTRATIVO
===================================== */

adminButton.addEventListener("click", () => {
  if (!isAdmin()) {
    showToast("No tienes autorización.");
    adminButton.hidden = true;
    adminPanel.hidden = true;
    return;
  }

  adminPanel.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
});

/* =====================================
   ESTADO DEL RESTAURANTE
===================================== */

const restaurantRef = doc(db, "settings", "restaurant");

function renderRestaurantStatus(data) {
  const status = $("#restaurantStatus");
  const description = $("#statusDescription");

  if (!status || !description) return;

  const open = data.status === "open";

  status.textContent = open ? "Abierto" : "Cerrado";

  status.classList.toggle("is-open", open);
  status.classList.toggle("is-closed", !open);

  description.textContent = data.note ||
    (open
      ? "Todos los días estamos listos para recibirte."
      : "En este momento estamos cerrados.");
}

onSnapshot(restaurantRef, snapshot => {
  if (snapshot.exists()) {
    const data = snapshot.data();

    renderRestaurantStatus(data);

    // Sincronizar el formulario administrativo.
    if (isAdmin()) {
      $("#adminStatusSelect").value = data.status || "open";
      $("#adminStatusNote").value = data.note || "";
    }

  } else {
    renderRestaurantStatus({
      status: "open",
      note: "Todos los días estamos listos para recibirte."
    });
  }

}, error => {
  console.error("Error leyendo estado:", error);

  $("#restaurantStatus").textContent = "No disponible";
  $("#statusDescription").textContent =
    "No pudimos consultar el estado del restaurante.";
});

/* =====================================
   GUARDAR ESTADO DEL RESTAURANTE
===================================== */

adminStatusForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!isAdmin()) {
    showToast("No tienes permiso para modificar el estado.");
    return;
  }

  const status = $("#adminStatusSelect").value;
  const note = $("#adminStatusNote").value.trim();

  const saveButton = $("#saveRestaurantStatus");

  if (!["open", "closed"].includes(status)) {
    showToast("Selecciona un estado válido.");
    return;
  }

  if (note.length > 180) {
    showToast("El mensaje no puede superar 180 caracteres.");
    return;
  }

  saveButton.disabled = true;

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
    saveButton.disabled = false;
  }
});

/* =====================================
   ABRIR FORMULARIO DE RESEÑAS
===================================== */

function openReview() {
  if (!currentUser) {
    continueToReview = true;
    openAuth();
    return;
  }

  reviewForm.reset();
  selectedRating = 0;

  $("#reviewName").value = currentUser.displayName || "";
  $("#reviewMessage").textContent = "";

  document.querySelectorAll("#starPicker button").forEach(button => {
    button.classList.remove("active");
  });

  reviewDialog.showModal();
}

$("#heroWrite").addEventListener("click", openReview);
$("#writeReview").addEventListener("click", openReview);

/* =====================================
   SELECCIÓN DE ESTRELLAS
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

reviewForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) {
    reviewDialog.close();
    continueToReview = true;
    openAuth();
    return;
  }

  const name = currentUser.displayName || "";
  const comment = $("#reviewText").value.trim();

  const message = $("#reviewMessage");
  const submitButton = reviewForm.querySelector('button[type="submit"]');

  message.textContent = "";

  if (name.length < 2 || name.length > 35) {
    message.textContent =
      "Tu cuenta necesita un nombre válido.";
    return;
  }

  if (!selectedRating) {
    message.textContent =
      "Selecciona una calificación de 1 a 5 estrellas.";
    return;
  }

  if (comment.length < 8 || comment.length > 700) {
    message.textContent =
      "Escribe un comentario de 8 a 700 caracteres.";
    return;
  }

  submitButton.disabled = true;

  try {
    await addDoc(collection(db, "reviews"), {
      authorUid: currentUser.uid,
      authorName: name,
      comment,
      rating: selectedRating,
      createdAt: serverTimestamp()
    });

    reviewDialog.close();
    showToast("¡Gracias por compartir tu opinión!");

  } catch (error) {
    message.textContent = getErrorMessage(error);

  } finally {
    submitButton.disabled = false;
  }
});

/* =====================================
   MOSTRAR RESEÑAS
===================================== */

function renderReviews(reviews) {
  const list = $("#reviewsList");
  const count = reviews.length;

  $("#reviewCount").textContent = count === 1
    ? "1 reseña pública"
    : `${count} reseñas públicas`;

  if (!count) {
    $("#averageRating").textContent = "—";
    $("#averageStars").textContent = "☆☆☆☆☆";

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

  $("#averageRating").textContent = average.toFixed(1);

  const rounded = Math.round(average);

  $("#averageStars").textContent =
    "★".repeat(rounded) + "☆".repeat(5 - rounded);

  list.innerHTML = reviews.map(review => {
    const rating = Math.max(
      1,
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
   ESCUCHAR RESEÑAS EN FIRESTORE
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

}, error => {
  console.error("Error cargando reseñas:", error);

  $("#reviewCount").textContent =
    "No se pudieron cargar las reseñas";

  $("#reviewsList").innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">!</div>
      <h3>No pudimos cargar las opiniones</h3>
      <p>${escapeHtml(getErrorMessage(error))}</p>
    </div>
  `;
});

/* =====================================
   SERVICE WORKER
===================================== */

if (
  "serviceWorker" in navigator &&
  location.protocol.startsWith("http")
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.warn("Service Worker no disponible:", error);
    });
  });
}
