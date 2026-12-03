
(() => {
    const STORAGE_KEY = "bosco_valet_vehicles";

    const form = document.getElementById("valetForm");
    const plateInput = document.getElementById("plate");
    const photosInput = document.getElementById("photos");
    const preview = document.getElementById("photoPreview");
    const searchInput = document.getElementById("searchPlate");

    let vehicles = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    let selectedPhotos = [];

    const saveVehicles = () => {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(vehicles));
    };

    const escapeHTML = (value = "") => {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    };

    const formatDate = date => {
        return new Date(date).toLocaleString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    const getDuration = (entry, exit = new Date()) => {
        const difference = Math.max(
            0,
            new Date(exit).getTime() - new Date(entry).getTime()
        );

        const hours = Math.floor(difference / 3600000);
        const minutes = Math.floor((difference % 3600000) / 60000);

        return `${hours}h ${minutes}min`;
    };

    const today = () => new Date().toLocaleDateString("en-CA");

    const updateClock = () => {
        document.getElementById("currentDate").textContent =
            new Date().toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "2-digit",
                month: "long",
                year: "numeric"
            });
    };

    // Converte as fotos para um formato mais leve antes de salvar.
    const compressPhoto = file => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = event => {
                const image = new Image();

                image.onload = () => {
                    const maxSize = 1000;
                    const scale = Math.min(
                        1,
                        maxSize / Math.max(image.width, image.height)
                    );

                    const canvas = document.createElement("canvas");
                    canvas.width = Math.round(image.width * scale);
                    canvas.height = Math.round(image.height * scale);

                    const context = canvas.getContext("2d");
                    context.drawImage(image, 0, 0, canvas.width, canvas.height);

                    resolve(canvas.toDataURL("image/jpeg", 0.7));
                };

                image.onerror = reject;
                image.src = event.target.result;
            };

            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    };

    photosInput.addEventListener("change", async () => {
        const files = Array.from(photosInput.files).slice(0, 2);

        selectedPhotos = [];
        preview.innerHTML = "";

        if (photosInput.files.length > 2) {
            alert("Selecione no máximo 2 fotos.");
        }

        try {
            for (const file of files) {
                if (!file.type.startsWith("image/")) continue;

                const compressed = await compressPhoto(file);
                selectedPhotos.push(compressed);

                const img = document.createElement("img");
                img.src = compressed;
                img.alt = "Prévia da foto do veículo";
                preview.appendChild(img);
            }
        } catch (error) {
            alert("Não foi possível carregar uma das imagens.");
            selectedPhotos = [];
            preview.innerHTML = "";
        }
    });

    // Formata a placa automaticamente.
    plateInput.addEventListener("input", event => {
        event.target.value = event.target.value
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 7);
    });

    // Cadastro de entrada.
    form.addEventListener("submit", event => {
        event.preventDefault();

        const plate = plateInput.value.trim().toUpperCase();

        const alreadyParked = vehicles.some(vehicle =>
            vehicle.plate === plate && vehicle.status === "parked"
        );

        if (alreadyParked) {
            alert("Já existe um veículo com essa placa estacionado.");
            return;
        }

        const vehicle = {
            id: Date.now().toString(),
            plate,
            model: document.getElementById("model").value.trim(),
            color: document.getElementById("color").value.trim(),
            attendant: document.getElementById("attendant").value.trim(),
            observations: document.getElementById("observations").value.trim(),
            photos: [...selectedPhotos],
            entry: new Date().toISOString(),
            exit: null,
            status: "parked"
        };

        vehicles.unshift(vehicle);

        try {
            saveVehicles();
        } catch (error) {
            vehicles.shift();
            alert("Não foi possível salvar o registro. As fotos podem ser muito grandes. Tente selecionar imagens menores.");
            return;
        }

        form.reset();
        selectedPhotos = [];
        preview.innerHTML = "";

        render();
        alert("Entrada do veículo registrada com sucesso!");
    });

    // Registro de saída.
    function registerExit(id) {
        const vehicle = vehicles.find(item => item.id === id);

        if (!vehicle || vehicle.status !== "parked") return;

        const confirmation = confirm(
            `Confirmar a saída do veículo ${vehicle.plate}?`
        );

        if (!confirmation) return;

        vehicle.exit = new Date().toISOString();
        vehicle.status = "finished";

        saveVehicles();
        render();
    }

    function renderCard(vehicle) {
        const isParked = vehicle.status === "parked";
        const duration = getDuration(
            vehicle.entry,
            vehicle.exit || new Date()
        );

        const photos = vehicle.photos || [];

        return `
            <article class="valet-vehicle-card">
                <div class="valet-card-top">
                    <div>
                        <div class="valet-plate">${escapeHTML(vehicle.plate)}</div>
                        <p>${escapeHTML(vehicle.model)} · ${escapeHTML(vehicle.color)}</p>
                    </div>

                    <span class="valet-status ${isParked ? "parked" : "finished"}">
                        ${isParked ? "ESTACIONADO" : "ENTREGUE"}
                    </span>
                </div>

                <div class="valet-details">
                    <p>Responsável: <strong>${escapeHTML(vehicle.attendant)}</strong></p>
                    <p>Tempo de permanência: <strong>${duration}</strong></p>
                    <p>Entrada: <strong>${formatDate(vehicle.entry)}</strong></p>
                    <p>Saída: <strong>${vehicle.exit ? formatDate(vehicle.exit) : "Ainda estacionado"}</strong></p>
                </div>

                ${vehicle.observations ? `
                    <div class="valet-observations">
                        <strong>Observações e avarias:</strong><br>
                        ${escapeHTML(vehicle.observations)}
                    </div>
                ` : ""}

                ${photos.length ? `
                    <div class="valet-vehicle-photos">
                        ${photos.map(photo => `
                            <img src="${photo}" alt="Foto do veículo">
                        `).join("")}
                    </div>
                ` : ""}

                ${isParked ? `
                    <div class="valet-card-actions">
                        <button class="valet-action exit"
                                data-action="exit"
                                data-id="${vehicle.id}">
                            Registrar saída
                        </button>
                    </div>
                ` : ""}
            </article>
        `;
    }

    function render() {
        const search = searchInput.value
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "");

        const parked = vehicles.filter(vehicle =>
            vehicle.status === "parked" &&
            vehicle.plate.includes(search)
        );

        const history = vehicles.filter(vehicle =>
            vehicle.status === "finished"
        );

        document.getElementById("parkedVehicles").innerHTML =
            parked.length
                ? parked.map(renderCard).join("")
                : `<div class="valet-empty">Nenhum veículo estacionado encontrado.</div>`;

        document.getElementById("vehicleHistory").innerHTML =
            history.length
                ? history.map(renderCard).join("")
                : `<div class="valet-empty">Ainda não existem registros de saída.</div>`;

        const todayVehicles = vehicles.filter(vehicle =>
            new Date(vehicle.entry).toLocaleDateString("en-CA") === today()
        );

        const exitedToday = vehicles.filter(vehicle =>
            vehicle.exit &&
            new Date(vehicle.exit).toLocaleDateString("en-CA") === today()
        );

        document.getElementById("parkedCount").textContent =
            vehicles.filter(vehicle => vehicle.status === "parked").length;

        document.getElementById("todayCount").textContent =
            todayVehicles.length;

        document.getElementById("exitedCount").textContent =
            exitedToday.length;
    }

    // Busca pela placa.
    searchInput.addEventListener("input", render);

    // Evento dos botões de saída.
    document.addEventListener("click", event => {
        const button = event.target.closest('[data-action="exit"]');

        if (button) {
            registerExit(button.dataset.id);
        }
    });

    updateClock();
    render();

    // Atualiza o tempo de permanência automaticamente.
    setInterval(render, 60000);
})();
