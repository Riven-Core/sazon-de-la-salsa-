// Sazón de la Salsa — versión estática para GitHub Pages.
// Las reseñas se guardan únicamente en el navegador/dispositivo del visitante.
const STORAGE_KEY = "sazon-salsa-resenas-v1";
const $ = (s) => document.querySelector(s);
let selectedRating = 0;

$("#year").textContent = new Date().getFullYear();
const reviewDialog = $("#reviewDialog");
const reviewForm = $("#reviewForm");

function getReviews(){
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveReviews(items){ localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); }
function escapeHtml(value){
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function renderReviews(){
  const reviews = getReviews();
  const list = $("#reviewsList");
  const count = reviews.length;
  $("#reviewCount").textContent = count === 1 ? "1 reseña en este dispositivo" : `${count} reseñas en este dispositivo`;
  if(!count){
    $("#averageRating").textContent = "—";
    $("#averageStars").textContent = "☆☆☆☆☆";
    list.innerHTML = '<div class="empty-state"><div class="empty-icon">✳</div><h3>Las primeras opiniones están por llegar</h3><p>Comparte tu experiencia y aparecerá en este navegador.</p></div>';
    return;
  }
  const avg = reviews.reduce((sum,r)=>sum+r.rating,0)/count;
  $("#averageRating").textContent = avg.toFixed(1);
  $("#averageStars").textContent = "★".repeat(Math.round(avg))+"☆".repeat(5-Math.round(avg));
  list.innerHTML = reviews.slice().reverse().map(r => `<article class="review-card"><div class="stars">${"★".repeat(r.rating)}${"☆".repeat(5-r.rating)}</div><p>${escapeHtml(r.text)}</p><div class="review-author">${escapeHtml(r.name)}</div><small>${escapeHtml(r.date)}</small></article>`).join("");
}
function openReview(){
  reviewForm.reset(); selectedRating = 0;
  $("#reviewMessage").textContent = "";
  document.querySelectorAll("#starPicker button").forEach(b=>b.classList.remove("active"));
  reviewDialog.showModal();
}
$("#heroWrite").addEventListener("click",openReview);
$("#writeReview").addEventListener("click",openReview);
document.querySelectorAll(".modal-close button").forEach(b=>b.addEventListener("click",()=>b.closest("dialog").close()));
document.querySelectorAll("#starPicker button").forEach(button=>button.addEventListener("click",()=>{
  selectedRating = Number(button.dataset.rating);
  document.querySelectorAll("#starPicker button").forEach(b=>b.classList.toggle("active",Number(b.dataset.rating)<=selectedRating));
}));
reviewForm.addEventListener("submit",event=>{
  event.preventDefault();
  const name = $("#reviewName").value.trim();
  const text = $("#reviewText").value.trim();
  if(!selectedRating){$("#reviewMessage").textContent="Selecciona una calificación de 1 a 5 estrellas.";return;}
  if(name.length<2 || text.length<8){$("#reviewMessage").textContent="Escribe tu nombre y un comentario de al menos 8 caracteres.";return;}
  const reviews = getReviews();
  reviews.push({name,text,rating:selectedRating,date:new Date().toLocaleDateString("es-CO",{day:"numeric",month:"long",year:"numeric"})});
  saveReviews(reviews.slice(-50));
  reviewDialog.close(); renderReviews();
  const toast=$("#toast"); toast.textContent="¡Gracias por compartir tu opinión!"; toast.classList.add("show");
  setTimeout(()=>toast.classList.remove("show"),3000);
});
renderReviews();

// Permite instalar la página como acceso directo/app cuando el navegador lo admite.
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
