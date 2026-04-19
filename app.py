from __future__ import annotations

import os
import sys
from datetime import datetime
from io import BytesIO
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent

# Allow the app to run when dependencies are bundled inside the project.
for dependency_dir in (BASE_DIR / ".deps", BASE_DIR.parent / ".deps"):
    if dependency_dir.exists():
        sys.path.insert(0, str(dependency_dir))

from flask import Flask, jsonify, render_template, request, send_file
from pypdf import PdfReader, PdfWriter


app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 200 * 1024 * 1024  # 200 MB


def is_pdf_upload(filename: str, file_bytes: bytes) -> bool:
    return filename.lower().endswith(".pdf") and file_bytes.startswith(b"%PDF")


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/merge")
def merge_pdfs():
    uploaded_files = request.files.getlist("pdfs")
    if not uploaded_files:
        return jsonify({"error": "Please upload at least one PDF file."}), 400

    writer = PdfWriter()
    valid_count = 0

    try:
        for uploaded_file in uploaded_files:
            filename = uploaded_file.filename or ""
            file_bytes = uploaded_file.read()
            uploaded_file.stream.seek(0)

            if not is_pdf_upload(filename, file_bytes):
                return jsonify({"error": f"`{filename or 'unnamed file'}` is not a valid PDF."}), 400

            reader = PdfReader(BytesIO(file_bytes))
            if len(reader.pages) == 0:
                return jsonify({"error": f"`{filename}` does not contain any pages."}), 400

            for page in reader.pages:
                writer.add_page(page)

            valid_count += 1

        if valid_count == 0:
            return jsonify({"error": "No PDF files were available to merge."}), 400

        output = BytesIO()
        writer.write(output)
        output.seek(0)

        merged_filename = f"merged_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        return send_file(
            output,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=merged_filename,
        )
    except Exception as exc:  # pragma: no cover - defensive path
        return jsonify({"error": f"Merge failed: {exc}"}), 500


@app.errorhandler(413)
def payload_too_large(_error):
    return jsonify({"error": "The upload is too large. Try fewer or smaller PDF files."}), 413


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    app.run(host="0.0.0.0", port=port, debug=False)
