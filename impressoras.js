const printerForm = document.querySelector("#printer-form");
const printerNameInput = document.querySelector("#printer-name");
const printerIpInput = document.querySelector("#printer-ip");
const printerPortInput = document.querySelector("#printer-port");
const printerList = document.querySelector("#printer-list");
const printerStatus = document.querySelector("#printer-status");
const testPrintAgentButton = document.querySelector("#test-print-agent-button");

function readPrinters() {
    const savedPrinters = localStorage.getItem("registeredPrinters");
    if (!savedPrinters) {
        return [];
    }

    const printers = JSON.parse(savedPrinters);
    return Array.isArray(printers)
        ? printers.filter((printer) => printer && typeof printer.name === "string" && typeof printer.ip === "string")
        : [];
}

function isValidIPv4(ip) {
    const parts = ip.split(".");
    return parts.length === 4 && parts.every((part) => {
        if (!/^\d{1,3}$/.test(part)) {
            return false;
        }
        const octet = Number(part);
        return octet >= 0 && octet <= 255;
    }) && ip !== "0.0.0.0" && ip !== "255.255.255.255";
}

function renderPrinters() {
    printerList.replaceChildren();
    const printers = readPrinters();

    if (printers.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 3;
        cell.className = "empty-message";
        cell.textContent = "Nenhuma impressora cadastrada.";
        row.appendChild(cell);
        printerList.appendChild(row);
        return;
    }

    printers.forEach((printer) => {
        const row = document.createElement("tr");
        const nameCell = document.createElement("td");
        const ipCell = document.createElement("td");
        const actionCell = document.createElement("td");
        const removeButton = document.createElement("button");

        nameCell.textContent = printer.name;
        ipCell.textContent = `${printer.ip}:${printer.port || 9100}`;
        removeButton.type = "button";
        removeButton.className = "danger-button";
        removeButton.textContent = "Excluir";
        removeButton.setAttribute("aria-label", `Excluir impressora ${printer.name}`);
        removeButton.addEventListener("click", () => removePrinter(printer.ip));
        actionCell.appendChild(removeButton);
        row.append(nameCell, ipCell, actionCell);
        printerList.appendChild(row);
    });
}

function removePrinter(ip) {
    const printers = readPrinters().filter((printer) => printer.ip !== ip);
    localStorage.setItem("registeredPrinters", JSON.stringify(printers));
    if (localStorage.getItem("selectedPrinterIp") === ip) {
        localStorage.removeItem("selectedPrinterIp");
    }
    printerStatus.textContent = "Impressora removida.";
    renderPrinters();
}

printerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = printerNameInput.value.trim();
    const ip = printerIpInput.value.trim();
    const port = Number(printerPortInput.value);

    if (!name) {
        printerNameInput.setCustomValidity("Informe um nome para a impressora.");
        printerNameInput.reportValidity();
        return;
    }
    printerNameInput.setCustomValidity("");

    if (!isValidIPv4(ip)) {
        printerIpInput.setCustomValidity("Informe um endereço IPv4 válido, como 192.168.1.50.");
        printerIpInput.reportValidity();
        return;
    }
    printerIpInput.setCustomValidity("");
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        printerPortInput.setCustomValidity("Informe uma porta entre 1 e 65535.");
        printerPortInput.reportValidity();
        return;
    }
    printerPortInput.setCustomValidity("");

    const printers = readPrinters();
    if (printers.some((printer) => printer.ip === ip)) {
        printerIpInput.setCustomValidity("Já existe uma impressora cadastrada com este IP.");
        printerIpInput.reportValidity();
        return;
    }

    printers.push({ name, ip, port });
    localStorage.setItem("registeredPrinters", JSON.stringify(printers));
    printerForm.reset();
    printerStatus.textContent = "Impressora cadastrada.";
    renderPrinters();
});

printerNameInput.addEventListener("input", () => printerNameInput.setCustomValidity(""));
printerIpInput.addEventListener("input", () => printerIpInput.setCustomValidity(""));
printerPortInput.addEventListener("input", () => printerPortInput.setCustomValidity(""));

testPrintAgentButton.addEventListener("click", async () => {
    const ip = printerIpInput.value.trim();
    const port = Number(printerPortInput.value);
    if (!isValidIPv4(ip)) {
        printerIpInput.setCustomValidity("Informe o endereço IPv4 da impressora antes de testar.");
        printerIpInput.reportValidity();
        return;
    }
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        printerPortInput.setCustomValidity("Informe uma porta válida.");
        printerPortInput.reportValidity();
        return;
    }
    printerStatus.textContent = "Testando agente e impressora";
    try {
        const statusResponse = await fetch("http://127.0.0.1:9101/status");
        if (!statusResponse.ok) {
            throw new Error("Agente não iniciado.");
        }
        const printResponse = await fetch("http://127.0.0.1:9101/print", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                ip,
                port,
                text: "TESTE DE IMPRESSAO\nAgente local conectado\nIP e porta configurados\n"
            })
        });
        const result = await printResponse.json().catch(() => ({}));
        if (!printResponse.ok) {
            throw new Error(result.message || "Não foi possível conectar à impressora.");
        }
        printerStatus.textContent = `Teste enviado para ${ip}:${port}.`;
    } catch (error) {
        printerStatus.textContent = `Falha no teste: ${error.message} Execute iniciar-impressora-local.bat.`;
    }
});

renderPrinters();
