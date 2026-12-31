const barcodeForm = document.querySelector("#barcode-form");
const barcodeInput = document.querySelector("#barcode-input");
const barcodeStatus = document.querySelector("#barcode-status");
const barcodeCustomer = document.querySelector("#barcode-customer");
const barcodeItemList = document.querySelector("#barcode-item-list");
const barcodeTotal = document.querySelector("#barcode-total");
const finalizeBarcodeSaleButton = document.querySelector("#finalize-barcode-sale-button");
const clearBarcodeSaleButton = document.querySelector("#clear-barcode-sale-button");
const barcodeSaleStatus = document.querySelector("#barcode-sale-status");
const barcodeConfirmDialog = document.querySelector("#barcode-confirm-dialog");
const barcodeConfirmForm = document.querySelector("#barcode-confirm-form");
const barcodeConfirmSummary = document.querySelector("#barcode-confirm-summary");
const cancelBarcodeSaleButton = document.querySelector("#cancel-barcode-sale-button");
const barcodeCameraToggle = document.querySelector("#barcode-camera-toggle");
const barcodeCameraPanel = document.querySelector("#barcode-camera-panel");
const barcodeCameraPreview = document.querySelector("#barcode-camera-preview");
const barcodeCameraVideo = document.querySelector("#barcode-camera-video");
const barcodeCameraStatus = document.querySelector("#barcode-camera-status");
const barcodeItems = [];
let barcodeCameraLibraryPromise = null;
let barcodeCameraControls = null;
let barcodeCameraIsActive = false;
let lastCameraBarcode = "";
let lastCameraReadAt = 0;

function normalizeBarcode(value) {
    return String(value ?? "").trim().toLocaleLowerCase("pt-BR");
}

function formatBarcodeMoney(value) {
    return Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function formatBarcodeDateTime(date) {
    return `${date.toLocaleDateString("pt-BR")} às ${date.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit"
    })}`;
}

function readProducts() {
    const savedProducts = localStorage.getItem("products");
    if (!savedProducts) {
        return [];
    }

    const products = JSON.parse(savedProducts);
    if (!Array.isArray(products)) {
        throw new Error("O cadastro de produtos está em um formato inválido.");
    }
    return products;
}

function findProductByBarcode(barcode) {
    const normalizedBarcode = normalizeBarcode(barcode);
    if (!normalizedBarcode) {
        throw new Error("Leia ou digite um código de barras.");
    }

    const matches = readProducts().filter((product) =>
        normalizeBarcode(product.code) === normalizedBarcode
    );
    if (matches.length === 0) {
        throw new Error(`O código “${String(barcode).trim()}” não foi encontrado no cadastro.`);
    }
    if (matches.length > 1) {
        throw new Error("Este código está associado a mais de um produto. Corrija o cadastro antes de continuar.");
    }
    return matches[0];
}

function setBarcodeStatus(message, isError = false) {
    barcodeStatus.textContent = message;
    barcodeStatus.classList.toggle("is-error", isError);
}

function createCell(text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    return cell;
}

function createQuantityButton(action, code, label, text) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "secondary-button";
    button.dataset.action = action;
    button.dataset.code = code;
    button.setAttribute("aria-label", label);
    button.textContent = text;
    return button;
}

function renderBarcodeItems() {
    barcodeItemList.replaceChildren();
    if (barcodeItems.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 6;
        cell.className = "empty-message";
        cell.textContent = "Leia o código de um produto para começar.";
        row.appendChild(cell);
        barcodeItemList.appendChild(row);
    } else {
        barcodeItems.forEach((item) => {
            const row = document.createElement("tr");
            row.append(
                createCell(item.code),
                createCell(item.name),
                createCell(String(item.quantity)),
                createCell(formatBarcodeMoney(item.value)),
                createCell(formatBarcodeMoney(item.quantity * item.value))
            );

            const actionsCell = document.createElement("td");
            actionsCell.className = "barcode-row-actions";
            actionsCell.append(
                createQuantityButton("decrease", item.code, `Diminuir ${item.name}`, "−"),
                createQuantityButton("increase", item.code, `Aumentar ${item.name}`, "+"),
                createQuantityButton("remove", item.code, `Remover ${item.name}`, "Remover")
            );
            row.appendChild(actionsCell);
            barcodeItemList.appendChild(row);
        });
    }

    const total = barcodeItems.reduce((sum, item) => sum + item.quantity * item.value, 0);
    barcodeTotal.textContent = formatBarcodeMoney(total);
    finalizeBarcodeSaleButton.disabled = barcodeItems.length === 0;
    clearBarcodeSaleButton.disabled = barcodeItems.length === 0;
}

function loadBarcodeCameraLibrary() {
    if (window.ZXingBrowser && window.ZXingBrowser.BrowserMultiFormatReader) {
        return Promise.resolve(window.ZXingBrowser);
    }
    if (barcodeCameraLibraryPromise) {
        return barcodeCameraLibraryPromise;
    }

    barcodeCameraLibraryPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        const timeoutId = window.setTimeout(() => {
            script.remove();
            reject(new Error("O carregamento do leitor da câmera demorou demais."));
        }, 15000);
        script.src = "https://unpkg.com/@zxing/browser@0.2.1/umd/zxing-browser.min.js";
        script.async = true;
        script.onload = () => {
            window.clearTimeout(timeoutId);
            if (window.ZXingBrowser && window.ZXingBrowser.BrowserMultiFormatReader) {
                resolve(window.ZXingBrowser);
                return;
            }
            reject(new Error("A biblioteca de leitura da câmera não ficou disponível."));
        };
        script.onerror = () => {
            window.clearTimeout(timeoutId);
            script.remove();
            reject(new Error("Não foi possível carregar o leitor da câmera. Verifique a conexão."));
        };
        document.head.appendChild(script);
    }).catch((error) => {
        barcodeCameraLibraryPromise = null;
        throw error;
    });

    return barcodeCameraLibraryPromise;
}

function setBarcodeCameraStatus(message, isError = false) {
    barcodeCameraStatus.textContent = message;
    barcodeCameraStatus.classList.toggle("is-error", isError);
}

function stopBarcodeCameraAfterError(message) {
    stopBarcodeCamera(message, true);
}

function setBarcodeCameraError(message) {
    barcodeCameraPanel.hidden = false;
    barcodeCameraPreview.hidden = true;
    setBarcodeCameraStatus(message, true);
}

function handleBarcodeCameraResult(result, error) {
    if (!barcodeCameraIsActive) {
        return;
    }
    if (result) {
        const barcode = result.getText();
        const now = Date.now();
        if (barcode && (barcode !== lastCameraBarcode || now - lastCameraReadAt > 1200)) {
            lastCameraBarcode = barcode;
            lastCameraReadAt = now;
            const wasAdded = addBarcodeItem(barcode);
            setBarcodeCameraStatus(wasAdded
                ? "Código adicionado. Afaste o produto e aproxime-o novamente para ler outra unidade."
                : "Código detectado, mas não adicionado. Confira a mensagem acima.");
        } else if (barcode === lastCameraBarcode) {
            lastCameraReadAt = now;
        }
        return;
    }

    if (!error) {
        return;
    }
    if (["NotFoundException", "ChecksumException", "FormatException"].includes(error.name)) {
        if (lastCameraReadAt && Date.now() - lastCameraReadAt > 900) {
            lastCameraBarcode = "";
            lastCameraReadAt = 0;
        }
        return;
    }

    stopBarcodeCameraAfterError(`A leitura pela câmera foi interrompida: ${error.message || error.name}.`);
}

function getCameraErrorMessage(error) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
        return "Acesso à câmera bloqueado. Permita o uso da câmera nas configurações do navegador.";
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
        return "Nenhuma câmera foi encontrada neste dispositivo.";
    }
    if (error.name === "NotReadableError" || error.name === "TrackStartError") {
        return "A câmera não pôde ser iniciada. Feche outros aplicativos que possam estar usando-a.";
    }
    return `Não foi possível iniciar a câmera: ${error.message || error.name}.`;
}

async function startBarcodeCamera() {
    if (!window.isSecureContext) {
        setBarcodeCameraError("A câmera requer uma página segura, aberta por HTTPS ou localhost.");
        return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
        setBarcodeCameraError("Este navegador não permite acesso à câmera.");
        return;
    }

    barcodeCameraToggle.disabled = true;
    barcodeCameraPanel.hidden = false;
    barcodeCameraPreview.hidden = false;
    setBarcodeCameraStatus("Carregando leitor e solicitando acesso à câmera...");
    try {
        const ZXingBrowser = await loadBarcodeCameraLibrary();
        const reader = new ZXingBrowser.BrowserMultiFormatReader(undefined, {
            delayBetweenScanAttempts: 300,
            delayBetweenScanSuccess: 400
        });
        barcodeCameraIsActive = true;
        lastCameraBarcode = "";
        lastCameraReadAt = 0;
        const controls = await reader.decodeFromConstraints(
            {
                audio: false,
                video: { facingMode: { ideal: "environment" } }
            },
            barcodeCameraVideo,
            handleBarcodeCameraResult
        );
        if (!barcodeCameraIsActive) {
            await controls.stop();
            return;
        }
        barcodeCameraControls = controls;
        barcodeCameraToggle.textContent = "Desligar câmera";
        barcodeCameraToggle.setAttribute("aria-expanded", "true");
        barcodeCameraToggle.disabled = false;
        setBarcodeCameraStatus("Câmera ligada. Aponte para o código de barras.");
    } catch (error) {
        barcodeCameraIsActive = false;
        barcodeCameraToggle.textContent = "Usar câmera";
        barcodeCameraToggle.setAttribute("aria-expanded", "false");
        setBarcodeCameraError(
            error.name === "Error"
                ? error.message
                : getCameraErrorMessage(error)
        );
    } finally {
        barcodeCameraToggle.disabled = false;
    }
}

async function stopBarcodeCamera(statusMessage = "Câmera desligada.", isError = false) {
    barcodeCameraIsActive = false;
    const controls = barcodeCameraControls;
    const cameraTracks = barcodeCameraVideo.srcObject instanceof MediaStream
        ? barcodeCameraVideo.srcObject.getVideoTracks()
        : [];
    barcodeCameraControls = null;
    if (controls) {
        try {
            await controls.stop();
        } catch (error) {
            if (cameraTracks.length === 0 || cameraTracks.some((track) => track.readyState !== "ended")) {
                statusMessage = `A câmera foi desligada, mas houve um erro ao liberar o dispositivo: ${error.message}`;
                isError = true;
            }
        }
    }

    barcodeCameraVideo.srcObject = null;
    barcodeCameraPanel.hidden = isError;
    barcodeCameraPreview.hidden = isError;
    barcodeCameraToggle.textContent = "Usar câmera";
    barcodeCameraToggle.setAttribute("aria-expanded", "false");
    barcodeCameraToggle.disabled = false;
    setBarcodeCameraStatus(statusMessage, isError);
}

function addBarcodeItem(barcode) {
    let product;
    try {
        product = findProductByBarcode(barcode);
    } catch (error) {
        setBarcodeStatus(error.message, true);
        return false;
    }

    const quantityInStock = Number(product.quantity);
    const unitValue = Number(product.value);
    if (!Number.isInteger(quantityInStock) || quantityInStock < 0) {
        setBarcodeStatus(`O estoque de ${product.name} está inválido. Corrija o cadastro do produto.`, true);
        return false;
    }
    if (!Number.isFinite(unitValue) || unitValue < 0) {
        setBarcodeStatus(`O valor de ${product.name} está inválido. Corrija o cadastro do produto.`, true);
        return false;
    }

    const item = barcodeItems.find((entry) => normalizeBarcode(entry.code) === normalizeBarcode(product.code));
    if (item && (item.name !== product.name || item.value !== unitValue)) {
        setBarcodeStatus(`Os dados de ${product.name} mudaram. Remova o item e leia o código novamente.`, true);
        return false;
    }

    if ((item ? item.quantity : 0) >= quantityInStock) {
        setBarcodeStatus(`Não há mais unidades disponíveis de ${product.name}.`, true);
        return false;
    }

    if (item) {
        item.quantity += 1;
    } else {
        barcodeItems.push({
            code: String(product.code),
            name: String(product.name || ""),
            value: unitValue,
            quantity: 1
        });
    }

    setBarcodeStatus(`${product.name} adicionado ao orçamento.`);
    renderBarcodeItems();
    return true;
}

function adjustBarcodeItem(code, adjustment) {
    const item = barcodeItems.find((entry) => normalizeBarcode(entry.code) === normalizeBarcode(code));
    if (!item) {
        return;
    }

    if (adjustment > 0) {
        let product;
        try {
            product = findProductByBarcode(item.code);
        } catch (error) {
            setBarcodeStatus(error.message, true);
            return;
        }

        const quantityInStock = Number(product.quantity);
        if (!Number.isInteger(quantityInStock) || item.quantity >= quantityInStock) {
            setBarcodeStatus(`Não há mais unidades disponíveis de ${item.name}.`, true);
            return;
        }
    }

    item.quantity += adjustment;
    if (item.quantity <= 0) {
        barcodeItems.splice(barcodeItems.indexOf(item), 1);
    }
    setBarcodeStatus("Quantidade atualizada.");
    renderBarcodeItems();
    barcodeInput.focus();
}

function openBarcodeSaleConfirmation() {
    if (barcodeItems.length === 0) {
        barcodeSaleStatus.textContent = "Leia pelo menos um produto antes de finalizar a venda.";
        return;
    }

    const total = barcodeItems.reduce((sum, item) => sum + item.quantity * item.value, 0);
    const customer = barcodeCustomer.value.trim() || "Não informado";
    const unitCount = barcodeItems.reduce((sum, item) => sum + item.quantity, 0);
    barcodeConfirmSummary.textContent =
        `Cliente: ${customer} • ${unitCount} unidade(s) • Total: ${formatBarcodeMoney(total)}`;
    barcodeConfirmDialog.showModal();
}

function normalizeProductHistory(history) {
    return {
        sales: Array.isArray(history && history.sales) ? [...history.sales] : [],
        stock: Array.isArray(history && history.stock) ? [...history.stock] : [],
        movements: Array.isArray(history && history.movements) ? [...history.movements] : []
    };
}

function finalizeBarcodeSale() {
    let latestProducts;
    try {
        latestProducts = readProducts();
    } catch (error) {
        window.showAppAlert(`Não foi possível ler o cadastro de produtos: ${error.message}`);
        return;
    }

    const verifiedItems = [];
    for (const item of barcodeItems) {
        const matches = latestProducts
            .map((product, index) => ({ product, index }))
            .filter(({ product }) => normalizeBarcode(product.code) === normalizeBarcode(item.code));
        if (matches.length !== 1) {
            window.showAppAlert(
                matches.length === 0
                    ? `O produto ${item.name} não está mais cadastrado. Atualize o orçamento.`
                    : `O código de ${item.name} está duplicado no cadastro. Corrija os produtos antes de finalizar.`
            );
            return;
        }

        const { product, index } = matches[0];
        if (String(product.name || "") !== item.name || Number(product.value) !== item.value) {
            window.showAppAlert(`Os dados de ${item.name} mudaram. Atualize a página e monte o orçamento novamente.`);
            return;
        }
        if (!Number.isInteger(Number(product.quantity)) || Number(product.quantity) < item.quantity) {
            window.showAppAlert(`Estoque insuficiente para ${item.name}. Atualize o orçamento e tente novamente.`);
            return;
        }
        verifiedItems.push({ item, productIndex: index });
    }

    const updatedProducts = latestProducts.map((product) => ({
        ...product,
        history: normalizeProductHistory(product.history)
    }));
    const saleDate = new Date();
    const createdAt = saleDate.toISOString();
    const saleId = `${createdAt}-${Math.random().toString(36).slice(2)}`;
    const customer = barcodeCustomer.value.trim() || "Não informado";

    verifiedItems.forEach(({ item, productIndex }) => {
        const product = updatedProducts[productIndex];
        product.quantity = Number(product.quantity) - item.quantity;
        product.history.sales.push({
            type: "sale",
            saleId,
            createdAt,
            customer,
            quantity: item.quantity,
            unitValue: item.value,
            discountPercent: 0,
            discountAmount: 0,
            total: item.quantity * item.value
        });
    });

    try {
        localStorage.setItem("products", JSON.stringify(updatedProducts));
    } catch (error) {
        window.showAppAlert(`Não foi possível registrar a venda e atualizar o estoque: ${error.message}`);
        return;
    }

    barcodeItems.splice(0, barcodeItems.length);
    barcodeConfirmDialog.close();
    barcodeSaleStatus.textContent =
        `Venda registrada em ${formatBarcodeDateTime(saleDate)}. Estoque atualizado.`;
    setBarcodeStatus("Leitor pronto para a próxima venda.");
    renderBarcodeItems();
    barcodeInput.focus();
}

barcodeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const barcode = barcodeInput.value;
    barcodeInput.value = "";
    if (barcode.trim()) {
        addBarcodeItem(barcode);
    }
    barcodeInput.focus();
});

barcodeItemList.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) {
        return;
    }
    const button = event.target.closest("button[data-action]");
    if (!button) {
        return;
    }

    if (button.dataset.action === "remove") {
        const itemIndex = barcodeItems.findIndex((item) =>
            normalizeBarcode(item.code) === normalizeBarcode(button.dataset.code)
        );
        if (itemIndex >= 0) {
            barcodeItems.splice(itemIndex, 1);
            setBarcodeStatus("Produto removido do orçamento.");
            renderBarcodeItems();
            barcodeInput.focus();
        }
        return;
    }

    adjustBarcodeItem(button.dataset.code, button.dataset.action === "increase" ? 1 : -1);
});

finalizeBarcodeSaleButton.addEventListener("click", openBarcodeSaleConfirmation);
clearBarcodeSaleButton.addEventListener("click", () => {
    barcodeItems.splice(0, barcodeItems.length);
    barcodeSaleStatus.textContent = "Itens removidos do orçamento.";
    setBarcodeStatus("Leitor pronto para uma nova venda.");
    renderBarcodeItems();
    barcodeInput.focus();
});
barcodeConfirmForm.addEventListener("submit", (event) => {
    event.preventDefault();
    finalizeBarcodeSale();
});
cancelBarcodeSaleButton.addEventListener("click", () => barcodeConfirmDialog.close());
barcodeCameraToggle.addEventListener("click", () => {
    if (barcodeCameraIsActive) {
        stopBarcodeCamera();
    } else {
        startBarcodeCamera();
    }
});
window.addEventListener("pagehide", () => {
    barcodeCameraIsActive = false;
    if (barcodeCameraControls) {
        barcodeCameraControls.stop();
        barcodeCameraControls = null;
    }
});

renderBarcodeItems();
barcodeInput.focus();
