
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
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

// CONFIGURACIÓN FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyAr1deTxa4NuE4-jCVK1_Ca81uIhPeHkhQ",
  authDomain: "sazon-de-la-salsa-33af3.firebaseapp.com",
  projectId: "sazon-de-la-salsa-33af3",
  storageBucket: "sazon-de-la-salsa-33af3.firebasestorage.app",
  messagingSenderId: "4215936259",
  appId: "1:4215936259:web:1dea0d8db55219753c8536"
};

// INICIALIZAR FIREBASE
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ELEMENTOS
const $ = (selector) => document.querySelector(selector);

const authDialog = $("#authDialog");
const authForm = $("#authForm");
const reviewDialog = $("#reviewDialog");
const reviewForm = $("#reviewForm");

let currentUser = null;
let selectedRating = 0;
let authMode = "login";
let continueToReview = false;

// AÑO
$("#year").textContent = new Date().getFullYear();

// ESCAPAR TEXTO HTML
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// NOTIFICACIONES
function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// ERRORES DE FIREBASE
function getErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "Este correo ya tiene una cuenta.",
    "auth/invalid-email": "El correo electrónico no es válido.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/invalid-credential": "Correo o contraseña incorrectos.",
    "auth/user-not-found": "No encontramos una cuenta con ese correo.",
    "auth/wrong-password": "La contraseña es incorrecta.",
    "auth/too-many-requests": "Demasiados intentos. Inténtalo más tarde.",
    "permission-denied": "No tienes permiso para realizar esta acción.",
    "unavailable": "No hay conexión con Firebase. Inténtalo nuevamente."
  };

  return messages[error.code] || "Ocurrió un error. Inténtalo nuevamente.";
}

// CAMBIAR ENTRE REGISTRO E INICIO DE SESIÓN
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
  authDialog.showModal();
}

$("#authSwitch").addEventListener("click", () => {
  setAuthMode(authMode === "login" ? "register" : "login");
});

// INICIAR SESIÓN O REGISTRARSE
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
      if (name.length < 2) {
        throw new Error("Escribe un nombre de al menos 2 caracteres.");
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
      await signInWithEmailAndPassword(auth, email, password);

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

// ESTADO DE LA CUENTA
onAuthStateChanged(auth, user => {
  currentUser = user;

  const button = $("#authButton");

  if (user) {
    button.textContent = "Cerrar sesión";
    $("#reviewName").value = user.displayName || "";
  } else {
    button.textContent = "Iniciar sesión";
    $("#reviewName").value = "";
  }
});

// BOTÓN DE CUENTA
$("#authButton").addEventListener("click", async () => {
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

// ABRIR FORMULARIO DE RESEÑA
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

// SELECCIÓN DE ESTRELLAS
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

// PUBLICAR RESEÑA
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

  if (name.length < 2) {
    message.textContent = "Tu cuenta necesita un nombre válido.";
    return;
  }

  if (!selectedRating) {
    message.textContent = "Selecciona una calificación de 1 a 5 estrellas.";
    return;
  }

  if (comment.length < 8) {
    message.textContent = "Escribe un comentario de al menos 8 caracteres.";
    return;
  }

  submitButton.disabled = true;

  try {
    await addDoc(collection(db, "reviews"), {
      authorUid: currentUser.uid,
      authorName: name,
      comment: comment,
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

// MOSTRAR RESEÑAS EN TIEMPO REAL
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
    (sum, review) => sum + review.rating,
    0
  ) / count;

  $("#averageRating").textContent = average.toFixed(1);

  const rounded = Math.round(average);

  $("#averageStars").textContent =
    "★".repeat(rounded) + "☆".repeat(5 - rounded);

  list.innerHTML = reviews.map(review => {
    const rating = Math.max(1, Math.min(5, Number(review.rating) || 0));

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

// ESCUCHAR CAMBIOS DE FIRESTORE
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

  $("#reviewCount").textContent = "No se pudieron cargar las reseñas";

  $("#reviewsList").innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">!</div>
      <h3>No pudimos cargar las opiniones</h3>
      <p>Comprueba tu conexión e inténtalo nuevamente.</p>
    </div>
  `;
});

// SERVICE WORKER
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(error => {
      console.warn("Service Worker no disponible:", error);
    });
  });
}

