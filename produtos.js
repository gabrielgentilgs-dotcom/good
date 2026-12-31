const productList = document.querySelector("#management-product-list");
const newProductForm = document.querySelector("#new-product-form");
const newProductValue = document.querySelector("#new-product-value");
const productImportButton = document.querySelector("#product-import-button");
const productImportInput = document.querySelector("#product-import-input");
const productImportStatus = document.querySelector("#product-import-status");
const downloadProductTemplateButton = document.querySelector("#download-product-template-button");
const downloadProductBackupButton = document.querySelector("#download-product-backup-button");
const saveAllProductsButton = document.querySelector("#save-all-products-button");
const saveAllStatus = document.querySelector("#save-all-status");
const deleteAllProductsButton = document.querySelector("#delete-all-products-button");
const deleteAllDialog = document.querySelector("#delete-all-dialog");
const deleteAllForm = document.querySelector("#delete-all-form");
const deleteConfirmationWord = document.querySelector("#delete-confirmation-word");
const deleteConfirmationInput = document.querySelector("#delete-confirmation-input");
const cancelDeleteAllButton = document.querySelector("#cancel-delete-all-button");
const dirtyProductIndexes = new Set();
let originalProductQuantities = [];
let editingProductIndex = null;
let selectedProductIndex = null;
let selectedProductRow = null;
const editFilters = {
    code: document.querySelector("#edit-code-search"),
    name: document.querySelector("#edit-name-search"),
    description: document.querySelector("#edit-description-search"),
    tag: document.querySelector("#edit-tag-search"),
    value: document.querySelector("#edit-value-search"),
    quantity: document.querySelector("#edit-quantity-search")
};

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

const products = (JSON.parse(localStorage.getItem("products")) || []).map((product) => ({
    code: product.code || "",
    name: product.name || "",
    description: product.description || "",
    tag: product.tag || "",
    value: product.value ?? 0,
    quantity: product.quantity ?? 0,
    history: normalizeProductHistory(product.history)
}));
originalProductQuantities = products.map((product) => Number(product.quantity));
let originalProductValues = products.map((product) => Number(product.value));

function saveProducts() {
    localStorage.setItem("products", JSON.stringify(products));
}

function createStockHistoryEvent(type, oldQuantity, newQuantity, extra = {}) {
    return {
        type,
        createdAt: new Date().toISOString(),
        oldQuantity,
        newQuantity,
        change: newQuantity - oldQuantity,
        ...extra
    };
}

function readHistoryColumn(row, columnIndex, label) {
    if (columnIndex < 0 || !String(row[columnIndex] ?? "").trim()) {
        return [];
    }

    let history;
    try {
        history = JSON.parse(String(row[columnIndex]));
    } catch (error) {
        throw new Error(`O histórico de ${label} contém JSON inválido: ${error.message}`);
    }

    if (!Array.isArray(history)) {
        throw new Error(`O histórico de ${label} precisa ser uma lista válida.`);
    }
    return history;
}

function normalizeHeader(value) {
    return String(value)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

function findColumn(headers, names) {
    return headers.findIndex((header) => names.includes(normalizeHeader(header)));
}

function importProductsFromFile(file) {
    if (dirtyProductIndexes.size > 0) {
        window.showAppAlert("Salve as alterações pendentes antes de importar.");
        productImportInput.value = "";
        return;
    }

    if (!window.XLSX) {
        productImportStatus.textContent = "A biblioteca de Excel não foi carregada.";
        window.showAppAlert("Não foi possível carregar o leitor de Excel. Verifique a conexão e tente novamente.");
        productImportInput.value = "";
        return;
    }

    const reader = new FileReader();
    const importStartingLength = products.length;
    reader.onerror = () => {
        productImportStatus.textContent = "Não foi possível ler o arquivo.";
        window.showAppAlert("Não foi possível ler o arquivo selecionado.");
        productImportInput.value = "";
    };
    reader.onload = () => {
        try {
            const workbook = window.XLSX.read(reader.result, { type: "array" });
            const sheetName = workbook.SheetNames[0];
            if (!sheetName) {
                throw new Error("A planilha não contém abas.");
            }

            const rows = window.XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
                header: 1,
                raw: true,
                defval: ""
            });
            if (rows.length < 2) {
                throw new Error("A planilha precisa ter uma linha de cabeçalhos e produtos.");
            }

            const headers = rows[0];
            const columns = {
                tag: findColumn(headers, ["tag", "etiqueta"]),
                code: findColumn(headers, ["codigo", "cod", "code", "codigodoproduto", "codproduto"]),
                name: findColumn(headers, ["produto", "nome", "name", "product", "nomeproduto"]),
                description: findColumn(headers, ["descricao", "description"]),
                value: findColumn(headers, ["valor", "preco", "value", "price", "valorunitario", "precounitario"]),
                quantity: findColumn(headers, ["quantidade", "qtd", "estoque", "quantity", "stock", "quantidadeemestoque"]),
                salesHistory: findColumn(headers, ["historicodevendasjson", "vendasjson"]),
                stockHistory: findColumn(headers, ["historicodoestoquejson", "estoquejson"]),
                movementsHistory: findColumn(headers, ["movimentacoesmanuaisjson", "historicodealteracoesjson"])
            };
            const requiredColumns = ["code", "name", "value", "quantity"];
            const missingColumns = requiredColumns.filter((column) => columns[column] < 0);
            if (missingColumns.length > 0) {
                throw new Error("Faltam cabeçalhos obrigatórios: Código, Produto, Valor e Quantidade.");
            }

            let importedCount = 0;
            let skippedCount = 0;
            let duplicateCount = 0;
            const startingLength = products.length;
            const registeredCodes = new Set(
                products.map((product) => String(product.code).trim().toLocaleLowerCase("pt-BR"))
            );

            rows.slice(1).forEach((row) => {
                if (row.every((cell) => String(cell).trim() === "")) {
                    return;
                }

                const code = String(row[columns.code] ?? "").trim();
                const name = String(row[columns.name] ?? "").trim();
                const description = columns.description < 0
                    ? ""
                    : String(row[columns.description] ?? "").trim();
                const tag = columns.tag < 0 ? "" : String(row[columns.tag] ?? "").trim();
                const value = parseCurrency(row[columns.value]);
                const rawQuantity = row[columns.quantity];
                const quantity = String(rawQuantity).trim() === "" ? NaN : Number(rawQuantity);
                const normalizedCode = code.toLocaleLowerCase("pt-BR");

                if (code && registeredCodes.has(normalizedCode)) {
                    duplicateCount += 1;
                    return;
                }

                if (
                    !code ||
                    !name ||
                    !Number.isFinite(value) ||
                    value < 0 ||
                    !Number.isInteger(quantity) ||
                    quantity < 0
                ) {
                    skippedCount += 1;
                    return;
                }

                const history = normalizeProductHistory({
                    sales: readHistoryColumn(row, columns.salesHistory, "vendas"),
                    stock: readHistoryColumn(row, columns.stockHistory, "estoque"),
                    movements: readHistoryColumn(row, columns.movementsHistory, "movimentações")
                });
                if (history.stock.length === 0) {
                    history.stock.push(createStockHistoryEvent("entry", 0, quantity, { source: "excel" }));
                }
                products.push({ code, name, description, tag, value, quantity, history });
                registeredCodes.add(normalizedCode);
                importedCount += 1;
            });

            if (importedCount === 0) {
                productImportStatus.textContent =
                    `Nenhum produto novo foi importado. Códigos repetidos ignorados: ${duplicateCount}. Linhas inválidas: ${skippedCount}.`;
                return;
            }

            try {
                saveProducts();
            } catch (error) {
                products.splice(startingLength);
                throw new Error(`Não foi possível salvar os produtos importados: ${error.message}`);
            }

            editingProductIndex = null;
            selectedProductIndex = null;
            originalProductQuantities = products.map((product) => Number(product.quantity));
            originalProductValues = products.map((product) => Number(product.value));
            renderProducts();
            productImportStatus.textContent =
                `Produtos importados: ${importedCount}. Códigos repetidos ignorados: ${duplicateCount}. Linhas inválidas: ${skippedCount}.`;
        } catch (error) {
            products.splice(importStartingLength);
            productImportStatus.textContent = error.message;
            window.showAppAlert(error.message);
        } finally {
            productImportInput.value = "";
        }
    };
    reader.readAsArrayBuffer(file);
}

function formatCurrency(value) {
    return Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function parseCurrency(value) {
    let normalized = String(value).trim().replace(/[^\d,.-]/g, "");
    if (!/\d/.test(normalized)) {
        return NaN;
    }

    if (normalized.includes(",")) {
        normalized = normalized.replace(/\./g, "").replace(",", ".");
    }

    return Number(normalized);
}

function configureCurrencyInput(input) {
    input.inputMode = "decimal";
    input.classList.add("currency-input");
    input.addEventListener("input", () => {
        const originalValue = input.value;
        const cursorPosition = input.selectionStart ?? originalValue.length;
        const digitsBeforeCursor = (originalValue.slice(0, cursorPosition).match(/\d/g) || []).length;

        if (/[,.]\s*$/.test(originalValue)) {
            return;
        }

        const value = parseCurrency(originalValue);
        if (!Number.isFinite(value)) {
            return;
        }

        const formattedValue = formatCurrency(value);
        input.value = formattedValue;

        let nextCursorPosition = 0;
        let digitCount = 0;
        while (nextCursorPosition < formattedValue.length && digitCount < digitsBeforeCursor) {
            if (/\d/.test(formattedValue[nextCursorPosition])) {
                digitCount += 1;
            }
            nextCursorPosition += 1;
        }
        input.setSelectionRange(nextCursorPosition, nextCursorPosition);
    });
    input.addEventListener("focus", () => {
        const value = parseCurrency(input.value);
        if (Number.isFinite(value)) {
            input.value = value.toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
        }
    });
    input.addEventListener("blur", () => {
        const value = parseCurrency(input.value);
        if (Number.isFinite(value)) {
            input.value = formatCurrency(value);
        }
    });
}

function createField(value, type, placeholder, required) {
    const input = document.createElement("input");
    input.type = type;
    input.value = placeholder === "Valor" && Number.isFinite(Number(value))
        ? formatCurrency(value)
        : Number.isNaN(value) ? "" : value;
    input.placeholder = placeholder;
    input.required = required;

    if (placeholder === "Valor") {
        configureCurrencyInput(input);
    }

    if (type === "number") {
        input.min = "0";
        input.step = placeholder === "Valor" ? "0.01" : "1";
    }

    return input;
}

function renderTagOptions() {
    const select = editFilters.tag;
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
    renderTagOptions();
    productList.replaceChildren();
    selectedProductRow = null;
    const filters = Object.fromEntries(
        Object.entries(editFilters).map(([field, input]) => [field, input.value.trim().toLowerCase()])
    );
    const visibleProducts = products
        .map((product, index) => ({ product, index }))
        .filter(({ product }) =>
            String(product.code).toLowerCase().includes(filters.code) &&
            String(product.name).toLowerCase().includes(filters.name) &&
            String(product.description).toLowerCase().includes(filters.description) &&
            String(product.tag).toLowerCase().includes(filters.tag) &&
            String(product.value).toLowerCase().includes(filters.value) &&
            String(product.quantity).toLowerCase().includes(filters.quantity)
        );

    if (visibleProducts.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 6;
        cell.className = "empty-message";
        cell.textContent = products.length === 0
            ? "Nenhum produto cadastrado."
            : "Nenhum produto corresponde aos filtros.";
        row.appendChild(cell);
        productList.appendChild(row);
        return;
    }

    visibleProducts.forEach(({ product, index }) => {
        const row = document.createElement("tr");
        row.className = "management-product-row";
        row.dataset.productIndex = String(index);
        row.tabIndex = 0;
        if (selectedProductIndex === index) {
            row.classList.add("is-selected");
            selectedProductRow = row;
        }

        row.addEventListener("focus", () => selectProductRow(row, index));
        row.addEventListener("click", () => {
            if (editingProductIndex !== null && editingProductIndex !== index) {
                editingProductIndex = null;
                renderProducts();
                const nextRow = productList.querySelector(`[data-product-index="${index}"]`);
                if (nextRow) {
                    nextRow.focus();
                }
                return;
            }

            if (editingProductIndex !== index) {
                row.focus();
            }
        });
        row.addEventListener("dblclick", () => startEditingProduct(index));
        row.addEventListener("keydown", (event) => {
            if (event.key === "Enter" && editingProductIndex !== index) {
                event.preventDefault();
                startEditingProduct(index);
            }
        });

        if (editingProductIndex === index) {
            row.classList.add("is-editing");
            const fields = [
                createField(product.tag, "text", "Tag", false),
                createField(product.code, "text", "Código", true),
                createField(product.name, "text", "Produto", true),
                createField(product.description, "text", "Descrição", false),
                createField(product.value, "text", "Valor", true),
                createField(product.quantity, "number", "Quantidade", true)
            ];
            const fieldNames = ["tag", "code", "name", "description", "value", "quantity"];

            fields.forEach((field, fieldIndex) => {
                field.setAttribute("aria-label", field.placeholder);
                field.addEventListener("input", () => {
                    product[fieldNames[fieldIndex]] = fieldNames[fieldIndex] === "value"
                        ? parseCurrency(field.value)
                        : field.type === "number" && field.value !== ""
                            ? Number(field.value)
                            : field.value;
                    dirtyProductIndexes.add(index);
                    saveAllStatus.textContent = "Há alterações não salvas.";
                });
                appendProductCell(row, field, field.placeholder);
            });
        } else {
            const values = [
                [product.tag, "Tag"],
                [product.code, "Código"],
                [product.name, "Produto"],
                [product.description, "Descrição"],
                [Number.isFinite(Number(product.value)) ? formatCurrency(product.value) : "", "Valor"],
                [product.quantity, "Quantidade"]
            ];
            values.forEach(([value, label]) => appendProductCell(row, value, label));
        }

        productList.appendChild(row);
    });
}

function appendProductCell(row, content, label) {
    const cell = document.createElement("td");
    cell.dataset.label = label;
    if (content instanceof HTMLElement) {
        cell.appendChild(content);
    } else {
        cell.textContent = content;
    }
    row.appendChild(cell);
}

function selectProductRow(row, index) {
    if (selectedProductRow) {
        selectedProductRow.classList.remove("is-selected");
    }
    selectedProductRow = row;
    selectedProductIndex = index;
    row.classList.add("is-selected");
}

function startEditingProduct(index) {
    editingProductIndex = index;
    selectedProductIndex = index;
    renderProducts();
    const firstInput = productList.querySelector(".is-editing input");
    if (firstInput) {
        firstInput.focus();
    }
}

newProductForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (dirtyProductIndexes.size > 0) {
        window.showAppAlert("Salve as alterações pendentes antes de cadastrar outro produto.");
        return;
    }

    const code = document.querySelector("#new-product-code").value.trim();
    const name = document.querySelector("#new-product-name").value.trim();
    const description = document.querySelector("#new-product-description").value.trim();
    const tag = document.querySelector("#new-product-tag").value.trim();
    const value = parseCurrency(newProductValue.value);
    const quantity = Number(document.querySelector("#new-product-quantity").value);

    if (!code || !name || !Number.isFinite(value) || value < 0 || !Number.isInteger(quantity)) {
        return;
    }

    const initialMovements = quantity > 0
        ? [{
            type: "manual_registration",
            createdAt: new Date().toISOString(),
            changes: [{ field: "quantity", oldValue: 0, newValue: quantity }]
        }]
        : [];
    products.push({
        code,
        name,
        description,
        tag,
        value,
        quantity,
        history: {
            sales: [],
            stock: [],
            movements: initialMovements
        }
    });
    saveProducts();
    originalProductQuantities.push(quantity);
    originalProductValues.push(value);
    editingProductIndex = null;
    renderProducts();
    newProductForm.reset();
});

productImportButton.addEventListener("click", () => productImportInput.click());
productImportInput.addEventListener("change", () => {
    const file = productImportInput.files[0];
    if (file) {
        productImportStatus.textContent = "";
        importProductsFromFile(file);
    }
});

function downloadProductSpreadsheet(rows, filename, description) {
    if (!window.XLSX) {
        productImportStatus.textContent = "A biblioteca de Excel não foi carregada.";
        window.showAppAlert(`Não foi possível gerar ${description}. Verifique a conexão e tente novamente.`);
        return;
    }

    try {
        const worksheet = window.XLSX.utils.aoa_to_sheet(rows);
        worksheet["!cols"] = [
            { wch: 18 },
            { wch: 16 },
            { wch: 28 },
            { wch: 32 },
            { wch: 16 },
            { wch: 16 },
            { wch: 48 },
            { wch: 48 },
            { wch: 48 }
        ];
        const lastColumn = rows[0].length === 9 ? "I" : rows[0].length === 8 ? "H" : "F";
        worksheet["!autofilter"] = { ref: `A1:${lastColumn}1` };
        const workbook = window.XLSX.utils.book_new();
        window.XLSX.utils.book_append_sheet(workbook, worksheet, "Produtos");
        window.XLSX.writeFile(workbook, filename);
        productImportStatus.textContent = `${description} gerado.`;
    } catch (error) {
        productImportStatus.textContent = `Não foi possível gerar ${description}: ${error.message}`;
        window.showAppAlert(productImportStatus.textContent);
    }
}

downloadProductTemplateButton.addEventListener("click", () => {
    downloadProductSpreadsheet(
        [["Tag", "Código", "Produto", "Descrição", "Valor", "Quantidade"]],
        "modelo_produtos.xlsx",
        "Modelo Excel"
    );
});

downloadProductBackupButton.addEventListener("click", () => {
    if (dirtyProductIndexes.size > 0) {
        productImportStatus.textContent = "Salve as alterações pendentes antes de gerar o backup.";
        window.showAppAlert(productImportStatus.textContent);
        return;
    }

    const backupRows = [
        [
            "Tag", "Código", "Produto", "Descrição", "Valor", "Quantidade",
            "Histórico de vendas (JSON)", "Histórico do estoque (JSON)",
            "Movimentações manuais (JSON)"
        ],
        ...products.map((product) => [
            product.tag,
            product.code,
            product.name,
            product.description,
            product.value,
            product.quantity,
            JSON.stringify(product.history.sales),
            JSON.stringify(product.history.stock),
            JSON.stringify(product.history.movements)
        ])
    ];
    downloadProductSpreadsheet(
        backupRows,
        "backup_produtos.xlsx",
        "Backup dos produtos"
    );
});

const randomConfirmationWords = [
    "Vermelho",
    "Nebulosa",
    "Cacau",
    "Trincheira",
    "Orquidea",
    "Safira",
    "Miragem",
    "Titanio"
];
let requiredDeleteWord = "";

function openDeleteAllDialog() {
    const randomIndex = window.crypto && window.crypto.getRandomValues
        ? window.crypto.getRandomValues(new Uint32Array(1))[0] % randomConfirmationWords.length
        : Math.floor(Math.random() * randomConfirmationWords.length);
    requiredDeleteWord = randomConfirmationWords[randomIndex];
    deleteConfirmationWord.textContent = requiredDeleteWord;
    deleteConfirmationInput.value = "";
    deleteConfirmationInput.setCustomValidity("");
    deleteAllDialog.showModal();
    deleteConfirmationInput.focus();
}

deleteAllProductsButton.addEventListener("click", openDeleteAllDialog);
cancelDeleteAllButton.addEventListener("click", () => deleteAllDialog.close());

deleteConfirmationInput.addEventListener("input", () => {
    deleteConfirmationInput.setCustomValidity("");
});

deleteAllForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (deleteConfirmationInput.value.trim().toLocaleLowerCase("pt-BR") !==
        requiredDeleteWord.toLocaleLowerCase("pt-BR")) {
        deleteConfirmationInput.setCustomValidity("A palavra digitada não corresponde à confirmação.");
        deleteConfirmationInput.reportValidity();
        return;
    }

    products.splice(0, products.length);
    localStorage.removeItem("products");
    originalProductQuantities = [];
    originalProductValues = [];
    dirtyProductIndexes.clear();
    editingProductIndex = null;
    selectedProductIndex = null;
    selectedProductRow = null;
    deleteAllDialog.close();
    renderProducts();
    saveAllStatus.textContent = "Todos os produtos cadastrados foram excluídos.";
    productImportStatus.textContent = "";
});

saveAllProductsButton.addEventListener("click", () => {
    if (dirtyProductIndexes.size === 0) {
        saveAllStatus.textContent = "Não há alterações para salvar.";
        return;
    }

    const emptyProductIndexes = [];
    for (const index of dirtyProductIndexes) {
        const product = products[index];
        const isEmpty = ["tag", "code", "name", "description", "value", "quantity"].every((field) => {
            const value = product[field];
            return field === "value"
                ? value === "" || Number.isNaN(value)
                : String(value).trim() === "";
        });
        if (isEmpty) {
            emptyProductIndexes.push(index);
            continue;
        }

        const value = parseCurrency(product.value);
        const quantity = Number(product.quantity);

        if (
            !product.code.trim() ||
            !product.name.trim() ||
            product.value === "" ||
            !Number.isFinite(value) ||
            value < 0 ||
            product.quantity === "" ||
            !Number.isInteger(quantity) ||
            quantity < 0
        ) {
            saveAllStatus.textContent = "Confira código, produto, valor e quantidade antes de salvar.";
            return;
        }

        product.tag = product.tag.trim();
        product.code = product.code.trim();
        product.name = product.name.trim();
        product.description = product.description.trim();
        const oldQuantity = Number.isFinite(originalProductQuantities[index])
            ? originalProductQuantities[index]
            : Number(product.quantity);
        const oldValue = Number.isFinite(originalProductValues[index])
            ? originalProductValues[index]
            : parseCurrency(product.value);
        const changes = [];
        if (oldQuantity !== quantity) {
            changes.push({ field: "quantity", oldValue: oldQuantity, newValue: quantity });
        }
        if (oldValue !== value) {
            changes.push({ field: "value", oldValue, newValue: value });
        }
        if (changes.length > 0) {
            product.history.movements.push({
                type: "manual_edit",
                createdAt: new Date().toISOString(),
                changes
            });
        }
        product.value = value;
        product.quantity = quantity;
    }

    emptyProductIndexes.sort((a, b) => b - a).forEach((index) => products.splice(index, 1));
    saveProducts();
    originalProductQuantities = products.map((product) => Number(product.quantity));
    originalProductValues = products.map((product) => Number(product.value));
    dirtyProductIndexes.clear();
    editingProductIndex = null;
    selectedProductIndex = null;
    selectedProductRow = null;
    saveAllStatus.textContent = emptyProductIndexes.length > 0
        ? `Alterações salvas. Cadastros vazios removidos: ${emptyProductIndexes.length}.`
        : "Todas as alterações foram salvas.";
    renderProducts();
});

Object.values(editFilters).forEach((input) => {
    input.addEventListener(input === editFilters.tag ? "change" : "input", renderProducts);
});

configureCurrencyInput(newProductValue);
renderProducts();
