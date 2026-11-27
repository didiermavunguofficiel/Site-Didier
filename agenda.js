const agendaList = document.querySelector('[data-agenda-items="upcoming"]');
const archiveList = document.querySelector("[data-agenda-archive]");
const categories = {
  concert: "Concert & spectacle",
  album: "Sortie musicale",
  media: "Média & rencontre",
  programme: "Programme",
};
const actions = {
  reserve: "Réserver",
  free: "Entrée libre",
  info: "Plus d’infos",
};
const optionalTextFields = [
  "city",
  "status",
  "description",
  "info_label",
  "info_url",
];

function validateAgendaItem(item) {
  if (
    !item ||
    !Object.prototype.hasOwnProperty.call(categories, item.category) ||
    typeof item.title !== "string" ||
    !item.title.trim() ||
    typeof item.date !== "string" ||
    !item.date.trim() ||
    typeof item.time !== "string" ||
    !item.time.trim() ||
    typeof item.venue !== "string" ||
    !item.venue.trim() ||
    !Object.prototype.hasOwnProperty.call(actions, item.action_type)
  ) {
    throw new TypeError("Une annonce doit avoir un titre, une date, une heure, un lieu et une action valides.");
  }

  for (const field of optionalTextFields) {
    if (item[field] !== undefined && typeof item[field] !== "string") {
      throw new TypeError(`Le champ « ${field} » doit être du texte.`);
    }
  }

  for (const field of ["published", "archived"]) {
    if (item[field] !== undefined && typeof item[field] !== "boolean") {
      throw new TypeError(`Le champ « ${field} » doit être vrai ou faux.`);
    }
  }

  if (item.info_url) {
    let url;
    try {
      url = new URL(item.info_url);
    } catch {
      throw new TypeError("Le lien d’information n’est pas une adresse valide.");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new TypeError("Le lien d’information doit utiliser HTTP ou HTTPS.");
    }
  }
}

function getActionUrl(item) {
  if (item.action_type === "reserve") return "tel:*1122%23";
  if (item.action_type === "info" && item.info_url) return item.info_url;

  const messageByAction = {
    free: `Bonjour, je souhaite confirmer les modalités d’accès libre pour ${item.title} le ${item.date}.`,
    info: `Bonjour, je souhaite plus d’informations sur ${item.title}.`,
  };
  return `https://wa.me/243817686705?text=${encodeURIComponent(messageByAction[item.action_type])}`;
}

function createAgendaEntry(item, { archived = false } = {}) {
  const article = document.createElement("article");
  article.className = "program-entry";

  const date = document.createElement("div");
  date.className = "program-entry-date";
  const dateLabel = document.createElement("span");
  dateLabel.className = "agenda-field-label";
  dateLabel.textContent = "Date";
  const dateValue = document.createElement("strong");
  dateValue.textContent = item.date || "À confirmer";
  date.append(dateLabel, dateValue);
  if (item.time) {
    const time = document.createElement("span");
    time.className = "program-entry-time";
    time.textContent = item.time;
    date.append(time);
  }
  article.append(date);

  const event = document.createElement("div");
  event.className = "program-entry-event";
  const eventLabel = document.createElement("span");
  eventLabel.className = "agenda-field-label";
  eventLabel.textContent = "Événement";
  event.append(eventLabel);
  const category = document.createElement("span");
  category.className = "program-entry-category";
  category.textContent = categories[item.category];
  event.append(category);
  const title = document.createElement("h3");
  title.textContent = item.title;
  event.append(title);

  if (item.status) {
    const status = document.createElement("p");
    status.className = "program-entry-status";
    status.textContent = item.status;
    event.append(status);
  }

  if (item.description) {
    const description = document.createElement("p");
    description.className = "program-entry-description";
    description.textContent = item.description;
    event.append(description);
  }
  article.append(event);

  const location = document.createElement("div");
  location.className = "program-entry-location";
  const locationLabel = document.createElement("span");
  locationLabel.className = "agenda-field-label";
  locationLabel.textContent = "Lieu";
  const locationValue = document.createElement("span");
  locationValue.textContent = [item.city, item.venue].filter(Boolean).join(" · ") || "Lieu à confirmer";
  location.append(locationLabel, locationValue);
  article.append(location);

  const actionCell = document.createElement("div");
  actionCell.className = "program-entry-action-cell";
  const actionLabel = document.createElement("span");
  actionLabel.className = "agenda-field-label";
  actionLabel.textContent = archived ? "Statut" : "Accès / action";
  actionCell.append(actionLabel);

  if (archived) {
    const archiveStatus = document.createElement("span");
    archiveStatus.className = "program-entry-archived";
    archiveStatus.textContent = "Terminé";
    actionCell.append(archiveStatus);
  } else {
    const action = document.createElement("a");
    action.className = "program-entry-action";
    action.textContent = actions[item.action_type];
    action.href = getActionUrl(item);
    action.target = "_blank";
    action.rel = "noopener noreferrer";
    actionCell.append(action);

    if (item.action_type === "reserve") {
      const paymentNote = document.createElement("span");
      paymentNote.className = "program-entry-payment-note";
      paymentNote.textContent = "M-Pesa · *1122# · +243 817 686 705";
      actionCell.append(paymentNote);
    }

    if (item.info_url && item.action_type !== "info") {
      const info = document.createElement("a");
      info.className = "program-entry-info";
      info.textContent = item.info_label || "Plus d’infos";
      info.href = item.info_url;
      info.target = "_blank";
      info.rel = "noopener noreferrer";
      actionCell.append(info);
    }
  }

  article.append(actionCell);
  return article;
}

async function loadAgenda() {
  const response = await fetch("data/agenda.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Impossible de charger l’agenda (${response.status}).`);
  }

  const data = await response.json();
  if (!data || !Array.isArray(data.items)) {
    throw new TypeError("Le fichier d’agenda doit contenir une liste « items ».");
  }

  for (const list of [agendaList, archiveList]) {
    if (!list) continue;
    list.replaceChildren();
  }

  for (const item of data.items) {
    validateAgendaItem(item);
    if (item.published === false) continue;
    if (item.archived) {
      archiveList.append(createAgendaEntry(item, { archived: true }));
    } else {
      agendaList.append(createAgendaEntry(item));
    }
  }

  if (!agendaList.querySelector(".program-entry")) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "program-empty";
    emptyMessage.textContent = "Aucune annonce à venir pour le moment.";
    agendaList.replaceChildren(emptyMessage);
  }

  if (!archiveList.querySelector(".program-entry")) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "program-empty";
    emptyMessage.textContent = "Les dates passées seront ajoutées ici.";
    archiveList.replaceChildren(emptyMessage);
  }
}

loadAgenda().catch((error) => {
  console.error("Échec du chargement des annonces de l’agenda.", error);
  for (const list of [agendaList, archiveList]) {
    if (!list) continue;
    const errorMessage = document.createElement("p");
    errorMessage.className = "program-error";
    errorMessage.textContent = "Les annonces ne peuvent pas être chargées pour le moment.";
    list.replaceChildren(errorMessage);
  }
});
