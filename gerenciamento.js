const periodType = document.querySelector("#period-type");
const periodValue = document.querySelector("#period-value");
const periodValueLabel = document.querySelector("#period-value-label");
const quarterValue = document.querySelector("#quarter-value");
const quarterLabel = document.querySelector("#quarter-label");
const yearValue = document.querySelector("#year-value");
const yearLabel = document.querySelector("#year-label");
const reportStatus = document.querySelector("#report-status");
const bestSellersList = document.querySelector("#best-sellers-list");
const leastSellersList = document.querySelector("#least-sellers-list");
const generalReportList = document.querySelector("#general-report-list");
const abcReportList = document.querySelector("#abc-report-list");
const revenueChart = document.querySelector("#revenue-chart");
const unitsChart = document.querySelector("#units-chart");
const numberFormat = new Intl.NumberFormat("pt-BR");
const moneyFormat = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const percentFormat = new Intl.NumberFormat("pt-BR", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
});
let selectedLocations = [];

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
    locations = [...new Set(locations)];
    if (locations.length === 0) {
        locations = ["Loja", "Feira"];
        localStorage.setItem("saleLocations", JSON.stringify(locations));
    }
    return { title, locations };
}

function renderLocationFilter() {
    document.querySelectorAll(".location-switch-menu").forEach((menu) => menu.remove());
}

function renderLocationMetricCards(periodSales) {
    const metrics = document.querySelector("#management-metrics");
    const settings = getSaleLocationSettings();
    metrics.querySelectorAll(".management-location-card").forEach((card) => card.remove());
    if (selectedLocations.length !== 2) {
        selectedLocations = [
            settings.locations[0] || "",
            settings.locations[1] || settings.locations[0] || ""
        ];
    }

    selectedLocations.forEach((location, cardIndex) => {
        const locationSales = periodSales.filter((sale) => sale.saleLocation === location);
        const revenue = locationSales.reduce((sum, sale) => sum + sale.total, 0);
        const units = locationSales.reduce((sum, sale) => sum + sale.quantity, 0);

        const card = document.createElement("article");
        card.className = "management-metric management-location-card";
        const heading = document.createElement("span");
        heading.textContent = location || settings.title;
        const menuButton = document.createElement("button");
        menuButton.type = "button";
        menuButton.className = "metric-menu-button";
        menuButton.textContent = "⋯";
        menuButton.setAttribute("aria-label", `Selecionar ponto de venda da bolha ${cardIndex + 1}`);
        menuButton.addEventListener("click", () =>
            openLocationSwitchMenu(menuButton, location, cardIndex));
        const headingRow = document.createElement("div");
        headingRow.className = "management-metric-heading";
        headingRow.append(heading, menuButton);
        const revenueValue = document.createElement("strong");
        revenueValue.textContent = moneyFormat.format(revenue);
        const details = document.createElement("small");
        details.textContent = `${numberFormat.format(units)} peças vendidas`;
        card.append(headingRow, revenueValue, details);
        metrics.appendChild(card);
    });
}

function openLocationSwitchMenu(button, currentLocation, cardIndex) {
    document.querySelectorAll(".location-switch-menu").forEach((menu) => menu.remove());
    const settings = getSaleLocationSettings();
    const menu = document.createElement("div");
    menu.className = "location-switch-menu";
    menu.setAttribute("role", "menu");

    settings.locations.forEach((location) => {
        const option = document.createElement("button");
        option.type = "button";
        option.role = "menuitem";
        option.textContent = location;
        if (location === currentLocation) {
            option.classList.add("is-active");
        }
        option.addEventListener("click", () => {
            selectedLocations[cardIndex] = location;
            menu.remove();
            renderReport();
        });
        menu.appendChild(option);
    });

    document.body.appendChild(menu);
    const buttonRect = button.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(buttonRect.right - menuRect.width, window.innerWidth - menuRect.width - 8))}px`;
    menu.style.top = `${buttonRect.bottom + 8}px`;
}

function readProducts() {
    const savedProducts = localStorage.getItem("products");
    if (!savedProducts) {
        return [];
    }

    const parsedProducts = JSON.parse(savedProducts);
    if (!Array.isArray(parsedProducts)) {
        throw new Error("O cadastro de produtos está em um formato inválido.");
    }
    return parsedProducts;
}

function getValidSales(products) {
    const sales = [];
    products.forEach((product, productIndex) => {
        const history = product && product.history;
        const entries = history && Array.isArray(history.sales) ? history.sales : [];
        entries.forEach((entry) => {
            const date = new Date(entry && entry.createdAt);
            const quantity = Number(entry && entry.quantity);
            const total = Number(entry && entry.total);
            if (!entry || Number.isNaN(date.getTime()) ||
                !Number.isFinite(quantity) || quantity <= 0 ||
                !Number.isFinite(total) || total < 0) {
                return;
            }
            sales.push({
                productIndex,
                productName: String(product.name || "Produto sem nome"),
                code: String(product.code || "—"),
                date,
                quantity,
                total,
                saleLocation: String(entry.saleLocation || "").trim(),
                saleId: entry.saleId ? String(entry.saleId) : `${entry.createdAt}|${entry.customer || ""}`
            });
        });
    });
    return sales;
}

function localMonthValue(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function configureYears(sales) {
    const years = new Set([new Date().getFullYear()]);
    sales.forEach((sale) => years.add(sale.date.getFullYear()));
    const selectedYear = yearValue.value;
    yearValue.replaceChildren();
    [...years].sort((a, b) => b - a).forEach((year) => {
        const option = document.createElement("option");
        option.value = String(year);
        option.textContent = String(year);
        yearValue.appendChild(option);
    });
    if (years.has(Number(selectedYear))) {
        yearValue.value = selectedYear;
    }
}

function updatePeriodControls() {
    const isMonth = periodType.value === "month";
    const isQuarter = periodType.value === "quarter";
    periodValue.hidden = !isMonth;
    periodValueLabel.hidden = !isMonth;
    quarterValue.hidden = !isQuarter;
    quarterLabel.hidden = !isQuarter;
    yearValue.hidden = isMonth;
    yearLabel.hidden = isMonth;
    periodValueLabel.textContent = "Mês";
}

function getSelectedPeriod() {
    if (periodType.value === "month") {
        const match = /^(\d{4})-(\d{2})$/.exec(periodValue.value);
        if (!match) {
            throw new Error("Selecione um mês válido para consultar o relatório.");
        }
        const year = Number(match[1]);
        const month = Number(match[2]) - 1;
        const start = new Date(year, month, 1);
        const end = new Date(year, month + 1, 1);
        return {
            type: "month",
            start,
            end,
            label: start.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }),
            buckets: Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, day) => ({
                start: new Date(year, month, day + 1),
                label: String(day + 1).padStart(2, "0")
            }))
        };
    }

    const year = Number(yearValue.value);
    if (!Number.isInteger(year) || year < 1) {
        throw new Error("Selecione um ano válido para consultar o relatório.");
    }
    if (periodType.value === "quarter") {
        const quarter = Number(quarterValue.value);
        const firstMonth = (quarter - 1) * 3;
        const start = new Date(year, firstMonth, 1);
        const end = new Date(year, firstMonth + 3, 1);
        return {
            type: "quarter",
            start,
            end,
            label: `${quarter}º trimestre de ${year}`,
            buckets: Array.from({ length: 3 }, (_, offset) => {
                const date = new Date(year, firstMonth + offset, 1);
                return { start: date, label: date.toLocaleDateString("pt-BR", { month: "short" }) };
            })
        };
    }

    const start = new Date(year, 0, 1);
    const end = new Date(year + 1, 0, 1);
    return {
        type: "year",
        start,
        end,
        label: String(year),
        buckets: Array.from({ length: 12 }, (_, month) => {
            const date = new Date(year, month, 1);
            return { start: date, label: date.toLocaleDateString("pt-BR", { month: "short" }) };
        })
    };
}

function emptyTableRow(container, message, columnCount) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = columnCount;
    cell.textContent = message;
    row.appendChild(cell);
    container.replaceChildren(row);
}

function fillProductTable(container, products, columnCount, includeCode) {
    if (products.length === 0) {
        emptyTableRow(container, "Nenhuma venda registrada neste período.", columnCount);
        return;
    }
    const rows = products.map((product) => {
        const row = document.createElement("tr");
        const nameCell = document.createElement("td");
        nameCell.textContent = product.name;
        row.appendChild(nameCell);
        if (includeCode) {
            const codeCell = document.createElement("td");
            codeCell.textContent = product.code;
            row.appendChild(codeCell);
        }
        const unitsCell = document.createElement("td");
        unitsCell.textContent = numberFormat.format(product.quantity);
        const revenueCell = document.createElement("td");
        revenueCell.textContent = moneyFormat.format(product.revenue);
        row.append(unitsCell, revenueCell);
        if (includeCode) {
            const stockCell = document.createElement("td");
            const stock = Number(product.stock);
            stockCell.textContent = Number.isFinite(stock) ? numberFormat.format(stock) : "—";
            row.appendChild(stockCell);
        }
        return row;
    });
    container.replaceChildren(...rows);
}

function fillAbcTable(container, products, totalRevenue) {
    if (products.length === 0 || totalRevenue <= 0) {
        emptyTableRow(container, "Nenhuma venda registrada neste período.", 7);
        return;
    }

    let cumulativeRevenue = 0;
    const rows = [...products]
        .filter((product) => product.revenue > 0)
        .sort((a, b) =>
            b.revenue - a.revenue || b.quantity - a.quantity || a.name.localeCompare(b.name, "pt-BR"))
        .map((product) => {
            cumulativeRevenue += product.revenue;
            const accumulatedShare = cumulativeRevenue / totalRevenue;
            const participation = product.revenue / totalRevenue;
            const abcClass = accumulatedShare <= 0.80 ? "A" : accumulatedShare <= 0.95 ? "B" : "C";
            const row = document.createElement("tr");

            const classCell = document.createElement("td");
            const classBadge = document.createElement("span");
            classBadge.className = `abc-class abc-class-${abcClass.toLowerCase()}`;
            classBadge.textContent = abcClass;
            classCell.appendChild(classBadge);

            const nameCell = document.createElement("td");
            nameCell.textContent = product.name;
            const codeCell = document.createElement("td");
            codeCell.textContent = product.code;
            const unitsCell = document.createElement("td");
            unitsCell.textContent = numberFormat.format(product.quantity);
            const revenueCell = document.createElement("td");
            revenueCell.textContent = moneyFormat.format(product.revenue);
            const participationCell = document.createElement("td");
            participationCell.textContent = percentFormat.format(participation);
            const accumulatedCell = document.createElement("td");
            accumulatedCell.textContent = percentFormat.format(accumulatedShare);

            row.append(classCell, nameCell, codeCell, unitsCell, revenueCell, participationCell, accumulatedCell);
            return row;
        });

    container.replaceChildren(...rows);
}

function chartColors() {
    const styles = getComputedStyle(document.documentElement);
    return {
        text: styles.getPropertyValue("--muted").trim() || "#a6a0a2",
        grid: styles.getPropertyValue("--border").trim() || "rgba(255,255,255,.1)",
        accent: styles.getPropertyValue("--accent").trim() || "#f52f3d"
    };
}

function drawBarChart(canvas, items, valueKey, formatValue) {
    const bounds = canvas.getBoundingClientRect();
    const width = Math.max(300, Math.floor(bounds.width));
    const height = 230;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const colors = chartColors();
    const padding = { top: 14, right: 12, bottom: 45, left: 48 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const maxValue = Math.max(1, ...items.map((item) => item[valueKey]));

    if (items.length === 0 || items.every((item) => item[valueKey] === 0)) {
        context.fillStyle = colors.text;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText("Sem dados para exibir", width / 2, height / 2);
        return;
    }

    context.font = "11px Inter, Segoe UI, Arial, sans-serif";
    context.textBaseline = "middle";
    for (let line = 0; line <= 3; line += 1) {
        const y = padding.top + (plotHeight * line) / 3;
        context.strokeStyle = colors.grid;
        context.beginPath();
        context.moveTo(padding.left, y);
        context.lineTo(width - padding.right, y);
        context.stroke();
        context.fillStyle = colors.text;
        context.textAlign = "right";
        context.fillText(formatValue(maxValue * (1 - line / 3)), padding.left - 7, y);
    }

    const slotWidth = plotWidth / items.length;
    const barWidth = Math.min(30, Math.max(4, slotWidth * 0.62));
    items.forEach((item, index) => {
        const value = item[valueKey];
        const barHeight = (value / maxValue) * plotHeight;
        const x = padding.left + slotWidth * index + (slotWidth - barWidth) / 2;
        const y = padding.top + plotHeight - barHeight;
        const gradient = context.createLinearGradient(0, y, 0, y + Math.max(barHeight, 1));
        gradient.addColorStop(0, colors.accent);
        gradient.addColorStop(1, "rgba(245, 47, 61, 0.32)");
        context.fillStyle = gradient;
        context.fillRect(x, y, barWidth, Math.max(barHeight, 2));
        context.fillStyle = colors.text;
        context.textAlign = "center";
        const showLabel = items.length <= 18 || index % 5 === 0 || index === items.length - 1;
        if (showLabel) {
            const label = item.label;
            context.fillText(label, x + barWidth / 2, height - 24);
        }
        if (items.length <= 12 && value > 0) {
            context.fillStyle = colors.text;
            context.fillText(formatValue(value), x + barWidth / 2, Math.max(8, y - 9));
        }
    });
}

function renderReport() {
    try {
        const products = readProducts();
        const sales = getValidSales(products);
        configureYears(sales);
        updatePeriodControls();
        const period = getSelectedPeriod();
        const periodSalesWithoutLocation = sales.filter((sale) =>
            sale.date >= period.start && sale.date < period.end);
        const periodSales = periodSalesWithoutLocation;
        const productStats = products.map((product, productIndex) => ({
            name: String(product.name || "Produto sem nome"),
            code: String(product.code || "—"),
            stock: product.quantity,
            quantity: 0,
            revenue: 0,
            productIndex
        }));
        const bucketStats = period.buckets.map((bucket) => ({ ...bucket, revenue: 0 }));

        periodSales.forEach((sale) => {
            const product = productStats[sale.productIndex];
            product.quantity += sale.quantity;
            product.revenue += sale.total;
            const bucket = period.type === "month"
                ? bucketStats[sale.date.getDate() - 1]
                : bucketStats[sale.date.getMonth() - (period.type === "quarter" ? period.start.getMonth() : 0)];
            if (bucket) {
                bucket.revenue += sale.total;
            }
        });

        const totalRevenue = periodSales.reduce((sum, sale) => sum + sale.total, 0);
        const totalUnits = periodSales.reduce((sum, sale) => sum + sale.quantity, 0);
        const soldProducts = productStats.filter((product) => product.quantity > 0);
        const sortedByBest = [...soldProducts].sort((a, b) =>
            b.quantity - a.quantity || b.revenue - a.revenue || a.name.localeCompare(b.name, "pt-BR"));
        const sortedByLeast = [...productStats].sort((a, b) =>
            a.quantity - b.quantity || a.revenue - b.revenue || a.name.localeCompare(b.name, "pt-BR"));

        document.querySelector("#report-period-description").textContent = `Resultados de ${period.label}.`;
        document.querySelector("#metric-revenue").textContent = moneyFormat.format(totalRevenue);
        document.querySelector("#metric-units").textContent = numberFormat.format(totalUnits);
        renderLocationMetricCards(periodSalesWithoutLocation);
        document.querySelector("#report-table-summary").textContent =
            `${numberFormat.format(products.length)} produto(s) cadastrado(s) • ${period.label}`;

        fillProductTable(bestSellersList, sortedByBest.slice(0, 5), 3, false);
        fillProductTable(leastSellersList, sortedByLeast.slice(0, 5), 3, false);
        fillProductTable(generalReportList, [...productStats].sort((a, b) =>
            b.quantity - a.quantity || b.revenue - a.revenue || a.name.localeCompare(b.name, "pt-BR")), 5, true);
        fillAbcTable(abcReportList, soldProducts, totalRevenue);
        drawBarChart(revenueChart, bucketStats, "revenue", (value) =>
            value >= 1000 ? `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` :
                numberFormat.format(Math.round(value)));
        drawBarChart(unitsChart, sortedByBest.slice(0, 8).map((product) => ({
            label: product.name,
            quantity: product.quantity
        })), "quantity", (value) => numberFormat.format(Math.round(value)));
        reportStatus.textContent = periodSales.length
            ? `${numberFormat.format(periodSales.length)} item(ns) de venda incluído(s) no relatório.`
            : "Nenhuma venda registrada neste período.";
    } catch (error) {
        reportStatus.textContent = `Não foi possível carregar o relatório: ${error.message}`;
        emptyTableRow(bestSellersList, "Não foi possível carregar os dados.", 3);
        emptyTableRow(leastSellersList, "Não foi possível carregar os dados.", 3);
        emptyTableRow(generalReportList, "Não foi possível carregar os dados.", 5);
        document.querySelector("#metric-revenue").textContent = "—";
        document.querySelector("#metric-units").textContent = "—";
        renderLocationMetricCards([]);
        emptyTableRow(abcReportList, "Não foi possível carregar os dados.", 7);
        drawBarChart(revenueChart, [], "revenue", (value) => numberFormat.format(value));
        drawBarChart(unitsChart, [], "quantity", (value) => numberFormat.format(value));
    }
}

periodType.addEventListener("change", renderReport);
periodValue.addEventListener("change", renderReport);
quarterValue.addEventListener("change", renderReport);
yearValue.addEventListener("change", renderReport);
document.addEventListener("click", (event) => {
    if (!event.target.closest(".metric-menu-button") && !event.target.closest(".location-switch-menu")) {
        document.querySelectorAll(".location-switch-menu").forEach((menu) => menu.remove());
    }
});

window.addEventListener("resize", renderReport);
window.addEventListener("storage", (event) => {
    if (event.key === "products" || event.key === "saleLocations" || event.key === "saleLocationTitle") {
        if (event.key === "saleLocations" || event.key === "saleLocationTitle") {
            renderLocationFilter();
        }
        renderReport();
    }
});
document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        renderReport();
    }
});
window.addEventListener("pageshow", () => {
    renderLocationFilter();
    renderReport();
});
window.setInterval(renderReport, 30000);

const today = new Date();
periodValue.value = localMonthValue(today);
quarterValue.value = String(Math.floor(today.getMonth() / 3) + 1);
renderLocationFilter();
renderReport();

window.addEventListener("saleLocationsChanged", () => {
    selectedLocations = [];
    renderLocationFilter();
    renderReport();
});
