const hamburger = document.getElementById("hamburger");
const menu = document.getElementById("menu");
function setMenu(open) {
  menu.classList.toggle("show", open);
  hamburger.classList.toggle("active", open);
  hamburger.setAttribute("aria-expanded", String(open));
  hamburger.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
}
hamburger.addEventListener("click", () => setMenu(hamburger.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && hamburger.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    hamburger.focus();
  }
});
