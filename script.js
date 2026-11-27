const menuToggle = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector("#primary-nav");

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.querySelector(".sr-only").textContent = isExpanded ? "Ouvrir le menu" : "Fermer le menu";
  primaryNav.classList.toggle("is-open", !isExpanded);
});

primaryNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.querySelector(".sr-only").textContent = "Ouvrir le menu";
    primaryNav.classList.remove("is-open");
  });
});

let hasPreviousSitePage = false;
if (document.referrer) {
  try {
    hasPreviousSitePage = new URL(document.referrer).origin === window.location.origin;
  } catch {
    hasPreviousSitePage = false;
  }
}

document.querySelectorAll("[data-history-back]").forEach((link) => {
  if (!hasPreviousSitePage) return;
  link.addEventListener("click", (event) => {
    event.preventDefault();
    window.history.back();
  });
});

const bookingForm = document.querySelector("#booking-form");

if (bookingForm) {
  bookingForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    const values = new FormData(form);
    const message = encodeURIComponent(
      [
        "Bonjour, je souhaite envoyer une demande à l’équipe de Didier Mavungu.",
        `Nom / organisation : ${values.get("name")}`,
        `Type de demande : ${values.get("requestType")}`,
        `Date souhaitée : ${values.get("date") || "Non précisée"}`,
        `Ville : ${values.get("city") || "Non précisée"}`,
        "",
        values.get("message"),
      ].join("\n"),
    );
    window.location.href = `https://wa.me/243817686705?text=${message}`;
    document.querySelector("#form-note").textContent =
      "WhatsApp va s’ouvrir avec votre demande préremplie. Appuyez sur Envoyer pour la transmettre.";
  });
}

document.querySelector("#year").textContent = String(new Date().getFullYear());

const videoPlayer = document.querySelector("#video-player");
const playerTitle = document.querySelector("#player-title");
const playerStatus = document.querySelector("#player-status");
const externalVideoLink = document.querySelector("#external-video-link");

document.querySelectorAll(".track-card").forEach((track) => {
  track.addEventListener("click", () => {
    const videoId = track.dataset.videoId;
    const title = track.dataset.title;
    const embedUrl = new URL(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`);
    embedUrl.searchParams.set("autoplay", "1");
    embedUrl.searchParams.set("rel", "0");

    videoPlayer.src = embedUrl.href;
    videoPlayer.title = `${title} — Didier Mavungu Officiel`;
    playerTitle.textContent = title;
    externalVideoLink.href = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
    playerStatus.textContent = `${title} se lance dans le lecteur intégré.`;

    document.querySelectorAll(".track-card").forEach((item) => {
      const isActive = item === track;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    });

    videoPlayer.scrollIntoView({ behavior: "smooth", block: "center" });
  });
});
