const menuToggle = document.querySelector("#menu-toggle");
const siteMenu = document.querySelector("#site-menu");
const menuBackdrop = document.querySelector("#menu-backdrop");
const themeToggle = document.querySelector("#theme-toggle");

if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
        console.error("Não foi possível preparar o aplicativo para uso offline:", error);
    });
}

function setTheme(theme) {
    const isLight = theme === "light";
    document.documentElement.dataset.theme = isLight ? "light" : "dark";
    themeToggle.setAttribute("aria-pressed", String(isLight));
    themeToggle.setAttribute("aria-label", isLight ? "Ativar tema escuro" : "Ativar tema claro");
    themeToggle.title = isLight ? "Ativar tema escuro" : "Ativar tema claro";
}

setTheme(localStorage.getItem("siteTheme") === "light" ? "light" : "dark");

function syncActiveMenuItem() {
    if (!siteMenu) {
        return;
    }

    const currentFile = decodeURIComponent(location.pathname)
        .split("/")
        .pop()
        .toLocaleLowerCase("pt-BR") || "index.html";

    siteMenu.querySelectorAll("a[href]").forEach((link) => {
        const linkFile = link.getAttribute("href")
            .split("#")[0]
            .split("/")
            .pop()
            .toLocaleLowerCase("pt-BR");
        const isActive = linkFile === currentFile;
        link.classList.toggle("is-active", isActive);
        if (isActive) {
            link.setAttribute("aria-current", "page");
        } else {
            link.removeAttribute("aria-current");
            link.classList.remove("is-active");
        }
    });
}

syncActiveMenuItem();
window.addEventListener("pageshow", syncActiveMenuItem);

siteMenu.querySelectorAll("a[href]").forEach((link) => {
    link.addEventListener("click", () => {
        siteMenu.querySelectorAll("a[href]").forEach((item) => {
            item.classList.remove("is-active");
            item.removeAttribute("aria-current");
        });
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
        setMenuOpen(false);
    });
});

themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    localStorage.setItem("siteTheme", nextTheme);
    setTheme(nextTheme);
});

function setMenuOpen(isOpen) {
    siteMenu.classList.toggle("is-open", isOpen);
    siteMenu.setAttribute("aria-hidden", String(!isOpen));
    siteMenu.inert = !isOpen;
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Fechar menu" : "Abrir menu");
    menuBackdrop.hidden = !isOpen;

    if (isOpen) {
        siteMenu.querySelector("a").focus();
    } else {
        menuToggle.focus();
    }
}

menuToggle.addEventListener("click", () => {
    setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
});

menuBackdrop.addEventListener("click", () => setMenuOpen(false));

const clientMenuButton = document.querySelector("#open-client-dialog-button");
if (clientMenuButton) {
    clientMenuButton.addEventListener("click", () => {
        setMenuOpen(false);
        if (typeof window.openClientDialog === "function") {
            window.openClientDialog();
        }
    });
}

const locationMenuButton = document.createElement("button");
locationMenuButton.type = "button";
locationMenuButton.id = "open-location-dialog-button";
locationMenuButton.className = "menu-client-button";
locationMenuButton.innerHTML =
    '<span class="menu-item-content">' +
    '<svg class="menu-icon" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12 21s6-5.2 6-12a6 6 0 1 0-12 0c0 6.8 6 12 6 12Z"/>' +
    '<circle cx="12" cy="9" r="2"/>' +
    '</svg>' +
    '<span>Locais de vendas</span>' +
    '</span>';
siteMenu.appendChild(locationMenuButton);

const locationDialog = document.createElement("dialog");
locationDialog.id = "sale-location-dialog";
locationDialog.className = "client-dialog sale-location-dialog";
locationDialog.innerHTML =
    '<form id="sale-location-form">' +
    '<p class="eyebrow">Configuração</p>' +
    '<h2>Locais de vendas</h2>' +
    '<label for="sale-location-title-input">Título do campo</label>' +
    '<input id="sale-location-title-input" type="text" maxlength="40" required>' +
    '<label for="sale-location-name-input">Novo local</label>' +
    '<div class="sale-location-add-row">' +
    '<input id="sale-location-name-input" type="text" maxlength="60" placeholder="Ex.: Loja">' +
    '<button id="add-sale-location-button" type="button">Adicionar</button>' +
    '</div>' +
    '<div id="sale-location-dialog-list" class="sale-location-list" aria-label="Locais cadastrados"></div>' +
    '<div class="quote-item-actions">' +
    '<button id="close-sale-location-button" type="button" class="secondary-button">Fechar</button>' +
    '<button type="submit">Salvar</button>' +
    '</div>' +
    '</form>';
document.body.appendChild(locationDialog);

const saleLocationForm = locationDialog.querySelector("#sale-location-form");
const saleLocationTitleInput = locationDialog.querySelector("#sale-location-title-input");
const saleLocationNameInput = locationDialog.querySelector("#sale-location-name-input");
const addSaleLocationButton = locationDialog.querySelector("#add-sale-location-button");
const saleLocationDialogList = locationDialog.querySelector("#sale-location-dialog-list");
const closeSaleLocationButton = locationDialog.querySelector("#close-sale-location-button");

function getLocations() {
    let locations = [];
    try {
        const savedLocations = JSON.parse(localStorage.getItem("saleLocations"));
        if (Array.isArray(savedLocations)) {
            locations = savedLocations.map((location) => String(location).trim()).filter(Boolean);
        }
    } catch (error) {
        locations = [];
    }
    locations = [...new Set(locations)];
    if (locations.length === 0) {
        locations = ["Loja", "Feira"];
        localStorage.setItem("saleLocations", JSON.stringify(locations));
    }
    return locations;
}

function renderLocationDialog() {
    saleLocationTitleInput.value =
        String(localStorage.getItem("saleLocationTitle") || "Local da venda").trim() || "Local da venda";
    saleLocationDialogList.replaceChildren();
    getLocations().forEach((location) => {
        const chip = document.createElement("span");
        chip.className = "sale-location-chip";
        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.value = location;
        nameInput.maxLength = 60;
        nameInput.setAttribute("aria-label", `Nome do ponto de venda ${location}`);
        nameInput.addEventListener("change", () => {
            const newName = nameInput.value.trim();
            if (!newName || newName === location) {
                nameInput.value = location;
                return;
            }
            const locations = getLocations();
            const index = locations.indexOf(location);
            if (index >= 0) {
                locations[index] = newName;
                localStorage.setItem("saleLocations", JSON.stringify([...new Set(locations)]));
                renameLocationInSales(location, newName);
                window.dispatchEvent(new CustomEvent("saleLocationsChanged"));
                renderLocationDialog();
            }
        });
        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", `Remover ${location}`);
        removeButton.addEventListener("click", () => {
            const locations = getLocations().filter((item) => item !== location);
            localStorage.setItem("saleLocations", JSON.stringify(locations));
            window.dispatchEvent(new CustomEvent("saleLocationsChanged"));
            renderLocationDialog();
        });
        chip.append(nameInput, removeButton);
        saleLocationDialogList.appendChild(chip);
    });
}

function renameLocationInSales(oldName, newName) {
    let products = [];
    try {
        products = JSON.parse(localStorage.getItem("products")) || [];
    } catch (error) {
        return;
    }
    if (!Array.isArray(products)) {
        return;
    }
    products.forEach((product) => {
        const sales = product.history && Array.isArray(product.history.sales)
            ? product.history.sales
            : [];
        sales.forEach((sale) => {
            if (sale.saleLocation === oldName) {
                sale.saleLocation = newName;
            }
        });
    });
    localStorage.setItem("products", JSON.stringify(products));
}

window.openSaleLocationDialog = function openSaleLocationDialog() {
    setMenuOpen(false);
    renderLocationDialog();
    locationDialog.showModal();
};

locationMenuButton.addEventListener("click", window.openSaleLocationDialog);

addSaleLocationButton.addEventListener("click", () => {
    const location = saleLocationNameInput.value.trim();
    if (!location) {
        saleLocationNameInput.focus();
        return;
    }
    const locations = getLocations();
    if (!locations.includes(location)) {
        localStorage.setItem("saleLocations", JSON.stringify([...locations, location]));
    }
    saleLocationNameInput.value = "";
    renderLocationDialog();
});

saleLocationForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = saleLocationTitleInput.value.trim();
    if (!title) {
        saleLocationTitleInput.setCustomValidity("Informe o título do campo.");
        saleLocationTitleInput.reportValidity();
        return;
    }
    saleLocationTitleInput.setCustomValidity("");
    localStorage.setItem("saleLocationTitle", title);
    window.dispatchEvent(new CustomEvent("saleLocationsChanged"));
    locationDialog.close();
});

saleLocationTitleInput.addEventListener("input", () => saleLocationTitleInput.setCustomValidity(""));

closeSaleLocationButton.addEventListener("click", () => locationDialog.close());

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
    }
});

const appAlertDialog = document.querySelector("#app-alert-dialog");
const appAlertTitle = document.querySelector("#app-alert-title");
const appAlertMessage = document.querySelector("#app-alert-message");

window.showAppAlert = function showAppAlert(message, title = "Atenção") {
    if (!appAlertDialog) {
        window.alert(message);
        return;
    }

    appAlertTitle.textContent = title;
    appAlertMessage.textContent = message;
    appAlertDialog.showModal();
};
