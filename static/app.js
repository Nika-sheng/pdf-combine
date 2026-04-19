const fileInput = document.getElementById("fileInput");
const chooseButton = document.getElementById("chooseButton");
const clearButton = document.getElementById("clearButton");
const mergeButton = document.getElementById("mergeButton");
const dropZone = document.getElementById("dropZone");
const fileList = document.getElementById("fileList");
const fileCount = document.getElementById("fileCount");
const totalSize = document.getElementById("totalSize");
const statusBox = document.getElementById("statusBox");

const selectedFiles = [];

function formatSize(bytes) {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    const units = ["KB", "MB", "GB"];
    let size = bytes / 1024;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex += 1;
    }

    return `${size.toFixed(size >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}

function getFileKey(file) {
    return `${file.name}__${file.size}__${file.lastModified}`;
}

function isPdf(file) {
    return file && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
}

function setStatus(message, type = "info") {
    statusBox.textContent = message;
    statusBox.className = `status ${type}`;
}

function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function renderFiles() {
    fileCount.textContent = `${selectedFiles.length} file${selectedFiles.length === 1 ? "" : "s"}`;
    totalSize.textContent = formatSize(selectedFiles.reduce((sum, file) => sum + file.size, 0));
    mergeButton.disabled = selectedFiles.length === 0;

    if (selectedFiles.length === 0) {
        fileList.innerHTML = '<li class="empty-state">No PDF files added yet.</li>';
        return;
    }

    fileList.innerHTML = selectedFiles.map((file, index) => `
        <li class="file-item">
            <div class="file-number">${index + 1}</div>
            <div>
                <p class="file-name">${escapeHtml(file.name)}</p>
                <p class="file-meta">${formatSize(file.size)}</p>
            </div>
            <div class="item-actions">
                <button class="item-btn" type="button" data-action="up" data-index="${index}" aria-label="Move up">Up</button>
                <button class="item-btn" type="button" data-action="down" data-index="${index}" aria-label="Move down">Down</button>
                <button class="item-btn remove" type="button" data-action="remove" data-index="${index}" aria-label="Remove file">Remove</button>
            </div>
        </li>
    `).join("");
}

function addFiles(incomingFiles, sourceLabel) {
    const files = Array.from(incomingFiles || []);

    if (files.length === 0) {
        setStatus(`No files were detected from ${sourceLabel}.`, "error");
        return;
    }

    let addedCount = 0;
    let skippedCount = 0;

    for (const file of files) {
        if (!isPdf(file)) {
            skippedCount += 1;
            continue;
        }

        const exists = selectedFiles.some((current) => getFileKey(current) === getFileKey(file));
        if (exists) {
            skippedCount += 1;
            continue;
        }

        selectedFiles.push(file);
        addedCount += 1;
    }

    renderFiles();

    if (addedCount > 0) {
        let message = `Added ${addedCount} PDF file${addedCount === 1 ? "" : "s"} from ${sourceLabel}.`;
        if (skippedCount > 0) {
            message += ` Skipped ${skippedCount} duplicate or non-PDF file${skippedCount === 1 ? "" : "s"}.`;
        }
        setStatus(message, "success");
        return;
    }

    setStatus(`No new PDF files were added. Skipped ${skippedCount} file${skippedCount === 1 ? "" : "s"}.`, "error");
}

function removeFile(index) {
    selectedFiles.splice(index, 1);
    renderFiles();
    setStatus("Removed the file from the list.", "info");
}

function moveFile(index, direction) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= selectedFiles.length) {
        return;
    }

    const [file] = selectedFiles.splice(index, 1);
    selectedFiles.splice(targetIndex, 0, file);
    renderFiles();
    setStatus("Updated the merge order.", "info");
}

function clearFiles() {
    selectedFiles.length = 0;
    renderFiles();
    setStatus("Cleared the current file list.", "info");
}

function getDownloadName(contentDisposition) {
    const fallback = `merged_${Date.now()}.pdf`;
    if (!contentDisposition) {
        return fallback;
    }

    const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
    if (utf8Match) {
        return decodeURIComponent(utf8Match[1]);
    }

    const regularMatch = contentDisposition.match(/filename="?([^"]+)"?/i);
    return regularMatch ? regularMatch[1] : fallback;
}

async function mergeFiles() {
    if (selectedFiles.length === 0) {
        setStatus("Please add at least one PDF file first.", "error");
        return;
    }

    const formData = new FormData();
    for (const file of selectedFiles) {
        formData.append("pdfs", file, file.name);
    }

    mergeButton.disabled = true;
    mergeButton.textContent = "Merging...";
    setStatus("The server is merging your PDF files.", "info");

    try {
        const response = await fetch("/merge", {
            method: "POST",
            body: formData
        });

        if (!response.ok) {
            const contentType = response.headers.get("content-type") || "";
            let message = "Merge failed. Please try again.";

            if (contentType.includes("application/json")) {
                const data = await response.json();
                message = data.error || message;
            } else {
                message = await response.text();
            }

            throw new Error(message);
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = getDownloadName(response.headers.get("content-disposition"));
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);

        setStatus("Merge complete. The PDF download has started.", "success");
    } catch (error) {
        setStatus(error.message || "Merge failed. Please try again.", "error");
    } finally {
        mergeButton.disabled = selectedFiles.length === 0;
        mergeButton.textContent = "Merge and download";
    }
}

chooseButton.addEventListener("click", () => fileInput.click());
clearButton.addEventListener("click", clearFiles);
mergeButton.addEventListener("click", mergeFiles);

fileInput.addEventListener("change", (event) => {
    addFiles(event.target.files, "file picker");
    fileInput.value = "";
});

["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        dropZone.classList.add("is-dragging");
    });
});

["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
        event.preventDefault();
        if (eventName === "drop") {
            addFiles(event.dataTransfer.files, "drag and drop");
        }
        dropZone.classList.remove("is-dragging");
    });
});

document.addEventListener("paste", (event) => {
    const files = event.clipboardData ? event.clipboardData.files : [];
    if (files && files.length > 0) {
        addFiles(files, "clipboard");
    }
});

fileList.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
        return;
    }

    const index = Number(target.dataset.index);
    const action = target.dataset.action;

    if (Number.isNaN(index)) {
        return;
    }

    if (action === "remove") {
        removeFile(index);
        return;
    }

    if (action === "up") {
        moveFile(index, -1);
        return;
    }

    if (action === "down") {
        moveFile(index, 1);
    }
});

dropZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        fileInput.click();
    }
});

renderFiles();
