const productList = document.querySelector("#product-list");
const codeSearch = document.querySelector("#code-search");
const nameSearch = document.querySelector("#name-search");
const descriptionSearch = document.querySelector("#description-search");
const tagSearch = document.querySelector("#tag-search");
const valueSearch = document.querySelector("#value-search");
const quantitySearch = document.querySelector("#quantity-search");
const quoteItemList = document.querySelector("#quote-item-list");
const quoteTotal = document.querySelector("#quote-total");
const saveQuotePdfButton = document.querySelector("#save-quote-pdf-button");
const printQuoteButton = document.querySelector("#print-quote-button");
const quotePrinterSelect = document.querySelector("#quote-printer-select");
const quotePrintDate = document.querySelector("#quote-print-date");
const quotePrintReceipt = document.querySelector("#quote-print-receipt");
const registerSaleButton = document.querySelector("#register-sale-button");
const quoteActionStatus = document.querySelector("#quote-action-status");
const registerSaleDialog = document.querySelector("#register-sale-dialog");
const registerSaleForm = document.querySelector("#register-sale-form");
const registerSaleSummary = document.querySelector("#register-sale-summary");
const cancelRegisterSaleButton = document.querySelector("#cancel-register-sale-button");
const quoteItemForm = document.querySelector("#quote-item-form");
const quoteItemDialog = document.querySelector("#quote-item-dialog");
const quoteItemDialogTitle = document.querySelector("#quote-item-dialog-title");
const quoteItemValue = document.querySelector("#quote-item-value");
const quoteItemQuantity = document.querySelector("#quote-item-quantity");
const quoteItemQuantityLabel = document.querySelector("#quote-item-quantity-label");
const quoteItemDiscount = document.querySelector("#quote-item-discount");
const quoteItemDiscountPreview = document.querySelector("#quote-item-discount-preview");
const cancelQuoteItemButton = document.querySelector("#cancel-quote-item-button");
const quoteContextMenu = document.querySelector("#quote-context-menu");
const deleteQuoteItemButton = document.querySelector("#delete-quote-item-button");
const productActionMenu = document.querySelector("#product-action-menu");
const addProductFromMenuButton = document.querySelector("#add-product-from-menu-button");
const viewProductHistoryMenuButton = document.querySelector("#view-product-history-menu-button");
const clientDialog = document.querySelector("#client-dialog");
const clientForm = document.querySelector("#client-form");
const clientName = document.querySelector("#client-name");
const saleLocation = document.querySelector("#sale-location");
const saleLocationLabel = document.querySelector("#sale-location-label");
const cancelClientButton = document.querySelector("#cancel-client-button");
const quoteClientMeta = document.querySelector("#quote-client-meta");
const productHistoryDialog = document.querySelector("#product-history-dialog");
const productHistoryTitle = document.querySelector("#product-history-title");
const productHistoryStock = document.querySelector("#product-history-stock");
const productSalesHistory = document.querySelector("#product-sales-history");
const productStockHistory = document.querySelector("#product-stock-history");
const productMovementHistory = document.querySelector("#product-movement-history");
const closeProductHistoryButton = document.querySelector("#close-product-history-button");
const addHistoryProductButton = document.querySelector("#add-history-product-button");

const storedProducts = JSON.parse(localStorage.getItem("products")) || [];
const products = storedProducts.map((product) => ({
    code: product.code || "",
    name: product.name || "",
    description: product.description || "",
    tag: product.tag || "",
    value: product.value ?? 0,
    quantity: product.quantity ?? 0,
    history: normalizeProductHistory(product.history)
}));
const quoteItems = [];
let selectedQuoteProduct = null;
let selectedQuoteProductIndex = null;
let selectedProductRow = null;
let selectedProductIndex = null;
let selectedQuoteItemRow = null;
let selectedQuoteItemIndex = null;
let selectedHistoryProduct = null;
let selectedHistoryProductIndex = null;
let productActionMenuIndex = null;
let currentCustomer = "";
let currentSaleLocation = "";
let currentQuoteDate = null;

function getSaleLocationSettings() {
    const title = String(localStorage.getItem("saleLocationTitle") || "Local da venda").trim() || "Local da venda";
    let locations = [];
    try {
        const savedLocations = JSON.parse(localStorage.getItem("saleLocations"));
        if (Array.isArray(savedLocations)) {
            locations = savedLocations.map((location) => String(location).trim()).filter(Boolean);
        }
    } catch (error) {
        locations = [];
    }
    if (locations.length === 0) {
        locations = ["Loja", "Feira"];
    }
    return { title, locations };
}

function renderSaleLocationOptions() {
    const settings = getSaleLocationSettings();
    const selectedLocation = saleLocation.value || currentSaleLocation;
    saleLocationLabel.textContent = settings.title;
    saleLocation.replaceChildren(new Option(`Selecione o ${settings.title.toLocaleLowerCase("pt-BR")}`, ""));
    settings.locations.forEach((location) => saleLocation.add(new Option(location, location)));
    if (settings.locations.includes(selectedLocation)) {
        saleLocation.value = selectedLocation;
    }
}

function normalizeProductHistory(history) {
    const stock = Array.isArray(history && history.stock) ? history.stock : [];
    const movements = Array.isArray(history && history.movements) ? history.movements : [];
    const legacyMovements = stock
        .filter((event) => event && !event.source &&
            (event.type === "initial" || event.type === "entry" || event.type === "adjustment"))
        .map((event) => ({
            type: event.type === "initial" ? "legacy_stock" : "manual_edit",
            createdAt: event.createdAt,
            changes: [{
                field: "quantity",
                oldValue: event.oldQuantity ?? 0,
                newValue: event.newQuantity ?? event.change ?? 0
            }]
        }));

    return {
        sales: Array.isArray(history && history.sales) ? history.sales : [],
        stock: stock.filter((event) => event &&
            (event.source === "excel" || event.source === "note") &&
            (event.type === "initial" || event.type === "entry")),
        movements: [...movements, ...legacyMovements]
    };
}

function formatMoney(value) {
    return Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function getItemDiscountAmount(item) {
    return Math.round(item.value * item.quantity * item.discountPercent) / 100;
}

function getItemTotal(item) {
    return item.value * item.quantity - getItemDiscountAmount(item);
}

function updateDiscountPreview() {
    const value = Number(quoteItemValue.value);
    const quantity = Number(quoteItemQuantity.value);
    const discountPercent = Number(quoteItemDiscount.value);
    if (!Number.isFinite(value) || !Number.isFinite(quantity) ||
        !Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
        quoteItemDiscountPreview.textContent = "Informe valores válidos para calcular o desconto.";
        return;
    }

    const subtotal = value * quantity;
    const discountAmount = Math.round(subtotal * discountPercent) / 100;
    quoteItemDiscountPreview.textContent =
        `Desconto: ${formatMoney(discountAmount)} • Total com desconto: ${formatMoney(subtotal - discountAmount)}`;
}

function formatQuoteDateTime(date) {
    return `${date.toLocaleDateString("pt-BR")} às ${date.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit"
    })}`;
}

function renderHistoryList(container, events, kind) {
    container.replaceChildren();
    if (events.length === 0) {
        const emptyMessage = document.createElement("p");
        emptyMessage.className = "history-empty";
        emptyMessage.textContent = kind === "sales"
            ? "Nenhuma venda registrada."
            : kind === "movements"
                ? "Nenhuma movimentação manual registrada."
                : "Nenhuma entrada de estoque registrada.";
        container.appendChild(emptyMessage);
        return;
    }

    [...events]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .forEach((entry) => {
            const card = document.createElement("article");
            card.className = "history-entry";
            const heading = document.createElement("strong");
            const details = document.createElement("p");
            const timestamp = document.createElement("time");
            timestamp.dateTime = entry.createdAt;
            timestamp.textContent = formatQuoteDateTime(new Date(entry.createdAt));

            if (kind === "sales") {
                heading.textContent = `${entry.quantity} unidade(s) vendida(s)`;
                details.textContent =
                    `Cliente: ${entry.customer || "Não informado"} • Unitário: ${formatMoney(entry.unitValue || 0)} • ` +
                    `Desconto: ${entry.discountPercent || 0}% (${formatMoney(entry.discountAmount || 0)}) • ` +
                    `Total: ${formatMoney(entry.total || 0)} • Local: ${entry.saleLocation || "Não informado"}`;
            } else if (kind === "movements") {
                heading.textContent = entry.type === "manual_registration"
                    ? "Cadastro manual"
                    : entry.type === "legacy_stock"
                        ? "Registro de estoque anterior"
                        : "Alteração manual";
                details.classList.add("history-entry-change-list");
                (entry.changes || []).forEach((change) => {
                    const changeLine = document.createElement("span");
                    changeLine.textContent = change.field === "value"
                        ? `Valor: ${formatMoney(change.oldValue)} → ${formatMoney(change.newValue)}`
                        : `Quantidade: ${change.oldValue} → ${change.newValue}`;
                    details.appendChild(changeLine);
                });
            } else {
                const changeLabel = entry.change > 0 ? `+${entry.change}` : String(entry.change);
                const entrySource = entry.source === "note" ? "nota" : "planilha";
                heading.textContent = `Entrada por ${entrySource}: ${changeLabel} unidade(s)`;
                details.textContent =
                    `Quantidade anterior: ${entry.oldQuantity} • Total após entrada: ${entry.newQuantity}`;
            }

            card.append(heading, details, timestamp);
            container.appendChild(card);
        });
}

function selectQuoteProductRow(row, productIndex) {
    if (selectedProductRow && selectedProductRow !== row) {
        selectedProductRow.classList.remove("is-selected");
    }
    selectedProductRow = row;
    selectedProductIndex = productIndex;
    row.classList.add("is-selected");
}

function hideProductActionMenu() {
    productActionMenu.hidden = true;
    productActionMenuIndex = null;
}

function showProductActionMenu(row, productIndex, clientX, clientY) {
    selectQuoteProductRow(row, productIndex);
    productActionMenuIndex = productIndex;
    productActionMenu.hidden = false;

    const menuRect = productActionMenu.getBoundingClientRect();
    const left = Math.max(8, Math.min(clientX, window.innerWidth - menuRect.width - 8));
    const top = clientY - menuRect.height - 12 >= 8
        ? clientY - menuRect.height - 12
        : Math.min(clientY + 12, window.innerHeight - menuRect.height - 8);
    productActionMenu.style.left = `${left}px`;
    productActionMenu.style.top = `${Math.max(8, top)}px`;
}

function openProductHistory(product, productIndex) {
    selectedHistoryProduct = product;
    selectedHistoryProductIndex = productIndex;
    const history = normalizeProductHistory(product.history);
    productHistoryTitle.textContent = product.name;
    productHistoryStock.textContent = `Código ${product.code} • Estoque atual: ${product.quantity}`;
    renderHistoryList(productSalesHistory, history.sales, "sales");
    renderHistoryList(productStockHistory, history.stock, "stock");
    renderHistoryList(productMovementHistory, history.movements, "movements");
    productHistoryDialog.showModal();
}

function openClientDialog() {
    clientName.value = currentCustomer;
    renderSaleLocationOptions();
    clientDialog.showModal();
    clientName.focus();
}
window.openClientDialog = openClientDialog;

function renderTagOptions(select) {
    const selectedTag = select.value;
    const tags = [...new Map(products
        .map((product) => String(product.tag || "").trim())
        .filter(Boolean)
        .map((tag) => [tag.toLocaleLowerCase("pt-BR"), tag])).values()]
        .sort((a, b) => a.localeCompare(b, "pt-BR"));

    select.replaceChildren(new Option("Todas as tags", ""));
    tags.forEach((tag) => select.add(new Option(tag, tag)));
    if (tags.includes(selectedTag)) {
        select.value = selectedTag;
    }
}

function renderProducts() {
    hideProductActionMenu();
    renderTagOptions(tagSearch);
    productList.replaceChildren();
    selectedProductRow = null;
    selectedProductIndex = null;
    const filters = {
        code: codeSearch.value.trim().toLowerCase(),
        name: nameSearch.value.trim().toLowerCase(),
        description: descriptionSearch.value.trim().toLowerCase(),
        tag: tagSearch.value.trim().toLowerCase(),
        value: valueSearch.value.trim().toLowerCase(),
        quantity: quantitySearch.value.trim().toLowerCase()
    };

    const filteredProducts = products
        .map((product, index) => ({ product, index }))
        .filter(({ product }) =>
            String(product.code).toLowerCase().includes(filters.code) &&
            String(product.name).toLowerCase().includes(filters.name) &&
            String(product.description).toLowerCase().includes(filters.description) &&
            String(product.tag).toLowerCase().includes(filters.tag) &&
            String(product.value).toLowerCase().includes(filters.value) &&
            String(product.quantity).toLowerCase().includes(filters.quantity)
        );

    if (filteredProducts.length === 0) {
        const row = document.createElement("tr");
        const messageCell = document.createElement("td");
        messageCell.colSpan = 6;
        messageCell.className = "empty-message";
        messageCell.textContent = "Nenhum produto encontrado.";
        row.appendChild(messageCell);
        productList.appendChild(row);
        return;
    }

    filteredProducts.forEach(({ product, index }) => {
        const row = document.createElement("tr");
        row.className = "selectable-product-row";
        row.tabIndex = 0;
        row.setAttribute(
            "aria-label",
            `${product.name}. No celular, mantenha pressionado para adicionar ao orçamento ou ver o histórico. No computador, pressione Ctrl+B para ver o histórico.`
        );
        let longPressTimer = null;
        let pointerOrigin = null;
        let longPressTriggered = false;
        let activePointerType = "";
        let suppressClickUntil = 0;
        row.addEventListener("pointerdown", (event) => {
            if (event.pointerType === "mouse" || event.button !== 0) {
                return;
            }
            activePointerType = event.pointerType;
            pointerOrigin = { x: event.clientX, y: event.clientY };
            longPressTriggered = false;
            longPressTimer = window.setTimeout(() => {
                longPressTimer = null;
                longPressTriggered = true;
                suppressClickUntil = Date.now() + 1000;
                showProductActionMenu(row, index, event.clientX, event.clientY);
            }, 550);
        });
        row.addEventListener("pointermove", (event) => {
            if (longPressTimer !== null && pointerOrigin &&
                Math.hypot(event.clientX - pointerOrigin.x, event.clientY - pointerOrigin.y) > 10) {
                window.clearTimeout(longPressTimer);
                longPressTimer = null;
                pointerOrigin = null;
            }
        });
        const cancelProductLongPress = () => {
            if (longPressTimer !== null) {
                window.clearTimeout(longPressTimer);
                longPressTimer = null;
            }
            pointerOrigin = null;
            activePointerType = "";
        };
        row.addEventListener("pointerup", cancelProductLongPress);
        row.addEventListener("pointercancel", cancelProductLongPress);
        row.addEventListener("contextmenu", (event) => {
            event.preventDefault();
            if (longPressTriggered) {
                return;
            }
            if (activePointerType) {
                suppressClickUntil = Date.now() + 1000;
            }
            showProductActionMenu(row, index, event.clientX, event.clientY);
        });
        row.addEventListener("focus", () => selectQuoteProductRow(row, index));
        row.addEventListener("click", (event) => {
            if (suppressClickUntil) {
                const shouldSuppressClick = Date.now() < suppressClickUntil;
                suppressClickUntil = 0;
                if (shouldSuppressClick) {
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                }
            }
            hideProductActionMenu();
            selectQuoteProductRow(row, index);
            row.focus();
        });
        row.addEventListener("dblclick", () => openQuoteItemDialog(product, index));
        row.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                openQuoteItemDialog(product, index);
            }
        });

        const codeCell = document.createElement("td");
        codeCell.textContent = product.code;

        const nameCell = document.createElement("td");
        nameCell.textContent = product.name;

        const descriptionCell = document.createElement("td");
        descriptionCell.textContent = product.description;

        const tagCell = document.createElement("td");
        tagCell.textContent = product.tag;

        const valueCell = document.createElement("td");
        valueCell.textContent = formatMoney(product.value);

        const quantityCell = document.createElement("td");
        quantityCell.textContent = product.quantity;

        row.append(codeCell, nameCell, descriptionCell, tagCell, valueCell, quantityCell);
        productList.appendChild(row);
    });
}

function getAvailableQuantity(product, productIndex) {
    const stockQuantity = Number(product.quantity);
    if (!Number.isFinite(stockQuantity)) {
        return 0;
    }

    const alreadyAdded = quoteItems
        .filter((item) => item.productIndex === productIndex)
        .reduce((total, item) => total + item.quantity, 0);
    return Math.max(0, Math.floor(stockQuantity - alreadyAdded));
}

function openQuoteItemDialog(product, productIndex) {
    const availableQuantity = getAvailableQuantity(product, productIndex);

    if (availableQuantity < 1) {
        window.showAppAlert("O orçamento já inclui toda a quantidade disponível deste produto.");
        return;
    }

    selectedQuoteProduct = product;
    selectedQuoteProductIndex = productIndex;
    quoteItemDialogTitle.textContent = `Adicionar ${product.name}`;
    quoteItemValue.value = Number(product.value).toFixed(2);
    quoteItemQuantity.max = String(availableQuantity);
    quoteItemQuantity.value = "1";
    quoteItemDiscount.value = "0";
    quoteItemQuantity.setCustomValidity("");
    quoteItemQuantityLabel.textContent = `Quantidade (máximo: ${availableQuantity})`;
    updateDiscountPreview();
    quoteItemDialog.showModal();
    quoteItemValue.focus();
}

function renderQuoteItems() {
    quoteItemList.replaceChildren();
    quoteContextMenu.hidden = true;
    selectedQuoteItemRow = null;
    selectedQuoteItemIndex = null;
    let total = 0;

    quoteItems.forEach((item, index) => {
        const discountAmount = getItemDiscountAmount(item);
        const subtotal = getItemTotal(item);
        total += subtotal;
        const row = document.createElement("tr");
        row.className = "quote-item-row";
        row.tabIndex = 0;
        row.setAttribute(
            "aria-label",
            `${item.name}, quantidade ${item.quantity}. Pressione Delete para apagar do orçamento.`
        );
        row.addEventListener("focus", () => selectQuoteItemRow(row, index));
        row.addEventListener("click", () => {
            selectQuoteItemRow(row, index);
            row.focus();
        });
        row.addEventListener("keydown", (event) => {
            if (event.key === "Delete") {
                event.preventDefault();
                removeQuoteItem(index);
            }
        });
        row.addEventListener("contextmenu", (event) => {
            event.preventDefault();
            selectQuoteItemRow(row, index);
            quoteContextMenu.hidden = false;
            quoteContextMenu.style.left = `${Math.max(0, Math.min(event.clientX, window.innerWidth - 120))}px`;
            quoteContextMenu.style.top = `${Math.max(0, Math.min(event.clientY, window.innerHeight - 48))}px`;
            deleteQuoteItemButton.focus();
        });

        [
            item.name,
            String(item.quantity),
            formatMoney(item.value),
            `${item.discountPercent}% (-${formatMoney(discountAmount)})`,
            formatMoney(subtotal)
        ]
            .forEach((text) => {
                const cell = document.createElement("td");
                cell.textContent = text;
                row.appendChild(cell);
            });

        quoteItemList.appendChild(row);
    });

    if (quoteItems.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.className = "empty-message";
        cell.textContent = "Selecione um produto na lista abaixo para começar o orçamento.";
        row.appendChild(cell);
        quoteItemList.appendChild(row);
    }

    quoteTotal.textContent = formatMoney(total);
    saveQuotePdfButton.disabled = quoteItems.length === 0;
    registerSaleButton.disabled = quoteItems.length === 0;
    renderQuotePrinterOptions();
    printQuoteButton.disabled = quoteItems.length === 0 || !quotePrinterSelect.value;
    quoteActionStatus.textContent = quoteItems.length === 0
        ? "Adicione produtos para salvar em PDF, imprimir ou registrar a venda."
        : getRegisteredPrinters().length === 0
            ? "Cadastre uma impressora pelo menu para habilitar a impressão."
            : !quotePrinterSelect.value
                ? "Selecione uma impressora cadastrada para imprimir."
                : "";
}

function getRegisteredPrinters() {
    const savedPrinters = localStorage.getItem("registeredPrinters");
    if (!savedPrinters) {
        return [];
    }

    const printers = JSON.parse(savedPrinters);
    return Array.isArray(printers)
        ? printers.filter((printer) => printer && typeof printer.name === "string" && typeof printer.ip === "string")
        : [];
}

function renderQuotePrinterOptions() {
    const selectedIp = localStorage.getItem("selectedPrinterIp") || "";
    const printers = getRegisteredPrinters();
    quotePrinterSelect.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = printers.length ? "Selecione uma impressora" : "Cadastre uma impressora";
    quotePrinterSelect.appendChild(placeholder);

    printers.forEach((printer) => {
        const option = document.createElement("option");
        option.value = printer.ip;
        option.textContent = `${printer.name} (${printer.ip})`;
        quotePrinterSelect.appendChild(option);
    });

    quotePrinterSelect.value = printers.some((printer) => printer.ip === selectedIp) ? selectedIp : "";
}

function buildThermalReceiptText() {
    const today = currentQuoteDate || new Date();
    const settings = getSaleLocationSettings();
    const lines = [];
    const separator = "-".repeat(48);
    lines.push("ORCAMENTO");
    lines.push(separator);
    if (currentCustomer) {
        lines.push(`Cliente: ${currentCustomer}`);
    }
    if (currentSaleLocation) {
        lines.push(`${settings.title}: ${currentSaleLocation}`);
    }
    lines.push(`Data: ${formatQuoteDateTime(today)}`);
    lines.push(separator);
    quoteItems.forEach((item) => {
        lines.push(item.name);
        lines.push(`${item.quantity} x ${formatMoney(item.value)}  = ${formatMoney(getItemTotal(item))}`);
        if (item.discountPercent > 0) {
            lines.push(`Desconto ${item.discountPercent}%: -${formatMoney(getItemDiscountAmount(item))}`);
        }
    });
    lines.push(separator);
    const total = quoteItems.reduce((sum, item) => sum + getItemTotal(item), 0);
    lines.push(`TOTAL: ${formatMoney(total)}`);
    lines.push("");
    lines.push("");
    return lines.join("\n");
}

function normalizeThermalText(text) {
    return String(text)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\x20-\x7E\n]/g, "");
}

async function sendThermalReceipt(printer) {
    const text = normalizeThermalText(buildThermalReceiptText());
    try {
        const response = await fetch("http://127.0.0.1:9101/print", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ip: printer.ip,
                port: Number(printer.port || 9100),
                text
            })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(result.message || "Falha ao enviar para a impressora.");
        }
        return result;
    } catch (error) {
        throw new Error("Agente local não respondeu. Inicie printer-agent.ps1 ou use a impressão do Windows.");
    }
}

async function printCurrentQuote() {
    if (quoteItems.length === 0) {
        quoteActionStatus.textContent = "Adicione produtos antes de imprimir o orçamento.";
        return;
    }

    const printer = getRegisteredPrinters().find((item) => item.ip === quotePrinterSelect.value);
    if (!printer) {
        quoteActionStatus.textContent = "Selecione uma impressora cadastrada.";
        return;
    }

    quotePrintDate.textContent = currentCustomer
        ? `Cliente: ${currentCustomer} • ${getSaleLocationSettings().title}: ${currentSaleLocation || "Não informado"} • ${formatQuoteDateTime(currentQuoteDate || new Date())}`
        : `Data e hora: ${formatQuoteDateTime(currentQuoteDate || new Date())}`;
    renderQuotePrintReceipt();
    try {
        await sendThermalReceipt(printer);
        quoteActionStatus.textContent =
            `Orçamento enviado para ${printer.name} (${printer.ip}:${printer.port || 9100}).`;
    } catch (error) {
        quoteActionStatus.textContent =
            `${error.message} Abrindo impressão do Windows para ${printer.name}.`;
        window.print();
    }
}

function renderQuotePrintReceipt() {
    quotePrintReceipt.replaceChildren();

    quoteItems.forEach((item) => {
        const row = document.createElement("div");
        const name = document.createElement("strong");
        const details = document.createElement("div");
        const quantityAndPrice = document.createElement("span");
        const subtotal = document.createElement("strong");

        row.className = "receipt-item";
        name.className = "receipt-item-name";
        name.textContent = item.name;
        details.className = "receipt-item-details";
        quantityAndPrice.textContent = `${item.quantity} x ${formatMoney(item.value)}`;
        subtotal.textContent = formatMoney(getItemTotal(item));
        details.append(quantityAndPrice, subtotal);
        row.append(name, details);

        if (item.discountPercent > 0) {
            const discount = document.createElement("p");
            discount.className = "receipt-item-discount";
            discount.textContent =
                `Desconto ${item.discountPercent}%: -${formatMoney(getItemDiscountAmount(item))}`;
            row.appendChild(discount);
        }

        quotePrintReceipt.appendChild(row);
    });

    const total = document.createElement("div");
    const totalLabel = document.createElement("strong");
    const totalValue = document.createElement("strong");
    total.className = "receipt-total";
    totalLabel.textContent = "TOTAL";
    totalValue.textContent = formatMoney(
        quoteItems.reduce((sum, item) => sum + getItemTotal(item), 0)
    );
    total.append(totalLabel, totalValue);
    quotePrintReceipt.appendChild(total);
}

function saveQuoteAsPdf() {
    if (quoteItems.length === 0) {
        quoteActionStatus.textContent = "Adicione produtos para salvar em PDF.";
        return;
    }

    if (!window.pdfMake || !window.pdfMake.vfs) {
        quoteActionStatus.textContent = "A biblioteca para gerar PDF não foi carregada.";
        window.showAppAlert("Não foi possível gerar o PDF. Verifique a conexão e tente novamente.");
        return;
    }

    try {
        const today = new Date();
        const filenameDate = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");
        const total = quoteItems.reduce((sum, item) => sum + getItemTotal(item), 0);
        const documentDefinition = {
            info: { title: "Orçamento" },
            pageSize: "A4",
            pageMargins: [40, 45, 40, 45],
            defaultStyle: { font: "Roboto", fontSize: 10 },
            content: [
                { text: "Orçamento", style: "title" },
                ...(currentCustomer
                    ? [{ text: `Cliente: ${currentCustomer}`, style: "customer" }]
                    : []),
                ...(currentSaleLocation
                    ? [{ text: `${getSaleLocationSettings().title}: ${currentSaleLocation}`, style: "customer" }]
                    : []),
                {
                    text: `Data e hora: ${formatQuoteDateTime(currentQuoteDate || today)}`,
                    style: "date"
                },
                {
                    table: {
                        headerRows: 1,
                        keepWithHeaderRows: 1,
                        widths: ["auto", "*", 55, 75, 82, 82],
                        body: [
                            [
                                { text: "Código", style: "tableHeader" },
                                { text: "Produto", style: "tableHeader" },
                                { text: "Quantidade", style: "tableHeader", alignment: "right" },
                                { text: "Valor unitário", style: "tableHeader", alignment: "right" },
                                { text: "Desconto", style: "tableHeader", alignment: "right" },
                                { text: "Subtotal", style: "tableHeader", alignment: "right" }
                            ],
                            ...quoteItems.map((item) => [
                                String(item.code || ""),
                                String(item.name || ""),
                                { text: String(item.quantity), alignment: "right" },
                                { text: formatMoney(item.value), alignment: "right" },
                                {
                                    text: `${item.discountPercent}% (-${formatMoney(getItemDiscountAmount(item))})`,
                                    alignment: "right"
                                },
                                { text: formatMoney(getItemTotal(item)), alignment: "right" }
                            ])
                        ]
                    },
                    layout: {
                        hLineWidth: () => 0.5,
                        vLineWidth: () => 0,
                        hLineColor: () => "#DDE1E6",
                        fillColor: (rowIndex) => rowIndex === 0
                            ? "#C62828"
                            : rowIndex % 2 === 0 ? "#F7F8FA" : null,
                        paddingLeft: () => 6,
                        paddingRight: () => 6,
                        paddingTop: () => 6,
                        paddingBottom: () => 6
                    }
                },
                { text: `Total: ${formatMoney(total)}`, style: "total" }
            ],
            styles: {
                title: { fontSize: 18, bold: true, color: "#C62828", margin: [0, 0, 0, 8] },
                customer: { fontSize: 11, bold: true, color: "#20242A", margin: [0, 0, 0, 4] },
                date: { fontSize: 10, color: "#5A5A5A", margin: [0, 0, 0, 16] },
                tableHeader: { bold: true, color: "#FFFFFF" },
                total: { fontSize: 12, bold: true, color: "#C62828", alignment: "right", margin: [0, 12, 0, 0] }
            },
            footer: (currentPage, pageCount) => ({
                text: `Página ${currentPage} de ${pageCount}`,
                alignment: "right",
                margin: [40, 0, 40, 20],
                fontSize: 8,
                color: "#777777"
            })
        };
        const customerFilename = currentCustomer
            ? `_${currentCustomer.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "").toLowerCase()}`
            : "";
        window.pdfMake.createPdf(documentDefinition).download(`orcamento${customerFilename}_${filenameDate}.pdf`);
        quoteActionStatus.textContent = "PDF do orçamento salvo.";
    } catch (error) {
        quoteActionStatus.textContent = `Não foi possível gerar o PDF: ${error.message}`;
        window.showAppAlert(quoteActionStatus.textContent);
    }
}

function openRegisterSaleDialog() {
    if (!currentCustomer || !currentSaleLocation) {
        openClientDialog();
        return;
    }

    const total = quoteItems.reduce((sum, item) => sum + getItemTotal(item), 0);
    registerSaleSummary.textContent =
        `Cliente: ${currentCustomer} • Local: ${currentSaleLocation} • ${quoteItems.length} item(ns) • Total: ${formatMoney(total)}`;
    registerSaleDialog.showModal();
}

function registerCurrentSale() {
    if (!currentCustomer || !currentSaleLocation || quoteItems.length === 0) {
        return false;
    }

    const latestProducts = JSON.parse(localStorage.getItem("products")) || [];
    const updatedProducts = latestProducts.map((product) => ({
        ...product,
        history: normalizeProductHistory(product.history)
    }));
    const quantitiesByProduct = new Map();

    quoteItems.forEach((item) => {
        quantitiesByProduct.set(
            item.productIndex,
            (quantitiesByProduct.get(item.productIndex) || 0) + item.quantity
        );
    });

    for (const [productIndex, quantity] of quantitiesByProduct) {
        const product = updatedProducts[productIndex];
        const quoteProduct = products[productIndex];
        if (!product || !quoteProduct ||
            product.code !== quoteProduct.code ||
            product.name !== quoteProduct.name) {
            window.showAppAlert("A lista de produtos foi alterada. Atualize a página antes de registrar a venda.");
            return false;
        }

        if (!Number.isInteger(Number(product.quantity)) || Number(product.quantity) < quantity) {
            window.showAppAlert(`Estoque insuficiente para ${product.name}. Atualize a página e revise o orçamento.`);
            return false;
        }
    }

    const saleDate = new Date();
    const createdAt = saleDate.toISOString();
    const saleId = `${createdAt}-${Math.random().toString(36).slice(2)}`;
    quoteItems.forEach((item) => {
        const product = updatedProducts[item.productIndex];
        const oldQuantity = Number(product.quantity);
        const newQuantity = oldQuantity - item.quantity;
        const history = normalizeProductHistory(product.history);
        history.sales.push({
            type: "sale",
            saleId,
            createdAt,
            customer: currentCustomer,
            saleLocation: currentSaleLocation,
            quantity: item.quantity,
            unitValue: item.value,
            discountPercent: item.discountPercent,
            discountAmount: getItemDiscountAmount(item),
            total: getItemTotal(item)
        });
        product.quantity = newQuantity;
        product.history = history;
    });

    try {
        localStorage.setItem("products", JSON.stringify(updatedProducts));
    } catch (error) {
        window.showAppAlert(`Não foi possível salvar a venda e atualizar o estoque: ${error.message}`);
        return false;
    }

    products.splice(0, products.length, ...updatedProducts.map((product) => ({
        code: product.code || "",
        name: product.name || "",
        description: product.description || "",
        tag: product.tag || "",
        value: product.value ?? 0,
        quantity: product.quantity ?? 0,
        history: normalizeProductHistory(product.history)
    })));
    quoteItems.splice(0, quoteItems.length);
    selectedProductRow = null;
    registerSaleDialog.close();
    const completedCustomer = currentCustomer;
    const completedLocation = currentSaleLocation;
    currentCustomer = "";
    currentSaleLocation = "";
    quoteClientMeta.textContent = "Cliente e local não informados";
    renderProducts();
    renderQuoteItems();
    quoteActionStatus.textContent =
        `Venda registrada para ${completedCustomer} em ${completedLocation} em ${formatQuoteDateTime(saleDate)}. Estoque atualizado.`;
    return true;
}

function selectQuoteItemRow(row, index) {
    if (selectedQuoteItemRow) {
        selectedQuoteItemRow.classList.remove("is-selected");
    }
    selectedQuoteItemRow = row;
    selectedQuoteItemIndex = index;
    row.classList.add("is-selected");
}

function removeQuoteItem(index) {
    if (index === null || index < 0 || index >= quoteItems.length) {
        return;
    }
    quoteItems.splice(index, 1);
    renderQuoteItems();
}

quoteItemForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!selectedQuoteProduct || selectedQuoteProductIndex === null) {
        return;
    }

    const value = Number(quoteItemValue.value);
    const quantity = Number(quoteItemQuantity.value);
    const discountPercent = Number(quoteItemDiscount.value);
    const availableQuantity = getAvailableQuantity(selectedQuoteProduct, selectedQuoteProductIndex);

    if (!Number.isFinite(value) || value < 0) {
        window.showAppAlert("Informe um valor unitário válido.");
        return;
    }

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > availableQuantity) {
        quoteItemQuantity.max = String(Math.max(0, availableQuantity));
        window.showAppAlert(`A quantidade não pode ultrapassar o estoque disponível (${Math.max(0, availableQuantity)}).`);
        return;
    }

    if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
        quoteItemDiscount.setCustomValidity("O desconto deve estar entre 0% e 100%.");
        quoteItemDiscount.reportValidity();
        return;
    }

    quoteItemDiscount.setCustomValidity("");
    quoteItems.push({
        productIndex: selectedQuoteProductIndex,
        code: selectedQuoteProduct.code,
        name: selectedQuoteProduct.name,
        value,
        quantity,
        discountPercent
    });
    renderQuoteItems();
    quoteItemDialog.close();
});

quoteItemQuantity.addEventListener("input", () => {
    const exceedsStock = Number(quoteItemQuantity.value) > Number(quoteItemQuantity.max);
    quoteItemQuantity.setCustomValidity(
        exceedsStock ? `A quantidade máxima disponível é ${quoteItemQuantity.max}.` : ""
    );
    updateDiscountPreview();
});

quoteItemValue.addEventListener("input", updateDiscountPreview);
quoteItemDiscount.addEventListener("input", () => {
    quoteItemDiscount.setCustomValidity("");
    updateDiscountPreview();
});

cancelQuoteItemButton.addEventListener("click", () => quoteItemDialog.close());
saveQuotePdfButton.addEventListener("click", saveQuoteAsPdf);
printQuoteButton.addEventListener("click", printCurrentQuote);
quotePrinterSelect.addEventListener("change", () => {
    localStorage.setItem("selectedPrinterIp", quotePrinterSelect.value);
    renderQuoteItems();
});
registerSaleButton.addEventListener("click", openRegisterSaleDialog);
registerSaleForm.addEventListener("submit", (event) => {
    event.preventDefault();
    registerCurrentSale();
});
cancelRegisterSaleButton.addEventListener("click", () => registerSaleDialog.close());
quoteItemDialog.addEventListener("close", () => {
    selectedQuoteProduct = null;
    selectedQuoteProductIndex = null;
    quoteItemForm.reset();
    quoteItemDiscount.setCustomValidity("");
});

closeProductHistoryButton.addEventListener("click", () => productHistoryDialog.close());
addProductFromMenuButton.addEventListener("click", () => {
    const productIndex = productActionMenuIndex;
    hideProductActionMenu();
    if (productIndex !== null && products[productIndex]) {
        openQuoteItemDialog(products[productIndex], productIndex);
    }
});
viewProductHistoryMenuButton.addEventListener("click", () => {
    const productIndex = productActionMenuIndex;
    hideProductActionMenu();
    if (productIndex !== null && products[productIndex]) {
        openProductHistory(products[productIndex], productIndex);
    }
});
addHistoryProductButton.addEventListener("click", () => {
    const product = selectedHistoryProduct;
    const productIndex = selectedHistoryProductIndex;
    productHistoryDialog.close();
    if (product && productIndex !== null) {
        openQuoteItemDialog(product, productIndex);
    }
});
productHistoryDialog.addEventListener("close", () => {
    selectedHistoryProduct = null;
    selectedHistoryProductIndex = null;
});

deleteQuoteItemButton.addEventListener("click", () => {
    removeQuoteItem(selectedQuoteItemIndex);
});

cancelClientButton.addEventListener("click", () => clientDialog.close());

clientForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = clientName.value.trim();
    const location = saleLocation.value;
    if (!name) {
        clientName.setCustomValidity("Informe o nome do cliente.");
        clientName.reportValidity();
        return;
    }
    if (!location) {
        saleLocation.setCustomValidity("Selecione o local da venda.");
        saleLocation.reportValidity();
        return;
    }

    clientName.setCustomValidity("");
    saleLocation.setCustomValidity("");
    currentCustomer = name;
    currentSaleLocation = location;
    currentQuoteDate = new Date();
    localStorage.setItem("lastSaleLocation", currentSaleLocation);
    quoteClientMeta.textContent =
        `${currentCustomer} • ${getSaleLocationSettings().title}: ${currentSaleLocation} • ${formatQuoteDateTime(currentQuoteDate)}`;
    clientDialog.close();
});

clientName.addEventListener("input", () => clientName.setCustomValidity(""));
saleLocation.addEventListener("change", () => saleLocation.setCustomValidity(""));

document.addEventListener("keydown", (event) => {
    if (event.key === "F1") {
        event.preventDefault();
        if (!clientDialog.open) {
            openClientDialog();
        }
        return;
    }

    if (event.ctrlKey && event.key.toLowerCase() === "b") {
        event.preventDefault();
        if (clientDialog.open || quoteItemDialog.open || registerSaleDialog.open) {
            return;
        }
        if (selectedProductIndex === null) {
            quoteActionStatus.textContent = "Selecione um produto e pressione Ctrl+B para ver o histórico.";
            return;
        }
        if (!productHistoryDialog.open) {
            openProductHistory(products[selectedProductIndex], selectedProductIndex);
        }
    }
});

document.addEventListener("click", (event) => {
    if (!quoteContextMenu.hidden && !quoteContextMenu.contains(event.target)) {
        quoteContextMenu.hidden = true;
    }
    if (!productActionMenu.hidden && !productActionMenu.contains(event.target)) {
        hideProductActionMenu();
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        if (!productActionMenu.hidden) {
            hideProductActionMenu();
            if (selectedProductRow) {
                selectedProductRow.focus();
            }
        }
        if (!quoteContextMenu.hidden) {
            quoteContextMenu.hidden = true;
            if (selectedQuoteItemRow) {
                selectedQuoteItemRow.focus();
            }
        }
    }
});

[codeSearch, nameSearch, descriptionSearch, valueSearch, quantitySearch]
    .forEach((filter) => filter.addEventListener("input", renderProducts));
tagSearch.addEventListener("change", renderProducts);

renderProducts();
renderQuoteItems();
renderSaleLocationOptions();

window.addEventListener("saleLocationsChanged", () => {
    if (saleLocation) {
        renderSaleLocationOptions();
    }
});

window.addEventListener("pageshow", () => {
    const latestProducts = JSON.parse(localStorage.getItem("products")) || [];
    products.splice(0, products.length, ...latestProducts.map((product) => ({
        code: product.code || "",
        name: product.name || "",
        description: product.description || "",
        tag: product.tag || "",
        value: product.value ?? 0,
        quantity: product.quantity ?? 0,
        history: normalizeProductHistory(product.history)
    })));
    renderProducts();
    renderQuoteItems();
});

window.addEventListener("storage", (event) => {
    if (event.key === "registeredPrinters" || event.key === "selectedPrinterIp") {
        renderQuoteItems();
    }
});
