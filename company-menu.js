const preview = document.querySelector("[data-round-preview]");
if (preview && window.RoundCase) preview.innerHTML = window.RoundCase.chart();

const header = document.querySelector(".site-header");
const menuButton = header.querySelector(".menu-toggle");
const navigation = document.getElementById("site-nav");
const narrowScreen = window.matchMedia("(max-width: 700px)");

function setMenuOpen(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  navigation.hidden = narrowScreen.matches && !open;
}

function syncMenu() {
  menuButton.hidden = !narrowScreen.matches;
  setMenuOpen(false);
}

header.classList.add("enhanced-menu");
syncMenu();
narrowScreen.addEventListener("change", syncMenu);

menuButton.addEventListener("click", () => {
  setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});
header.addEventListener("click", event => {
  if (event.target.closest("a")) setMenuOpen(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false);
    menuButton.focus();
  }
});
document.addEventListener("click", event => {
  if (!header.contains(event.target) && menuButton.getAttribute("aria-expanded") === "true") {
    setMenuOpen(false);
  }
});

function openIndustryCase(hash) {
  const section = document.getElementById(hash.slice(1));
  if (section?.matches("details.industry-case")) section.open = true;
}

document.querySelectorAll(".service a[href^='#case-']").forEach(link => {
  link.addEventListener("click", () => openIndustryCase(link.hash));
});
window.addEventListener("hashchange", () => openIndustryCase(location.hash));
openIndustryCase(location.hash);
