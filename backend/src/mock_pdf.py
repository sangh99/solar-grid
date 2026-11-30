"""Tiny dependency-free PDF writer for the seeded demo documents.

Renders one A4 page of text. The object layout is fixed and the content is
derived only from the input lines, so the same input yields identical bytes.
Text is written as WinAnsi (latin-1) literal strings, which keeps umlauts and
§ / ² readable in any viewer.
"""

from __future__ import annotations

A4_WIDTH, A4_HEIGHT = 595, 842
LEFT, TOP = 50, 780
LINE_HEIGHT = 20


def _escape(text: str) -> str:
    return text.replace("\\", r"\\").replace("(", r"\(").replace(")", r"\)")


def pdf_bytes(title: str, lines: list[str]) -> bytes:
    """Return a single-page A4 PDF with `title` large and `lines` below it."""
    body = [f"BT 0 0 0 rg /F1 16 Tf 1 0 0 1 {LEFT} {TOP} Tm ({_escape(title)}) Tj ET"]
    y = TOP - 2 * LINE_HEIGHT
    for line in lines:
        font = 11
        body.append(f"BT /F1 {font} Tf 1 0 0 1 {LEFT} {y} Tm ({_escape(line)}) Tj ET")
        y -= LINE_HEIGHT
    stream = "\n".join(body).encode("latin-1", "replace")

    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        (f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {A4_WIDTH} {A4_HEIGHT}] "
         f"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>").encode("latin-1"),
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
    ]

    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + obj + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n" % (len(objects) + 1)
    out += b"0000000000 65535 f \n"
    for offset in offsets:
        out += b"%010d 00000 n \n" % offset
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (
        len(objects) + 1, xref)
    return bytes(out)
